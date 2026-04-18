import json
import logging
import time
from typing import Dict, List, Optional
from fastapi import WebSocket, WebSocketDisconnect
import room_manager
import game_engine
from models import GuessHistory

CONNECTIONS: Dict[str, WebSocket] = {}

async def safe_close_websocket(ws: WebSocket) -> None:
    """Avoid RuntimeError if the client already closed the connection."""
    try:
        await ws.close()
    except RuntimeError:
        pass

async def auto_promote_leader(room_id: str, team: str, exiting_token: str):
    """When a leader exits, promote next connected teammate or keep slot for solo player."""
    room = room_manager.ROOMS.get(room_id.upper())
    if not room:
        return
    if room.teams[team].leader_id != exiting_token:
        return  # They weren't even leader
    
    # Find next connected member on the same team
    candidates = [
        p for p in room.players
        if p.team == team and p.session_token != exiting_token and p.connected
    ]
    if candidates:
        new_leader = candidates[0]
        room.teams[team].leader_id = new_leader.session_token
        await broadcast_to_room(room_id, {
            "type": "chat", "channel": "global", "sender": "🔔 System",
            "message": f"{new_leader.display_name} has been promoted to Team {team} Leader."
        })
    else:
        # Solo player — keep leader_id so they auto-lead on rejoin
        pass  # leader_id unchanged intentionally

async def broadcast_to_room(room_id: str, message: dict):
    room = room_manager.ROOMS.get(room_id.upper())
    if not room:
        return
    for p in room.players:
        if p.connected and p.session_token in CONNECTIONS:
            ws = CONNECTIONS[p.session_token]
            try:
                await ws.send_json(message)
            except:
                pass

async def send_state_to_room(room_id: str):
    room = room_manager.ROOMS.get(room_id.upper())
    if not room: return
    
    for p in room.players:
        if p.connected and p.session_token in CONNECTIONS:
            ws = CONNECTIONS[p.session_token]
            # Copy state to mask secrets
            player_state = json.loads(room.json())
            team = p.team
            if player_state["game"]["status"] != "finished":
                if team == "A":
                    player_state["teams"]["B"]["secret"] = None
                elif team == "B":
                    player_state["teams"]["A"]["secret"] = None
                else:
                    player_state["teams"]["A"]["secret"] = None
                    player_state["teams"]["B"]["secret"] = None
            
            try:
                await ws.send_json({"type": "state_update", "state": player_state})
            except Exception as e:
                logging.error(f"Error sending state: {e}")

async def handle_connection(websocket: WebSocket, room_id: str, session_token: str):
    room_id = room_id.upper().strip()
    room = room_manager.ROOMS.get(room_id)
    if not room:
        await safe_close_websocket(websocket)
        return
        
    player = None
    for p in room.players:
        if p.session_token == session_token:
            player = p
            break
            
    if not player:
        await safe_close_websocket(websocket)
        return

    # Update socket association
    player.socket_id = session_token 
    player.connected = True
    player.last_ping = int(time.time())
    CONNECTIONS[session_token] = websocket
    
    if room.admin_id == "pending":
        room.admin_id = session_token

    room_manager.sync_auto_leaders_two_player(room)
    await send_state_to_room(room_id)

    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("type")
            payload = data.get("payload", {})
            
            if event_type == "ping":
                player.last_ping = int(time.time())
                # No broadcast needed — just a keepalive

            elif event_type == "leave_room":
                # Soft leave: keep player + session in the room so /api/room/reconnect works
                for p in room.players:
                    if p.connected and p.session_token in CONNECTIONS:
                        try:
                            await CONNECTIONS[p.session_token].send_json({
                                "type": "chat",
                                "channel": "global",
                                "sender": "🔔 System",
                                "message": f"{player.display_name} has left the room."
                            })
                        except: pass
                player.connected = False
                if session_token in CONNECTIONS:
                    del CONNECTIONS[session_token]
                if room.admin_id == session_token:
                    for p in room.players:
                        if p.connected:
                            room.admin_id = p.session_token
                            break
                for t in ["A", "B"]:
                    await auto_promote_leader(room_id, t, session_token)
                room_manager.sync_auto_leaders_two_player(room)
                await send_state_to_room(room_id)
                await websocket.close()
                return

            elif event_type == "remove_player":
                # Admin removes a player; they can rejoin manually later
                if room.admin_id == session_token:
                    target_token = payload.get("target_session_token")
                    target = next((p for p in room.players if p.session_token == target_token), None)
                    if target:
                        # 1. Send kicked message if they are connected
                        if target.connected and target.session_token in CONNECTIONS:
                            try:
                                await CONNECTIONS[target.session_token].send_json({
                                    "type": "kicked",
                                    "message": "You have been removed from the room by the admin."
                                })
                                await CONNECTIONS[target.session_token].close()
                                del CONNECTIONS[target.session_token]
                            except: pass
                        
                        # 2. Soft remove them: they lose their team slot but stay in room.players so Rejoin works
                        target.connected = False
                        target.team = "unassigned"
                        for t in ["A", "B"]:
                            if target.display_name in room.teams[t].players:
                                room.teams[t].players.remove(target.display_name)
                            await auto_promote_leader(room_id, t, target.session_token)

                        room_manager.sync_auto_leaders_two_player(room)
                        await send_state_to_room(room_id)

            elif event_type == "assign_team":
                if room.admin_id == session_token:
                    target_token = payload.get("session_token") # Actually socket_id = session_token in our map
                    target_team = payload.get("team")
                    room_manager.assign_team(room_id, session_token, target_token, target_team)
                    room_manager.sync_auto_leaders_two_player(room)
                    await send_state_to_room(room_id)

            elif event_type == "update_config":
                if room.admin_id == session_token and room.game.status == "lobby":
                    # Update config fields securely 
                    if "timers_enabled" in payload:
                        room.config.timers_enabled = bool(payload["timers_enabled"])
                    if "chat_enabled" in payload:
                        room.config.chat_enabled = bool(payload["chat_enabled"])
                    if "discussion_time" in payload:
                        room.config.discussion_time = int(payload["discussion_time"])
                    if "guess_time" in payload:
                        room.config.guess_time = int(payload["guess_time"])
                    await send_state_to_room(room_id)

            elif event_type == "join_team":
                # Any player can join a team themselves during lobby phase
                if room.game.status == "lobby":
                    target_team = payload.get("team")
                    if target_team in ["A", "B", "unassigned"]:
                        room_manager.assign_team(room_id, room.admin_id, session_token, target_team)
                        room_manager.sync_auto_leaders_two_player(room)
                        await send_state_to_room(room_id)

            elif event_type == "start_setup":
                if room.admin_id == session_token:
                    # Validate that both teams have a leader
                    if not room.teams["A"].leader_id or not room.teams["B"].leader_id:
                        await websocket.send_json({"type": "error", "message": "Both teams must have a Team Leader assigned before starting."})
                        continue
                    room.game.status = "setup"
                    room.game.time_remaining = room.config.discussion_time
                    await send_state_to_room(room_id)
                    
            elif event_type == "assign_leader":
                target_token = payload.get("session_token")
                target_team = payload.get("team")
                if room.admin_id == session_token or player.team == target_team:
                    if target_team in room.teams:
                        room.teams[target_team].leader_id = target_token
                        await send_state_to_room(room_id)
            
            elif event_type == "submit_secret":
                if player.team in ["A", "B"] and room.teams[player.team].leader_id == session_token:
                    secret = payload.get("secret")
                    if game_engine.validate_secret(secret):
                        room.teams[player.team].secret = secret
                        # Check start game
                        if room.teams["A"].secret and room.teams["B"].secret:
                            if room.teams["A"].secret == room.teams["B"].secret:
                                room.teams["A"].secret = None
                                room.teams["B"].secret = None
                                await websocket.send_json({"type": "error", "message": "Both teams picked the same number. Please pick again."})
                            else:
                                room.game.status = "in_progress"
                                room.game.round = 1
                                room.game.turn = "A"
                                room.game.time_remaining = room.config.guess_time
                        await send_state_to_room(room_id)
                        
            elif event_type == "make_guess":
                if room.game.status == "in_progress" and room.game.turn == player.team and room.teams[player.team].leader_id == session_token:
                    guess = payload.get("guess")
                    if game_engine.validate_secret(guess):
                        opponent = "B" if player.team == "A" else "A"
                        opp_secret = room.teams[opponent].secret
                        if opp_secret:
                            p_cnt, n_cnt = game_engine.calculate_result(opp_secret, guess)
                            points = game_engine.calculate_points(p_cnt, n_cnt)
                            
                            room.game.scores[player.team] += points
                            room.game.history.append(
                                GuessHistory(
                                    team=player.team,
                                    guess=guess,
                                    result=f"{n_cnt}N {p_cnt}P",
                                    points=points
                                )
                            )
                            
                            if p_cnt == 4:
                                room.game.status = "finished"
                                room.game.winner = player.team
                            else:
                                if room.game.turn == "A":
                                    room.game.turn = "B"
                                else:
                                    room.game.turn = "A"
                                    room.game.round += 1
                                room.game.time_remaining = room.config.guess_time
                                
                            await send_state_to_room(room_id)
            
            elif event_type == "extend_time":
                if room.game.status == "in_progress" and room.game.turn == player.team and room.teams[player.team].leader_id == session_token:
                    if room.game.extensions_used[player.team] < room.config.extensions_max:
                        room.game.extensions_used[player.team] += 1
                        room.game.time_remaining += 30
                        room.game.scores[player.team] -= 1
                        await send_state_to_room(room_id)

            elif event_type == "reaction":
                emoji = payload.get("emoji")
                for p in room.players:
                    if p.connected and p.session_token in CONNECTIONS:
                        try:
                            await CONNECTIONS[p.session_token].send_json({
                                "type": "reaction",
                                "emoji": emoji,
                                "sender": player.display_name
                            })
                        except: pass

            elif event_type == "chat":
                if not getattr(room.config, "chat_enabled", True):
                    await websocket.send_json({"type": "error", "message": "Chat is disabled for this game."})
                    continue
                    
                channel = payload.get("channel", "team")
                
                if player.team == "unassigned" and channel != "global":
                    pass # Unassigned can only use global
                else:
                    msg = payload.get("message")

                    # 1v1 / solo-on-team: no private team channel — treat as global
                    if player.team in ("A", "B") and channel == "team":
                        team_count = sum(1 for p in room.players if p.team == player.team)
                        if team_count < 2:
                            channel = "global"

                    if channel == "global" and player.team in ["A", "B"]:
                        # Secret Leak Check
                        our_secret = room.teams[player.team].secret
                        if our_secret and game_engine.detect_secret_leak(our_secret, msg):
                            # The player leaked their team's secret! Assign win to opposite team immediately.
                            opp_team = "B" if player.team == "A" else "A"
                            room.game.status = "finished"
                            room.game.winner = opp_team
                            await send_state_to_room(room_id)
                            
                            # Announce the leak to the room
                            for p in room.players:
                                if p.connected and p.session_token in CONNECTIONS:
                                    try:
                                        await CONNECTIONS[p.session_token].send_json({
                                            "type": "error",
                                            "message": f"Game had ended as the '{player.display_name}' of 'Team {player.team}' shared their team's secret number."
                                        })
                                    except: pass
                            continue # Stop the chat message from being pushed
                            
                    for p in room.players:
                        if channel == "global" or (channel == "team" and p.team == player.team):
                            if p.connected and p.session_token in CONNECTIONS:
                                try:
                                    await CONNECTIONS[p.session_token].send_json({
                                        "type": "chat",
                                        "channel": channel,
                                        "sender": player.display_name,
                                        "message": msg
                                    })
                                except: pass

    except WebSocketDisconnect:
        player.connected = False
        if session_token in CONNECTIONS:
            del CONNECTIONS[session_token]
        if room.admin_id == session_token:
            for p in room.players:
                if p.connected:
                    room.admin_id = p.session_token
                    break
        for t in ["A", "B"]:
            await auto_promote_leader(room_id, t, session_token)
        room_manager.sync_auto_leaders_two_player(room)
        await send_state_to_room(room_id)
