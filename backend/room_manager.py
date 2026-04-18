import time
import random
import string
from typing import Dict, Optional, Tuple
from models import RoomState, PlayerState, TeamState
import auth

ROOMS: Dict[str, RoomState] = {}

def end_game(room: RoomState, winner_team: str, forfeit_reason: Optional[str] = None):
    room.game.status = "finished"
    room.game.winner = winner_team
    room.game.forfeit_reason = forfeit_reason
    
    for p in room.players:
        if p.team in ["A", "B"]:
            won = winner_team == p.team
            opp = "B" if p.team == "A" else "A"
            role = "Leader" if room.teams[p.team].leader_id == p.session_token else "Member"
            opp_name = room.teams[opp].name
            score_str = f"{room.game.scores[p.team]} - {room.game.scores[opp]}"
            auth.update_stats_by_name(p.display_name, won, role, opp_name, score_str)

def generate_room_id() -> str:
    while True:
        room_id = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
        if room_id not in ROOMS:
            return room_id

def generate_session_token() -> str:
    return "tok_" + ''.join(random.choices(string.ascii_letters + string.digits, k=16))

def create_room(admin_socket_id: str, admin_name: str) -> Tuple[RoomState, str]:
    room_id = generate_room_id()
    token = generate_session_token()
    player = PlayerState(
        socket_id=admin_socket_id,
        session_token=token,
        display_name=admin_name,
        team="unassigned"
    )
    room = RoomState(
        room_id=room_id,
        admin_id=admin_socket_id,
        created_at=int(time.time()),
        last_active=int(time.time()),
        players=[player]
    )
    ROOMS[room_id] = room
    return room, token

def join_room(room_id: str, socket_id: str, display_name: str) -> Tuple[Optional[RoomState], Optional[str], Optional[str]]:
    room_id = room_id.upper()
    room = ROOMS.get(room_id)
    if not room:
        return None, None, "Room not found"
    
    existing = next((p for p in room.players if p.display_name == display_name), None)
    
    if room.game.status != "lobby":
        if not existing or existing.team not in ["A", "B"]:
            return None, None, "Game has already started"

    if existing:
        if not existing.connected:
            existing.connected = True
            existing.socket_id = socket_id
            room.last_active = int(time.time())
            return room, existing.session_token, None
        else:
            return None, None, "Name already taken in this room"
            
    if len(room.players) >= 10:
        return None, None, "Room is full"
        
    token = generate_session_token()
    player = PlayerState(
        socket_id=socket_id,
        session_token=token,
        display_name=display_name,
        team="unassigned"
    )
    room.players.append(player)
    room.last_active = int(time.time())
    return room, token, None

def get_room_by_socket(socket_id: str) -> Optional[RoomState]:
    for room in ROOMS.values():
        for p in room.players:
            if p.socket_id == socket_id and p.connected:
                return room
    return None

def get_player_by_socket(room: RoomState, socket_id: str) -> Optional[PlayerState]:
    for p in room.players:
        if p.socket_id == socket_id:
            return p
    return None

def assign_team(room_id: str, admin_socket_id: str, target_socket_id: str, team: str) -> bool:
    room = ROOMS.get(room_id)
    if not room or room.admin_id != admin_socket_id:
        return False
    if team not in ["A", "B", "unassigned"]:
        return False
        
    target_player = get_player_by_socket(room, target_socket_id)
    if not target_player:
        return False
        
    # Remove from previous team
    if target_player.team in ["A", "B"]:
        try:
            room.teams[target_player.team].players.remove(target_player.display_name)
        except ValueError:
            pass
            
    target_player.team = team
    
    # Add to new team
    if team in ["A", "B"]:
        if target_player.display_name not in room.teams[team].players:
            room.teams[team].players.append(target_player.display_name)
            
    room.last_active = int(time.time())
    return True


def sync_auto_leaders_two_player(room: RoomState) -> bool:
    """
    If exactly two rostered players are split 1v1 (one on A, one on B), each becomes
    their team's leader. Used in lobby and during active game when applicable.
    """
    on_teams = [p for p in room.players if p.team in ("A", "B")]
    if len(on_teams) != 2:
        return False
    a_side = [p for p in on_teams if p.team == "A"]
    b_side = [p for p in on_teams if p.team == "B"]
    if len(a_side) != 1 or len(b_side) != 1:
        return False
    a_tok = a_side[0].session_token
    b_tok = b_side[0].session_token
    changed = False
    if room.teams["A"].leader_id != a_tok:
        room.teams["A"].leader_id = a_tok
        changed = True
    if room.teams["B"].leader_id != b_tok:
        room.teams["B"].leader_id = b_tok
        changed = True
    return changed
