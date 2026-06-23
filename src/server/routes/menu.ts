import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';

const HTTP_STATUS_BAD_REQUEST = 400;

export const menu = new Hono();

const createPostHandler = async (c: {
  json: (body: UiResponse, status?: number) => Response;
}): Promise<Response> => {
  try {
    const post = await createPost();

    return c.json(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to create post';
    return c.json({ showToast: message }, HTTP_STATUS_BAD_REQUEST);
  }
};

menu.post('/post-create', createPostHandler);

menu.post('/example-form', async (c) => {
  return c.json<UiResponse>(
    {
      showForm: {
        name: 'exampleForm',
        form: {
          title: 'Example form',
          acceptLabel: 'Submit',
          cancelLabel: 'Cancel',
          fields: [
            {
              type: 'paragraph',
              name: 'message',
              label: 'Message',
            },
          ],
        },
      },
    },
    200
  );
});
