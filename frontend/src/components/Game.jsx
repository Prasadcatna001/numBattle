import React, { useState } from 'react';
import { useGame } from '../GameContext';

export default function Game() {
    const { gameState, sessionToken, sendEvent } = useGame();
    const [guess, setGuess] = useState("");

    if (!gameState) return null;

    let myTeam = null;
    gameState.players.forEach(p => {
        if(p.socket_id === sessionToken) 
            myTeam = p.team;
    });

    const isMyTurn = myTeam && gameState.game.turn === myTeam;
    const isLeader = myTeam && gameState.teams[myTeam]?.leader_id === sessionToken;
    // leader_id is stored as session_token in backend; look up by session_token field
    const leaderPlayer = myTeam ? gameState.players.find(p => p.session_token === gameState.teams[myTeam]?.leader_id) : null;
    const leaderName = leaderPlayer?.display_name || gameState.players.find(p => p.socket_id === gameState.teams[myTeam]?.leader_id)?.display_name || 'Unknown';
    const oppTeam = myTeam === 'A' ? 'B' : 'A';

    const handleKey = (num) => {
        if (!isMyTurn || !isLeader) return;
        if(guess.length < 4 && !guess.includes(num.toString())) {
            setGuess(s => s + num.toString());
        }
    };

    const handleDel = () => {
        if (!isMyTurn || !isLeader) return;
        setGuess(s => s.slice(0, -1));
    };

    const submitGuess = () => {
        if(guess.length === 4 && isMyTurn) {
             sendEvent("make_guess", { guess });
             setGuess("");
        }
    };


    
    const myHistory = gameState.game.history.filter(h => h.team === myTeam);
    const oppHistory = gameState.game.history.filter(h => h.team === oppTeam);

    return (
        <div className="scr active">
            <div className="wrap-wide" style={{maxWidth: '800px', margin: '0 auto'}}>
                
                {/* Header info */}
                <div style={{display: 'flex', gap: '16px', marginBottom: '16px', flexWrap: 'wrap'}}>
                    <div className="card" style={{flex: '1 1 300px'}}>
                        <div className="scard">
                          <div className="ste"><div className="stn">Team {myTeam}</div><div className="sv" style={{color:'var(--indigo)'}}>{gameState.game.scores[myTeam]}</div><div className="ss">{myHistory.length} guesses</div></div>
                          <div className="svs"><div>vs</div><div style={{fontSize:'11px', color:'var(--ink3)', marginTop:'4px'}}>Rd {gameState.game.round}</div></div>
                          <div className="ste"><div className="stn">Team {oppTeam}</div><div className="sv" style={{color:'var(--teal)'}}>{gameState.game.scores[oppTeam]}</div><div className="ss">{oppHistory.length} guesses</div></div>
                        </div>
                    </div>

                    <div style={{flex: '1 1 200px', display: 'flex', gap: '16px'}}>
                        <div className="card cp" style={{flex: 1, textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
                            <div style={{fontSize: '11px', color: 'var(--ink3)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: '4px'}}>Guess Time</div>
                            <div style={{fontSize: '28px', fontWeight: '500', color: 'var(--ink3)', fontFamily: 'var(--mono)'}}>
                                {gameState.config?.timers_enabled === false ? 'Untimed' : `${Math.floor(gameState.game.time_remaining / 60).toString().padStart(2, '0')}:${(gameState.game.time_remaining % 60).toString().padStart(2, '0')}`}
                            </div>
                        </div>
                        <div className="card cp" style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
                            <button className="btn btn-s btn-full" style={{marginBottom: '8px', padding: '16px 0', fontSize: '13px'}} disabled={!isMyTurn || !isLeader || gameState.config?.timers_enabled === false || gameState.game.extensions_used[myTeam] >= gameState.config.extensions_max} onClick={() => sendEvent("extend_time", {})}>
                               {gameState.config?.timers_enabled === false ? "Timer Disabled" : `Extend (+30s) - ${gameState.config?.extensions_max - (gameState.game.extensions_used[myTeam] || 0)} left`}
                            </button>
                            <div style={{display: 'flex', justifyContent: 'center', gap: '8px', padding: '0 8px'}}>
                                <button className="eb" style={{border:'none',background:'transparent',fontSize:'18px',padding:0,height:'auto', opacity: isMyTurn ? 1 : 0.5}} onClick={() => sendEvent('reaction', {emoji:'🔥'})}>🔥</button>
                                <button className="eb" style={{border:'none',background:'transparent',fontSize:'18px',padding:0,height:'auto', opacity: isMyTurn ? 1 : 0.5}} onClick={() => sendEvent('reaction', {emoji:'💀'})}>💀</button>
                                <button className="eb" style={{border:'none',background:'transparent',fontSize:'18px',padding:0,height:'auto', opacity: isMyTurn ? 1 : 0.5}} onClick={() => sendEvent('reaction', {emoji:'🧠'})}>🧠</button>
                                <button className="eb" style={{border:'none',background:'transparent',fontSize:'18px',padding:0,height:'auto', opacity: isMyTurn ? 1 : 0.5}} onClick={() => sendEvent('reaction', {emoji:'🤔'})}>🤔</button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="tbar" style={{marginBottom: '20px'}}>
                    {isMyTurn && <div className="pdot"></div>}
                    <span>{isMyTurn ? "Your turn!" : "Waiting for opponent..."}</span>
                </div>

                {/* Keypad */}
                {isMyTurn && isLeader && (
                    <div className="card cp" style={{marginBottom: '20px', maxWidth: '360px', margin: '0 auto 20px'}}>
                        <div className="drow" style={{margin:'0 0 14px'}}>
                          {[0,1,2,3].map(i => (
                              <div key={i} className={`db ${guess[i] ? 'fi' : (guess.length === i ? 'ac' : '')}`}>
                                  {guess[i] || ''}
                              </div>
                          ))}
                        </div>
                        <div style={{display:'flex', gap:'8px', marginBottom: '16px'}}>
                            {[1,2,3,4,5].map(n => (
                                <button key={n} className="btn btn-g" onClick={() => handleKey(n)} disabled={guess.includes(n.toString())} style={{flex:1}}>{n}</button>
                            ))}
                        </div>
                        <div style={{display:'flex', gap:'8px', marginBottom: '16px'}}>
                            {[6,7,8,9].map(n => (
                                <button key={n} className="btn btn-g" onClick={() => handleKey(n)} disabled={guess.includes(n.toString())} style={{flex:1}}>{n}</button>
                            ))}
                            <button className="btn btn-g" onClick={handleDel} style={{flex:1}}>⌫</button>
                        </div>
                        <div style={{display:'flex', gap:'8px'}}>
                          <button className="btn btn-p" style={{flex:1}} onClick={submitGuess} disabled={guess.length !== 4}>Submit guess</button>
                        </div>
                    </div>
                )}
                {isMyTurn && !isLeader && (
                    <div className="card cp" style={{marginBottom: '20px', maxWidth: '360px', margin: '0 auto 20px', textAlign: 'center', padding: '32px 16px', color: 'var(--ink3)'}}>
                        Team Leader ({leaderName || 'Unknown'}) is formulating a guess...
                    </div>
                )}

                {/* Bottom Boards */}
                <div style={{display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start'}}>
                    
                    <div style={{flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: '16px'}}>
                        <div className="card cp" style={{textAlign: 'center', padding: '16px'}}>
                            <div style={{fontSize: '11px', fontWeight: '600', color: 'var(--ink3)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: '8px'}}>Our Secret Number</div>
                            <div style={{fontFamily: 'var(--mono)', fontSize: '20px', fontWeight: '500', color: 'var(--ink)', letterSpacing: '.15em', border: '1.5px solid var(--border)', borderRadius: 'var(--r-sm)', padding: '6px 12px', display: 'inline-block'}}>{gameState.teams[myTeam]?.secret || '????'}</div>
                        </div>

                        <div className="card" style={{overflow:'hidden', flex: 1}}>
                            <div className="cp" style={{paddingBottom: '8px'}}>
                                <p className="sec-title" style={{marginBottom: 0}}>Their Guesses</p>
                            </div>
                            <div style={{overflowX:'auto'}}>
                                <table className="ht2">
                                  <tbody>
                                    {oppHistory.map((h, idx) => (
                                        <tr key={idx}>
                                            <td style={{color:'var(--ink3)',fontSize:'12px', width: '20px'}}>{idx + 1}.</td>
                                            <td><span className="gm" style={{whiteSpace: 'nowrap'}}>{h.guess.split('').join(' ')}</span></td>
                                            <td><span style={{fontSize:'12px', fontWeight:600, color:'var(--ink2)', whiteSpace: 'nowrap', fontFamily:'var(--mono)'}}>{
                                                h.result
                                            }</span></td>
                                            <td className="pp">+{h.points}</td>
                                        </tr>
                                    ))}
                                    {oppHistory.length === 0 && <tr><td colSpan="4" style={{textAlign: 'center', color: 'var(--ink3)', fontSize: '13px', borderBottom: 'none'}}>No guesses yet</td></tr>}
                                  </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                    
                    <div className="card" style={{flex: '1 1 300px', overflow:'hidden'}}>
                        <div className="cp" style={{paddingBottom: '8px'}}>
                            <p className="sec-title" style={{marginBottom: 0}}>Our Guesses</p>
                        </div>
                        <div style={{overflowX:'auto'}}>
                            <table className="ht2">
                              <tbody>
                                {myHistory.map((h, idx) => (
                                    <tr key={idx}>
                                        <td style={{color:'var(--ink3)',fontSize:'12px', width: '20px'}}>{idx + 1}.</td>
                                        <td><span className="gm" style={{whiteSpace: 'nowrap'}}>{h.guess.split('').join(' ')}</span></td>
                                        <td><span style={{fontSize:'12px', fontWeight:500, color:'var(--ink2)', whiteSpace: 'nowrap'}}>{h.result}</span></td>
                                        <td className="pp">+{h.points}</td>
                                    </tr>
                                ))}
                                {myHistory.length === 0 && <tr><td colSpan="4" style={{textAlign: 'center', color: 'var(--ink3)', fontSize: '13px', borderBottom: 'none'}}>No guesses yet</td></tr>}
                              </tbody>
                            </table>
                        </div>
                    </div>

                </div>

            </div>
        </div>
    );
}
