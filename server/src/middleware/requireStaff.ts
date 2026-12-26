import type { Request, RequestHandler } from 'express';
import type { Actor, StaffService } from '../services/staffService.js';
import type { StaffRow } from '../repositories/staffRepository.js';
import type { TokenService } from '../services/tokenService.js';
import { ADMIN_ACCESS_COOKIE, readCookie } from '../utils/cookies.js';
import { AppError, unauthorized } from '../utils/errors.js';

const actors = new WeakMap<Request, Actor & { row: StaffRow }>();

/**
 * A valid admin access cookie, a live session, and an active staff account, read fresh on every request
 * so a role change or a turned-off account takes effect at once.
 */
export function requireStaff(tokens: TokenService, staff: StaffService): RequestHandler {
  return async (req, _res, next) => {
    const token = readCookie(req.cookies, ADMIN_ACCESS_COOKIE);
    if (!token) {
      next(unauthorized());
      return;
    }
    const { userId } = await tokens.verifyAccess(token);
    actors.set(req, await staff.actor(userId));
    next();
  };
}

/** The signed-in staff member for a request that passed requireStaff. */
export function actorOf(req: Request): Actor & { row: StaffRow } {
  const a = actors.get(req);
  if (!a) throw unauthorized();
  return a;
}

/**
 * Admin API calls must come from the admin panel's own origin. Browsers always send Origin on these
 * cross-origin calls, so a page on the student app (or anywhere else) can't use a staff member's cookies.
 */
export function adminOriginOnly(adminOrigin: string): RequestHandler {
  return (req, _res, next) => {
    const origin = req.get('origin');
    next(origin && origin !== adminOrigin ? new AppError(403, 'forbidden', 'Open the admin panel to do that.') : undefined);
  };
}
