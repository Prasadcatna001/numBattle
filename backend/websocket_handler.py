import json
import logging
from typing import Dict, List, Optional
from fastapi import WebSocket, WebSocketDisconnect
import room_manager
import game_engine
from models import GuessHistory

CONNECTIONS: Dict[str, WebSocket] = {}

async def broadcast_to_room(room_id: str, message: dict):
    room = room_manager.ROOMS.get(room_id)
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
    room = room_manager.ROOMS.get(room_id)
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
    room = room_manager.ROOMS.get(room_id)
    if not room:
        await websocket.close()
        return
        
    player = None
    for p in room.players:
        if p.session_token == session_token:
            player = p
            break
            
    if not player:
        await websocket.close()
        return

    # Update socket association
    player.socket_id = session_token 
    player.connected = True
    CONNECTIONS[session_token] = websocket
    
    if room.admin_id == "pending":
        room.admin_id = session_token
    
    await send_state_to_room(room_id)

    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("type")
            payload = data.get("payload", {})
            
            if event_type == "leave_room":
                # Broadcast exit message to room's global chat before disconnecting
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
                # Remove the player from the room
                room.players = [p for p in room.players if p.session_token != session_token]
                for t in ["A", "B"]:
                    if player.display_name in room.teams[t].players:
                        room.teams[t].players.remove(player.display_name)
                    if room.teams[t].leader_id == session_token:
                        room.teams[t].leader_id = None
                if session_token in CONNECTIONS:
                    del CONNECTIONS[session_token]
                await send_state_to_room(room_id)
                await websocket.close()
                return

            elif event_type == "assign_team":
                if room.admin_id == session_token:
                    target_token = payload.get("session_token") # Actually socket_id = session_token in our map
                    target_team = payload.get("team")
                    room_manager.assign_team(room_id, session_token, target_token, target_team)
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
                channel = payload.get("channel", "team")
                
                if player.team == "unassigned" and channel != "global":
                    pass # Unassigned can only use global
                else:
                    msg = payload.get("message")
                    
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
            if room.teams[t].leader_id == session_token:
                room.teams[t].leader_id = None
        await send_state_to_room(room_id)
