import { create } from 'zustand';
import { MAX_HEALTH } from '../game/constants';
import type { LeaderboardEntry, PlayerStats } from '../../shared/api';
import { emptyLeaderboard, emptyPlayerStats } from '../lib/api';

export type GameStateName = 'start' | 'playing' | 'gameOver';

export type GameStats = {
  score: number;
  health: number;
  wantedLevel: number;
  wrecks: number;
  speedMph: number;
  turbo: number;
  combo: number;
  gameState: GameStateName;
  elapsedSeconds: number;
  grade: string;
};

type SessionMeta = {
  username: string;
  playerStats: PlayerStats;
  leaderboard: LeaderboardEntry[];
  playerRank: number | null;
  isPersonalBest: boolean | null;
  scoreSubmitted: boolean;
};

type GameStore = GameStats &
  SessionMeta & {
    startGame: () => void;
    endGame: () => void;
    setStats: (stats: Partial<GameStats>) => void;
    setSessionMeta: (meta: Partial<SessionMeta>) => void;
    resetScoreSubmission: () => void;
  };

const initialStats: GameStats = {
  score: 0,
  health: MAX_HEALTH,
  wantedLevel: 1,
  wrecks: 0,
  speedMph: 0,
  turbo: 1,
  combo: 1,
  gameState: 'start',
  elapsedSeconds: 0,
  grade: 'C',
};

const initialSessionMeta: SessionMeta = {
  username: 'driver',
  playerStats: emptyPlayerStats(),
  leaderboard: emptyLeaderboard(),
  playerRank: null,
  isPersonalBest: null,
  scoreSubmitted: false,
};

export const useGameStore = create<GameStore>((set) => ({
  ...initialStats,
  ...initialSessionMeta,
  startGame: () =>
    set({
      ...initialStats,
      gameState: 'playing',
      isPersonalBest: null,
      scoreSubmitted: false,
    }),
  endGame: () => set({ gameState: 'gameOver' }),
  setStats: (stats) => set(stats),
  setSessionMeta: (meta) => set(meta),
  resetScoreSubmission: () =>
    set({
      isPersonalBest: null,
      scoreSubmitted: false,
    }),
}));
