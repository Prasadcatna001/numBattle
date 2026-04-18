from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import room_manager
import websocket_handler
import timer_manager
import uvicorn

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("--- STARTING BACKGROUND TIMER LOOP ---", flush=True)
    timer_manager.start_timer_manager()
    yield

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

class CreateRoomRequest(BaseModel):
    display_name: str

class JoinRoomRequest(BaseModel):
    room_id: str
    display_name: str

@app.post("/api/room/create")
async def create_room(req: CreateRoomRequest):
    room, token = room_manager.create_room("pending", req.display_name)
    return {"room_id": room.room_id, "session_token": token}

class ReconnectRequest(BaseModel):
    room_id: str
    session_token: str

@app.post("/api/room/reconnect")
async def reconnect_room(req: ReconnectRequest):
    import room_manager as rm
    room_id = req.room_id.upper()
    room = rm.ROOMS.get(room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room no longer exists")
    player = next((p for p in room.players if p.session_token == req.session_token), None)
    if not player:
        raise HTTPException(status_code=404, detail="Session not found in this room")
    if room.game.status != "lobby" and player.team not in ["A", "B"]:
        raise HTTPException(status_code=403, detail="Game has already started")
    out = {
        "room_id": room.room_id,
        "session_token": player.session_token,
        "display_name": player.display_name,
        "team": player.team,
        "game_status": room.game.status,
    }
    if room.game.status == "finished":
        out["finished_summary"] = {
            "winner": room.game.winner,
            "scores_a": room.game.scores["A"],
            "scores_b": room.game.scores["B"],
            "forfeit_reason": room.game.forfeit_reason,
            "secret_a": room.teams["A"].secret,
            "secret_b": room.teams["B"].secret,
            "name_a": room.teams["A"].name,
            "name_b": room.teams["B"].name,
        }
    return out

@app.post("/api/room/join")
async def join_room(req: JoinRoomRequest):
    room, token, error = room_manager.join_room(req.room_id, "pending", req.display_name)
    if error:
        raise HTTPException(status_code=400, detail=error)
    return {"room_id": room.room_id, "session_token": token}

@app.websocket("/ws/{room_id}/{session_token}")
async def websocket_endpoint(websocket: WebSocket, room_id: str, session_token: str):
    await websocket.accept()
    # Convert token to socket_id effectively by mapping the actual websocket connection
    await websocket_handler.handle_connection(websocket, room_id, session_token)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
