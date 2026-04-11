import React, { createContext, useContext, useState, useRef } from 'react';

const GameContext = createContext();

export function useGame() {
    return useContext(GameContext);
}

export function GameProvider({ children }) {
    const [gameState, setGameState] = useState(null);
    const [roomId, setRoomId] = useState(null);
    const [sessionToken, setSessionToken] = useState(null);
    const [displayName, setDisplayName] = useState("");
    const [chat, setChat] = useState([]);
    const [reactions, setReactions] = useState([]);
    const [error, setError] = useState(null);
    const [activeScreen, setActiveScreen] = useState('home');
    const [isConnecting, setIsConnecting] = useState(false);
    const [showExitConfirm, setShowExitConfirm] = useState(false);
    
    const ws = useRef(null);

    let BASE_URL = import.meta.env.VITE_BACKEND_URL || "http://127.0.0.1:8000";
    if (BASE_URL.endsWith('/')) {
        BASE_URL = BASE_URL.slice(0, -1);
    }
    // Convert http:// to ws:// and https:// to wss://
    const WS_BASE_URL = BASE_URL.replace(/^http/, "ws");

    const connectWebSocket = (room_id, session_token) => {
        if (ws.current) ws.current.close();
        setIsConnecting(true);
        const url = `${WS_BASE_URL}/ws/${room_id}/${session_token}`;
        console.log("Connecting WS to:", url);
        ws.current = new WebSocket(url);
        
        ws.current.onmessage = (event) => {
            setIsConnecting(false);
            const data = JSON.parse(event.data);
            if (data.type === "state_update") {
                setGameState(data.state);
                const _status = data.state.game.status;
                if (_status === "setup") {
                    setActiveScreen('setup');
                } else if (_status === "in_progress") {
                    setActiveScreen('game');
                } else if (_status === "finished") {
                    setActiveScreen('result');
                }
            } else if (data.type === "chat") {
                setChat(prev => [...prev, data]);
            } else if (data.type === "reaction") {
                const rId = Date.now() + Math.random();
                setReactions(prev => [...prev, { ...data, id: rId }]);
                setTimeout(() => {
                    setReactions(current => current.filter(r => r.id !== rId));
                }, 4000);
            } else if (data.type === "error") {
                setError(data.message);
                setTimeout(() => setError(null), 3000);
            }
        };
        
        ws.current.onerror = (e) => {
            console.error("WebSocket Error:", e);
            setError("WebSocket connection failed. Check browser console.");
            setIsConnecting(false);
        };
        
        ws.current.onclose = (e) => {
            console.log("WebSocket Disconnected", e.code, e.reason);
            setIsConnecting(false);
        };
    };

    const createRoom = async (name) => {
        try {
            const res = await fetch(`${BASE_URL}/api/room/create`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({display_name: name})
            });
            const data = await res.json();
            setRoomId(data.room_id);
            setSessionToken(data.session_token);
            setDisplayName(name);
            connectWebSocket(data.room_id, data.session_token);
            setActiveScreen("lobby");
        } catch (e) {
            setError("Failed to create room: " + e.message);
        }
    };

    const joinRoom = async (room_id, name) => {
        try {
            const res = await fetch(`${BASE_URL}/api/room/join`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({room_id, display_name: name})
            });
            if (!res.ok) {
                const data = await res.json();
                setError(data.detail);
                setTimeout(() => setError(null), 3000);
                return;
            }
            const data = await res.json();
            setRoomId(data.room_id);
            setSessionToken(data.session_token);
            setDisplayName(name);
            connectWebSocket(data.room_id, data.session_token);
            setActiveScreen("lobby");
        } catch (e) {
            setError("Failed to join room: " + e.message);
        }
    };
    
    const sendEvent = (type, payload) => {
        if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({type, payload}));
        }
    };

    const leaveRoom = () => {
        // Notify others via backend before disconnecting
        sendEvent("leave_room", {});
        if (ws.current) ws.current.close();
        ws.current = null;
        setGameState(null);
        setRoomId(null);
        setSessionToken(null);
        setDisplayName("");
        setChat([]);
        setActiveScreen('home');
        setShowExitConfirm(false);
    };

    return (
        <GameContext.Provider value={{
            gameState, activeScreen, setActiveScreen, isConnecting,
            createRoom, joinRoom, sendEvent, leaveRoom,
            roomId, sessionToken, displayName, error, setError,
            chat, setChat, reactions, setReactions,
            showExitConfirm, setShowExitConfirm
        }}>
            {children}
        </GameContext.Provider>
    );
}
