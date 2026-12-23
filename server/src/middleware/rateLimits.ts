import type { Request } from 'express';
import { ipKeyGenerator, rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import { AppError } from '../utils/errors.js';

const WINDOW_MS = 15 * 60 * 1000;

const tooMany = () => new AppError(429, 'rate_limited', 'Too many tries. Please wait a few minutes and try again.');

/**
 * shortcut: counters live in this process's memory, so each server instance counts separately and a restart resets them.
 * Move to a shared store (e.g. rate-limit-redis) before running more than one instance.
 */
function limiter(limit: number, keyGenerator?: (req: Request) => string): RateLimitRequestHandler {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: (_req, _res, next) => {
      next(tooMany());
    },
  });
}

/** All /auth routes: per client IP. */
export const authLimiter = (limit: number) => limiter(limit);

/** One sensitive route: per client IP and the normalised email in the body (or IP alone when there is no email). */
export function credentialLimiter(limit: number): RateLimitRequestHandler {
  return limiter(limit, (req) => {
    const raw: unknown = (req.body as Record<string, unknown> | undefined)?.email;
    const email = typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 254) : '';
    return `${ipKeyGenerator(req.ip ?? 'unknown')}|${email}`;
  });
}
