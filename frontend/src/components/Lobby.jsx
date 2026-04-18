import React, { useState, useEffect } from 'react';
import { useGame } from '../GameContext';
import { useAuth } from '../AuthContext';

function resolveBaseUrl() {
    let u = import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';
    return u.endsWith('/') ? u.slice(0, -1) : u;
}

export default function Lobby() {
    const { gameState, roomId, sessionToken, sendEvent, leaveRoom, isConnecting } = useGame();
    const { user, authToken } = useAuth();
    const [friends, setFriends] = useState([]);
    const [inviting, setInviting] = useState(null);
    const [invitedSet, setInvitedSet] = useState(new Set());

    useEffect(() => {
        if (!authToken) return;
        fetch(`${resolveBaseUrl()}/api/friends`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        })
        .then(r => r.ok ? r.json() : null)
        .then(data => { if (data) setFriends(data.friends || []); })
        .catch(() => {});
    }, [authToken]);

    const inviteFriend = async (friend) => {
        setInviting(friend.id);
        try {
            await fetch(`${resolveBaseUrl()}/api/friends/invite`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ friend_id: friend.id, room_id: roomId })
            });
            setInvitedSet(prev => new Set([...prev, friend.id]));
        } catch(e) {}
        setInviting(null);
    };

    if (!gameState) {
        if (isConnecting) return <div className="scr active"><div className="wrap"><p style={{textAlign:'center'}}>Connecting to server...</p></div></div>;
        return <div className="scr active"><div className="wrap"><p style={{textAlign:'center'}}>Not connected to any room. Go Home and create/join one.</p></div></div>;
    }

    const isAdmin = gameState.admin_id === sessionToken;
    const teamA = gameState.teams["A"].players;
    const teamB = gameState.teams["B"].players;
    const rostered = gameState.players.filter((p) => p.team === 'A' || p.team === 'B');
    const isTwoPlayer1v1 =
        rostered.length === 2 &&
        rostered.filter((p) => p.team === 'A').length === 1 &&
        rostered.filter((p) => p.team === 'B').length === 1;
    
    let myTeam = null;
    gameState.players.forEach(p => {
        if(p.socket_id === sessionToken) 
            myTeam = p.team;
    });
    
    const joinTeam = (team) => {
        sendEvent("join_team", { team });
    };

    const assignTeam = (sockId, team) => {
        sendEvent("assign_team", {session_token: sockId, team});
    };

    const assignLeader = (sockId, team) => {
        sendEvent("assign_leader", {session_token: sockId, team});
    };

    const removePlayer = (sockId) => {
        sendEvent("remove_player", {target_session_token: sockId});
    };

    const startGame = () => {
        sendEvent("start_setup", {});
    };

    const copyRoomId = () => {
        navigator.clipboard.writeText(roomId);
    };

    return (
        <div className="scr active">
            <div className="wrap-wide">
              <div className="lobby-l">

                  {/* ── Self-join team picker ─────────────────────────── */}
                  {myTeam === 'unassigned' && (
                      <div className="card" style={{ background: 'linear-gradient(135deg, #f0f0ff 0%, #e8e8ff 100%)', marginBottom: '16px', padding: '20px', textAlign: 'center' }}>
                          <p style={{ fontWeight: 600, fontSize: '15px', color: 'var(--ink)', marginBottom: '6px' }}>Choose your team to get started</p>
                          <p style={{ fontSize: '13px', color: 'var(--ink3)', marginBottom: '16px' }}>Pick a side — you can be reassigned by the Admin at any time.</p>
                          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                              <button className="btn" onClick={() => joinTeam('A')} style={{ padding: '10px 28px', fontWeight: 700, fontSize: '14px', background: 'var(--indigo)', color: '#fff', border: 'none', borderRadius: 'var(--r-sm)', cursor: 'pointer' }}>Join Team Alpha (A)</button>
                              <button className="btn" onClick={() => joinTeam('B')} style={{ padding: '10px 28px', fontWeight: 700, fontSize: '14px', background: '#059669', color: '#fff', border: 'none', borderRadius: 'var(--r-sm)', cursor: 'pointer' }}>Join Team Cipher (B)</button>
                          </div>
                      </div>
                  )}
                  {myTeam !== 'unassigned' && myTeam !== null && (
                      <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '13px', color: 'var(--ink3)' }}>You are on <strong style={{ color: 'var(--ink)' }}>Team {myTeam === 'A' ? 'Alpha (A)' : 'Cipher (B)'}</strong></span>
                          <button className="btn btn-g" style={{ fontSize: '11px', padding: '3px 10px' }} onClick={() => joinTeam(myTeam === 'A' ? 'B' : 'A')}>Switch team</button>
                      </div>
                  )}

                  <div className="lobby-teams">
                    <div className="card">
                      <div className="cp" style={{paddingBottom:0}}>
                        <div className="fb">
                          <div className="fc"><span style={{fontSize:'15px', fontWeight:600}}>Team Alpha</span><span className="badge ba">A</span></div>
                          <span style={{fontSize:'13px', color:'var(--ink3)'}}>{teamA.length} players</span>
                        </div>
                      </div>
                      <div className="g8"></div>
                      {gameState.players.filter(p => p.team === "A").map(p => (
                          <div key={p.socket_id} className="prow">
                              <div className="av av-a">{p.display_name.substring(0,2)}</div>
                              <div style={{flex:1, display: 'flex', alignItems: 'center', gap: '6px'}}>
                                <div className="pname">{p.display_name}</div>
                                {p.socket_id === gameState.admin_id && <span className="badge bam" style={{fontSize:'10px'}}>Admin</span>}
                                {p.socket_id === gameState.teams["A"].leader_id && <span title="Team Leader">👑</span>}
                                {p.socket_id !== gameState.teams["A"].leader_id && !isTwoPlayer1v1 && (isAdmin || myTeam === "A") && (
                                    <button className="btn btn-g" style={{fontSize:'10px',padding:'3px 6px'}} onClick={() => assignLeader(p.socket_id, "A")}>Make Leader</button>
                                )}
                              </div>
                              {isAdmin && (
                                  <div style={{display:'flex',gap:'6px'}}>
                                    <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "B")}>Move to B</button>
                                    {p.socket_id !== sessionToken && <button className="btn" style={{fontSize:'11px',padding:'5px 10px',background:'var(--red)',color:'#fff',border:'none',borderRadius:'var(--r-sm)',cursor:'pointer'}} onClick={() => removePlayer(p.socket_id)}>Remove</button>}
                                  </div>
                              )}
                          </div>
                      ))}
                    </div>

                    <div className="card">
                      <div className="cp" style={{paddingBottom:0}}>
                        <div className="fb">
                          <div className="fc"><span style={{fontSize:'15px', fontWeight:600}}>Team Cipher</span><span className="badge bb">B</span></div>
                          <span style={{fontSize:'13px', color:'var(--ink3)'}}>{teamB.length} players</span>
                        </div>
                      </div>
                      <div className="g8"></div>
                      {gameState.players.filter(p => p.team === "B").map(p => (
                          <div key={p.socket_id} className="prow">
                              <div className="av av-b">{p.display_name.substring(0,2)}</div>
                              <div style={{flex:1, display: 'flex', alignItems: 'center', gap: '6px'}}>
                                <div className="pname">{p.display_name}</div>
                                {p.socket_id === gameState.admin_id && <span className="badge bam" style={{fontSize:'10px'}}>Admin</span>}
                                {p.socket_id === gameState.teams["B"].leader_id && <span title="Team Leader">👑</span>}
                                {p.socket_id !== gameState.teams["B"].leader_id && !isTwoPlayer1v1 && (isAdmin || myTeam === "B") && (
                                    <button className="btn btn-g" style={{fontSize:'10px',padding:'3px 6px'}} onClick={() => assignLeader(p.socket_id, "B")}>Make Leader</button>
                                )}
                              </div>
                              {isAdmin && (
                                  <div style={{display:'flex',gap:'6px'}}>
                                    <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "A")}>Move to A</button>
                                    {p.socket_id !== sessionToken && <button className="btn" style={{fontSize:'11px',padding:'5px 10px',background:'var(--red)',color:'#fff',border:'none',borderRadius:'var(--r-sm)',cursor:'pointer'}} onClick={() => removePlayer(p.socket_id)}>Remove</button>}
                                  </div>
                              )}
                          </div>
                      ))}
                    </div>
                    
                    {(gameState.players.filter(p => p.team === "unassigned" && p.connected).length > 0) && (
                        <div className="card" style={{gridColumn:'span 2'}}>
                            <div className="cp" style={{paddingBottom:0}}><p className="sec-title">Unassigned Players</p></div>
                            <div className="g8"></div>
                             {gameState.players.filter(p => p.team === "unassigned" && p.connected).map(p => (
                                  <div className="prow" key={p.socket_id}>
                                      <div className="av av-none">{p.display_name.substring(0,2)}</div>
                                      <div className="pname" style={{flex:1}}>{p.display_name}</div>
                                      {isAdmin && (
                                          <div className="fc" style={{gap:'6px'}}>
                                            <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "A")}>Team A</button>
                                            <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "B")}>Team B</button>
                                            {p.socket_id !== sessionToken && <button className="btn" style={{fontSize:'11px',padding:'5px 10px',background:'var(--red)',color:'#fff',border:'none',borderRadius:'var(--r-sm)',cursor:'pointer'}} onClick={() => removePlayer(p.socket_id)}>Remove</button>}
                                          </div>
                                      )}
                                  </div>
                              ))}
                        </div>
                    )}
                  </div>

                  <div className="col">
                    <div className="rchip">
                      <div><div className="rc-l">Room ID</div><div className="rc-v">{roomId}</div></div>
                      <button className="btn btn-g" style={{fontSize:'12px'}} onClick={copyRoomId}>Copy</button>
                    </div>
                    <div className="card cp">
                      <p className="sec-title">Game settings</p>

                      {/* ── Timers toggle ──────────────────────────────── */}
                      <div className="cfrow" style={{marginBottom: '8px'}}>
                          <span className="cfl">Timers</span>
                          <div style={{display:'inline-flex', background:'rgba(255,255,255,0.05)', borderRadius:'20px', padding:'2px', border:'1px solid var(--border)'}}>
                              <button 
                                  className="btn" 
                                  style={{padding:'4px 12px', fontSize:'12px', borderRadius:'18px', border:'none', background: gameState.config?.timers_enabled !== false ? 'var(--indigo)' : 'transparent', color: gameState.config?.timers_enabled !== false ? '#fff' : 'var(--ink3)'}}
                                  onClick={() => isAdmin && sendEvent("update_config", { timers_enabled: true })}
                                  disabled={!isAdmin}
                              >On</button>
                              <button 
                                  className="btn" 
                                  style={{padding:'4px 12px', fontSize:'12px', borderRadius:'18px', border:'none', background: gameState.config?.timers_enabled === false ? 'var(--red)' : 'transparent', color: gameState.config?.timers_enabled === false ? '#fff' : 'var(--ink3)'}}
                                  onClick={() => isAdmin && sendEvent("update_config", { timers_enabled: false })}
                                  disabled={!isAdmin}
                              >Off</button>
                          </div>
                      </div>

                      {/* ── Discussion time ─────────────────────────────── */}
                      <div className="cfrow" style={{marginBottom: '8px'}}>
                          <span className="cfl" style={{opacity: gameState.config?.timers_enabled === false ? 0.5 : 1}}>Discussion time</span>
                          <select 
                              className="sel-sm" 
                              style={{width:'80px', opacity: gameState.config?.timers_enabled === false ? 0.5 : 1}} 
                              disabled={!isAdmin || gameState.config?.timers_enabled === false}
                              value={gameState.config?.discussion_time || 90}
                              onChange={(e) => sendEvent("update_config", { discussion_time: parseInt(e.target.value) })}
                          >
                              <option value="30">30s</option>
                              <option value="60">60s</option>
                              <option value="90">90s</option>
                              <option value="120">120s</option>
                          </select>
                      </div>

                      {/* ── Guess time ──────────────────────────────────── */}
                      <div className="cfrow" style={{marginBottom: '8px'}}>
                          <span className="cfl" style={{opacity: gameState.config?.timers_enabled === false ? 0.5 : 1}}>Guess time</span>
                          <select 
                              className="sel-sm" 
                              style={{width:'80px', opacity: gameState.config?.timers_enabled === false ? 0.5 : 1}} 
                              disabled={!isAdmin || gameState.config?.timers_enabled === false}
                              value={gameState.config?.guess_time || 45}
                              onChange={(e) => sendEvent("update_config", { guess_time: parseInt(e.target.value) })}
                          >
                              <option value="15">15s</option>
                              <option value="30">30s</option>
                              <option value="45">45s</option>
                              <option value="60">60s</option>
                          </select>
                      </div>

                      {/* ── Divider ─────────────────────────────────────── */}
                      <div style={{borderTop: '1px solid var(--border)', margin: '4px 0 10px'}} />

                      {/* ── Chat toggle ─────────────────────────────────── */}
                      <div className="cfrow">
                          <div>
                              <span className="cfl">In-game chat</span>
                              {gameState.config?.chat_enabled === false && (
                                  <div style={{fontSize:'11px', color:'var(--red)', marginTop:'2px'}}>Chat is disabled — overlay won't appear</div>
                              )}
                          </div>
                          <div style={{display:'inline-flex', background:'rgba(255,255,255,0.05)', borderRadius:'20px', padding:'2px', border:'1px solid var(--border)'}}>
                              <button
                                  className="btn"
                                  style={{padding:'4px 12px', fontSize:'12px', borderRadius:'18px', border:'none',
                                      background: gameState.config?.chat_enabled !== false ? 'var(--indigo)' : 'transparent',
                                      color: gameState.config?.chat_enabled !== false ? '#fff' : 'var(--ink3)',
                                      cursor: isAdmin ? 'pointer' : 'default'}}
                                  onClick={() => isAdmin && sendEvent("update_config", { chat_enabled: true })}
                                  disabled={!isAdmin}
                              >On</button>
                              <button
                                  className="btn"
                                  style={{padding:'4px 12px', fontSize:'12px', borderRadius:'18px', border:'none',
                                      background: gameState.config?.chat_enabled === false ? 'var(--red)' : 'transparent',
                                      color: gameState.config?.chat_enabled === false ? '#fff' : 'var(--ink3)',
                                      cursor: isAdmin ? 'pointer' : 'default'}}
                                  onClick={() => isAdmin && sendEvent("update_config", { chat_enabled: false })}
                                  disabled={!isAdmin}
                              >Off</button>
                          </div>
                      </div>
                    </div>
                    {isAdmin && <button className="btn btn-p btn-full" style={{padding:'14px'}} onClick={startGame} disabled={!gameState.teams["A"].leader_id || !gameState.teams["B"].leader_id}>Start setup phase</button>}
                    <button
                        className="btn btn-full"
                        style={{ padding: '12px', marginTop: '8px', color: 'var(--red)', border: '1px solid var(--red)', background: 'transparent', cursor: 'pointer', borderRadius: 'var(--r-sm)', fontWeight: 600, fontSize: '14px' }}
                        onClick={() => leaveRoom(myTeam)}
                    >
                        🚪 Leave this room
                    </button>
                    {/* ── My Squad ─────────────────────────────────────── */}
                    {user && friends.length > 0 && (
                        <div className="card cp" style={{ marginTop: '12px' }}>
                            <p className="sec-title" style={{ marginBottom: '12px' }}>My Squad</p>
                            {friends.map(f => (
                                <div key={f.id} style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    padding: '8px 0', borderBottom: '1px solid var(--border)'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <div style={{ position: 'relative', lineHeight: 1 }}>
                                            <span style={{ fontSize: '22px' }}>{f.avatar && f.avatar !== 'default' ? f.avatar : '🤖'}</span>
                                            <div style={{
                                                position: 'absolute', bottom: '-1px', right: '-4px',
                                                width: '9px', height: '9px', borderRadius: '50%',
                                                background: f.is_online ? '#10b981' : '#64748b',
                                                border: '2px solid var(--surface)'
                                            }} />
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '13px' }}>{f.display_name}</div>
                                            <div style={{ fontSize: '11px', color: f.is_online ? '#10b981' : 'var(--ink3)' }}>
                                                {f.is_online ? '● Online' : '○ Offline'}
                                            </div>
                                        </div>
                                    </div>
                                    {(() => {
                                        const isInRoom = gameState.players.some(
                                            p => p.display_name === f.display_name && p.connected
                                        );
                                        if (isInRoom) {
                                            return <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600 }}>In Room ✓</span>;
                                        }
                                        if (!f.is_online) return null;
                                        if (invitedSet.has(f.id)) {
                                            return <span style={{ fontSize: '11px', color: 'var(--teal)', fontWeight: 600 }}>Invited ✓</span>;
                                        }
                                        return (
                                            <button
                                                className="btn btn-s"
                                                style={{ padding: '4px 10px', fontSize: '12px' }}
                                                disabled={inviting === f.id}
                                                onClick={() => inviteFriend(f)}
                                            >
                                                {inviting === f.id ? '…' : '🎮 Invite'}
                                            </button>
                                        );
                                    })()}
                                </div>
                            ))}
                        </div>
                    )}

                  </div>
              </div>
            </div>
        </div>
    );
}
