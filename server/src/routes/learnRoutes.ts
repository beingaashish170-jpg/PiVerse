import { Router, type RequestHandler } from 'express';
import type { createLearnController } from '../controllers/contentController.js';
import type { createLeaderboardController } from '../controllers/leaderboardController.js';
import type { createProgressController } from '../controllers/progressController.js';
import type { createTrainingController } from '../controllers/trainingController.js';

/** The student app's learning API, mounted at /learn. Every route needs a signed-in student. */
export function learnRoutes(c: ReturnType<typeof createLearnController>, t: ReturnType<typeof createTrainingController>, board: ReturnType<typeof createLeaderboardController>, progress: ReturnType<typeof createProgressController>, requireAuth: RequestHandler): Router {
  const r = Router();
  r.use(requireAuth);
  r.get('/subjects', c.openSubjects);
  r.get('/subjects/:key', c.course);
  r.get('/levels/:id', c.level);
  r.post('/levels/:id/check', c.check);
  r.post('/levels/:id/answers', c.saveAnswer);
  r.post('/levels/:id/complete', c.complete);
  r.get('/levels/:id/attempts', c.history);
  r.get('/xp', c.xp);
  r.get('/progress', progress.mine);
  r.get('/leaderboard', board.standings);
  r.get('/leaderboard/photos/:id', board.photo);

  r.get('/training', t.centre);
  r.get('/training/subjects/:id', t.subject);
  r.get('/training/chapters/:id', t.chapter);
  r.get('/training/chapters/:id/videos', t.videos);
  r.get('/training/chapters/:id/:session', t.read);
  r.post('/training/chapters/:id/:session/complete', t.finishReading);
  r.post('/training/videos/:id/progress', t.watch);
  r.post('/training/videos/:id/complete', t.markWatched);
  return r;
}
