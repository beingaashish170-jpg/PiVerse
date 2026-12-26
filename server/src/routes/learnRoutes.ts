import { Router, type RequestHandler } from 'express';
import type { createLearnController } from '../controllers/contentController.js';

/** The student app's learning API, mounted at /learn. Every route needs a signed-in student. */
export function learnRoutes(c: ReturnType<typeof createLearnController>, requireAuth: RequestHandler): Router {
  const r = Router();
  r.use(requireAuth);
  r.get('/subjects', c.openSubjects);
  r.get('/subjects/:key', c.course);
  r.get('/levels/:id', c.level);
  r.post('/levels/:id/check', c.check);
  r.post('/levels/:id/complete', c.complete);
  return r;
}
