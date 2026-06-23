export const leaderboardKey = (postId: string): string =>
  `leaderboard:scores:${postId}`;

export const userStatsKey = (userId: string): string =>
  `user:${userId}:stats`;
