import type { Request, RequestHandler } from 'express';
import type { Env } from '../config/env.js';
import { CSRF_COOKIE, baseCookie, readCookie } from '../utils/cookies.js';
import { hmac, randomToken, safeEqual } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Signed double-submit token: `<random>.<hmac>`. The cookie is HttpOnly; the page gets the same value from
 * GET /auth/csrf and echoes it in X-CSRF-Token. The signature stops a cookie planted from a sibling subdomain.
 */
export function createCsrf(env: Env) {
  const sign = (nonce: string) => `${nonce}.${hmac(env.JWT_SECRET, `csrf:${nonce}`)}`;
  const isValid = (token: string) => {
    const [nonce, mac] = token.split('.');
    return Boolean(nonce && mac) && safeEqual(token, sign(nonce ?? ''));
  };

  const originOf = (req: Request): string | null => {
    const origin = req.get('origin');
    if (origin) return origin;
    const referer = req.get('referer');
    return referer && URL.canParse(referer) ? new URL(referer).origin : null;
  };

  /** GET /auth/csrf: returns the current token, issuing one if the cookie is missing or invalid. */
  const issue: RequestHandler = (req, res) => {
    const existing = readCookie(req.cookies, CSRF_COOKIE);
    const token = existing && isValid(existing) ? existing : sign(randomToken());
    res.cookie(CSRF_COOKIE, token, { ...baseCookie(env), path: '/' });
    res.set('Cache-Control', 'no-store').json({ csrfToken: token });
  };

  /** Every non-GET request must come from an allowed origin and carry the matching token. */
  const protect: RequestHandler = (req, _res, next) => {
    if (SAFE.has(req.method)) {
      next();
      return;
    }
    const origin = originOf(req);
    const header = req.get('x-csrf-token') ?? '';
    const cookie = readCookie(req.cookies, CSRF_COOKIE) ?? '';
    const ok = origin !== null && env.allOrigins.includes(origin) && header.length > 0 && safeEqual(header, cookie) && isValid(cookie);
    next(ok ? undefined : new AppError(403, 'csrf', 'Your session expired. Refresh the page and try again.'));
  };

  return { issue, protect };
}
