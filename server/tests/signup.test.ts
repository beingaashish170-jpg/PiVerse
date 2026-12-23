import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cookie, inDays, ORIGIN, setup, student } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.pool.end());

describe('POST /auth/signup', () => {
  it('creates an unverified account, hashes the password and emails a code', async () => {
    const a = await ctx.agent();
    const res = await a.post('/auth/signup').send(student({ email: '  Pema@Example.COM ', phone: '+977 981-234-5678' })).expect(201);
    expect(res.body).toEqual({ email: 'pema@example.com' });
    expect(cookie(res, 'piverse_at')).toBeUndefined();
    const { rows } = await ctx.pool.query('SELECT email, phone, phone_verified_at, email_verified_at, password_hash FROM users');
    expect(rows[0]).toMatchObject({ email: 'pema@example.com', phone: '+9779812345678', phone_verified_at: null, email_verified_at: null });
    expect(rows[0].password_hash).toMatch(/^\$argon2id\$/);
    expect(ctx.mail.sent).toHaveLength(1);
    expect(ctx.mail.lastCode('pema@example.com')).toMatch(/^\d{6}$/);
    const codes = await ctx.pool.query('SELECT code_hash FROM verification_codes');
    expect(codes.rows[0].code_hash).not.toContain(ctx.mail.lastCode('pema@example.com'));
  });

  it('allows no phone, and an empty phone', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student()).expect(201);
    await a.post('/auth/signup').send(student({ email: 'b@example.com', phone: '' })).expect(201);
    const { rows } = await ctx.pool.query('SELECT phone FROM users');
    expect(rows.map((r) => r.phone)).toEqual([null, null]);
  });

  it('rejects a duplicate email in any case', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student()).expect(201);
    const res = await a.post('/auth/signup').send(student({ email: 'PEMA@example.com' })).expect(409);
    expect(res.body).toMatchObject({ code: 'email_taken', field: 'email' });
  });

  it.each([
    ['invalid email', { email: 'not-an-email' }, 'email'],
    ['invalid phone', { phone: '0123' }, 'phone'],
    ['weak password', { password: 'password' }, 'password'],
    ['short password', { password: 'ab1' }, 'password'],
    ['password equal to email', { email: 'abc12345@x.co', password: 'abc12345@x.co' }, 'password'],
    ['unknown field (mass assignment)', { role: 'admin' }, undefined],
    ['grade 11 without stream', { profile: { guide: 'bahun', grade: 11, subjects: [], examDate: inDays(60), examDateExact: false, goal: 'keep-up' } }, 'profile.stream'],
    ['unknown subject', { profile: { guide: 'bahun', grade: 9, subjects: ['hacking'], examDate: inDays(60), examDateExact: false, goal: 'keep-up' } }, 'profile.subjects.0'],
    ['unknown guide', { profile: { guide: 'dhaka', grade: 9, subjects: [], examDate: inDays(60), examDateExact: false, goal: 'keep-up' } }, 'profile.guide'],
    ['exam date in the past', { profile: { guide: 'newar', grade: 10, subjects: [], examDate: inDays(-2), examDateExact: true, goal: 'board-exam' } }, 'profile.examDate'],
    ['exam date over 3 years away', { profile: { guide: 'newar', grade: 10, subjects: [], examDate: inDays(1200), examDateExact: true, goal: 'board-exam' } }, 'profile.examDate'],
    ['exam date not a real date', { profile: { guide: 'newar', grade: 10, subjects: [], examDate: '2027-02-30', examDateExact: true, goal: 'board-exam' } }, 'profile.examDate'],
    ['old daily minutes field', { profile: { guide: 'newar', grade: 10, subjects: [], examDate: inDays(60), examDateExact: false, dailyMinutes: 30, goal: 'keep-up' } }, undefined],
  ])('rejects %s', async (_label, over, field) => {
    const a = await ctx.agent();
    const res = await a.post('/auth/signup').send(student(over)).expect(400);
    expect(res.body.code).toBe('validation');
    if (field) expect(res.body.field).toBe(field);
  });
});

describe('POST /auth/verify-email', () => {
  it('verifies, logs the student in and returns the public user', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student({ phone: '9812345678' })).expect(201);
    const res = await a.post('/auth/verify-email').send({ email: 'pema@example.com', code: ctx.mail.lastCode('pema@example.com') }).expect(200);
    expect(res.body.user).toMatchObject({ email: 'pema@example.com', emailVerified: true, phone: '+9779812345678', name: 'Pema Sherpa', xp: 0 });
    expect(res.body.user.profile).toMatchObject({ guide: 'gurung', grade: 11, stream: 'science', examDate: inDays(90), examDateExact: false, goal: 'keep-up' });
    expect(res.body.user.photo).toBeNull();
    expect(JSON.stringify(res.body)).not.toMatch(/hash|argon/i);
    expect(cookie(res, 'piverse_at')).toMatch(/HttpOnly/);
    expect(cookie(res, 'piverse_at')).toMatch(/Path=\//);
    expect(cookie(res, 'piverse_rt')).toMatch(/HttpOnly/);
    expect(cookie(res, 'piverse_rt')).toMatch(/Path=\/auth/);
    expect(cookie(res, 'piverse_rt')).toMatch(/SameSite=Lax/);
    await a.get('/auth/me').expect(200);
  });

  it('rejects a wrong code, and locks the code after 5 wrong tries', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student()).expect(201);
    const code = ctx.mail.lastCode('pema@example.com');
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const r = await a.post('/auth/verify-email').send({ email: 'pema@example.com', code: wrong }).expect(400);
      expect(r.body.code).toBe('invalid_code');
    }
    await a.post('/auth/verify-email').send({ email: 'pema@example.com', code }).expect(400);
  });

  it('rejects an expired code', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student()).expect(201);
    await ctx.pool.query("UPDATE verification_codes SET expires_at = now() - interval '1 second'");
    await a.post('/auth/verify-email').send({ email: 'pema@example.com', code: ctx.mail.lastCode('pema@example.com') }).expect(400);
  });

  it('rejects a code used twice, and a code for an unknown email', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student()).expect(201);
    const code = ctx.mail.lastCode('pema@example.com');
    await a.post('/auth/verify-email').send({ email: 'pema@example.com', code }).expect(200);
    await a.post('/auth/verify-email').send({ email: 'pema@example.com', code }).expect(400);
    await a.post('/auth/verify-email').send({ email: 'nobody@example.com', code }).expect(400);
  });
});

describe('POST /auth/resend-verification', () => {
  it('respects the 60 s cooldown, then sends a new code that replaces the old one', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send(student()).expect(201);
    const first = ctx.mail.lastCode('pema@example.com');
    await a.post('/auth/resend-verification').send({ email: 'pema@example.com' }).expect(204);
    expect(ctx.mail.sent).toHaveLength(1);
    await ctx.pool.query("UPDATE verification_codes SET created_at = now() - interval '61 seconds'");
    await a.post('/auth/resend-verification').send({ email: 'pema@example.com' }).expect(204);
    expect(ctx.mail.sent).toHaveLength(2);
    const second = ctx.mail.lastCode('pema@example.com');
    if (first !== second) await a.post('/auth/verify-email').send({ email: 'pema@example.com', code: first }).expect(400);
    await a.post('/auth/verify-email').send({ email: 'pema@example.com', code: second }).expect(200);
    const live = await ctx.pool.query('SELECT count(*)::int AS n FROM verification_codes WHERE consumed_at IS NULL');
    expect(live.rows[0].n).toBe(0);
  });

  it('answers 204 for unknown and already-verified emails without sending', async () => {
    const a = await ctx.agent();
    await a.post('/auth/resend-verification').send({ email: 'ghost@example.com' }).expect(204);
    await a.post('/auth/signup').send(student()).expect(201);
    await a.post('/auth/verify-email').send({ email: 'pema@example.com', code: ctx.mail.lastCode('pema@example.com') }).expect(200);
    await ctx.pool.query("UPDATE verification_codes SET created_at = now() - interval '61 seconds'");
    await a.post('/auth/resend-verification').send({ email: 'pema@example.com' }).expect(204);
    expect(ctx.mail.sent).toHaveLength(1);
  });
});

describe('CSRF', () => {
  it('rejects writes without the token, with a wrong token, or from another origin', async () => {
    const a = await ctx.agent();
    const body = student();
    let r = await a.post('/auth/signup').set('X-CSRF-Token', '').send(body).expect(403);
    expect(r.body.code).toBe('csrf');
    await a.post('/auth/signup').set('X-CSRF-Token', 'x'.repeat(43)).send(body).expect(403);
    r = await a.post('/auth/signup').set('Origin', 'https://evil.example').send(body).expect(403);
    expect(r.body.code).toBe('csrf');
    await a.post('/auth/signup').set('Origin', ORIGIN).send(body).expect(201);
  });
});
