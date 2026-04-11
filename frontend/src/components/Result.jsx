import React from 'react';
import { useGame } from '../GameContext';

export default function Result() {
    const { gameState, exitToHomeAfterGame } = useGame();

    if (!gameState || gameState.game.status !== 'finished') return null;

    const winner = gameState.game.winner;
    const aScore = gameState.game.scores["A"];
    const bScore = gameState.game.scores["B"];
    const forfeitReason = gameState.game.forfeit_reason;

    return (
        <div className="scr active">
            <div className="wrap">
              <div className="wh">
                <span className="wi">🏆</span>
                <div className="wt">{(gameState.teams[winner]?.name) || `Team ${winner}`} wins!</div>
                <div className="ws">Scores: Alpha ({aScore}) vs Cipher ({bScore})</div>
                {forfeitReason && (
                  <div className="ws" style={{ marginTop: '12px', fontSize: '14px', color: 'var(--ink2)', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto', lineHeight: 1.5 }}>
                    {forfeitReason}
                  </div>
                )}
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
                <button type="button" className="btn btn-s" onClick={exitToHomeAfterGame}>Back to home</button>
              </div>
            </div>
        </div>
    );
}
