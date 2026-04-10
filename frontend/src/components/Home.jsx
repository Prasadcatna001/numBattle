import React, { useState } from 'react';
import { useGame } from '../GameContext';

export default function Home() {
    const { createRoom, joinRoom } = useGame();
    const [tab, setTab] = useState('create');
    const [createName, setCreateName] = useState('Commander_X');
    const [joinId, setJoinId] = useState('');
    const [joinName, setJoinName] = useState('');

    return (
        <div className="scr active">
            <div className="wrap">
              <div className="h-hero">
                <div className="h-logo">NumBattle</div>
                <p className="h-tag">Two teams. One secret number. First to crack it wins.</p>
              </div>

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
