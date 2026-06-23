import { createDevvitTest } from '@devvit/test/server/vitest';
import { reddit } from '@devvit/web/server';
import { expect, vi } from 'vitest';

import { app } from '../index';

const test = createDevvitTest();

test('POST /internal/triggers/on-app-install returns success on post create', async () => {
  vi.spyOn(reddit, 'submitCustomPost').mockResolvedValue({ id: 't3_newpost' } as never);

  const res = await app.request('/internal/triggers/on-app-install', {
    method: 'POST',
    body: JSON.stringify({ type: 'onAppInstall' }),
    headers: { 'Content-Type': 'application/json' },
  });
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.status).toBe('success');
  expect(json.message).toContain('t3_newpost');
});

test('POST /internal/menu/post-create returns navigateTo on success', async () => {
  const { name: subredditName } = await reddit.getCurrentSubreddit();
  vi.spyOn(reddit, 'submitCustomPost').mockResolvedValue({ id: 't3_abc' } as never);

  const res = await app.request('/internal/menu/post-create', { method: 'POST' });
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.navigateTo).toBe(
    `https://reddit.com/r/${subredditName}/comments/t3_abc`
  );
});

test('POST /internal/menu/post-create returns toast on failure', async () => {
  vi.spyOn(reddit, 'submitCustomPost').mockRejectedValue(new Error('API down'));

  const res = await app.request('/internal/menu/post-create', { method: 'POST' });
  const json = await res.json();

  expect(res.status).toBe(400);
  expect(json.showToast).toBe('API down');
});

test('POST /internal/menu/example-form opens the example form', async () => {
  const res = await app.request('/internal/menu/example-form', { method: 'POST' });
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.showForm?.name).toBe('exampleForm');
});
