import { useEffect, useRef } from 'react';
import { Engine } from '../game/engine';
import { useGameLoop } from '../hooks/useGameLoop';
import { useKeyboard } from '../hooks/useKeyboard';
import { useGameStore } from '../store/gameStore';

export const GameCanvas = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const inputRef = useKeyboard();
  const gameState = useGameStore((state) => state.gameState);
  const setStats = useGameStore((state) => state.setStats);
  const endGame = useGameStore((state) => state.endGame);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const engine = new Engine(canvas, setStats, endGame);
    engineRef.current = engine;

    const handleResize = () => {
      engine.resize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engineRef.current = null;
    };
  }, [endGame, setStats]);

  useEffect(() => {
    if (gameState === 'playing') {
      engineRef.current?.reset();
    }
  }, [gameState]);

  useGameLoop(engineRef, inputRef, gameState === 'playing');

  return <canvas ref={canvasRef} className="h-full w-full bg-slate-950" aria-label="MAD CAR game canvas" />;
};
