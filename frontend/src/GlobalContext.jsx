import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { useGame } from './GameContext';

const GlobalContext = createContext(null);

export function useGlobal() {
    return useContext(GlobalContext);
}

export function GlobalProvider({ children }) {
    const { authToken, user, refreshProfile } = useAuth();
    const { joinRoom } = useGame();
    const ws = useRef(null);
    const [invites, setInvites] = useState([]);
    
    useEffect(() => {
        if (!authToken) {
            if (ws.current) {
                ws.current.close();
                ws.current = null;
            }
            return;
        }

        let u = import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';
        u = u.replace('http', 'ws');
        const url = `${u}/ws/global?token=${authToken}`;
        
        ws.current = new WebSocket(url);
        
        ws.current.onmessage = (event) => {
            if (event.data === "pong") return;
            try {
                const msg = JSON.parse(event.data);
                if (msg.type === 'game_invite') {
                    setInvites(prev => [...prev, msg]);
                } else if (msg.type === 'friend_request' || msg.type === 'friend_accepted') {
                    // Just alert for now and refresh profile/friends list
                    alert(msg.message);
                    refreshProfile();
                }
            } catch (e) {
                console.error("Global WS parse error:", e);
            }
        };

        const interval = setInterval(() => {
            if (ws.current?.readyState === WebSocket.OPEN) {
                ws.current.send("ping");
            }
        }, 15000);

        return () => {
            clearInterval(interval);
            if (ws.current) {
                ws.current.close();
                ws.current = null;
            }
        };
    }, [authToken, refreshProfile]);

    const dismissInvite = (index) => {
        setInvites(prev => prev.filter((_, i) => i !== index));
    };

    const acceptInvite = (index, roomId) => {
        joinRoom(roomId, user.display_name);
        dismissInvite(index);
    };

    return (
        <GlobalContext.Provider value={{}}>
            {children}
            {/* Global Invite Toast Container */}
            <div style={{ position: 'fixed', bottom: '20px', right: '20px', zIndex: 9999, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {invites.map((inv, idx) => (
                    <div key={idx} style={{ background: 'var(--surface)', border: '1px solid var(--indigo-b)', borderRadius: 'var(--r-sm)', padding: '16px', boxShadow: 'var(--sh)', width: '300px' }}>
                        <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>🎮 Game Invite</p>
                        <p style={{ margin: '8px 0 12px 0', fontSize: '13px', color: 'var(--ink2)' }}><strong>{inv.sender}</strong> invited you to a match.</p>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button className="btn btn-p" style={{ flex: 1, padding: '6px' }} onClick={() => acceptInvite(idx, inv.room_id)}>Join</button>
                            <button className="btn btn-g" style={{ flex: 1, padding: '6px' }} onClick={() => dismissInvite(idx)}>Dismiss</button>
                        </div>
                    </div>
                ))}
            </div>
        </GlobalContext.Provider>
    );
}
