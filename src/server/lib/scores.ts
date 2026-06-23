import { redis } from '@devvit/web/server';
import type { LeaderboardEntry, PlayerStats } from '../../shared/api';
import { leaderboardKey, userStatsKey } from './redis-keys';

const LEADERBOARD_SIZE = 10;

const parseNumber = (value: string | undefined, fallback = 0): number => {
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

export const emptyPlayerStats = (): PlayerStats => ({
  bestScore: 0,
  gamesPlayed: 0,
  totalWrecks: 0,
});

export const getPlayerStats = async (userId: string): Promise<PlayerStats> => {
  const stats = await redis.hGetAll(userStatsKey(userId));

  return {
    bestScore: parseNumber(stats.bestScore),
    gamesPlayed: parseNumber(stats.gamesPlayed),
    totalWrecks: parseNumber(stats.totalWrecks),
  };
};

export const getLeaderboard = async (
  postId: string
): Promise<LeaderboardEntry[]> => {
  const entries = await redis.zRange(leaderboardKey(postId), 0, LEADERBOARD_SIZE - 1, {
    by: 'rank',
    reverse: true,
  });

  return entries.map((entry, index) => ({
    username: entry.member,
    score: entry.score,
    rank: index + 1,
  }));
};

export const getPlayerRank = async (
  postId: string,
  username: string
): Promise<number | null> => {
  const leaderboard = await getLeaderboard(postId);
  const entry = leaderboard.find((item) => item.username === username);

  return entry?.rank ?? null;
};

type SubmitScoreInput = {
  postId: string;
  userId: string;
  username: string;
  score: number;
  wrecks: number;
};

type SubmitScoreResult = {
  isPersonalBest: boolean;
  playerStats: PlayerStats;
  leaderboard: LeaderboardEntry[];
  playerRank: number | null;
};

export const submitScore = async ({
  postId,
  userId,
  username,
  score,
  wrecks,
}: SubmitScoreInput): Promise<SubmitScoreResult> => {
  const statsKey = userStatsKey(userId);
  const boardKey = leaderboardKey(postId);
  const currentStats = await getPlayerStats(userId);
  const currentBoardScore = await redis.zScore(boardKey, username);
  const isPersonalBest = score > currentStats.bestScore;
  const nextBestScore = Math.max(currentStats.bestScore, score);

  await redis.hSet(statsKey, {
    bestScore: String(nextBestScore),
    gamesPlayed: String(currentStats.gamesPlayed + 1),
    totalWrecks: String(currentStats.totalWrecks + wrecks),
  });

  if (currentBoardScore === undefined || score > currentBoardScore) {
    await redis.zAdd(boardKey, { member: username, score });
  }

  const playerStats = await getPlayerStats(userId);
  const leaderboard = await getLeaderboard(postId);
  const playerRank = await getPlayerRank(postId, username);

  return {
    isPersonalBest,
    playerStats,
    leaderboard,
    playerRank,
  };
};
