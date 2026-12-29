import type { RequestHandler } from 'express';
import { authOf } from '../middleware/requireAuth.js';
import type { LeaderboardService } from '../services/leaderboardService.js';
import { idParam } from '../validators/adminSchemas.js';
import { leaderboardQuery } from '../validators/leaderboardSchemas.js';

/** The leaderboard of the signed-in student's own grade. */
export function createLeaderboardController(board: LeaderboardService) {
  return {
    standings: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await board.standings(authOf(req).userId, leaderboardQuery.parse(req.query)));
    },
    // photos are fetched one by one, as they scroll into view: inside the list they would cost a phone up to 2 MB a page
    photo: async (req, res) => {
      const photo = await board.photo(authOf(req).userId, idParam.parse(req.params.id));
      res.set({ 'Cache-Control': 'private, max-age=3600', 'Cross-Origin-Resource-Policy': 'cross-origin' }).type('image/jpeg').send(photo);
    },
  } satisfies Record<string, RequestHandler>;
}
