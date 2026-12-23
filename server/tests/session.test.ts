import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cookie, newAgent, setup, student, verifiedStudent } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.pool.end());

const rt = (res: { headers: Record<string, unknown> }) => cookie(res, 'piverse_rt')?.split(';')[0]?.slice('piverse_rt='.length) ?? '';

describe('POST /auth/login', () => {
  it('logs in with any email casing and sets both cookies', async () => {
    await verifiedStudent(ctx);
    const a = await ctx.agent();
    const res = await a.post('/auth/login').send({ email: ' PEMA@example.com', password: 'chiya2083' }).expect(200);
    expect(res.body.user.email).toBe('pema@example.com');
    expect(cookie(res, 'piverse_at')).toMatch(/HttpOnly/);
    expect(rt(res)).toMatch(/^[\w-]{43}$/);
    await a.get('/auth/me').expect(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await verifiedStudent(ctx);
    const a = await ctx.agent();
    const wrong = await a.post('/auth/login').send({ email: 'pema@example.com', password: 'wrong1234' }).expect(401);
    const ghost = await a.post('/auth/login').send({ email: 'ghost@example.com', password: 'wrong1234' }).expect(401);
    const strip = (b: Record<string, unknown>) => ({ ...b, requestId: undefined });
    expect(strip(wrong.body)).toEqual(strip(ghost.body));
    expect(wrong.body.code).toBe('invalid_credentials');
  });

  it('refuses an unverified account with the right password and mails a fresh code', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student()).expect(201);
    await ctx.pool.query("UPDATE verification_codes SET created_at = now() - interval '61 seconds'");
    const res = await a.post('/auth/login').send({ email: 'pema@example.com', password: 'chiya2083' }).expect(403);
    expect(res.body.code).toBe('email_not_verified');
    expect(cookie(res, 'piverse_at')).toBeUndefined();
    expect(ctx.mail.sent).toHaveLength(2);
    // a wrong password on an unverified account still looks like any wrong password
    await a.post('/auth/login').send({ email: 'pema@example.com', password: 'nope12345' }).expect(401);
  });

  it('rejects invalid input', async () => {
    const a = await ctx.agent();
    const r = await a.post('/auth/login').send({ email: 'nope', password: 'x' }).expect(400);
    expect(r.body).toMatchObject({ code: 'validation', field: 'email' });
    await a.post('/auth/login').send({ email: 'a@b.co' }).expect(400);
  });

  it('supports several devices at once', async () => {
    await verifiedStudent(ctx);
    const phone = await ctx.agent();
    const laptop = await ctx.agent();
    await phone.post('/auth/login').send({ email: 'pema@example.com', password: 'chiya2083' }).expect(200);
    await laptop.post('/auth/login').send({ email: 'pema@example.com', password: 'chiya2083' }).expect(200);
    await phone.get('/auth/me').expect(200);
    await laptop.get('/auth/me').expect(200);
  });
});

describe('GET /auth/me', () => {
  it('needs a valid access cookie', async () => {
    const a = await ctx.agent();
    await a.get('/auth/me').expect(401);
  });

  it('rejects tampered, unsigned and wrongly signed tokens', async () => {
    const { agent } = await verifiedStudent(ctx);
    const real = await agent.post('/auth/refresh').expect(200);
    const at = (cookie(real, 'piverse_at') ?? '').split(';')[0]?.slice('piverse_at='.length) ?? '';
    const [h, p] = at.split('.');
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${p}.`;
    const flipped = `${h}.${p}.${'A'.repeat(43)}`;
    for (const bad of [none, flipped, 'garbage']) {
      const fresh = await ctx.agent();
      await fresh.get('/auth/me').set('Cookie', `piverse_at=${bad}`).expect(401);
    }
    const fresh = await ctx.agent();
    await fresh.get('/auth/me').set('Cookie', `piverse_at=${at}`).expect(200);
  });
});

describe('POST /auth/refresh', () => {
  it('rotates: new refresh token, old one dead, user returned', async () => {
    const { agent } = await verifiedStudent(ctx);
    const first = await agent.post('/auth/refresh').expect(200);
    const second = await agent.post('/auth/refresh').expect(200);
    expect(rt(first)).not.toBe(rt(second));
    expect(second.body.user.email).toBe('pema@example.com');
    const { rows } = await ctx.pool.query('SELECT count(*)::int AS n FROM sessions WHERE revoked_at IS NULL');
    expect(rows[0].n).toBe(1);
  });

  it('treats a replayed refresh token as theft and revokes the whole family', async () => {
    const { agent } = await verifiedStudent(ctx);
    const stolen = rt(await agent.post('/auth/refresh').expect(200));
    await agent.post('/auth/refresh').expect(200); // the student refreshes; "stolen" is now used up
    const thief = await ctx.agent();
    const r = await thief.post('/auth/refresh').set('Cookie', `piverse_rt=${stolen}`).expect(401);
    expect(cookie(r, 'piverse_rt')).toMatch(/Expires=Thu, 01 Jan 1970/);
    await agent.post('/auth/refresh').expect(401); // the student's current token died with the family
    await agent.get('/auth/me').expect(401);
  });

  it('rejects an expired refresh token', async () => {
    const { agent } = await verifiedStudent(ctx);
    await ctx.pool.query("UPDATE sessions SET expires_at = now() - interval '1 second'");
    await agent.post('/auth/refresh').expect(401);
  });

  it('rejects a missing or unknown refresh token', async () => {
    const a = await ctx.agent();
    await a.post('/auth/refresh').expect(401);
    await a.post('/auth/refresh').set('Cookie', `piverse_rt=${'x'.repeat(43)}`).expect(401);
  });

  it('serialises two simultaneous refreshes with one token: one wins, the replay revokes the family', async () => {
    const { agent } = await verifiedStudent(ctx);
    const token = rt(await agent.post('/auth/refresh').expect(200));
    const [a, b] = await Promise.all([
      (await newAgent(ctx.app)).post('/auth/refresh').set('Cookie', `piverse_rt=${token}`),
      (await newAgent(ctx.app)).post('/auth/refresh').set('Cookie', `piverse_rt=${token}`),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 401]);
    const { rows } = await ctx.pool.query('SELECT count(*)::int AS n FROM sessions WHERE revoked_at IS NULL');
    expect(rows[0].n).toBe(0);
  });

  it('lets refreshes that arrive one after another (as the client serialises tabs) all succeed', async () => {
    const { agent } = await verifiedStudent(ctx);
    for (let i = 0; i < 5; i++) await agent.post('/auth/refresh').expect(200);
    await agent.get('/auth/me').expect(200);
  });
});

describe('POST /auth/logout', () => {
  it('revokes this session, clears cookies, and kills the old access token too', async () => {
    const { agent } = await verifiedStudent(ctx);
    const before = await agent.post('/auth/refresh').expect(200);
    const oldRt = rt(before);
    const oldAt = (cookie(before, 'piverse_at') ?? '').split(';')[0] ?? '';
    const res = await agent.post('/auth/logout').expect(204);
    expect(cookie(res, 'piverse_at')).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(cookie(res, 'piverse_rt')).toMatch(/Expires=Thu, 01 Jan 1970/);
    const other = await ctx.agent();
    await other.post('/auth/refresh').set('Cookie', `piverse_rt=${oldRt}`).expect(401);
    const other2 = await ctx.agent();
    await other2.get('/auth/me').set('Cookie', oldAt).expect(401);
  });

  it('leaves other devices signed in', async () => {
    const { agent } = await verifiedStudent(ctx);
    const laptop = await ctx.agent();
    await laptop.post('/auth/login').send({ email: 'pema@example.com', password: 'chiya2083' }).expect(200);
    await agent.post('/auth/logout').expect(204);
    await laptop.get('/auth/me').expect(200);
  });
});
