import React, { useState, useEffect } from 'react';
import { useGame, LAST_GAME_KEY } from '../GameContext';

function teamLabel(team) {
    if (team === 'A') return 'Team Alpha';
    if (team === 'B') return 'Team Cipher';
    return 'Not on a team yet';
}

function resolveBaseUrl() {
    let u = import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';
    return u.endsWith('/') ? u.slice(0, -1) : u;
}

export default function Home() {
    const { createRoom, joinRoom, clearLastGame, rejoinFromLastGame, isConnecting } = useGame();
    const [tab, setTab] = useState('create');
    const [createName, setCreateName] = useState('Commander_X');
    const [joinId, setJoinId] = useState('');
    const [joinName, setJoinName] = useState('');
    const [lastGame, setLastGame] = useState(null);
    /** null = no probe yet, 'loading' | 'error' | reconnect JSON */
    const [lastProbe, setLastProbe] = useState(null);

    useEffect(() => {
        let cancelled = false;
        const raw = localStorage.getItem(LAST_GAME_KEY);
        if (!raw) {
            setLastGame(null);
            setLastProbe(null);
            return;
        }
        let o;
        try {
            o = JSON.parse(raw);
        } catch {
            setLastGame(null);
            setLastProbe(null);
            return;
        }
        if (!o?.roomId || !o?.sessionToken) {
            setLastGame(null);
            setLastProbe(null);
            return;
        }
        setLastGame(o);
        setLastProbe('loading');

        const BASE_URL = resolveBaseUrl();
        fetch(`${BASE_URL}/api/room/reconnect`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ room_id: o.roomId, session_token: o.sessionToken }),
        })
            .then((res) => {
                if (cancelled) return null;
                if (!res.ok) throw new Error('gone');
                return res.json();
            })
            .then((data) => {
                if (cancelled || data == null) return;
                setLastProbe(data);
            })
            .catch(() => {
                if (cancelled) return;
                setLastProbe('error');
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const dismissLastGame = () => {
        clearLastGame();
        setLastGame(null);
        setLastProbe(null);
    };

    const gameEnded =
        lastProbe &&
        typeof lastProbe === 'object' &&
        lastProbe.game_status === 'finished' &&
        lastProbe.finished_summary;

    return (
        <div className="scr active">
            <div className="wrap">
              <div className="h-hero">
                <div className="h-logo">NumBattle</div>
                <p className="h-tag">Two teams. One secret number. First to crack it wins.</p>
              </div>

              {lastGame && (
                <div className="card cp" style={{ marginBottom: '20px', background: 'var(--indigo-bg)', borderColor: 'var(--indigo-b)' }}>
                  <p className="sec-title" style={{ marginBottom: '8px' }}>Last played game</p>
                  <p style={{ fontSize: '14px', color: 'var(--ink2)', margin: '0 0 4px' }}>
                    Room <span style={{ fontFamily: 'var(--mono)', letterSpacing: '.08em' }}>{String(lastGame.roomId).toUpperCase()}</span>
                    {' · '}{teamLabel(lastGame.team)}
                  </p>
                  {lastGame.displayName && (
                    <p style={{ fontSize: '12px', color: 'var(--ink3)', margin: '0 0 12px' }}>As {lastGame.displayName}</p>
                  )}

                  {lastProbe === 'loading' && (
                    <>
                      <p style={{ fontSize: '13px', color: 'var(--ink3)', marginBottom: '12px' }}>Checking room…</p>
                      <button type="button" className="btn btn-g btn-full" onClick={dismissLastGame}>
                        Dismiss
                      </button>
                    </>
                  )}

                  {lastProbe === 'error' && (
                    <>
                      <p style={{ fontSize: '13px', color: 'var(--ink2)', marginBottom: '12px', lineHeight: 1.5 }}>
                        This room or session is no longer available.
                      </p>
                      <button type="button" className="btn btn-g btn-full" onClick={dismissLastGame}>
                        Dismiss
                      </button>
                    </>
                  )}

                  {gameEnded && (() => {
                    const s = lastProbe.finished_summary;
                    const winName = s.winner === 'A' ? s.name_a : s.winner === 'B' ? s.name_b : s.winner;
                    return (
                      <>
                        <div
                          style={{
                            marginTop: '8px',
                            marginBottom: '12px',
                            padding: '14px',
                            borderRadius: 'var(--r-sm)',
                            background: 'var(--surface)',
                            border: '1px solid var(--border)',
                            boxShadow: 'var(--sh)',
                          }}
                        >
                          <p style={{ fontSize: '13px', color: 'var(--ink3)', marginBottom: '6px' }}>Game ended</p>
                          <p style={{ fontSize: '17px', fontWeight: 600, color: 'var(--indigo2)', marginBottom: '8px' }}>
                            🏆 {(winName) || `Team ${s.winner}`} wins
                          </p>
                          <p style={{ fontSize: '13px', color: 'var(--ink2)', marginBottom: '12px' }}>
                            Scores: {s.name_a || 'Alpha'} ({s.scores_a}) vs {s.name_b || 'Cipher'} ({s.scores_b})
                          </p>
                          {s.forfeit_reason && (
                            <p style={{ fontSize: '12px', color: 'var(--ink2)', lineHeight: 1.5, marginBottom: '12px' }}>{s.forfeit_reason}</p>
                          )}
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            <div>
                              <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--ink3)', marginBottom: '4px' }}>Alpha secret</div>
                              <div style={{ fontFamily: 'var(--mono)', fontSize: '18px', color: 'var(--indigo2)' }}>{s.secret_a || '—'}</div>
                            </div>
                            <div>
                              <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--ink3)', marginBottom: '4px' }}>Cipher secret</div>
                              <div style={{ fontFamily: 'var(--mono)', fontSize: '18px', color: 'var(--teal)' }}>{s.secret_b || '—'}</div>
                            </div>
                          </div>
                        </div>
                        <button type="button" className="btn btn-g btn-full" onClick={dismissLastGame}>
                          Dismiss
                        </button>
                      </>
                    );
                  })()}

                  {lastProbe && typeof lastProbe === 'object' && lastProbe.game_status !== 'finished' && (
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-p"
                        style={{ flex: '1', minWidth: '120px' }}
                        disabled={isConnecting}
                        onClick={async () => {
                          await rejoinFromLastGame();
                          const still = localStorage.getItem(LAST_GAME_KEY);
                          if (!still) {
                            setLastGame(null);
                            setLastProbe(null);
                          }
                        }}
                      >
                        {isConnecting ? 'Connecting…' : 'Rejoin'}
                      </button>
                      <button type="button" className="btn btn-g" style={{ flex: '1', minWidth: '120px' }} onClick={dismissLastGame}>
                        Dismiss
                      </button>
                    </div>
                  )}

                </div>
              )}

              <div className="h-tabs">
                <button className={`htab ${tab === 'create' ? 'active' : ''}`} onClick={() => setTab('create')}>Create room</button>
                <button className={`htab ${tab === 'join' ? 'active' : ''}`} onClick={() => setTab('join')}>Join room</button>
              </div>

              {tab === 'create' && (
                  <div className="tp active card cp">
                    <div className="fg">
                      <label className="lbl">Your display name</label>
                      <input type="text" value={createName} onChange={e => setCreateName(e.target.value)} />
                    </div>
                    <div className="g8"></div>
                    <button className="btn btn-p btn-full" onClick={() => createRoom(createName)}>Create room</button>
                    <p style={{textAlign:'center', fontSize:'12px', color:'var(--ink3)', marginTop:'8px'}}>You'll become the room admin</p>
                  </div>
              )}

              {tab === 'join' && (
                  <div className="tp active card cp">
                    <div className="fg">
                      <label className="lbl">Room ID</label>
                      <input type="text" placeholder="AB4X7Z" style={{fontFamily:'var(--mono)', letterSpacing:'.12em', textTransform:'uppercase'}} value={joinId} onChange={e => setJoinId(e.target.value)} />
                    </div>
                    <div className="fg">
                      <label className="lbl">Your display name</label>
                      <input type="text" placeholder="Your name" value={joinName} onChange={e => setJoinName(e.target.value)} />
                    </div>
                    <div className="g8"></div>
                    <button className="btn btn-s btn-full" onClick={() => joinRoom(joinId, joinName)}>Join room</button>
                  </div>
              )}

              <div className="g24"></div>
              <p className="sec-title">How to play</p>
              <div className="how-g">
                <div className="htile"><div className="hi">🔢</div><div className="ht">Pick a number</div><div className="hd">4 unique digits, 1–9 only. No zeros.</div></div>
                <div className="htile"><div className="hi">🎯</div><div className="ht">Take turns guessing</div><div className="hd">Each team guesses the other's number.</div></div>
                <div className="htile"><div className="hi">🧩</div><div className="ht">Read the clues</div><div className="hd"><b>N</b> = right digit, wrong spot. <b>P</b> = right digit, right spot.</div></div>
                <div className="htile"><div className="hi">🏆</div><div className="ht">Win with 4P</div><div className="hd">All four digits in the right place.</div></div>
              </div>
            </div>
        </div>
    );
}
