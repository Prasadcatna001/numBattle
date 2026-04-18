import React from 'react';
import { GameProvider, useGame } from './GameContext';
import Home from './components/Home';
import Lobby from './components/Lobby';
import Setup from './components/Setup';
import Game from './components/Game';
import Result from './components/Result';
import ChatOverlay from './components/ChatOverlay';
import './index.css';

function ExitConfirmModal() {
    const { leaveRoom, setShowExitConfirm, gameState, sessionToken } = useGame();
    let myTeam = null;
    if (gameState) {
        gameState.players.forEach(p => { if (p.socket_id === sessionToken) myTeam = p.team; });
    }
    return (
        <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
            zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
            <div className="card" style={{ padding: '32px', maxWidth: '360px', width: '90%', textAlign: 'center', boxShadow: 'var(--sh2)' }}>
                <div style={{ fontSize: '36px', marginBottom: '12px' }}>🚪</div>
                <h2 style={{ margin: '0 0 8px', fontSize: '18px', color: 'var(--ink)' }}>Exit Game?</h2>
                <p style={{ color: 'var(--ink3)', fontSize: '14px', marginBottom: '24px', lineHeight: 1.5 }}>
                    You will be removed from the room and the other players will be notified. You can rejoin from the Home screen if the game is still running.
                </p>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                    <button className="btn btn-g" style={{ padding: '10px 24px' }} onClick={() => setShowExitConfirm(false)}>
                        Stay
                    </button>
                    <button className="btn" style={{ padding: '10px 24px', background: 'var(--red)', color: '#fff', border: 'none', borderRadius: 'var(--r-sm)', cursor: 'pointer', fontWeight: 600 }} onClick={() => leaveRoom(myTeam)}>
                        Exit
                    </button>
                </div>
            </div>
        </div>
    );
}

function MainApp() {
    const { activeScreen, error, reactions, showExitConfirm, setShowExitConfirm, isReconnecting, gameState } = useGame();

    const inGame = ['setup', 'game'].includes(activeScreen);

    // Show a reconnecting splash while checking for a saved session
    if (isReconnecting) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: '16px' }}>
                <div style={{ fontSize: '48px' }}>🔄</div>
                <p style={{ color: 'var(--ink2)', fontSize: '16px', fontWeight: 500 }}>Reconnecting to your game...</p>
                <p style={{ color: 'var(--ink3)', fontSize: '13px' }}>Hang tight, picking up where you left off.</p>
            </div>
        );
    }

    return (
        <div>
            {error && <div style={{ background: 'var(--red)', color: '#fff', padding: '10px', textAlign: 'center', position: 'fixed', top: 0, width: '100%', zIndex: 9999 }}>{error}</div>}

            {/* Minimal header — just logo + optional exit */}
            <nav className="snav" style={{ justifyContent: 'space-between' }}>
                <div className="nlogo">nb</div>
                {inGame && (
                    <button
                        className="btn btn-g"
                        style={{ fontSize: '13px', padding: '6px 16px', color: 'var(--red)', borderColor: 'var(--red)' }}
                        onClick={() => setShowExitConfirm(true)}
                    >
                        Exit Game
                    </button>
                )}
            </nav>

            {activeScreen === 'home' && <Home />}
            {activeScreen === 'lobby' && <Lobby />}
            {activeScreen === 'setup' && <Setup />}
            {activeScreen === 'game' && <Game />}
            {activeScreen === 'result' && <Result />}

            {activeScreen !== 'home' && gameState?.config?.chat_enabled !== false && <ChatOverlay />}

            {showExitConfirm && <ExitConfirmModal />}

            {reactions && reactions.map(r => (
                <div key={r.id} style={{
                    position: 'fixed',
                    left: `${50 + (Math.random() * 20 - 10)}%`,
                    bottom: '20%',
                    fontSize: '60px',
                    pointerEvents: 'none',
                    animation: 'floatUp 4s ease-out forwards',
                    zIndex: 9999
                }}>
                    {r.emoji}
                </div>
            ))}
            <style>{`
                @keyframes floatUp {
                    0% { transform: translateY(0) scale(0.5); opacity: 0; }
                    10% { transform: translateY(-50px) scale(1.2); opacity: 1; }
                    100% { transform: translateY(-500px) scale(1.5); opacity: 0; }
                }
            `}</style>
        </div>
    );
}

function App() {
    return (
        <GameProvider>
            <MainApp />
        </GameProvider>
    );
}

export default App;
