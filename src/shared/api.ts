export type LeaderboardEntry = {
  username: string;
  score: number;
  rank: number;
};

export type PlayerStats = {
  bestScore: number;
  gamesPlayed: number;
  totalWrecks: number;
};

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  playerStats: PlayerStats;
  leaderboard: LeaderboardEntry[];
  playerRank: number | null;
};

export type SubmitScoreRequest = {
  score: number;
  wrecks: number;
  grade: string;
  elapsedSeconds: number;
  wantedLevel: number;
};

export type SubmitScoreResponse = {
  type: 'submit-score';
  postId: string;
  isPersonalBest: boolean;
  playerStats: PlayerStats;
  leaderboard: LeaderboardEntry[];
  playerRank: number | null;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
