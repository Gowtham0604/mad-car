import './index.css';

import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { GameCanvas } from './components/GameCanvas';
import { GameOverScreen } from './components/GameOverScreen';
import { HUD } from './components/HUD';
import { StartScreen } from './components/StartScreen';
import { fetchInit } from './lib/api';
import { useGameStore } from './store/gameStore';

export const App = () => {
  const gameState = useGameStore((state) => state.gameState);
  const setSessionMeta = useGameStore((state) => state.setSessionMeta);

  useEffect(() => {
    void fetchInit().then((initData) => {
      if (!initData) {
        return;
      }

      setSessionMeta({
        username: initData.username,
        playerStats: initData.playerStats,
        leaderboard: initData.leaderboard,
        playerRank: initData.playerRank,
      });
    });
  }, [setSessionMeta]);

  return (
    <div className="relative h-screen min-h-[560px] overflow-hidden bg-black">
      <GameCanvas />
      {gameState === 'playing' ? <HUD /> : null}
      {gameState === 'start' ? <StartScreen /> : null}
      {gameState === 'gameOver' ? <GameOverScreen /> : null}
    </div>
  );
};

const root = document.getElementById('root');

if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
