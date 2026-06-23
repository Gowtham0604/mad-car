import { Hono } from 'hono';
import { reddit } from '@devvit/web/server';
import type {
  ErrorResponse,
  InitResponse,
  SubmitScoreRequest,
  SubmitScoreResponse,
} from '../../shared/api';
import { requirePostId, requireUserId } from '../lib/context-guards';
import {
  getLeaderboard,
  getPlayerRank,
  getPlayerStats,
  submitScore,
} from '../lib/scores';

export const api = new Hono();

api.get('/init', async (c) => {
  try {
    const postId = requirePostId();
    const userId = requireUserId();
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const [playerStats, leaderboard] = await Promise.all([
      getPlayerStats(userId),
      getLeaderboard(postId),
    ]);
    const playerRank = await getPlayerRank(postId, username);

    return c.json<InitResponse>({
      type: 'init',
      postId,
      username,
      playerStats,
      leaderboard,
      playerRank,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown error during initialization';
    return c.json<ErrorResponse>({ status: 'error', message }, 400);
  }
});

api.post('/submit-score', async (c) => {
  try {
    const postId = requirePostId();
    const userId = requireUserId();
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const body = await c.req.json<SubmitScoreRequest>();

    if (
      typeof body.score !== 'number' ||
      typeof body.wrecks !== 'number' ||
      typeof body.grade !== 'string' ||
      typeof body.elapsedSeconds !== 'number' ||
      typeof body.wantedLevel !== 'number'
    ) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Invalid score payload' },
        400
      );
    }

    const result = await submitScore({
      postId,
      userId,
      username,
      score: body.score,
      wrecks: body.wrecks,
    });

    return c.json<SubmitScoreResponse>({
      type: 'submit-score',
      postId,
      isPersonalBest: result.isPersonalBest,
      playerStats: result.playerStats,
      leaderboard: result.leaderboard,
      playerRank: result.playerRank,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to submit score';
    return c.json<ErrorResponse>({ status: 'error', message }, 400);
  }
});
