import { z } from 'zod';

/** There is no grade here on purpose: it always comes from the student's account, and an unknown field is refused. */
export const leaderboardQuery = z.strictObject({
  subject: z.uuid({ error: 'Not found.' }).optional(),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});
