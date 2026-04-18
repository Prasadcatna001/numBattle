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

    stats = relationship("UserStatsDB", back_populates="user", uselist=False, cascade="all, delete-orphan")
    history = relationship("GameHistoryDB", back_populates="user", cascade="all, delete-orphan", order_by="desc(GameHistoryDB.date)")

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
