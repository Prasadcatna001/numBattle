import React from 'react';
import { GameProvider, useGame } from './GameContext';
import Home from './components/Home';
import Lobby from './components/Lobby';
import Setup from './components/Setup';
import Game from './components/Game';
import Result from './components/Result';
import ChatOverlay from './components/ChatOverlay';
import './index.css';

function MainApp() {
    const { activeScreen, setActiveScreen, error, reactions } = useGame();

    return (
        <div>
            {error && <div style={{background: 'var(--red)', color: '#fff', padding: '10px', textAlign: 'center', position: 'fixed', top: 0, width: '100%', zIndex: 9999}}>{error}</div>}
            
            <nav className="snav">
              <div className="nlogo">nb</div>
              <button className={`nbtn ${activeScreen === 'home' ? 'active' : ''}`} onClick={() => setActiveScreen('home')}>Home</button>
              <button className={`nbtn ${activeScreen === 'lobby' ? 'active' : ''}`} onClick={() => setActiveScreen('lobby')}>Lobby</button>
              <button className={`nbtn ${activeScreen === 'setup' ? 'active' : ''}`} onClick={() => setActiveScreen('setup')}>Setup</button>
              <button className={`nbtn ${activeScreen === 'game' ? 'active' : ''}`} onClick={() => setActiveScreen('game')}>Game</button>
              <button className={`nbtn ${activeScreen === 'result' ? 'active' : ''}`} onClick={() => setActiveScreen('result')}>Result</button>
            </nav>

            {activeScreen === 'home' && <Home />}
            {activeScreen === 'lobby' && <Lobby />}
            {activeScreen === 'setup' && <Setup />}
            {activeScreen === 'game' && <Game />}
            {activeScreen === 'result' && <Result />}

            {activeScreen !== 'home' && <ChatOverlay />}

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
