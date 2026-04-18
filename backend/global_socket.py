from fastapi import WebSocket
from typing import Dict
import json
import logging

# Map user email -> WebSocket
GLOBAL_CONNECTIONS: Dict[str, WebSocket] = {}

async def connect_global(email: str, websocket: WebSocket):
    await websocket.accept()
    GLOBAL_CONNECTIONS[email] = websocket
    logging.info(f"User {email} connected to global socket")

async def disconnect_global(email: str):
    if email in GLOBAL_CONNECTIONS:
        del GLOBAL_CONNECTIONS[email]
        logging.info(f"User {email} disconnected from global socket")

async def notify_user(email: str, message: dict):
    if email in GLOBAL_CONNECTIONS:
        ws = GLOBAL_CONNECTIONS[email]
        try:
            await ws.send_json(message)
        except Exception as e:
            logging.error(f"Error notifying global socket for {email}: {e}")
