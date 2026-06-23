import { createDevvitTest } from '@devvit/test/server/vitest';
import { Context, runWithContext } from '@devvit/server';
import { Header } from '@devvit/shared-types/Header.js';
import { expect } from 'vitest';

import { requirePostId, requireUserId } from '../lib/context-guards';

const test = createDevvitTest();

test('requireUserId returns the active user id', async ({ headers, userId }) => {
  const ctx = Context(headers);

  await runWithContext(ctx, async () => {
    expect(requireUserId()).toBe(userId);
  });
});

test('requirePostId returns the active post id', async ({ headers }) => {
  const ctx = Context({
    ...headers,
    [Header.Post]: 't3_testpost',
  });

  await runWithContext(ctx, async () => {
    expect(requirePostId()).toBe('t3_testpost');
  });
});

test('requirePostId throws when post context is missing', async ({ headers }) => {
  const ctx = Context(headers);

  await runWithContext(ctx, async () => {
    expect(() => requirePostId()).toThrow('postId is required but missing from context');
  });
});
