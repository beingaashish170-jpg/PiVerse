import { pino, type DestinationStream, type Logger } from 'pino';
import type { Env } from '../config/env.js';

/** Paths never written to logs, wherever they appear. */
export const REDACT = [
  'password', '*.password', 'code', '*.code', 'token', '*.token', 'resetToken', '*.resetToken', 'csrfToken', '*.csrfToken',
  'req.headers.cookie', 'req.headers.authorization', 'req.headers["x-csrf-token"]', 'res.headers["set-cookie"]',
];

export function createLogger(env: Env, destination?: DestinationStream): Logger {
  const level = env.NODE_ENV === 'test' && !destination ? 'silent' : env.LOG_LEVEL;
  return pino({ level, redact: { paths: REDACT, censor: '[redacted]' }, base: { service: 'piverse-server' } }, destination);
}
