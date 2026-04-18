import React, { useState } from 'react';
import { useGame } from '../GameContext';

export default function Setup() {
    const { gameState, sessionToken, sendEvent } = useGame();
    const [secret, setSecret] = useState("");

    if (!gameState) return null;

    let myTeam = null;
    gameState.players.forEach(p => {
        if(p.socket_id === sessionToken) 
            myTeam = p.team;
    });

    const isLocked = myTeam && gameState.teams[myTeam]?.secret != null;
    const oppTeam = myTeam === 'A' ? 'B' : 'A';
    const oppLocked = oppTeam && gameState.teams[oppTeam]?.secret != null;
    const isLeader = myTeam && gameState.teams[myTeam]?.leader_id === sessionToken;

    const handleKey = (num) => {
        if(isLocked || !isLeader) return;
        if(secret.length < 4 && !secret.includes(num.toString())) {
            setSecret(s => s + num.toString());
        }
    };

    const handleDel = () => {
        if(isLocked) return;
        setSecret(s => s.slice(0, -1));
    };

    const lockIn = () => {
        if(secret.length === 4) {
             sendEvent("submit_secret", { secret });
        }
    };

    return (
        <div className="scr active">
            <div className="wrap">
              <div className="card cp" style={{marginBottom: '16px', textAlign: 'center'}}>
                <div style={{fontSize: '11px', color: 'var(--ink3)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: '4px'}}>Setup Time</div>
                <div style={{fontSize: '28px', fontWeight: '500', color: 'var(--ink3)', fontFamily: 'var(--mono)'}}>
                    {gameState.config?.timers_enabled === false ? 'Untimed' : `${Math.floor(gameState.game.time_remaining / 60).toString().padStart(2, '0')}:${(gameState.game.time_remaining % 60).toString().padStart(2, '0')}`}
                </div>
              </div>

              <div className="card cp">
                <p className="sec-title" style={{textAlign:'center'}}>Your team's secret number</p>
                <div className="drow">
                  {[0,1,2,3].map(i => (
                      <div key={i} className={`db ${(isLocked ? gameState.teams[myTeam].secret : secret)[i] ? 'fi' : ((isLocked ? gameState.teams[myTeam].secret : secret).length === i && !isLocked ? 'ac' : '')}`}>
                          {(isLocked ? gameState.teams[myTeam].secret : secret)[i] || ''}
                      </div>
                  ))}
                </div>
                {!isLeader && !isLocked && (
                    <div style={{textAlign: 'center', color: 'var(--ink3)', padding: '20px 0'}}>
                        Waiting for Team Leader to lock in number...
                    </div>
                )}
                {isLeader && !isLocked && (
                    <div style={{display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'8px', marginBottom:'16px'}}>
                        {[1,2,3,4,5,6,7,8,9].map(n => (
                            <button key={n} className="btn btn-g" onClick={() => handleKey(n)} disabled={secret.includes(n.toString())}>{n}</button>
                        ))}
                        <div />
                        <button className="btn btn-g" onClick={handleDel}>⌫</button>
                    </div>
                )}
                <div className="rl">
                  <div className="ri"><span>{secret.length === 4 ? '✅' : '◻'}</span><span>Exactly 4 digits</span></div>
                  <div className="ri"><span>✅</span><span>Digits 1–9 only (no zero)</span></div>
                </div>
                <button className="btn btn-p btn-full" onClick={lockIn} disabled={secret.length !== 4 || isLocked || !isLeader}>
                    {isLocked ? "Locked In!" : "Lock in number"}
                </button>
              </div>

              <div className="g16"></div>

              <div className="card cp">
                <p className="sec-title">Submission status</p>
                <div className="strow">
                  <div className="fc"><span className={`badge ${myTeam === 'A' ? 'ba' : 'bb'}`}>{myTeam}</span><span style={{fontSize:'14px'}}>Your Team</span></div>
                  {isLocked ? <span style={{fontSize:'13px', color:'var(--green)', fontWeight:500}}>✓ Locked in</span> : <span style={{fontSize:'13px', color:'var(--amber)', fontWeight:500}}>In progress…</span>}
                </div>
                <div className="strow">
                  <div className="fc"><span className={`badge ${oppTeam === 'A' ? 'ba' : 'bb'}`}>{oppTeam}</span><span style={{fontSize:'14px'}}>Opponent</span></div>
                  {oppLocked ? <span style={{fontSize:'13px', color:'var(--green)', fontWeight:500}}>✓ Locked in</span> : <span style={{fontSize:'13px', color:'var(--amber)', fontWeight:500}}>Waiting…</span>}
                </div>
              </div>
            </div>
        </div>
    );
}
