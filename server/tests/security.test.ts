import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createLogger } from '../src/utils/logger.js';
import { cookie, MemoryMailer, ORIGIN, setup, student, TEST_DATABASE_URL, verifiedStudent } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setup>> | undefined;
afterEach(async () => { await ctx?.pool.end(); ctx = undefined; });

describe('rate limits (real production numbers)', () => {
  it('stops the 11th login try for one email within 15 minutes, but not other emails', async () => {
    ctx = await setup({ auth: 100, credential: 10 });
    const a = await ctx.agent();
    for (let i = 0; i < 10; i++) await a.post('/auth/login').send({ email: 'pema@example.com', password: 'wrong1234' }).expect(401);
    const r = await a.post('/auth/login').send({ email: 'pema@example.com', password: 'wrong1234' }).expect(429);
    expect(r.body.code).toBe('rate_limited');
    expect(r.headers.ratelimit).toBeDefined();
    await a.post('/auth/login').send({ email: 'other@example.com', password: 'wrong1234' }).expect(401);
  });

  it('limits each sensitive route: signup, verify, resend, forgot, verify-reset, reset', async () => {
    ctx = await setup({ auth: 1000, credential: 2 });
    const a = await ctx.agent();
    const routes: [string, object][] = [
      ['/auth/signup', student({ email: 'x' })],
      ['/auth/verify-email', { email: 'a@b.co', code: '123456' }],
      ['/auth/resend-verification', { email: 'a@b.co' }],
      ['/auth/forgot-password', { email: 'a@b.co' }],
      ['/auth/verify-reset-code', { email: 'a@b.co', code: '123456' }],
      ['/auth/reset-password', { resetToken: 'x'.repeat(43), password: 'abc12345' }],
    ];
    for (const [path, body] of routes) {
      await a.post(path).send(body);
      await a.post(path).send(body);
      const r = await a.post(path).send(body);
      expect(r.status, path).toBe(429);
    }
  });

  it('caps all /auth traffic per IP', async () => {
    ctx = await setup({ auth: 3, credential: 100 });
    const a = await ctx.agent(); // 1 request (csrf)
    await a.get('/auth/me').expect(401);
    await a.get('/auth/me').expect(401);
    await a.get('/auth/me').expect(429);
  });
});

describe('headers, CORS and errors', () => {
  it('sends security headers and hides Express', async () => {
    ctx = await setup();
    const r = await request(ctx.app).get('/health').expect(200);
    expect(r.body).toMatchObject({ status: 'ok', db: 'ok' });
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['strict-transport-security']).toBeDefined();
    expect(r.headers['content-security-policy']).toBeDefined();
    expect(r.headers['x-powered-by']).toBeUndefined();
  });

  it('allows credentials only for the configured origin', async () => {
    ctx = await setup();
    const ok = await request(ctx.app).options('/auth/login').set('Origin', ORIGIN).set('Access-Control-Request-Method', 'POST');
    expect(ok.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    const evil = await request(ctx.app).options('/auth/login').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'POST');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('refuses a write with no Origin or Referer at all', async () => {
    ctx = await setup();
    const a = await ctx.agent();
    const r = await request(ctx.app).post('/auth/login').set('Cookie', `piverse_csrf=${a.csrf}`).set('X-CSRF-Token', a.csrf)
      .send({ email: 'a@b.co', password: 'x' }).expect(403);
    expect(r.body.code).toBe('csrf');
  });

  it('rejects oversized and malformed bodies without leaking a stack', async () => {
    ctx = await setup();
    const a = await ctx.agent();
    const big = await a.post('/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(30_000) }).expect(413);
    expect(big.body.code).toBe('validation');
    const bad = await a.post('/auth/login').set('Content-Type', 'application/json').send('{"email":').expect(400);
    for (const b of [big.body, bad.body]) expect(JSON.stringify(b)).not.toMatch(/stack|at .*\.ts|node_modules/);
    const missing = await a.get('/nope').expect(404);
    expect(missing.body.code).toBe('not_found');
  });

  it('treats SQL in input as plain text', async () => {
    ctx = await setup();
    const a = await ctx.agent();
    await a.post('/auth/login').send({ email: "' OR 1=1 --", password: 'x' }).expect(400);
    await a.post('/auth/login').send({ email: 'pema@example.com', password: "' OR '1'='1" }).expect(401);
    await a.post('/auth/signup').send(student({ name: "Bob'); DROP TABLE users;--" })).expect(201);
    const { rows } = await ctx.pool.query('SELECT name FROM users');
    expect(rows[0].name).toBe("Bob'); DROP TABLE users;--");
  });
});

describe('cookie flags', () => {
  const base = {
    DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'p'.repeat(40), CODE_SECRET: 'q'.repeat(40),
    SMTP_HOST: 'smtp.example.com', SMTP_PORT: '587', SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM: 'PIVERSE <hello@piverse.app>',
  };
  async function verifiedCookies(envOver: Record<string, string>) {
    ctx = await setup();
    const env = loadEnv({ ...base, ...envOver });
    const mail = new MemoryMailer();
    const app = createApp({ env, pool: ctx.pool, mailer: mail, log: createLogger({ ...env, NODE_ENV: 'test' }), limits: { auth: 1000, credential: 1000 } });
    const origin = env.origins[0] ?? '';
    const a = request.agent(app);
    const { csrfToken } = (await a.get('/auth/csrf')).body as { csrfToken: string };
    // Secure cookies are not sent back over plain-http test requests, so send the CSRF cookie by hand
    a.set('Origin', origin).set('X-CSRF-Token', csrfToken).set('Cookie', `piverse_csrf=${csrfToken}`);
    await a.post('/auth/signup').send(student()).expect(201);
    return a.post('/auth/verify-email').send({ email: 'pema@example.com', code: mail.lastCode('pema@example.com') }).expect(200);
  }

  it('are Secure + SameSite=Lax in production', async () => {
    const r = await verifiedCookies({ NODE_ENV: 'production', CLIENT_ORIGIN: 'https://piverse.app' });
    for (const name of ['piverse_at', 'piverse_rt']) {
      expect(cookie(r, name)).toMatch(/; Secure/);
      expect(cookie(r, name)).toMatch(/SameSite=Lax/);
      expect(cookie(r, name)).toMatch(/HttpOnly/);
    }
  });

  it('are SameSite=None + Secure when the frontend lives on another site', async () => {
    const r = await verifiedCookies({ NODE_ENV: 'production', CLIENT_ORIGIN: 'https://piverse.vercel.app', COOKIE_SAMESITE: 'none' });
    expect(cookie(r, 'piverse_rt')).toMatch(/SameSite=None/);
    expect(cookie(r, 'piverse_rt')).toMatch(/; Secure/);
  });
});

describe('logs', () => {
  it('never contain passwords, codes, tokens or cookies', async () => {
    const logs: string[] = [];
    ctx = await setup({}, logs);
    const { agent } = await verifiedStudent(ctx);
    const code = ctx.mail.lastCode('pema@example.com');
    const refreshed = await agent.post('/auth/refresh').expect(200);
    await agent.post('/auth/login').send({ email: 'pema@example.com', password: 'wrong1234' }).expect(401);
    await agent.post('/auth/forgot-password').send({ email: 'pema@example.com' }).expect(204);
    const all = logs.join('\n');
    expect(all.length).toBeGreaterThan(100);
    const secrets = ['chiya2083', 'wrong1234', code, agent.csrf,
      cookie(refreshed, 'piverse_rt')?.split(';')[0]?.split('=')[1] ?? 'none',
      cookie(refreshed, 'piverse_at')?.split(';')[0]?.split('=')[1] ?? 'none'];
    for (const s of secrets) expect(all.includes(s), `log leaked ${s.slice(0, 6)}…`).toBe(false);
  });
});
