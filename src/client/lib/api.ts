import type {
  InitResponse,
  LeaderboardEntry,
  PlayerStats,
  SubmitScoreRequest,
  SubmitScoreResponse,
} from '../../shared/api';

const emptyPlayerStats = (): PlayerStats => ({
  bestScore: 0,
  gamesPlayed: 0,
  totalWrecks: 0,
});

export const fetchInit = async (): Promise<InitResponse | null> => {
  try {
    const response = await fetch('/api/init');

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as InitResponse;
  } catch {
    return null;
  }
};

export const submitScore = async (
  payload: SubmitScoreRequest
): Promise<SubmitScoreResponse | null> => {
  try {
    const response = await fetch('/api/submit-score', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as SubmitScoreResponse;
  } catch {
    return null;
  }
};

export const emptyLeaderboard = (): LeaderboardEntry[] => [];

export { emptyPlayerStats };
