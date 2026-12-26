import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Pool } from 'pg';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { createApp, type AppLimits } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import type { Mail, Mailer } from '../src/emails/mailer.js';
import { createLogger } from '../src/utils/logger.js';

/** Keeps sent mail in memory so tests can read the code a student would see. */
export class MemoryMailer implements Mailer {
  sent: Mail[] = [];
  send(m: Mail): Promise<void> {
    this.sent.push(m);
    return Promise.resolve();
  }
  /** The six-digit code in the latest email to this address. */
  lastCode(to: string): string {
    const m = this.sent.filter((x) => x.to === to).at(-1);
    const code = m ? /\b(\d{6})\b/.exec(m.text)?.[1] : undefined;
    if (!code) throw new Error(`no code mailed to ${to}`);
    return code;
  }
}

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://piverse_app:localtestonly@127.0.0.1:55432/piverse_test';
export const ORIGIN = 'http://localhost:5173';

/** Refuses to touch anything but a *_test database, so a wrong env can never wipe real data. */
export function assertTestDatabase(url: string): void {
  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith('_test')) throw new Error(`Tests only run against a database ending in _test (got "${name}").`);
}

export async function resetSchema(pool: Pool): Promise<void> {
  assertTestDatabase(TEST_DATABASE_URL);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}

export const testEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  CLIENT_ORIGIN: ORIGIN,
  JWT_SECRET: 'test-jwt-secret-0123456789abcdefghijklmnop',
  CODE_SECRET: 'test-code-secret-0123456789abcdefghijklmno',
  MEDIA_DIR: join(tmpdir(), `piverse-test-media-${process.pid}`),
});

/** Fresh schema, fresh app, in-memory mail. High limits unless a test asks for real ones. */
export async function setup(limits: Partial<AppLimits> = {}, logs?: string[], mailer?: Mailer) {
  const pool = createPool(TEST_DATABASE_URL);
  await resetSchema(pool);
  await migrate(pool);
  const mail = new MemoryMailer();
  const log = createLogger(testEnv, logs ? { write: (s: string) => logs.push(s) } : undefined);
  const app = createApp({ env: testEnv, pool, mailer: mailer ?? mail, log, limits: { auth: 10_000, credential: 10_000, ...limits } });
  return { pool, mail, app, agent: () => newAgent(app) };
}

export type Agent = TestAgent & { csrf: string };

/** A browser-like client: keeps cookies, sends Origin and the CSRF header on writes. */
export async function newAgent(app: Parameters<typeof request.agent>[0]): Promise<Agent> {
  const agent = request.agent(app) as Agent;
  const res = await agent.get('/auth/csrf').set('Origin', ORIGIN);
  agent.csrf = (res.body as { csrfToken: string }).csrfToken;
  agent.set('Origin', ORIGIN).set('X-CSRF-Token', agent.csrf);
  return agent;
}

/** An ISO date n days from today (UTC). */
export const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export const student = (over: Record<string, unknown> = {}) => ({
  name: 'Pema Sherpa',
  email: 'pema@example.com',
  password: 'chiya2083',
  profile: { guide: 'gurung', grade: 11, stream: 'science', subjects: ['english', 'nepali', 'maths', 'physics'], examDate: inDays(90), examDateExact: false, goal: 'keep-up' },
  ...over,
});

/** Signs up and verifies, leaving the agent logged in. */
export async function verifiedStudent(ctx: Awaited<ReturnType<typeof setup>>, over: Record<string, unknown> = {}) {
  const agent = await ctx.agent();
  const body = student(over);
  await agent.post('/auth/signup').send(body).expect(201);
  await agent.post('/auth/verify-email').send({ email: body.email, code: ctx.mail.lastCode(body.email) }).expect(200);
  return { agent, body };
}

/** Value of a Set-Cookie header by name, with its attributes. */
export function cookie(res: { headers: Record<string, unknown> }, name: string): string | undefined {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? (raw as string[]) : [];
  return list.find((c) => c.startsWith(`${name}=`));
}

/** Waits until a condition holds (for work the API finishes after it has answered). */
export async function until(check: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('condition not met in time');
    await new Promise((r) => setTimeout(r, 20));
  }
}
