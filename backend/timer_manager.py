import asyncio
import random
import time
import room_manager
import websocket_handler

# Inactivity thresholds (seconds)
INACTIVE_THRESHOLD = 30    # Mark as inactive + notify chat after 30s no ping
FORFEIT_THRESHOLD = 60     # End game if a team has ZERO active players for this long

# Track when each room/team first went to zero active players
_solo_inactive_since: dict = {}  # key: f"{room_id}_{team}", value: timestamp

async def bg_timer_loop():
    try:
        while True:
            await asyncio.sleep(5)
            now = int(time.time())

            for room_id, room in list(room_manager.ROOMS.items()):
                changed = False

                # ── Inactivity check (runs for all non-finished rooms) ─────────
                if room.game.status in ("lobby", "setup", "in_progress"):
                    for player in room.players:
                        if player.connected and player.last_ping > 0:
                            idle = now - player.last_ping
                            if idle > INACTIVE_THRESHOLD:
                                # Mark disconnected + notify global chat
                                player.connected = False
                                if player.session_token in websocket_handler.CONNECTIONS:
                                    del websocket_handler.CONNECTIONS[player.session_token]
                                await websocket_handler.broadcast_to_room(room_id, {
                                    "type": "chat",
                                    "channel": "global",
                                    "sender": "🔔 System",
                                    "message": f"{player.display_name} went inactive and was removed. They can rejoin if the game is still running."
                                })
                                # Auto-promote leader if needed
                                if player.team in ["A", "B"]:
                                    await websocket_handler.auto_promote_leader(
                                        room_id, player.team, player.session_token
                                    )
                                changed = True

                # ── Solo team forfeit check (only during active game) ──────────
                if room.game.status == "in_progress":
                    for team in ["A", "B"]:
                        team_connected = [
                            p for p in room.players
                            if p.team == team and p.connected
                        ]
                        key = f"{room_id}_{team}"
                        if len(team_connected) == 0:
                            if key not in _solo_inactive_since:
                                _solo_inactive_since[key] = now
                            elif now - _solo_inactive_since[key] >= FORFEIT_THRESHOLD:
                                # End game — opponent wins by forfeit
                                opp = "B" if team == "A" else "A"
                                room.game.status = "finished"
                                room.game.winner = opp
                                room.game.forfeit_reason = (
                                    f"Team {team} forfeited — all players went inactive."
                                )
                                _solo_inactive_since.pop(key, None)
                                changed = True
                                await websocket_handler.broadcast_to_room(room_id, {
                                    "type": "chat",
                                    "channel": "global",
                                    "sender": "🔔 System",
                                    "message": room.game.forfeit_reason
                                })
                                break
                        else:
                            # Team is back — reset grace timer
                            _solo_inactive_since.pop(key, None)

                # ── Existing countdown timer logic ─────────────────────────────
                if room.config.timers_enabled:
                    if room.game.status == "setup":
                        if room.game.time_remaining > 0:
                            room.game.time_remaining -= 5
                            if room.game.time_remaining < 0:
                                room.game.time_remaining = 0
                            changed = True
                            if room.game.time_remaining == 0:
                                for team in ["A", "B"]:
                                    if not room.teams[team].secret:
                                        nums = ['1','2','3','4','5','6','7','8','9']
                                        random.shuffle(nums)
                                        room.teams[team].secret = "".join(nums[:4])
                                        room.game.scores[team] -= 2
                                room.game.status = "in_progress"
                                room.game.round = 1
                                room.game.turn = "A"
                                room.game.time_remaining = room.config.guess_time

                    elif room.game.status == "in_progress":
                        if room.game.time_remaining > 0:
                            room.game.time_remaining -= 5
                            if room.game.time_remaining < 0:
                                room.game.time_remaining = 0
                            changed = True
                            if room.game.time_remaining == 0:
                                opp = "B" if room.game.turn == "A" else "A"
                                room.game.scores[opp] += 2
                                if room.game.turn == "A":
                                    room.game.turn = "B"
                                else:
                                    room.game.turn = "A"
                                    room.game.round += 1
                                room.game.time_remaining = room.config.guess_time

                if changed:
                    room_manager.sync_auto_leaders_two_player(room)
                    asyncio.create_task(websocket_handler.send_state_to_room(room_id))

    except Exception as e:
        print(f"!!! BACKGROUND TIMER LOOP CRASHED !!! {e}", flush=True)

def start_timer_manager():
    print("Starting background loop (inactivity checks enabled, game timers disabled).", flush=True)
    asyncio.create_task(bg_timer_loop())
