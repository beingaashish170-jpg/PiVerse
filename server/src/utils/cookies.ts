import type { CookieOptions, Response } from 'express';
import type { Env } from '../config/env.js';
import { ACCESS_TTL_SECONDS, ADMIN_ACCESS_TTL_SECONDS, ADMIN_REFRESH_TTL_DAYS, REFRESH_TTL_DAYS, type Tokens } from '../services/tokenService.js';

export const ACCESS_COOKIE = 'piverse_at';
export const REFRESH_COOKIE = 'piverse_rt';
export const CSRF_COOKIE = 'piverse_csrf';

/** Base flags for every PIVERSE cookie: never readable by page scripts. */
export const baseCookie = (env: Env): CookieOptions => ({ httpOnly: true, secure: env.secureCookies, sameSite: env.COOKIE_SAMESITE });

const accessOpts = (env: Env): CookieOptions => ({ ...baseCookie(env), path: '/' });
// The refresh token only travels to /auth routes (refresh, logout), never with ordinary API calls.
const refreshOpts = (env: Env): CookieOptions => ({ ...baseCookie(env), path: '/auth' });

export function setAuthCookies(res: Response, env: Env, t: Tokens): void {
  res.cookie(ACCESS_COOKIE, t.access, { ...accessOpts(env), maxAge: ACCESS_TTL_SECONDS * 1000 });
  res.cookie(REFRESH_COOKIE, t.refresh, { ...refreshOpts(env), maxAge: REFRESH_TTL_DAYS * 86_400_000 });
}

export function clearAuthCookies(res: Response, env: Env): void {
  res.clearCookie(ACCESS_COOKIE, accessOpts(env));
  res.clearCookie(REFRESH_COOKIE, refreshOpts(env));
}

/** Reads a cookie as a string; anything else (missing, or a JSON cookie object) counts as absent. */
export function readCookie(cookies: unknown, name: string): string | undefined {
  const v = (cookies as Record<string, unknown> | undefined)?.[name];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

// ---- the admin panel's own cookies: other names, scoped to /admin, so they never travel with student requests
export const ADMIN_ACCESS_COOKIE = 'piverse_admin_at';
export const ADMIN_REFRESH_COOKIE = 'piverse_admin_rt';
const adminAccessOpts = (env: Env): CookieOptions => ({ ...baseCookie(env), path: '/admin' });
const adminRefreshOpts = (env: Env): CookieOptions => ({ ...baseCookie(env), path: '/admin/auth' });

export function setAdminCookies(res: Response, env: Env, t: Tokens): void {
  res.cookie(ADMIN_ACCESS_COOKIE, t.access, { ...adminAccessOpts(env), maxAge: ADMIN_ACCESS_TTL_SECONDS * 1000 });
  res.cookie(ADMIN_REFRESH_COOKIE, t.refresh, { ...adminRefreshOpts(env), maxAge: ADMIN_REFRESH_TTL_DAYS * 86_400_000 });
}

export function clearAdminCookies(res: Response, env: Env): void {
  res.clearCookie(ADMIN_ACCESS_COOKIE, adminAccessOpts(env));
  res.clearCookie(ADMIN_REFRESH_COOKIE, adminRefreshOpts(env));
}
