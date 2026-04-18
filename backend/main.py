from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import auth
from pydantic import BaseModel
import room_manager
import websocket_handler
import timer_manager
import uvicorn
import global_socket

from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from database import get_db, Base, engine
from models_db import UserDB, UserStatsDB, FriendshipDB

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
    display_name: str
    password: str

class LoginRequest(BaseModel):
    display_name: str
    password: str

class ProfileUpdateRequest(BaseModel):
    display_name: str
    avatar: str

class FriendRequestInput(BaseModel):
    display_name: str

class FriendAcceptInput(BaseModel):
    friend_id: int

class GameInviteInput(BaseModel):
    friend_id: int
    room_id: str

security = HTTPBearer()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    user_payload = auth.decode_access_token(token)
    if not user_payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user_payload

@app.get("/api/auth/check-username")
async def check_username(name: str, db: Session = Depends(get_db)):
    """Check if a display name is taken and suggest alternatives."""
    taken = db.query(UserDB).filter(UserDB.display_name == name).first() is not None
    suggestions = []
    if taken:
        import random
        suffixes = [str(random.randint(10, 999)), f"_{random.randint(1,99)}",
                    f"_X{random.randint(1,9)}", f"Pro", f"_{random.choice(['Nova','Ace','Rex','Zed'])}"]
        for s in suffixes[:3]:
            candidate = f"{name}{s}"
            if not db.query(UserDB).filter(UserDB.display_name == candidate).first():
                suggestions.append(candidate)
    return {"taken": taken, "suggestions": suggestions}

@app.post("/api/auth/signup")
async def signup(req: SignupRequest, db: Session = Depends(get_db)):
    # Check display_name uniqueness
    if db.query(UserDB).filter(UserDB.display_name == req.display_name).first():
        raise HTTPException(status_code=400, detail="Username already taken")

    # Auto-generate a synthetic email so existing DB schema stays intact
    synthetic_email = f"{req.display_name.lower().replace(' ', '_')}@nb.local"
    hashed_password = auth.hash_password(req.password)
    new_user = UserDB(
        email=synthetic_email,
        display_name=req.display_name,
        hashed_password=hashed_password
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    stats = UserStatsDB(user_id=new_user.id, played=0, won=0, lost=0)
    db.add(stats)
    db.commit()

    token = auth.create_access_token({"email": synthetic_email, "display_name": req.display_name})
    return {"token": token, "user": {"display_name": req.display_name, "stats": {"played": 0, "won": 0, "lost": 0}}}

@app.post("/api/auth/login")
async def login(req: LoginRequest, db: Session = Depends(get_db)):
    # Find by display_name
    user = db.query(UserDB).filter(UserDB.display_name == req.display_name).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    if not auth.verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    token = auth.create_access_token({"email": user.email, "display_name": user.display_name})
    stats_dict = {"played": user.stats.played, "won": user.stats.won, "lost": user.stats.lost} if user.stats else None
    return {"token": token, "user": {"display_name": user.display_name, "stats": stats_dict}}

@app.get("/api/auth/me")
async def get_me(user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    if user:
        stats_dict = {"played": user.stats.played, "won": user.stats.won, "lost": user.stats.lost} if user.stats else None
        return {"user": {"id": user.id, "display_name": user.display_name, "avatar": user.avatar, "stats": stats_dict}}
    return {"user": user_info}

@app.put("/api/auth/profile")
async def update_profile(req: ProfileUpdateRequest, user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # check if display name is taken by someone else
    if req.display_name != user.display_name:
        existing = db.query(UserDB).filter(UserDB.display_name == req.display_name).first()
        if existing:
            raise HTTPException(status_code=400, detail="Display name already taken")
            
    user.display_name = req.display_name
    if req.avatar:
        user.avatar = req.avatar
    db.commit()
    return {"status": "success", "display_name": user.display_name, "avatar": user.avatar}

@app.get("/api/friends")
async def get_friends(user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    friendships = db.query(FriendshipDB).filter(or_(FriendshipDB.user_id_1 == user.id, FriendshipDB.user_id_2 == user.id)).all()
    
    friends = []
    pending_received = []
    pending_sent = []
    
    for f in friendships:
        other_user = f.user_2 if f.user_id_1 == user.id else f.user_1
        is_online = other_user.email in global_socket.GLOBAL_CONNECTIONS
        
        info = {
            "id": other_user.id,
            "display_name": other_user.display_name,
            "avatar": other_user.avatar,
            "is_online": is_online
        }
        
        if f.status == "accepted":
            friends.append(info)
        elif f.status == "pending":
            if f.action_user_id == user.id:
                pending_sent.append(info)
            else:
                pending_received.append(info)
                
    return {"friends": friends, "pending_received": pending_received, "pending_sent": pending_sent}

@app.get("/api/users/search")
async def search_users(q: str, user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """Search for players by display_name (partial match, case-insensitive)"""
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    results = db.query(UserDB).filter(
        UserDB.display_name.ilike(f"%{q}%"),
        UserDB.id != user.id
    ).limit(10).all()
    return {"results": [{"id": u.id, "display_name": u.display_name, "avatar": u.avatar} for u in results]}

@app.post("/api/friends/invite-create-room")
async def invite_create_room(req: GameInviteInput, user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """Create a room and immediately send the room_id to a friend"""
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    target_user = db.query(UserDB).filter(UserDB.id == req.friend_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    # Create a fresh room
    room, token = room_manager.create_room("pending", user.display_name)
    # Push invite via global socket
    await global_socket.notify_user(target_user.email, {
        "type": "game_invite",
        "sender": user.display_name,
        "room_id": room.room_id
    })
    return {"room_id": room.room_id, "session_token": token}

@app.post("/api/friends/request")
async def send_friend_request(req: FriendRequestInput, user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    target_user = db.query(UserDB).filter(UserDB.display_name == req.display_name).first()
    
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    if target_user.id == user.id:
        raise HTTPException(status_code=400, detail="Cannot add yourself")
        
    existing = db.query(FriendshipDB).filter(
        or_(
            and_(FriendshipDB.user_id_1 == user.id, FriendshipDB.user_id_2 == target_user.id),
            and_(FriendshipDB.user_id_1 == target_user.id, FriendshipDB.user_id_2 == user.id)
        )
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Friendship or request already exists")
        
    req_db = FriendshipDB(user_id_1=user.id, user_id_2=target_user.id, status="pending", action_user_id=user.id)
    db.add(req_db)
    db.commit()
    
    # Notify target globally
    await global_socket.notify_user(target_user.email, {
        "type": "friend_request",
        "message": f"{user.display_name} sent you a friend request!"
    })
    
    return {"status": "success"}

@app.post("/api/friends/accept")
async def accept_friend_request(req: FriendAcceptInput, user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    target_id = req.friend_id
    
    # Target is the person who requested (action_user). User is us.
    existing = db.query(FriendshipDB).filter(
        or_(
            and_(FriendshipDB.user_id_1 == user.id, FriendshipDB.user_id_2 == target_id),
            and_(FriendshipDB.user_id_1 == target_id, FriendshipDB.user_id_2 == user.id)
        ),
        FriendshipDB.status == "pending",
        FriendshipDB.action_user_id == target_id
    ).first()
    
    if not existing:
        raise HTTPException(status_code=404, detail="Friend request not found")
        
    existing.status = "accepted"
    db.commit()
    
    target_user = db.query(UserDB).filter(UserDB.id == target_id).first()
    if target_user:
        await global_socket.notify_user(target_user.email, {
            "type": "friend_accepted",
            "message": f"{user.display_name} accepted your request!"
        })
        
    return {"status": "success"}

@app.post("/api/friends/invite")
async def invite_friend(req: GameInviteInput, user_info: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_info["email"]).first()
    target_user = db.query(UserDB).filter(UserDB.id == req.friend_id).first()
    
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    await global_socket.notify_user(target_user.email, {
        "type": "game_invite",
        "sender": user.display_name,
        "room_id": req.room_id
    })
    return {"status": "success"}

@app.websocket("/ws/global")
async def global_websocket_endpoint(websocket: WebSocket, token: str):
    user_payload = auth.decode_access_token(token)
    if not user_payload:
        await websocket.close(code=4001)
        return
        
    email = user_payload.get("email")
    await global_socket.connect_global(email, websocket)
    
    try:
        while True:
            # We just hold it open natively unless they send a ping
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        await global_socket.disconnect_global(email)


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
