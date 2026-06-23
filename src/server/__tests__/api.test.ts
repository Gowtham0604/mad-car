import { createDevvitTest } from '@devvit/test/server/vitest';
import { Context, runWithContext } from '@devvit/server';
import { Header } from '@devvit/shared-types/Header.js';
import { expect } from 'vitest';

import { app } from '../index';

const test = createDevvitTest();

const withPostContext = async <T>(
  headers: Record<string, string | undefined>,
  callback: () => Promise<T>
): Promise<T> => {
  const ctx = Context({
    ...headers,
    [Header.Post]: 't3_testpost',
  });

  return runWithContext(ctx, callback);
};

test('GET /api/init returns player data', async ({ headers }) => {
  await withPostContext(headers, async () => {
    const res = await app.request('/api/init');
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.type).toBe('init');
    expect(json.username).toBeTruthy();
    expect(json.playerStats).toEqual({
      bestScore: 0,
      gamesPlayed: 0,
      totalWrecks: 0,
    });
    expect(json.leaderboard).toEqual([]);
  });
});

test('POST /api/submit-score stores score and returns rank', async ({ headers }) => {
  await withPostContext(headers, async () => {
    const res = await app.request('/api/submit-score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        score: 9000,
        wrecks: 12,
        grade: 'S',
        elapsedSeconds: 95,
        wantedLevel: 5,
      }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.type).toBe('submit-score');
    expect(json.isPersonalBest).toBe(true);
    expect(json.playerStats.bestScore).toBe(9000);
    expect(json.playerRank).toBe(1);
    expect(json.leaderboard[0]?.score).toBe(9000);
  });
});

test('POST /api/submit-score rejects invalid payload', async ({ headers }) => {
  await withPostContext(headers, async () => {
    const res = await app.request('/api/submit-score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score: 'not-a-number' }),
    });
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.status).toBe('error');
  });
});
