import asyncio
import random
import room_manager
# We do a deferred import or assume websocket_handler is safe to reference
# Wait, websocket_handler depends on room_manager. We can import it.
import websocket_handler

async def bg_timer_loop():
    try:
        while True:
            await asyncio.sleep(1)
            for room_id, room in list(room_manager.ROOMS.items()):
                changed = False
                
                if room.game.status == "setup":
                    if room.game.time_remaining > 0:
                        room.game.time_remaining -= 1
                        changed = True
                        if room.game.time_remaining == 0:
                            for team in ["A", "B"]:
                                if not room.teams[team].secret:
                                    nums = ['1','2','3','4','5','6','7','8','9']
                                    random.shuffle(nums)
                                    room.teams[team].secret = "".join(nums[:4])
                                    room.game.scores[team] -= 2 # Penalty
                            
                            room.game.status = "in_progress"
                            room.game.round = 1
                            room.game.turn = "A"
                            room.game.time_remaining = room.config.guess_time
                
                elif room.game.status == "in_progress":
                    if room.game.time_remaining > 0:
                        room.game.time_remaining -= 1
                        changed = True
                        if room.game.time_remaining == 0:
                            opp = "B" if room.game.turn == "A" else "A"
                            room.game.scores[opp] += 2 # Bonus
                            
                            if room.game.turn == "A":
                                room.game.turn = "B"
                            else:
                                room.game.turn = "A"
                                room.game.round += 1
                            
                            room.game.time_remaining = room.config.guess_time
                
                if changed:
                    asyncio.create_task(websocket_handler.send_state_to_room(room_id))
    except Exception as e:
        print(f"!!! BACKGROUND TIMER LOOP CRASHED !!! {e}", flush=True)

def start_timer_manager():
    print("Timer manager disabled per user request.", flush=True)
