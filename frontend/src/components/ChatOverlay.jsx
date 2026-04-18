import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../GameContext';

export default function ChatOverlay() {
    const { chat, sendEvent, displayName, gameState, sessionToken } = useGame();
    const [isOpen, setIsOpen] = useState(false);
    const [msg, setMsg] = useState("");
    const [unreadPopupMsg, setUnreadPopupMsg] = useState(null);
    const [hasUnread, setHasUnread] = useState(false);
    const [activeTab, setActiveTab] = useState("team"); // "team" or "global"
    const endRef = useRef(null);
    const lastSeenCount = useRef(0);

    useEffect(() => {
        if(isOpen) {
            if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' });
            lastSeenCount.current = chat.length;
            setHasUnread(false);
            setUnreadPopupMsg(null);
        }
    }, [chat, isOpen, activeTab]);

    useEffect(() => {
        if (chat.length === 0 || chat.length <= lastSeenCount.current || !gameState?.players) return;
        
        const lastMsg = chat[chat.length - 1];
        const teamTabVisible = (() => {
            let t = null;
            gameState.players.forEach((p) => {
                if (p.socket_id === sessionToken) t = p.team;
            });
            if (t !== 'A' && t !== 'B') return false;
            return gameState.players.filter((p) => p.team === t).length >= 2;
        })();
        
        const unreadRelevant =
            lastMsg.channel === 'global' ||
            ((lastMsg.channel || 'team') === 'team' && teamTabVisible);
            
        if (!isOpen && lastMsg.sender !== displayName && unreadRelevant) {
            // Only show the pop-in bubble once per unread batch
            if (!hasUnread) {
                setUnreadPopupMsg(lastMsg);
                const timer = setTimeout(() => setUnreadPopupMsg(null), 4000);
                // Can't easily use clearTimeout due to batch updates, but safe because component unmount/re-renders are rare here.
            }
            setHasUnread(true);
            lastSeenCount.current = chat.length;
        } else {
            // Even if not relevant (e.g. system join/leave on global while we don't care), 
            // or we sent it ourselves, keep lastSeen track updated
            lastSeenCount.current = chat.length;
        }
    }, [chat, isOpen, displayName, gameState, sessionToken, hasUnread]);

    useEffect(() => {
        if (!gameState?.players || !sessionToken) return;
        let myTeam = null;
        gameState.players.forEach((p) => {
            if (p.socket_id === sessionToken) myTeam = p.team;
        });
        const count = myTeam ? gameState.players.filter((p) => p.team === myTeam).length : 0;
        const show = (myTeam === 'A' || myTeam === 'B') && count >= 2;
        if (!show && activeTab === 'team') setActiveTab('global');
    }, [gameState, sessionToken, activeTab]);

    if (!gameState) return null;

    let myTeam = null;
    gameState.players.forEach(p => {
        if(p.socket_id === sessionToken) myTeam = p.team;
    });
    if (!myTeam) return null;

    const countOnTeam = (t) => gameState.players.filter((p) => p.team === t).length;
    // Team chat only when the team has at least two members (1v1 = global only)
    const showTeamChat = (myTeam === 'A' || myTeam === 'B') && countOnTeam(myTeam) >= 2;

    // Unassigned or solo-on-team: global only
    const effectiveTab = myTeam === 'unassigned' || !showTeamChat ? 'global' : activeTab;

    const handleChat = (e) => {
        e.preventDefault();
        if (msg.trim()) {
            sendEvent("chat", { message: msg.trim(), channel: effectiveTab });
            setMsg("");
        }
    };
    
    // Default legacy messages to team channel
    const visibleChat = chat.filter(c => (c.channel || "team") === effectiveTab);

    return (
        <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '12px' }}>
            {isOpen && (
                <div className="card" style={{ width: '320px', height: '420px', display: 'flex', flexDirection: 'column', boxShadow: 'var(--sh2)', borderRadius: '16px', overflow: 'hidden', background: '#fff' }}>
                    <div className="cp" style={{ background: 'var(--indigo)', color: '#fff', padding: '0', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px 4px 16px' }}>
                            <span style={{ fontWeight: 600, fontSize: '15px' }}>Chat</span>
                            <button onClick={() => setIsOpen(false)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '18px', cursor: 'pointer', padding: '0 4px' }}>×</button>
                        </div>
                        <div style={{ display: 'flex', width: '100%', cursor: 'pointer' }}>
                            {showTeamChat && (
                                <div onClick={() => setActiveTab('team')} style={{ flex: 1, textAlign: 'center', padding: '8px 0', fontSize: '13px', fontWeight: effectiveTab === 'team' ? 700 : 500, color: effectiveTab === 'team' ? '#fff' : 'rgba(255,255,255,0.6)', borderBottom: effectiveTab === 'team' ? '2px solid #fff' : '2px solid transparent' }}>TEAM CHAT</div>
                            )}
                            <div onClick={() => setActiveTab('global')} style={{ flex: showTeamChat ? 1 : 'none', width: showTeamChat ? undefined : '100%', textAlign: 'center', padding: '8px 0', fontSize: '13px', fontWeight: effectiveTab === 'global' ? 700 : 500, color: effectiveTab === 'global' ? '#fff' : 'rgba(255,255,255,0.6)', borderBottom: effectiveTab === 'global' ? '2px solid #fff' : '2px solid transparent' }}>GLOBAL CHAT</div>
                        </div>
                    </div>
                    
                    <div style={{ flex: 1, overflowY: 'auto', padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--bg)' }}>
                        {effectiveTab === 'global' && visibleChat.length === 0 && (
                            <div style={{textAlign: 'center', color: 'var(--ink3)', fontSize: '13px', margin: 'auto', padding: '20px', opacity: 0.8}}>
                                <strong>RULES Do's & Don'ts</strong><br/><br/>
                                • DO talk to the opposing team.<br/>
                                • DO NOT share your team's secret number!<br/><br/>
                                Sharing your secret number in any format (e.g., "1234", "one two three four", or acronyms like "OTTF") will result in an immediate forfeiture of the game.
                            </div>
                        )}
                        {visibleChat.map((c, i) => (
                            <div key={i} style={{ 
                                alignSelf: c.sender === displayName ? 'flex-end' : 'flex-start', 
                                background: c.sender === displayName ? 'var(--indigo)' : '#fff', 
                                color: c.sender === displayName ? '#fff' : 'var(--ink)', 
                                padding: '8px 12px', 
                                borderRadius: '14px', 
                                borderBottomRightRadius: c.sender === displayName ? '4px' : '14px', 
                                borderBottomLeftRadius: c.sender === displayName ? '14px' : '4px', 
                                maxWidth: '85%', 
                                fontSize: '14px', 
                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)' 
                            }}>
                                <div style={{ fontSize: '11px', opacity: 0.75, marginBottom: '3px', fontWeight: c.sender === displayName ? 400 : 600 }}>
                                    {c.sender === displayName ? 'You' : c.sender}
                                </div>
                                <div style={{ wordBreak: 'break-word', lineHeight: '1.4' }}>{c.message}</div>
                            </div>
                        ))}
                        <div ref={endRef} />
                    </div>

                    <form onSubmit={handleChat} style={{ display: 'flex', borderTop: '1px solid var(--border)', background: '#fff', padding: '10px' }}>
                        <input type="text" value={msg} onChange={e => setMsg(e.target.value)} placeholder="Type a message..." style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontSize: '14px', padding: '8px' }} />
                        <button type="submit" className="btn btn-p" style={{ padding: '6px 16px', fontSize: '13px', borderRadius: '20px' }} disabled={!msg.trim()}>Send</button>
                    </form>
                </div>
            )}
            
            <div style={{ position: 'relative' }}>
                {!isOpen && unreadPopupMsg && (
                    <div style={{
                        position: 'absolute',
                        right: '100%',
                        bottom: '0',
                        marginRight: '14px',
                        background: '#fff',
                        padding: '10px 14px',
                        borderRadius: '16px',
                        borderBottomRightRadius: '4px',
                        boxShadow: 'var(--sh2)',
                        fontSize: '13px',
                        color: 'var(--ink)',
                        maxWidth: '220px',
                        animation: 'popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
                        pointerEvents: 'none',
                    }}>
                        <div style={{fontSize: '11px', opacity: 0.8, fontWeight: 700, marginBottom: '2px', color: 'var(--indigo)'}}>{unreadPopupMsg.channel === 'global' ? `[GLOBAL] ${unreadPopupMsg.sender}` : unreadPopupMsg.sender}</div>
                        <div style={{whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{unreadPopupMsg.message}</div>
                    </div>
                )}
                <button onClick={() => setIsOpen(!isOpen)} style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'var(--indigo)', color: '#fff', border: 'none', fontSize: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(67,56,202,0.4)', cursor: 'pointer', transition: 'transform 0.2s', zIndex: 1001 }}>
                    💬 {(!isOpen && hasUnread) && <span style={{position:'absolute', top:'-2px', right:'-2px', background:'var(--red)', width:'12px', height:'12px', borderRadius:'50%', border:'2px solid var(--bg)'}}></span>}
                </button>
            </div>
            <style>{`
                @keyframes popIn {
                    0% { opacity: 0; transform: scale(0.8) translate(10px, 10px); }
                    100% { opacity: 1; transform: scale(1) translate(0, 0); }
                }
            `}</style>
        </div>
    );
}
