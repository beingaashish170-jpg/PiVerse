import type { Request, RequestHandler } from 'express';
import type { Env } from '../config/env.js';
import { actorOf } from '../middleware/requireStaff.js';
import type { SessionMeta } from '../repositories/sessionRepository.js';
import type { StaffService } from '../services/staffService.js';
import { ADMIN_REFRESH_COOKIE, clearAdminCookies, readCookie, setAdminCookies } from '../utils/cookies.js';
import { AppError } from '../utils/errors.js';
import { acceptInviteSchema, adminLoginSchema, idParam, inviteSchema, inviteTokenSchema, memberChangeSchema } from '../validators/adminSchemas.js';

const meta = (req: Request): SessionMeta => ({ userAgent: req.get('user-agent') ?? null, ip: req.ip ?? null });

/** HTTP only for the admin panel: parse, call the staff service, set cookies, respond. */
export function createAdminController(staff: StaffService, env: Env) {
  return {
    login: async (req, res) => {
      const { email, password } = adminLoginSchema.parse(req.body);
      const { staff: me, tokens } = await staff.login(email, password, meta(req));
      setAdminCookies(res, env, tokens);
      res.json({ staff: me });
    },

    refresh: async (req, res) => {
      try {
        const { staff: me, tokens } = await staff.refresh(readCookie(req.cookies, ADMIN_REFRESH_COOKIE), meta(req));
        setAdminCookies(res, env, tokens);
        res.json({ staff: me });
      } catch (err) {
        if (err instanceof AppError && err.status === 401) clearAdminCookies(res, env);
        throw err;
      }
    },

    logout: async (req, res) => {
      await staff.logout(readCookie(req.cookies, ADMIN_REFRESH_COOKIE));
      clearAdminCookies(res, env);
      res.status(204).end();
    },

    me: (req, res) => {
      res.set('Cache-Control', 'no-store').json({ staff: staff.me(actorOf(req).row) });
    },

    checkInvite: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await staff.checkInvite(inviteTokenSchema.parse(req.body).token));
    },

    acceptInvite: async (req, res) => {
      const { token, name, password } = acceptInviteSchema.parse(req.body);
      const { staff: me, tokens } = await staff.acceptInvite(token, name, password, meta(req));
      setAdminCookies(res, env, tokens);
      res.status(201).json({ staff: me });
    },

    team: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await staff.team(actorOf(req)));
    },

    invite: async (req, res) => {
      const { email, role } = inviteSchema.parse(req.body);
      res.status(201).set('Cache-Control', 'no-store').json(await staff.invite(actorOf(req), email, role, req.ip ?? null));
    },

    revokeInvite: async (req, res) => {
      await staff.revokeInvite(actorOf(req), idParam.parse(req.params.id), req.ip ?? null);
      res.status(204).end();
    },

    changeMember: async (req, res) => {
      const change = memberChangeSchema.parse(req.body);
      res.json({ member: await staff.changeMember(actorOf(req), idParam.parse(req.params.id), change, req.ip ?? null) });
    },
  } satisfies Record<string, RequestHandler>;
}
