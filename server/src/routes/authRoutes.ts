import express, { Router, type RequestHandler } from 'express';
import type { createAuthController } from '../controllers/authController.js';
import { credentialLimiter } from '../middleware/rateLimits.js';

type Controller = ReturnType<typeof createAuthController>;

/** Endpoint list. Each sensitive route gets its own per-IP+email limiter. */
export function authRoutes(c: Controller, csrfIssue: RequestHandler, requireAuth: RequestHandler, sensitiveLimit: number): Router {
  const r = Router();
  const limited = () => credentialLimiter(sensitiveLimit);

  r.get('/csrf', csrfIssue);
  r.post('/signup', limited(), c.signup);
  r.post('/verify-email', limited(), c.verifyEmail);
  r.post('/resend-verification', limited(), c.resendVerification);
  r.post('/login', limited(), c.login);
  r.post('/refresh', c.refresh);
  r.post('/logout', c.logout);
  r.get('/me', requireAuth, c.me);
  r.put('/me', requireAuth, c.updateMe);
  r.post('/me/password', limited(), requireAuth, c.changePassword);
  r.get('/me/devices', requireAuth, c.devices);
  r.post('/me/devices/end', requireAuth, c.endDevices);
  r.post('/me/delete', limited(), requireAuth, c.deleteAccount);
  r.put('/me/photo', requireAuth, express.raw({ type: 'image/jpeg', limit: '64kb' }), c.setPhoto);
  r.post('/forgot-password', limited(), c.forgotPassword);
  r.post('/verify-reset-code', limited(), c.verifyResetCode);
  r.post('/reset-password', limited(), c.resetPassword);
  return r;
}
