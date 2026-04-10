import React from 'react';
import { useGame } from '../GameContext';

export default function Result() {
    const { gameState } = useGame();

    if (!gameState || gameState.game.status !== 'finished') return null;

    const winner = gameState.game.winner;
    const aScore = gameState.game.scores["A"];
    const bScore = gameState.game.scores["B"];

    return (
        <div className="scr active">
            <div className="wrap">
              <div className="wh">
                <span className="wi">🏆</span>
                <div className="wt">Team {gameState.teams[winner]?.name || winner} wins!</div>
                <div className="ws">Scores: Alpha ({aScore}) vs Cipher ({bScore})</div>
              </div>

              <div className="rr">
                <div className="rc2">
                    <div className="rl2">Alpha's secret</div>
                    <div className="rn ra">{gameState.teams["A"].secret || '????'}</div>
                </div>
                <div className="rc2">
                    <div className="rl2">Cipher's secret</div>
                    <div className="rn rb">{gameState.teams["B"].secret || '????'}</div>
                </div>
              </div>
              
              <div className="ract">
                <button className="btn btn-s" onClick={() => { window.location.reload(); }}>Back to home</button>
              </div>
            </div>
        </div>
    );
}
