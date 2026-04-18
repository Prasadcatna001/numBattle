from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from database import Base
import datetime

class UserDB(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    display_name = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    avatar = Column(String, default="default")

    stats = relationship("UserStatsDB", back_populates="user", uselist=False, cascade="all, delete-orphan")
    history = relationship("GameHistoryDB", back_populates="user", cascade="all, delete-orphan", order_by="desc(GameHistoryDB.date)")

    # M2M relationship logic is handled cleanly by manual queries for friendship logic
    friends_initiated = relationship("FriendshipDB", foreign_keys="[FriendshipDB.user_id_1]", back_populates="user_1", cascade="all, delete-orphan")
    friends_received = relationship("FriendshipDB", foreign_keys="[FriendshipDB.user_id_2]", back_populates="user_2", cascade="all, delete-orphan")

class UserStatsDB(Base):
    __tablename__ = "user_stats"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    played = Column(Integer, default=0)
    won = Column(Integer, default=0)
    lost = Column(Integer, default=0)

    user = relationship("UserDB", back_populates="stats")

class GameHistoryDB(Base):
    __tablename__ = "game_history"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    date = Column(DateTime, default=datetime.datetime.utcnow)
    result = Column(String)  # Win or Loss
    role = Column(String)    # Leader or Member
    opponent = Column(String)
    score_str = Column(String)

    user = relationship("UserDB", back_populates="history")

class FriendshipDB(Base):
    __tablename__ = "friendships"
    id = Column(Integer, primary_key=True, index=True)
    user_id_1 = Column(Integer, ForeignKey("users.id"))
    user_id_2 = Column(Integer, ForeignKey("users.id"))
    status = Column(String)  # pending, accepted
    action_user_id = Column(Integer, ForeignKey("users.id")) # Person who sent the latest request
    
    user_1 = relationship("UserDB", foreign_keys=[user_id_1], back_populates="friends_initiated")
    user_2 = relationship("UserDB", foreign_keys=[user_id_2], back_populates="friends_received")
