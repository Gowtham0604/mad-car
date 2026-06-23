import { useEffect, useRef, type MutableRefObject } from 'react';
import type { Engine } from '../game/engine';
import type { InputState } from '../game/player';

export const useGameLoop = (
  engineRef: MutableRefObject<Engine | null>,
  inputRef: MutableRefObject<InputState>,
  running: boolean
) => {
  const frameRef = useRef(0);
  const lastTimeRef = useRef(0);

  useEffect(() => {
    if (!running) {
      return undefined;
    }

    const tick = (time: number) => {
      const lastTime = lastTimeRef.current || time;
      const dt = Math.min((time - lastTime) / 1000, 0.033);
      lastTimeRef.current = time;
      engineRef.current?.step(dt, inputRef.current);
      frameRef.current = window.requestAnimationFrame(tick);
    };

    frameRef.current = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameRef.current);
      lastTimeRef.current = 0;
    };
  }, [engineRef, inputRef, running]);
};
