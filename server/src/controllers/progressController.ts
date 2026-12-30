import type { RequestHandler } from 'express';
import { authOf } from '../middleware/requireAuth.js';
import type { createProgressService } from '../services/progressService.js';

export function createProgressController(progress: ReturnType<typeof createProgressService>) {
  return {
    mine: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await progress.of(authOf(req).userId));
    },
  } satisfies Record<string, RequestHandler>;
}
