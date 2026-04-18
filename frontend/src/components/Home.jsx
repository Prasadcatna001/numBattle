import React, { useState, useEffect } from 'react';
import { useGame, LAST_GAME_KEY } from '../GameContext';
import { useAuth } from '../AuthContext';
import { getLocalItem } from '../db';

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
    const { user, refreshProfile } = useAuth();
    const [tab, setTab] = useState('create');
    const [createName, setCreateName] = useState(user?.display_name || 'Commander_X');
    const [joinId, setJoinId] = useState('');
    const [joinName, setJoinName] = useState(user?.display_name || '');
    const [lastGame, setLastGame] = useState(null);

    useEffect(() => {
        if (refreshProfile) {
            refreshProfile();
        }
    }, []);

    useEffect(() => {
        if (user) {
            setCreateName(user.display_name);
            setJoinName(user.display_name);
        }
    }, [user]);
    /** null = no probe yet, 'loading' | 'error' | reconnect JSON */
    const [lastProbe, setLastProbe] = useState(null);

    useEffect(() => {
        let cancelled = false;
        async function fetchLastGame() {
            const raw = await getLocalItem(LAST_GAME_KEY);
            if (cancelled) return;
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
            try {
                const res = await fetch(`${BASE_URL}/api/room/reconnect`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ room_id: o.roomId, session_token: o.sessionToken }),
                });
                if (cancelled) return;
                if (!res.ok) throw new Error('gone');
                const data = await res.json();
                if (cancelled) return;
                setLastProbe(data);
            } catch (error) {
                if (!cancelled) setLastProbe('error');
            }
        }
        
        fetchLastGame();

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
                          const still = await getLocalItem(LAST_GAME_KEY);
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

              {user && user.stats && (
                  <div className="card cp" style={{ marginBottom: '20px', display: 'flex', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                          <div style={{ fontSize: '13px', color: 'var(--ink3)' }}>Games Played</div>
                          <div style={{ fontSize: '24px', fontWeight: 600, color: 'var(--ink)' }}>{user.stats.played || 0}</div>
                      </div>
                      <div style={{textAlign: 'center'}}>
                          <div style={{ fontSize: '13px', color: 'var(--ink3)' }}>Won</div>
                          <div style={{ fontSize: '24px', fontWeight: 600, color: 'var(--indigo)' }}>{user.stats.won || 0}</div>
                      </div>
                      <div style={{textAlign: 'right'}}>
                          <div style={{ fontSize: '13px', color: 'var(--ink3)' }}>Lost</div>
                          <div style={{ fontSize: '24px', fontWeight: 600, color: 'var(--ink2)' }}>{user.stats.lost || 0}</div>
                      </div>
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
                      <input type="text" value={createName} onChange={e => setCreateName(e.target.value)} disabled={!!user} />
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
                      <input type="text" placeholder="Your name" value={joinName} onChange={e => setJoinName(e.target.value)} disabled={!!user} />
                    </div>
                    <div className="g8"></div>
                    <button className="btn btn-s btn-full" onClick={() => joinRoom(joinId, joinName)}>Join room</button>
                  </div>
              )}

              <div className="g24"></div>
              <p className="sec-title">How to play</p>
              <p style={{ fontSize: '14px', color: 'var(--ink2)', lineHeight: 1.55, marginBottom: '14px' }}>
                Two teams each hide a 4-digit code. On your turn, your team leader enters a guess for the <em>other</em> team&apos;s code. You get a clue, earn points, and the first team to get <strong>4P</strong> (all four digits correct) wins.
              </p>
              <div className="how-g">
                <div className="htile"><div className="hi">🔢</div><div className="ht">Your secret code</div><div className="hd">Exactly 4 digits, using 1–9 only, no repeats, and no zero. Your team keeps it hidden from the other side.</div></div>
                <div className="htile"><div className="hi">🎯</div><div className="ht">Take turns</div><div className="hd">Teams alternate guesses. Only the team leader submits a guess when it&apos;s your team&apos;s turn.</div></div>
                <div className="htile"><div className="hi">🧩</div><div className="ht">Clues after each guess</div><div className="hd">You&apos;ll see two numbers, like <strong>3N 1P</strong>. They tell you how close the guess was—see below.</div></div>
                <div className="htile"><div className="hi">🏆</div><div className="ht">Win the round</div><div className="hd">Guess the opponent&apos;s full code with every digit in the right place—that&apos;s <strong>4P</strong> and an instant win.</div></div>
              </div>

              <div className="g24"></div>
              <p className="sec-title">What N and P mean</p>
              <div className="card cp" style={{ marginTop: '12px' }}>
                <p style={{ fontSize: '14px', color: 'var(--ink2)', lineHeight: 1.6, marginBottom: '14px' }}>
                  After every guess, the clue uses the same pattern: <strong style={{ fontFamily: 'var(--mono)' }}>XN YP</strong>.
                </p>
                <ul style={{ margin: '0 0 14px 18px', padding: 0, fontSize: '14px', color: 'var(--ink2)', lineHeight: 1.65 }}>
                  <li style={{ marginBottom: '10px' }}>
                    <strong style={{ color: 'var(--ink)' }}>P</strong> = <strong>Perfect</strong> — how many digits are the <em>right number</em> in the <em>right position</em>.
                  </li>
                  <li style={{ marginBottom: '0' }}>
                    <strong style={{ color: 'var(--ink)' }}>N</strong> = <strong>Number hits</strong> — how many of your guessed digits appear <em>somewhere</em> in the opponent&apos;s code (whether the position is right or wrong). So <strong>N always includes P</strong>. Digits that are correct but in the wrong slot count in N and also show up in your <strong>N − P</strong> &quot;wrong place&quot; count.
                  </li>
                </ul>
                <div style={{ background: 'var(--indigo-bg)', border: '1px solid var(--indigo-b)', borderRadius: 'var(--r-sm)', padding: '12px 14px', fontSize: '13px', color: 'var(--ink2)', lineHeight: 1.55 }}>
                  <strong style={{ color: 'var(--ink)' }}>Quick example:</strong> If the clue is <strong style={{ fontFamily: 'var(--mono)' }}>2N 1P</strong>, then one digit is fully correct, and exactly one other digit is in the code but not in that slot yet.
                </div>
              </div>

              <div className="g24"></div>
              <p className="sec-title">How points work</p>
              <div className="card cp" style={{ marginTop: '12px' }}>
                <p style={{ fontSize: '14px', color: 'var(--ink2)', lineHeight: 1.6, marginBottom: '12px' }}>
                  Your team&apos;s score goes up with every guess. Bigger breakthroughs earn more points. For most guesses, think: <strong>2 points per perfect digit (P)</strong>, plus <strong>1 point per right digit in the wrong place</strong> (that&apos;s <strong>N − P</strong>).
                </p>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: 'var(--ink2)' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left' }}>
                        <th style={{ padding: '8px 8px 8px 0', fontWeight: 600, color: 'var(--ink)' }}>What happened</th>
                        <th style={{ padding: '8px 0', fontWeight: 600, color: 'var(--ink)', fontFamily: 'var(--mono)', whiteSpace: 'nowrap' }}>Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '10px 8px 10px 0' }}>All four digits correct — you cracked the code</td>
                        <td style={{ padding: '10px 0', fontFamily: 'var(--mono)', fontWeight: 600 }}>13</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '10px 8px 10px 0' }}>Three digits in the right place</td>
                        <td style={{ padding: '10px 0', fontFamily: 'var(--mono)', fontWeight: 600 }}>6</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '10px 8px 10px 0' }}>Two in the right place and one right digit in a wrong place</td>
                        <td style={{ padding: '10px 0', fontFamily: 'var(--mono)', fontWeight: 600 }}>4</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '10px 8px 10px 0' }}>One in the right place and two right digits in wrong places</td>
                        <td style={{ padding: '10px 0', fontFamily: 'var(--mono)', fontWeight: 600 }}>4</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px 8px 10px 0' }}>Any other clue (including smaller hits)</td>
                        <td style={{ padding: '10px 0', fontFamily: 'var(--mono)', fontWeight: 600 }}>2×P + (N − P)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--ink3)', marginTop: '12px', lineHeight: 1.5 }}>
                  During the game, leaders can spend a point to extend the turn timer. The exact values can change if your room uses custom settings.
                </p>
              </div>
            </div>
        </div>
    );
}
