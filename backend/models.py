from pydantic import BaseModel
from typing import Dict, List, Optional, Any

class TeamState(BaseModel):
    name: str
    players: List[str] = []
    secret: Optional[str] = None
    leader_id: Optional[str] = None

class GuessHistory(BaseModel):
    team: str
    guess: str
    result: str
    points: int
    
class GameState(BaseModel):
    status: str = "lobby" # lobby, setup, in_progress, finished
    round: int = 1
    turn: str = "A" # "A" or "B"
    scores: Dict[str, int] = {"A": 0, "B": 0}
    extensions_used: Dict[str, int] = {"A": 0, "B": 0}
    history: List[GuessHistory] = []
    winner: Optional[str] = None
    time_remaining: int = 0
    forfeit_reason: Optional[str] = None

class RoomConfig(BaseModel):
    discussion_time: int = 90
    guess_time: int = 45
    extensions_max: int = 1
    strict_mode: bool = False
    voice_chat: bool = False
    auto_replace: bool = True
    timers_enabled: bool = True
    chat_enabled: bool = True

class PlayerState(BaseModel):
    socket_id: str
    session_token: str
    display_name: str
    team: str  # "A", "B", or "unassigned"
    connected: bool = True
    last_ping: int = 0  # unix timestamp of last activity

class RoomState(BaseModel):
    room_id: str
    admin_id: str
    created_at: int
    last_active: int
    players: List[PlayerState] = []
    teams: Dict[str, TeamState] = {
        "A": TeamState(name="Team Alpha"),
        "B": TeamState(name="Team Cipher")
    }
    game: GameState = GameState()
    config: RoomConfig = RoomConfig()
