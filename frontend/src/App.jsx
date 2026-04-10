import React from 'react';
import { GameProvider, useGame } from './GameContext';
import Home from './components/Home';
import Lobby from './components/Lobby';
import Setup from './components/Setup';
import Game from './components/Game';
import Result from './components/Result';
import './index.css';

function MainApp() {
    const { activeScreen, setActiveScreen, error } = useGame();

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
