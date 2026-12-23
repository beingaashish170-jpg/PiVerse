import type { Request, RequestHandler } from 'express';
import type { AccessClaims, TokenService } from '../services/tokenService.js';
import { ACCESS_COOKIE, readCookie } from '../utils/cookies.js';
import { unauthorized } from '../utils/errors.js';

const claims = new WeakMap<Request, AccessClaims>();

/** Accepts only a valid access cookie whose session is still active. */
export function requireAuth(tokens: TokenService): RequestHandler {
  return async (req, _res, next) => {
    const token = readCookie(req.cookies, ACCESS_COOKIE);
    if (!token) {
      next(unauthorized());
      return;
    }
    claims.set(req, await tokens.verifyAccess(token));
    next();
  };
}

/** The signed-in student for a request that passed requireAuth. */
export function authOf(req: Request): AccessClaims {
  const c = claims.get(req);
  if (!c) throw unauthorized();
  return c;
}
