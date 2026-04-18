from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import auth
from pydantic import BaseModel
import room_manager
import websocket_handler
import timer_manager
import uvicorn

from sqlalchemy.orm import Session
from database import get_db, Base, engine
from models_db import UserDB, UserStatsDB

Base.metadata.create_all(bind=engine)

from contextlib import asynccontextmanager

import os
import json
from database import SessionLocal

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("--- STARTING BACKGROUND TIMER LOOP ---", flush=True)
    timer_manager.start_timer_manager()
    
    # ─── Load users.json to Postgres and delete it ───
    if os.path.exists("users.json"):
        print("Migrating users.json to PostgreSQL...")
        try:
            with open("users.json", "r") as f:
                old_users = json.load(f)
                
            db = SessionLocal()
            for email, data in old_users.items():
                existing = db.query(UserDB).filter(UserDB.email == email).first()
                if not existing:
                    new_user = UserDB(
                        email=email,
                        display_name=data.get("display_name"),
                        hashed_password=data.get("password")
                    )
                    db.add(new_user)
                    db.commit()
                    db.refresh(new_user)
                    
                    # Migrate stats
                    st_data = data.get("stats", {})
                    st = UserStatsDB(user_id=new_user.id, played=st_data.get("played",0), won=st_data.get("won",0), lost=st_data.get("lost",0))
                    db.add(st)
                    db.commit()
                    
            db.close()
            os.remove("users.json")
            print("Successfully migrated and removed users.json")
        except Exception as e:
            print("Migration failed:", e)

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

class SignupRequest(BaseModel):
    email: str
    password: str
    display_name: str

class LoginRequest(BaseModel):
    email: str
    password: str

security = HTTPBearer()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    user_payload = auth.decode_access_token(token)
    if not user_payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user_payload

@app.post("/api/auth/signup")
async def signup(req: SignupRequest, db: Session = Depends(get_db)):
    existing_user = db.query(UserDB).filter(UserDB.email == req.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = auth.hash_password(req.password)
    new_user = UserDB(
        email=req.email,
        display_name=req.display_name,
        hashed_password=hashed_password
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Initialize blank stats
    stats = UserStatsDB(user_id=new_user.id, played=0, won=0, lost=0)
    db.add(stats)
    db.commit()
    
    token = auth.create_access_token({"email": req.email, "display_name": req.display_name})
    return {"token": token, "user": {"email": req.email, "display_name": req.display_name, "stats": {"played": 0, "won": 0, "lost": 0}}}

@app.post("/api/auth/login")
async def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == req.email).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not auth.verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
        
    token = auth.create_access_token({"email": req.email, "display_name": user.display_name})
    stats_dict = {"played": user.stats.played, "won": user.stats.won, "lost": user.stats.lost} if user.stats else None
    return {"token": token, "user": {"email": req.email, "display_name": user.display_name, "stats": stats_dict}}

@app.get("/api/auth/me")
async def get_me(user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    if user:
        stats_dict = {"played": user.stats.played, "won": user.stats.won, "lost": user.stats.lost} if user.stats else None
        return {"user": {"email": user.email, "display_name": user.display_name, "stats": stats_dict}}
    return {"user": user_info}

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
