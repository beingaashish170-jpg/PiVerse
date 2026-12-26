import express, { Router, type RequestHandler } from 'express';
import type { createAdminController } from '../controllers/adminController.js';
import type { createContentController } from '../controllers/contentController.js';
import type { createCurriculumController } from '../controllers/curriculumController.js';
import { credentialLimiter } from '../middleware/rateLimits.js';

type Controller = ReturnType<typeof createAdminController>;
type Curriculum = ReturnType<typeof createCurriculumController>;
type Content = ReturnType<typeof createContentController>;

/** The admin panel's API, mounted at /admin. Everything outside /admin/auth needs a signed-in staff member. */
export function adminRoutes(c: Controller, cur: Curriculum, content: Content, csrfIssue: RequestHandler, requireStaff: RequestHandler, sensitiveLimit: number): Router {
  const r = Router();
  const limited = () => credentialLimiter(sensitiveLimit);

  r.get('/auth/csrf', csrfIssue);
  r.post('/auth/login', limited(), c.login);
  r.post('/auth/refresh', c.refresh);
  r.post('/auth/logout', c.logout);
  r.get('/auth/me', requireStaff, c.me);
  // the token travels in the body, never the URL, so it stays out of logs
  r.post('/auth/invite/check', limited(), c.checkInvite);
  r.post('/auth/invite/accept', limited(), c.acceptInvite);

  r.get('/team', requireStaff, c.team);
  r.post('/team/invites', requireStaff, c.invite);
  r.post('/team/invites/:id/revoke', requireStaff, c.revokeInvite);
  r.put('/team/members/:id', requireStaff, c.changeMember);

  r.get('/curriculum', requireStaff, cur.overview);
  r.post('/curriculum/grades', requireStaff, cur.createGrade);
  r.put('/curriculum/grades/:id', requireStaff, cur.updateGrade);
  r.post('/curriculum/subjects', requireStaff, cur.createSubject);
  r.get('/curriculum/subjects/:id', requireStaff, cur.subject);
  r.put('/curriculum/subjects/:id', requireStaff, cur.updateSubject);
  r.post('/curriculum/subjects/:id/move', requireStaff, cur.moveSubject);
  r.post('/curriculum/subjects/:id/nodes', requireStaff, cur.createNode);
  r.put('/curriculum/nodes/:id', requireStaff, cur.updateNode);
  r.post('/curriculum/nodes/:id/move', requireStaff, cur.moveNode);

  r.get('/content/:id', requireStaff, content.level);
  r.put('/content/:id', requireStaff, express.json({ limit: '3mb' }), content.saveDraft); // a whole level arrives in one save
  r.post('/content/:id/publish', requireStaff, content.publish);
  r.post('/media', requireStaff, content.upload);
  return r;
}
