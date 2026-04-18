import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../AuthContext';
import { useGame } from '../GameContext';

export const AVATARS = [
    "👨‍🚀", "👩‍🚀", "🧛", "🧟", "🤖", "👻", "🦄", "🐉"
];

function resolveBaseUrl() {
    let u = import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';
    return u.endsWith('/') ? u.slice(0, -1) : u;
}

export default function Profile({ onClose }) {
    const { user, authToken, refreshProfile } = useAuth();
    const { connectWebSocket, setRoomId, setSessionToken, setDisplayName, setActiveScreen, saveSession } = useGame();
    const [tab, setTab] = useState('profile');

    // ── Profile State ──────────────────────────────
    const [displayName, setLocalDisplayName] = useState(user?.display_name || '');
    const [avatar, setAvatar] = useState(user?.avatar && user.avatar !== 'default' ? user.avatar : AVATARS[0]);
    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState(null);

    // ── Friend Search State ────────────────────────
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const searchTimer = useRef(null);

    // ── Friends State ───────────────────────────────
    const [friendsInfo, setFriendsInfo] = useState({ friends: [], pending_received: [], pending_sent: [] });
    const [invitingId, setInvitingId] = useState(null);

    useEffect(() => {
        if (tab === 'friends') fetchFriends();
    }, [tab]);

    // Live search as user types (debounced 400ms)
    useEffect(() => {
        clearTimeout(searchTimer.current);
        if (!searchQuery.trim()) { setSearchResults([]); return; }
        searchTimer.current = setTimeout(async () => {
            setSearchLoading(true);
            try {
                const res = await fetch(`${resolveBaseUrl()}/api/users/search?q=${encodeURIComponent(searchQuery)}`, {
                    headers: { 'Authorization': `Bearer ${authToken}` }
                });
                if (res.ok) setSearchResults((await res.json()).results);
            } catch(e) {}
            setSearchLoading(false);
        }, 400);
        return () => clearTimeout(searchTimer.current);
    }, [searchQuery]);

    const fetchFriends = async () => {
        const res = await fetch(`${resolveBaseUrl()}/api/friends`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (res.ok) setFriendsInfo(await res.json());
    };

    const handleSaveProfile = async () => {
        setSaving(true);
        setMsg(null);
        try {
            const res = await fetch(`${resolveBaseUrl()}/api/auth/profile`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ display_name: displayName, avatar })
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.detail || "Failed to update profile");
            }
            await refreshProfile();
            setMsg({ text: 'Profile updated!', type: 'success' });
        } catch (e) {
            setMsg({ text: e.message, type: 'error' });
        }
        setSaving(false);
    };

    const sendFriendRequest = async (targetDisplayName) => {
        try {
            const res = await fetch(`${resolveBaseUrl()}/api/friends/request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ display_name: targetDisplayName })
            });
            const data = await res.json();
            if (!res.ok) {
                setMsg({ text: data.detail || 'Failed to send request', type: 'error' });
            } else {
                setMsg({ text: `Request sent to ${targetDisplayName}!`, type: 'success' });
                setSearchQuery('');
                setSearchResults([]);
                fetchFriends();
            }
        } catch(e) {}
    };

    const acceptRequest = async (id) => {
        try {
            const res = await fetch(`${resolveBaseUrl()}/api/friends/accept`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ friend_id: id })
            });
            if (res.ok) fetchFriends();
        } catch(e) {}
    };

    // Create a room on behalf of the inviter and send friend an invite
    const inviteFriendToGame = async (friend) => {
        setInvitingId(friend.id);
        try {
            const res = await fetch(`${resolveBaseUrl()}/api/friends/invite-create-room`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ friend_id: friend.id, room_id: '' })
            });
            if (!res.ok) throw new Error("Failed to create room");
            const data = await res.json();
            // Navigate ourselves into the lobby
            setRoomId(data.room_id);
            setSessionToken(data.session_token);
            setDisplayName(user.display_name);
            saveSession(data.room_id, data.session_token, user.display_name);
            connectWebSocket(data.room_id, data.session_token, user.display_name);
            setActiveScreen('lobby');
            onClose();
        } catch(e) {
            setMsg({ text: 'Could not create game room. Try again.', type: 'error' });
        }
        setInvitingId(null);
    };

    // Check if we already have a pending request with this user
    const alreadyAdded = (id) =>
        friendsInfo.friends.some(f => f.id === id) ||
        friendsInfo.pending_sent.some(f => f.id === id) ||
        friendsInfo.pending_received.some(f => f.id === id);

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--bg)', zIndex: 999, overflowY: 'auto', padding: '20px' }}>
            <div style={{ maxWidth: '600px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h1 style={{ fontSize: '24px', fontWeight: 700, margin: 0 }}>Commander Hub</h1>
                    <button className="btn btn-g" onClick={onClose}>✕ Close</button>
                </div>

                <div className="h-tabs">
                    <button className={`htab ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>Profile</button>
                    <button className={`htab ${tab === 'friends' ? 'active' : ''}`} onClick={() => setTab('friends')}>
                        Friends {friendsInfo.pending_received.length > 0 && <span style={{ background: 'var(--red)', color: '#fff', borderRadius: '99px', padding: '1px 6px', fontSize: '11px', marginLeft: '6px' }}>{friendsInfo.pending_received.length}</span>}
                    </button>
                    <button className={`htab ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>Settings</button>
                </div>

                {/* ── Profile Tab ── */}
                {tab === 'profile' && (
                    <div className="card cp">
                        <h2 style={{ fontSize: '16px', marginBottom: '16px' }}>Customize Identity</h2>
                        {msg && <div style={{ background: msg.type === 'error' ? 'var(--red)' : 'var(--teal)', color: '#fff', padding: '10px', borderRadius: 'var(--r-sm)', marginBottom: '16px' }}>{msg.text}</div>}

                        <div className="fg">
                            <label className="lbl">Choose Avatar</label>
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
                                {AVATARS.map(val => (
                                    <div key={val} onClick={() => setAvatar(val)} style={{
                                        fontSize: '34px', cursor: 'pointer', padding: '8px', borderRadius: '50%',
                                        background: avatar === val ? 'var(--indigo-bg)' : 'transparent',
                                        border: avatar === val ? '2px solid var(--indigo)' : '2px solid transparent',
                                        transition: 'all 0.15s', userSelect: 'none'
                                    }}>
                                        {val}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="fg">
                            <label className="lbl">Display Name</label>
                            <input type="text" value={displayName} onChange={e => setLocalDisplayName(e.target.value)} />
                        </div>

                        <div className="g8"></div>
                        <button className="btn btn-p" onClick={handleSaveProfile} disabled={saving}>
                            {saving ? 'Saving…' : 'Save Profile'}
                        </button>
                    </div>
                )}

                {/* ── Friends Tab ── */}
                {tab === 'friends' && (
                    <div className="card cp" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                        <h2 style={{ fontSize: '16px', margin: 0 }}>Friends Network</h2>

                        {msg && <div style={{ background: msg.type === 'error' ? 'var(--red)' : 'var(--teal)', color: '#fff', padding: '10px', borderRadius: 'var(--r-sm)' }}>{msg.text}</div>}

                        {/* Search box */}
                        <div style={{ background: 'var(--surface)', padding: '16px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
                            <p style={{ fontSize: '13px', color: 'var(--ink3)', marginBottom: '10px', fontWeight: 600, margin: '0 0 10px' }}>FIND COMMANDER</p>
                            <input
                                type="text"
                                placeholder="Search by display name…"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                style={{ width: '100%', boxSizing: 'border-box' }}
                            />

                            {/* Search Results */}
                            {(searchLoading || searchResults.length > 0) && (
                                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    {searchLoading && <p style={{ color: 'var(--ink3)', fontSize: '13px' }}>Searching…</p>}
                                    {!searchLoading && searchResults.length === 0 && searchQuery && (
                                        <p style={{ color: 'var(--ink3)', fontSize: '13px' }}>No commanders found</p>
                                    )}
                                    {searchResults.map(result => (
                                        <div key={result.id} style={{
                                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                            padding: '10px 12px', background: 'var(--bg)', borderRadius: 'var(--r-sm)',
                                            border: '1px solid var(--border)'
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <span style={{ fontSize: '26px' }}>{result.avatar && result.avatar !== 'default' ? result.avatar : '🤖'}</span>
                                                <span style={{ fontWeight: 600 }}>{result.display_name}</span>
                                            </div>
                                            {alreadyAdded(result.id) ? (
                                                <span style={{ fontSize: '12px', color: 'var(--ink3)', padding: '6px 10px' }}>Already added</span>
                                            ) : (
                                                <button className="btn btn-s" style={{ padding: '5px 12px', fontSize: '12px' }}
                                                    onClick={() => sendFriendRequest(result.display_name)}>
                                                    + Add
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Pending received requests */}
                        {friendsInfo.pending_received.length > 0 && (
                            <div>
                                <p style={{ fontSize: '13px', color: 'var(--indigo)', marginBottom: '12px', fontWeight: 600 }}>
                                    PENDING REQUESTS ({friendsInfo.pending_received.length})
                                </p>
                                {friendsInfo.pending_received.map(f => (
                                    <div key={f.id} style={{
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        padding: '12px', background: 'var(--surface)', border: '1px solid var(--indigo-b)',
                                        borderRadius: 'var(--r-sm)', marginBottom: '8px'
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <span style={{ fontSize: '24px' }}>{f.avatar && f.avatar !== 'default' ? f.avatar : '🤖'}</span>
                                            <span style={{ fontWeight: 600 }}>{f.display_name}</span>
                                        </div>
                                        <button className="btn btn-p" style={{ padding: '6px 14px' }} onClick={() => acceptRequest(f.id)}>Accept ✓</button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Friends list */}
                        <div>
                            <p style={{ fontSize: '13px', color: 'var(--ink3)', marginBottom: '12px', fontWeight: 600 }}>
                                MY SQUAD ({friendsInfo.friends.length})
                            </p>
                            {friendsInfo.friends.length === 0 && (
                                <p style={{ color: 'var(--ink3)', fontSize: '14px', textAlign: 'center', padding: '20px 0' }}>Your squad is empty. Find some commanders above!</p>
                            )}
                            {friendsInfo.friends.map(f => (
                                <div key={f.id} style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    padding: '12px 16px', background: 'var(--surface)', border: '1px solid var(--border)',
                                    borderRadius: 'var(--r-sm)', marginBottom: '8px'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{ position: 'relative' }}>
                                            <span style={{ fontSize: '28px' }}>{f.avatar && f.avatar !== 'default' ? f.avatar : '🤖'}</span>
                                            <div style={{
                                                position: 'absolute', bottom: '0px', right: '-4px',
                                                width: '11px', height: '11px', borderRadius: '50%',
                                                background: f.is_online ? '#10b981' : '#64748b',
                                                border: '2px solid var(--surface)'
                                            }}></div>
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '15px' }}>{f.display_name}</div>
                                            <div style={{ fontSize: '12px', color: f.is_online ? '#10b981' : 'var(--ink3)' }}>
                                                {f.is_online ? '● Online' : '○ Offline'}
                                            </div>
                                        </div>
                                    </div>
                                    {f.is_online && (
                                        <button
                                            className="btn btn-p"
                                            style={{ padding: '6px 14px', fontSize: '13px' }}
                                            disabled={invitingId === f.id}
                                            onClick={() => inviteFriendToGame(f)}
                                        >
                                            {invitingId === f.id ? 'Creating…' : '🎮 Invite'}
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ── Settings Tab ── */}
                {tab === 'settings' && (
                    <div className="card cp">
                        <h2 style={{ fontSize: '16px', marginBottom: '16px' }}>Settings</h2>
                        {[
                            { label: 'Sound Effects', value: 'Coming soon' },
                            { label: 'Haptic Feedback', value: 'Coming soon' },
                            { label: 'Dark Mode (Forced)', value: 'Enabled ✓', valueColor: 'var(--teal)' },
                            { label: 'Notifications', value: 'Coming soon' },
                        ].map(s => (
                            <div key={s.label} style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                padding: '16px', background: 'var(--surface)', border: '1px solid var(--border)',
                                borderRadius: 'var(--r-sm)', marginBottom: '10px'
                            }}>
                                <span style={{ fontWeight: 500 }}>{s.label}</span>
                                <span style={{ color: s.valueColor || 'var(--ink3)', fontSize: '13px', fontWeight: s.valueColor ? 600 : 400 }}>{s.value}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
