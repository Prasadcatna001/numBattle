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

    const isMyTurn = gameState.game.turn === myTeam;
    const oppTeam = myTeam === 'A' ? 'B' : 'A';

    const handleKey = (num) => {
        if(guess.length < 4 && !guess.includes(num.toString())) {
            setGuess(s => s + num.toString());
        }
    };

    const handleDel = () => {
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
            <div className="wrap-wide" style={{display: 'flex', gap: '24px', flexWrap: 'wrap'}}>
              <div className="game-l" style={{flex: '1 1 400px', minWidth: 0}}>
                <div className="col">
                  
                  <div className="card">
                    <div className="scard">
                      <div className="ste"><div className="stn">Team {myTeam}</div><div className="sv" style={{color:'var(--indigo)'}}>{gameState.game.scores[myTeam]}</div><div className="ss">{myHistory.length} guesses</div></div>
                      <div className="svs"><div>vs</div><div style={{fontSize:'11px', color:'var(--ink3)', marginTop:'4px'}}>Rd {gameState.game.round}</div></div>
                      <div className="ste"><div className="stn">Team {oppTeam}</div><div className="sv" style={{color:'var(--teal)'}}>{gameState.game.scores[oppTeam]}</div><div className="ss">{oppHistory.length} guesses</div></div>
                    </div>
                  </div>

                  <div className="tbar">
                    {isMyTurn && <div className="pdot"></div>}
                    <span>{isMyTurn ? "Your turn!" : "Waiting for opponent..."}</span>
                  </div>

                  {isMyTurn && (
                      <div className="card cp">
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

                  <div style={{display: 'flex', flexWrap: 'wrap', gap: '16px'}}>
                      <div className="col" style={{flex: '1 1 200px'}}>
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
                                          <td><span className="gm" style={{whiteSpace: 'nowrap'}}>{h.guess.split('').join(' ')}</span></td>
                                          <td><span style={{fontSize:'12px', fontWeight:500, color:'var(--ink2)', whiteSpace: 'nowrap'}}>{h.result}</span></td>
                                          <td className="pp">+{h.points}</td>
                                      </tr>
                                  ))}
                                  {oppHistory.length === 0 && <tr><td colSpan="3" style={{textAlign: 'center', color: 'var(--ink3)', fontSize: '13px', borderBottom: 'none'}}>No guesses yet</td></tr>}
                                </tbody>
                              </table>
                            </div>
                          </div>
                      </div>

                      <div className="col" style={{flex: '1 1 200px'}}>
                          <div className="card" style={{overflow:'hidden', flex: 1}}>
                            <div className="cp" style={{paddingBottom: '8px'}}>
                              <p className="sec-title" style={{marginBottom: 0}}>Our Guesses-</p>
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
              </div>
              
              <div className="game-r" style={{flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px'}}>
                  <div className="card cp" style={{textAlign: 'center'}}>
                    <div style={{fontSize: '11px', color: 'var(--ink3)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: '4px'}}>Guess Time</div>
                    <div style={{fontSize: '28px', fontWeight: '500', color: 'var(--ink)', fontFamily: 'var(--mono)'}}>
                        {Math.floor(gameState.game.time_remaining / 60).toString().padStart(2, '0')}:{(gameState.game.time_remaining % 60).toString().padStart(2, '0')}
                    </div>
                  </div>

                  <div className="card cp" style={{padding: '16px'}}>
                      <p className="sec-title" style={{marginBottom: '12px'}}>Turn Actions</p>
                      <button className="btn btn-s btn-full" style={{marginBottom: '12px'}} onClick={() => sendEvent('extend_time', {})} disabled={!isMyTurn || gameState.game.extensions_used[myTeam] >= 3}>
                         +30s Time (-1 pt)
                      </button>
                      <div className="eg">
                          <button className="eb" onClick={() => sendEvent('reaction', {emoji:'🔥'})}>🔥</button>
                          <button className="eb" onClick={() => sendEvent('reaction', {emoji:'💀'})}>💀</button>
                          <button className="eb" onClick={() => sendEvent('reaction', {emoji:'🧠'})}>🧠</button>
                          <button className="eb" onClick={() => sendEvent('reaction', {emoji:'🤔'})}>🤔</button>
                      </div>
                  </div>


              </div>
            </div>


        </div>
    );
}
