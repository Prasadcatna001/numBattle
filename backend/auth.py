import os
import secrets
import bcrypt
import jwt
from datetime import datetime, timedelta, timezone
from typing import Optional

from database import SessionLocal
from models_db import UserDB, UserStatsDB, GameHistoryDB

SECRET_KEY = "numbattle_super_secret_auth_key_123!"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

def hash_password(password: str) -> str:
    pwd_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed_password = bcrypt.hashpw(pwd_bytes, salt)
    return hashed_password.decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    password_byte_enc = plain_password.encode('utf-8')
    hashed_password_bytes = hashed_password.encode('utf-8')
    return bcrypt.checkpw(password_byte_enc, hashed_password_bytes)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

def update_stats_by_name(display_name: str, won: bool, role: str, opponent_name: str, score_str: str):
    db = SessionLocal()
    try:
        user = db.query(UserDB).filter(UserDB.display_name == display_name).first()
        if not user:
            return

        if not user.stats:
            user.stats = UserStatsDB(played=0, won=0, lost=0)
            
        user.stats.played += 1
        if won:
            user.stats.won += 1
        else:
            user.stats.lost += 1
            
        history_entry = GameHistoryDB(
            user_id=user.id,
            result="Win" if won else "Loss",
            role=role,
            opponent=opponent_name,
            score_str=score_str
        )
        db.add(history_entry)
        
        # Enforce history limit
        if len(user.history) > 20:
            excess = user.history[20:]
            for e in excess:
                db.delete(e)

        db.commit()
    except Exception as e:
        db.rollback()
        raise e
    finally:
        db.close()
