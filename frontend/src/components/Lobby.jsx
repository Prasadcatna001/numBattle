import React from 'react';
import { useGame } from '../GameContext';

export default function Lobby() {
    const { gameState, roomId, sessionToken, sendEvent, leaveRoom, isConnecting } = useGame();

    if (!gameState) {
        if (isConnecting) return <div className="scr active"><div className="wrap"><p style={{textAlign:'center'}}>Connecting to server...</p></div></div>;
        return <div className="scr active"><div className="wrap"><p style={{textAlign:'center'}}>Not connected to any room. Go Home and create/join one.</p></div></div>;
    }

    const isAdmin = gameState.admin_id === sessionToken;
    const teamA = gameState.teams["A"].players;
    const teamB = gameState.teams["B"].players;
    
    let myTeam = null;
    gameState.players.forEach(p => {
        if(p.socket_id === sessionToken) 
            myTeam = p.team;
    });
    
    const assignTeam = (sockId, team) => {
        sendEvent("assign_team", {session_token: sockId, team});
    };

    const assignLeader = (sockId, team) => {
        sendEvent("assign_leader", {session_token: sockId, team});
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
                                {p.socket_id !== gameState.teams["A"].leader_id && (isAdmin || myTeam === "A") && (
                                    <button className="btn btn-g" style={{fontSize:'10px',padding:'3px 6px'}} onClick={() => assignLeader(p.socket_id, "A")}>Make Leader</button>
                                )}
                              </div>
                              {isAdmin && <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "B")}>Move to B</button>}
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
                                {p.socket_id !== gameState.teams["B"].leader_id && (isAdmin || myTeam === "B") && (
                                    <button className="btn btn-g" style={{fontSize:'10px',padding:'3px 6px'}} onClick={() => assignLeader(p.socket_id, "B")}>Make Leader</button>
                                )}
                              </div>
                              {isAdmin && <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "A")}>Move to A</button>}
                          </div>
                      ))}
                    </div>
                    
                    {(gameState.players.filter(p => p.team === "unassigned").length > 0) && (
                        <div className="card" style={{gridColumn:'span 2'}}>
                            <div className="cp" style={{paddingBottom:0}}><p className="sec-title">Unassigned Players</p></div>
                            <div className="g8"></div>
                             {gameState.players.filter(p => p.team === "unassigned").map(p => (
                                  <div className="prow" key={p.socket_id}>
                                      <div className="av av-none">{p.display_name.substring(0,2)}</div>
                                      <div className="pname" style={{flex:1}}>{p.display_name}</div>
                                      {isAdmin && (
                                          <div className="fc">
                                            <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "A")}>Team A</button>
                                            <button className="btn btn-g" style={{fontSize:'11px',padding:'5px 10px'}} onClick={() => assignTeam(p.socket_id, "B")}>Team B</button>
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
                      <div className="cfrow"><span className="cfl">Discussion time</span><select className="sel-sm" style={{width:'80px'}} disabled={!isAdmin}><option>90s</option></select></div>
                      <div className="cfrow"><span className="cfl">Guess time</span><select className="sel-sm" style={{width:'80px'}} disabled={!isAdmin}><option>45s</option></select></div>
                    </div>
                    {isAdmin && <button className="btn btn-p btn-full" style={{padding:'14px'}} onClick={startGame} disabled={!gameState.teams["A"].leader_id || !gameState.teams["B"].leader_id}>Start setup phase</button>}
                    <button
                        className="btn btn-full"
                        style={{ padding: '12px', marginTop: '8px', color: 'var(--red)', border: '1px solid var(--red)', background: 'transparent', cursor: 'pointer', borderRadius: 'var(--r-sm)', fontWeight: 600, fontSize: '14px' }}
                        onClick={leaveRoom}
                    >
                        🚪 Leave this room
                    </button>
                  </div>
              </div>
            </div>
        </div>
    );
}
