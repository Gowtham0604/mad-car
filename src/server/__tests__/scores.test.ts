import { createDevvitTest } from '@devvit/test/server/vitest';
import { expect } from 'vitest';

import {
  getLeaderboard,
  getPlayerRank,
  getPlayerStats,
  submitScore,
} from '../lib/scores';

const test = createDevvitTest();

test('submitScore stores personal stats and leaderboard entry', async () => {
  const result = await submitScore({
    postId: 't3_game',
    userId: 't2_driver',
    username: 'speedy',
    score: 4200,
    wrecks: 7,
  });

  expect(result.isPersonalBest).toBe(true);
  expect(result.playerStats).toEqual({
    bestScore: 4200,
    gamesPlayed: 1,
    totalWrecks: 7,
  });
  expect(result.leaderboard).toEqual([
    { username: 'speedy', score: 4200, rank: 1 },
  ]);
  expect(result.playerRank).toBe(1);
});

test('submitScore only updates leaderboard when score improves', async () => {
  await submitScore({
    postId: 't3_game',
    userId: 't2_driver',
    username: 'speedy',
    score: 5000,
    wrecks: 2,
  });

  const worseRun = await submitScore({
    postId: 't3_game',
    userId: 't2_driver',
    username: 'speedy',
    score: 1200,
    wrecks: 1,
  });

  expect(worseRun.isPersonalBest).toBe(false);
  expect(worseRun.playerStats.bestScore).toBe(5000);
  expect(worseRun.playerStats.gamesPlayed).toBe(2);
  expect(worseRun.playerStats.totalWrecks).toBe(3);
  expect(worseRun.leaderboard[0]).toEqual({
    username: 'speedy',
    score: 5000,
    rank: 1,
  });
});

test('getPlayerStats returns empty stats for new users', async () => {
  const stats = await getPlayerStats('t2_newbie');
  expect(stats).toEqual({
    bestScore: 0,
    gamesPlayed: 0,
    totalWrecks: 0,
  });
});

test('getLeaderboard ranks multiple players', async () => {
  await submitScore({
    postId: 't3_board',
    userId: 't2_a',
    username: 'alpha',
    score: 1000,
    wrecks: 1,
  });
  await submitScore({
    postId: 't3_board',
    userId: 't2_b',
    username: 'bravo',
    score: 2500,
    wrecks: 2,
  });

  const leaderboard = await getLeaderboard('t3_board');
  expect(leaderboard).toEqual([
    { username: 'bravo', score: 2500, rank: 1 },
    { username: 'alpha', score: 1000, rank: 2 },
  ]);
  expect(await getPlayerRank('t3_board', 'alpha')).toBe(2);
});
