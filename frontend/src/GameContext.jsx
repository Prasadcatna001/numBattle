import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { getLocalItem, setLocalItem, removeLocalItem } from './db';

const GameContext = createContext();

const SESSION_KEY = 'numbattle_session';
/** localStorage key for quick rejoin after intentional leave — also read by Home.jsx */
export const LAST_GAME_KEY = 'numbattle_last_game';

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
    const [isReconnecting, setIsReconnecting] = useState(false);
    
    const ws = useRef(null);
    const pingRef = useRef(null);
    /** Bumps when starting a new WS or tearing down — ignores stale handlers (e.g. React StrictMode double effect). */
    const wsGenRef = useRef(0);

    let BASE_URL = import.meta.env.VITE_BACKEND_URL || "http://127.0.0.1:8000";
    if (BASE_URL.endsWith('/')) {
        BASE_URL = BASE_URL.slice(0, -1);
    }
    const WS_BASE_URL = BASE_URL.replace(/^http/, "ws");

    const saveSession = async (roomId, sessionToken, displayName) => {
        await setLocalItem(SESSION_KEY, JSON.stringify({ roomId, sessionToken, displayName }));
    };

    const clearSession = async () => {
        await removeLocalItem(SESSION_KEY);
    };

    const saveLastGame = async (roomId, sessionToken, displayName, team) => {
        await setLocalItem(LAST_GAME_KEY, JSON.stringify({ roomId, sessionToken, displayName, team }));
    };

    const clearLastGame = async () => {
        await removeLocalItem(LAST_GAME_KEY);
    };

    const connectWebSocket = (room_id, session_token, currentDisplayName) => {
        wsGenRef.current += 1;
        const gen = wsGenRef.current;

        if (ws.current) {
            const prev = ws.current;
            prev.onopen = null;
            prev.onmessage = null;
            prev.onerror = null;
            prev.onclose = null;
            try {
                prev.close();
            } catch {
                /* ignore */
            }
        }
        if (pingRef.current) clearInterval(pingRef.current);
        pingRef.current = null;

        setIsConnecting(true);
        const url = `${WS_BASE_URL}/ws/${room_id}/${session_token}`;
        const sock = new WebSocket(url);
        ws.current = sock;

        sock.onopen = () => {
            if (wsGenRef.current !== gen) return;
            pingRef.current = setInterval(() => {
                if (ws.current !== sock || sock.readyState !== WebSocket.OPEN) return;
                sock.send(JSON.stringify({ type: 'ping', payload: {} }));
            }, 20000);
        };

        sock.onmessage = (event) => {
            if (wsGenRef.current !== gen) return;
            setIsConnecting(false);
            const data = JSON.parse(event.data);
            if (data.type === "state_update") {
                setGameState(data.state);
                const _status = data.state.game.status;
                if (_status === "lobby") {
                    setActiveScreen('lobby');
                } else if (_status === "setup") {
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
                setTimeout(() => setError(null), 5000);
            } else if (data.type === "kicked") {
                setError(data.message || "You have been removed from the room.");
                setTimeout(() => setError(null), 6000);
                saveLastGame(room_id, session_token, currentDisplayName, "unassigned");
                tearDownWebSocket();
                setGameState(null);
                setRoomId(null);
                setSessionToken(null);
                setDisplayName('');
                setChat([]);
                setActiveScreen('home');
                setShowExitConfirm(false);
                clearSession();
            }
        };

        sock.onerror = () => {
            if (wsGenRef.current !== gen) return;
            console.error("WebSocket connection error");
            setError("WebSocket connection failed. Check browser console.");
            setIsConnecting(false);
        };

        sock.onclose = (e) => {
            if (wsGenRef.current !== gen) return;
            console.log("WebSocket Disconnected", e.code, e.reason);
            setIsConnecting(false);
            if (pingRef.current) clearInterval(pingRef.current);
            pingRef.current = null;
        };
    };

    // ─── Auto-reconnect on page load / refresh ───────────────────────────────
    useEffect(() => {
        let cancelled = false;

        async function initReconnect() {
            const stored = await getLocalItem(SESSION_KEY);
            if (!stored) return;

            const { roomId: savedRoomId, sessionToken: savedToken, displayName: savedName } = JSON.parse(stored);
            if (!savedRoomId || !savedToken) return;

            setIsReconnecting(true);

        fetch(`${BASE_URL}/api/room/reconnect`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ room_id: savedRoomId, session_token: savedToken })
        })
            .then((res) => {
                if (cancelled) return null;
                if (!res.ok) throw new Error("Session expired");
                return res.json();
            })
            .then((data) => {
                if (cancelled || data == null) return;
                setRoomId(data.room_id);
                setSessionToken(data.session_token);
                setDisplayName(data.display_name);
                const statusScreenMap = {
                    lobby: 'lobby',
                    setup: 'setup',
                    in_progress: 'game',
                    finished: 'result',
                };
                setActiveScreen(statusScreenMap[data.game_status] || 'lobby');
                connectWebSocket(data.room_id, data.session_token, data.display_name);
                setIsReconnecting(false);
            })
            .catch((err) => {
                if (cancelled) return;
                console.log("Auto-reconnect failed:", err.message);
                clearSession();
                setIsReconnecting(false);
            });
        }
        
        initReconnect();

        return () => {
            cancelled = true;
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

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
            saveSession(data.room_id, data.session_token, name);
            connectWebSocket(data.room_id, data.session_token, name);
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
            saveSession(data.room_id, data.session_token, name);
            connectWebSocket(data.room_id, data.session_token, name);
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

    const tearDownWebSocket = () => {
        wsGenRef.current += 1;
        if (pingRef.current) clearInterval(pingRef.current);
        pingRef.current = null;
        if (ws.current) {
            const s = ws.current;
            s.onopen = null;
            s.onmessage = null;
            s.onerror = null;
            s.onclose = null;
            try {
                s.close();
            } catch {
                /* ignore */
            }
            ws.current = null;
        }
    };

    /** Leave finished game for home without reload — avoids StrictMode double-reconnect and bogus WS errors. */
    const exitToHomeAfterGame = () => {
        let myTeam = null;
        if (gameState?.players) {
            gameState.players.forEach((p) => {
                if (p.socket_id === sessionToken || p.session_token === sessionToken) myTeam = p.team;
            });
        }
        if (roomId && sessionToken) {
            saveLastGame(roomId, sessionToken, displayName, myTeam || null);
        }
        tearDownWebSocket();
        setGameState(null);
        setRoomId(null);
        setSessionToken(null);
        setDisplayName("");
        setChat([]);
        setReactions([]);
        setError(null);
        setActiveScreen('home');
        clearSession();
    };

    const leaveRoom = (currentTeamParam) => {
        let myTeam = typeof currentTeamParam === 'string' ? currentTeamParam : null;
        if (!myTeam && gameState?.players) {
            gameState.players.forEach((p) => {
                if (p.socket_id === sessionToken || p.session_token === sessionToken) myTeam = p.team;
            });
        }
        
        // Save last game BEFORE clearing session so player can rejoin
        if (roomId && sessionToken) {
            saveLastGame(roomId, sessionToken, displayName, myTeam && myTeam !== 'unassigned' ? myTeam : null);
        }
        sendEvent("leave_room", {});
        tearDownWebSocket();
        setGameState(null);
        setRoomId(null);
        setSessionToken(null);
        setDisplayName("");
        setChat([]);
        setActiveScreen('home');
        setShowExitConfirm(false);
        clearSession(); // Clear reconnect cache on intentional leave
    };

    const rejoinFromLastGame = async () => {
        const raw = await getLocalItem(LAST_GAME_KEY);
        if (!raw) {
            setError('No saved last game to rejoin.');
            setTimeout(() => setError(null), 4000);
            return;
        }
        let parsed;
        try {
            parsed = JSON.parse(raw);
        } catch {
            clearLastGame();
            setError('Saved game data was invalid and was cleared.');
            setTimeout(() => setError(null), 4000);
            return;
        }
        const rid = parsed.roomId;
        const tok = parsed.sessionToken;
        if (!rid || !tok) {
            clearLastGame();
            setError('Saved game was incomplete and was cleared.');
            setTimeout(() => setError(null), 4000);
            return;
        }

        setIsConnecting(true);
        try {
            const res = await fetch(`${BASE_URL}/api/room/reconnect`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ room_id: rid, session_token: tok }),
            });
            if (!res.ok) {
                clearLastGame();
                let msg = 'Could not rejoin — room may no longer exist.';
                try {
                    const body = await res.json();
                    if (body.detail) msg = typeof body.detail === 'string' ? body.detail : msg;
                } catch { /* ignore */ }
                setError(msg);
                setIsConnecting(false);
                setTimeout(() => setError(null), 6000);
                return;
            }
            const data = await res.json();
            setRoomId(data.room_id);
            setSessionToken(data.session_token);
            setDisplayName(data.display_name);
            saveSession(data.room_id, data.session_token, data.display_name);
            const statusScreenMap = {
                lobby: 'lobby',
                setup: 'setup',
                in_progress: 'game',
                finished: 'result',
            };
            setActiveScreen(statusScreenMap[data.game_status] || 'lobby');
            connectWebSocket(data.room_id, data.session_token, data.display_name);
        } catch (e) {
            setError('Rejoin failed: ' + e.message);
            setIsConnecting(false);
            setTimeout(() => setError(null), 6000);
        }
    };

    return (
        <GameContext.Provider value={{
            gameState, activeScreen, setActiveScreen, isConnecting, isReconnecting,
            createRoom, joinRoom, sendEvent, leaveRoom, clearLastGame, rejoinFromLastGame, exitToHomeAfterGame,
            roomId, sessionToken, displayName, error, setError,
            chat, setChat, reactions, setReactions,
            showExitConfirm, setShowExitConfirm,
            connectWebSocket, saveSession, setRoomId, setSessionToken, setDisplayName
        }}>
            {children}
        </GameContext.Provider>
    );
}
