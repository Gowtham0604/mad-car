import { useEffect, useRef } from 'react';
import type { InputState } from '../game/player';

const emptyInput = (): InputState => ({
  up: false,
  down: false,
  left: false,
  right: false,
  handbrake: false,
  turbo: false,
});

const applyKey = (input: InputState, key: string, value: boolean) => {
  if (key === 'w' || key === 'arrowup') {
    input.up = value;
  }
  if (key === 's' || key === 'arrowdown') {
    input.down = value;
  }
  if (key === 'a' || key === 'arrowleft') {
    input.left = value;
  }
  if (key === 'd' || key === 'arrowright') {
    input.right = value;
  }
  if (key === ' ') {
    input.handbrake = value;
  }
  if (key === 'x') {
    input.turbo = value;
  }
};

export const useKeyboard = () => {
  const inputRef = useRef<InputState>(emptyInput());

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      applyKey(inputRef.current, key, true);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      applyKey(inputRef.current, event.key.toLowerCase(), false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return inputRef;
};
