from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import room_manager
import websocket_handler
import timer_manager
import uvicorn

app = FastAPI()

@app.on_event("startup")
async def startup_event():
    timer_manager.start_timer_manager()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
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
