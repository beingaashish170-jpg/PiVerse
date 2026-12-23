import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inDays, setup, until, verifiedStudent } from './helpers.js';

const settle = () => new Promise((r) => setTimeout(r, 200));

let ctx: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.pool.end());

const EMAIL = 'pema@example.com';

async function resetCode() {
  const a = await ctx.agent();
  const before = ctx.mail.sent.length;
  await a.post('/auth/forgot-password').send({ email: EMAIL }).expect(204);
  await until(() => ctx.mail.sent.length > before); // the email is sent after the reply
  return { a, code: ctx.mail.lastCode(EMAIL) };
}

describe('POST /auth/forgot-password', () => {
  it('answers 204 for an unknown email and sends nothing', async () => {
    const a = await ctx.agent();
    const r = await a.post('/auth/forgot-password').send({ email: 'ghost@example.com' }).expect(204);
    expect(r.text).toBe('');
    await settle();
    expect(ctx.mail.sent).toHaveLength(0);
  });

  it('answers 204 for a known email and mails a reset code', async () => {
    await verifiedStudent(ctx);
    await resetCode();
    expect(ctx.mail.sent.at(-1)?.subject).toMatch(/reset code/);
    expect(ctx.mail.sent).toHaveLength(2);
  });

  it('keeps the 60 s cooldown', async () => {
    await verifiedStudent(ctx);
    const { a } = await resetCode();
    await a.post('/auth/forgot-password').send({ email: EMAIL }).expect(204);
    await settle();
    expect(ctx.mail.sent).toHaveLength(2);
  });
});

describe('POST /auth/verify-reset-code', () => {
  it('returns a reset token for the right code, once', async () => {
    await verifiedStudent(ctx);
    const { a, code } = await resetCode();
    const r = await a.post('/auth/verify-reset-code').send({ email: EMAIL, code }).expect(200);
    expect(r.body.resetToken).toMatch(/^[\w-]{43}$/);
    await a.post('/auth/verify-reset-code').send({ email: EMAIL, code }).expect(400);
  });

  it('rejects a wrong code, and locks after 5 tries', async () => {
    await verifiedStudent(ctx);
    const { a, code } = await resetCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await a.post('/auth/verify-reset-code').send({ email: EMAIL, code: wrong }).expect(400);
    await a.post('/auth/verify-reset-code').send({ email: EMAIL, code }).expect(400);
  });

  it('rejects an expired code', async () => {
    await verifiedStudent(ctx);
    const { a, code } = await resetCode();
    await ctx.pool.query("UPDATE verification_codes SET expires_at = now() - interval '1 second' WHERE purpose = 'reset_password'");
    await a.post('/auth/verify-reset-code').send({ email: EMAIL, code }).expect(400);
  });

  it('never accepts an email-verification code as a reset code', async () => {
    const a = await ctx.agent();
    await a.post('/auth/signup').send({
      name: 'Pema Sherpa', email: EMAIL, password: 'chiya2083',
      profile: { guide: 'bahun', grade: 9, subjects: [], examDate: inDays(30), examDateExact: true, goal: 'keep-up' },
    }).expect(201);
    const verifyCode = ctx.mail.lastCode(EMAIL);
    await a.post('/auth/forgot-password').send({ email: EMAIL }).expect(204);
    await until(() => ctx.mail.sent.length === 2);
    const resetCodeSent = ctx.mail.lastCode(EMAIL);
    if (verifyCode !== resetCodeSent) {
      await a.post('/auth/verify-reset-code').send({ email: EMAIL, code: verifyCode }).expect(400);
    }
    // and the code rows are kept apart by purpose
    const { rows } = await ctx.pool.query('SELECT purpose FROM verification_codes WHERE consumed_at IS NULL ORDER BY purpose');
    expect(rows.map((r) => r.purpose)).toEqual(['reset_password', 'verify_email']);
  });
});

describe('POST /auth/reset-password', () => {
  async function token() {
    const { a, code } = await resetCode();
    const r = await a.post('/auth/verify-reset-code').send({ email: EMAIL, code }).expect(200);
    return { a, resetToken: r.body.resetToken as string };
  }

  it('sets the new password, rejects the old one, and signs out every device', async () => {
    const { agent: phone } = await verifiedStudent(ctx);
    const laptop = await ctx.agent();
    await laptop.post('/auth/login').send({ email: EMAIL, password: 'chiya2083' }).expect(200);
    const { a, resetToken } = await token();
    await a.post('/auth/reset-password').send({ resetToken, password: 'newroute2084' }).expect(204);
    await phone.get('/auth/me').expect(401);
    await laptop.post('/auth/refresh').expect(401);
    await a.post('/auth/login').send({ email: EMAIL, password: 'chiya2083' }).expect(401);
    await a.post('/auth/login').send({ email: EMAIL, password: 'newroute2084' }).expect(200);
  });

  it('accepts a reset token only once', async () => {
    await verifiedStudent(ctx);
    const { a, resetToken } = await token();
    await a.post('/auth/reset-password').send({ resetToken, password: 'newroute2084' }).expect(204);
    const r = await a.post('/auth/reset-password').send({ resetToken, password: 'another2085' }).expect(400);
    expect(r.body.code).toBe('invalid_code');
  });

  it('rejects an expired reset token', async () => {
    await verifiedStudent(ctx);
    const { a, resetToken } = await token();
    await ctx.pool.query("UPDATE verification_codes SET expires_at = now() - interval '1 second' WHERE purpose = 'reset_grant'");
    await a.post('/auth/reset-password').send({ resetToken, password: 'newroute2084' }).expect(400);
  });

  it('rejects a weak new password and keeps the token usable', async () => {
    await verifiedStudent(ctx);
    const { a, resetToken } = await token();
    const r = await a.post('/auth/reset-password').send({ resetToken, password: 'short' }).expect(400);
    expect(r.body.field).toBe('password');
    await a.post('/auth/reset-password').send({ resetToken, password: EMAIL }).expect(400);
    await a.post('/auth/reset-password').send({ resetToken, password: 'newroute2084' }).expect(204);
  });

  it('rejects a made-up token', async () => {
    const a = await ctx.agent();
    await a.post('/auth/reset-password').send({ resetToken: 'x'.repeat(43), password: 'newroute2084' }).expect(400);
  });
});
