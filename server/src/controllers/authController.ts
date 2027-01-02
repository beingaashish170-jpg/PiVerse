import type { Request, RequestHandler } from 'express';
import type { Env } from '../config/env.js';
import { authOf } from '../middleware/requireAuth.js';
import type { SessionMeta } from '../repositories/sessionRepository.js';
import type { AuthService } from '../services/authService.js';
import { clearAuthCookies, readCookie, REFRESH_COOKIE, setAuthCookies } from '../utils/cookies.js';
import { AppError } from '../utils/errors.js';
import {
  changePasswordSchema, emailOnlySchema, endSessionSchema, loginSchema, passwordOnlySchema, resetPasswordSchema, signupSchema, updateMeSchema, verifyCodeSchema,
} from '../validators/authSchemas.js';

const meta = (req: Request): SessionMeta => ({ userAgent: req.get('user-agent') ?? null, ip: req.ip ?? null });

/** HTTP only: parse, call the service, set cookies, respond. */
export function createAuthController(auth: AuthService, env: Env) {
  return {
    signup: async (req, res) => {
      res.status(201).json(await auth.signup(signupSchema.parse(req.body)));
    },

    verifyEmail: async (req, res) => {
      const { email, code } = verifyCodeSchema.parse(req.body);
      const { user, tokens } = await auth.verifyEmail(email, code, meta(req));
      setAuthCookies(res, env, tokens);
      res.json({ user });
    },

    resendVerification: async (req, res) => {
      await auth.resendVerification(emailOnlySchema.parse(req.body).email);
      res.status(204).end();
    },

    login: async (req, res) => {
      const { email, password } = loginSchema.parse(req.body);
      const { user, tokens } = await auth.login(email, password, meta(req));
      setAuthCookies(res, env, tokens);
      res.json({ user });
    },

    refresh: async (req, res) => {
      try {
        const { user, tokens } = await auth.refresh(readCookie(req.cookies, REFRESH_COOKIE), meta(req));
        setAuthCookies(res, env, tokens);
        res.json({ user });
      } catch (err) {
        if (err instanceof AppError && err.status === 401) clearAuthCookies(res, env);
        throw err;
      }
    },

    logout: async (req, res) => {
      await auth.logout(readCookie(req.cookies, REFRESH_COOKIE));
      clearAuthCookies(res, env);
      res.status(204).end();
    },

    me: async (req, res) => {
      res.set('Cache-Control', 'no-store').json({ user: await auth.me(authOf(req).userId) });
    },

    updateMe: async (req, res) => {
      res.set('Cache-Control', 'no-store').json({ user: await auth.update(authOf(req).userId, updateMeSchema.parse(req.body)) });
    },

    changePassword: async (req, res) => {
      const { current, password } = changePasswordSchema.parse(req.body);
      await auth.changePassword(authOf(req), current, password);
      res.status(204).end();
    },

    devices: async (req, res) => {
      res.set('Cache-Control', 'no-store').json({ devices: await auth.devices(authOf(req)) });
    },

    endDevices: async (req, res) => {
      await auth.endDevices(authOf(req), endSessionSchema.parse(req.body).id);
      res.status(204).end();
    },

    deleteAccount: async (req, res) => {
      await auth.deleteAccount(authOf(req).userId, passwordOnlySchema.parse(req.body).password);
      clearAuthCookies(res, env);
      res.status(204).end();
    },

    setPhoto: async (req, res) => {
      if (!Buffer.isBuffer(req.body)) throw new AppError(400, 'validation', 'Send the photo as image/jpeg.', 'photo');
      res.set('Cache-Control', 'no-store').json({ user: await auth.setPhoto(authOf(req).userId, req.body) });
    },

    forgotPassword: (req, res) => {
      auth.forgotPassword(emailOnlySchema.parse(req.body).email);
      res.status(204).end();
    },

    verifyResetCode: async (req, res) => {
      const { email, code } = verifyCodeSchema.parse(req.body);
      res.set('Cache-Control', 'no-store').json(await auth.verifyResetCode(email, code));
    },

    resetPassword: async (req, res) => {
      const { resetToken, password } = resetPasswordSchema.parse(req.body);
      await auth.resetPassword(resetToken, password);
      clearAuthCookies(res, env);
      res.status(204).end();
    },
  } satisfies Record<string, RequestHandler>;
}