import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cookie, setup, verifiedStudent, type Agent } from './helpers.js';

const ADMIN_ORIGIN = 'http://localhost:5174';
type Ctx = Awaited<ReturnType<typeof setup>>;

/** A browser on the admin panel: its own origin and CSRF token. */
async function adminAgent(ctx: Ctx): Promise<Agent> {
  const agent = request.agent(ctx.app) as Agent;
  const res = await agent.get('/admin/auth/csrf').set('Origin', ADMIN_ORIGIN);
  agent.csrf = (res.body as { csrfToken: string }).csrfToken;
  agent.set('Origin', ADMIN_ORIGIN).set('X-CSRF-Token', agent.csrf);
  return agent;
}

/** The token from the latest invite email to this address (it sits after # in the link). */
function inviteToken(ctx: Ctx, to: string): string {
  const m = ctx.mail.sent.filter((x) => x.to === to).at(-1);
  const token = m ? /\/invite#([A-Za-z0-9_-]{43})/.exec(m.text)?.[1] : undefined;
  if (!token) throw new Error(`no invite mailed to ${to}`);
  return token;
}

/** Invites (from an admin agent, or the command line when none) and accepts, returning the new member's agent. */
async function join(ctx: Ctx, email: string, role: 'admin' | 'editor' | 'reviewer', by?: Agent, name = 'Sita Rai') {
  if (by) await by.post('/admin/team/invites').send({ email, role }).expect(201);
  else await cliInvite(ctx, email, role);
  const agent = await adminAgent(ctx);
  const res = await agent.post('/admin/auth/invite/accept').send({ token: inviteToken(ctx, email), name, password: 'himal2083' }).expect(201);
  return { agent, id: (res.body as { staff: { id: string } }).staff.id };
}

/** What `npm run admin:invite` does, through the same service. */
async function cliInvite(ctx: Ctx, email: string, role: 'admin' | 'editor' | 'reviewer' = 'admin') {
  const { createStaffService } = await import('../src/services/staffService.js');
  const { ADMIN_TOKENS, createTokenService } = await import('../src/services/tokenService.js');
  const { createLogger } = await import('../src/utils/logger.js');
  const { testEnv } = await import('./helpers.js');
  const staff = createStaffService({ pool: ctx.pool, mailer: ctx.mail, log: createLogger(testEnv), tokens: createTokenService(ctx.pool, testEnv.JWT_SECRET, ADMIN_TOKENS), adminOrigin: ADMIN_ORIGIN });
  return staff.inviteFromCommandLine(email, role);
}

describe('admin panel', () => {
  let ctx: Ctx;
  beforeEach(async () => {
    ctx = await setup();
  });
  afterEach(async () => {
    await ctx.pool.end();
  });

  it('lets the first admin in through a command-line invite, signed in with admin-only cookies', async () => {
    const { link } = await cliInvite(ctx, 'aashish@example.com');
    expect(link).toMatch(/^http:\/\/localhost:5174\/invite#[A-Za-z0-9_-]{43}$/);
    const agent = await adminAgent(ctx);
    const token = inviteToken(ctx, 'aashish@example.com');
    const check = await agent.post('/admin/auth/invite/check').send({ token }).expect(200);
    expect(check.body).toEqual({ email: 'aashish@example.com', role: 'admin', invitedBy: null });
    const res = await agent.post('/admin/auth/invite/accept').send({ token, name: 'Aashish', password: 'himal2083' }).expect(201);
    expect(cookie(res, 'piverse_admin_at')).toMatch(/Path=\/admin;.*HttpOnly/);
    expect(cookie(res, 'piverse_admin_rt')).toMatch(/Path=\/admin\/auth;.*HttpOnly/);
    expect(cookie(res, 'piverse_at')).toBeUndefined();
    const me = await agent.get('/admin/auth/me').expect(200);
    expect(me.body.staff).toMatchObject({ email: 'aashish@example.com', name: 'Aashish', role: 'admin', active: true });
    expect(me.body.staff.password_hash).toBeUndefined();
  });

  it('uses an invite once, and refuses expired or cancelled ones', async () => {
    const { agent: admin } = await join(ctx, 'aashish@example.com', 'admin');
    const first = await admin.post('/admin/team/invites').send({ email: 'sita@example.com', role: 'editor' }).expect(201);
    const token = inviteToken(ctx, 'sita@example.com');
    const a = await adminAgent(ctx);
    await a.post('/admin/auth/invite/accept').send({ token, name: 'Sita', password: 'himal2083' }).expect(201);
    const again = await (await adminAgent(ctx)).post('/admin/auth/invite/accept').send({ token, name: 'Sita', password: 'himal2083' }).expect(400);
    expect(again.body.code).toBe('invalid_invite');
    expect(first.body.emailed).toBe(true);

    await admin.post('/admin/team/invites').send({ email: 'ram@example.com', role: 'reviewer' }).expect(201);
    await ctx.pool.query("UPDATE staff_invites SET expires_at = now() - interval '1 minute' WHERE email = 'ram@example.com'");
    expect((await a.post('/admin/auth/invite/check').send({ token: inviteToken(ctx, 'ram@example.com') }).expect(400)).body.code).toBe('invalid_invite');

    const hari = await admin.post('/admin/team/invites').send({ email: 'hari@example.com', role: 'editor' }).expect(201);
    await admin.post(`/admin/team/invites/${hari.body.id}/revoke`).expect(204);
    await a.post('/admin/auth/invite/check').send({ token: inviteToken(ctx, 'hari@example.com') }).expect(400);
  });

  it('replaces an old invite when a new one is sent, and refuses someone already on the team', async () => {
    const { agent: admin } = await join(ctx, 'aashish@example.com', 'admin');
    await admin.post('/admin/team/invites').send({ email: 'sita@example.com', role: 'editor' }).expect(201);
    const old = inviteToken(ctx, 'sita@example.com');
    await admin.post('/admin/team/invites').send({ email: 'sita@example.com', role: 'reviewer' }).expect(201);
    await admin.post('/admin/auth/invite/check').send({ token: old }).expect(400);
    const team = await admin.get('/admin/team').expect(200);
    expect(team.body.invites).toHaveLength(1);
    expect(team.body.invites[0]).toMatchObject({ email: 'sita@example.com', role: 'reviewer', invitedBy: 'Sita Rai' });
    const dup = await admin.post('/admin/team/invites').send({ email: 'aashish@example.com', role: 'editor' }).expect(409);
    expect(dup.body).toMatchObject({ code: 'email_taken', field: 'email' });
  });

  it('logs in with the right password only, and keeps turned-off accounts out without revealing them', async () => {
    const { agent: admin } = await join(ctx, 'aashish@example.com', 'admin');
    const { id } = await join(ctx, 'sita@example.com', 'editor', admin);
    const a = await adminAgent(ctx);
    expect((await a.post('/admin/auth/login').send({ email: 'sita@example.com', password: 'wrong-pass1' }).expect(401)).body.code).toBe('invalid_credentials');
    expect((await a.post('/admin/auth/login').send({ email: 'nobody@example.com', password: 'himal2083' }).expect(401)).body.code).toBe('invalid_credentials');
    await a.post('/admin/auth/login').send({ email: 'sita@example.com', password: 'himal2083' }).expect(200);

    await admin.put(`/admin/team/members/${id}`).send({ active: false }).expect(200);
    await a.get('/admin/auth/me').expect(401); // signed out at once
    await a.post('/admin/auth/refresh').expect(401);
    const b = await adminAgent(ctx);
    expect((await b.post('/admin/auth/login').send({ email: 'sita@example.com', password: 'wrong-pass1' }).expect(401)).body.code).toBe('invalid_credentials');
    expect((await b.post('/admin/auth/login').send({ email: 'sita@example.com', password: 'himal2083' }).expect(403)).body.code).toBe('account_disabled');
  });

  it('keeps student and staff sessions apart', async () => {
    const { agent: student } = await verifiedStudent(ctx);
    await student.get('/auth/me').expect(200);
    await student.get('/admin/auth/me').set('Origin', ADMIN_ORIGIN).expect(401);

    const { agent: admin } = await join(ctx, 'aashish@example.com', 'admin');
    await admin.get('/auth/me').expect(401);
    // a student's access token, sent as the admin cookie, fails on its audience
    const login = await (await ctx.agent()).post('/auth/login').send({ email: 'pema@example.com', password: 'chiya2083' }).expect(200);
    const studentToken = /piverse_at=([^;]+)/.exec(cookie(login, 'piverse_at') ?? '')?.[1];
    expect(studentToken).toBeTruthy();
    await request(ctx.app).get('/admin/auth/me').set('Origin', ADMIN_ORIGIN).set('Cookie', `piverse_admin_at=${studentToken}`).expect(401);
  });

  it('refuses admin calls from any origin but the admin panel', async () => {
    const { agent: admin } = await join(ctx, 'aashish@example.com', 'admin');
    const res = await admin.get('/admin/team').set('Origin', 'http://localhost:5173').expect(403);
    expect(res.body.code).toBe('forbidden');
    await admin.post('/admin/team/invites').set('Origin', 'https://evil.example').send({ email: 'x@example.com', role: 'editor' }).expect(403);
  });

  it('lets only admins manage the team', async () => {
    const { agent: admin } = await join(ctx, 'aashish@example.com', 'admin');
    const { agent: editor } = await join(ctx, 'sita@example.com', 'editor', admin);
    expect((await editor.get('/admin/team').expect(403)).body.code).toBe('forbidden');
    await editor.post('/admin/team/invites').send({ email: 'x@example.com', role: 'admin' }).expect(403);
    await editor.get('/admin/auth/me').expect(200);
  });

  it('never lets the team lose its last admin, even when two admins demote each other at once', async () => {
    const { agent: a, id: aId } = await join(ctx, 'aashish@example.com', 'admin', undefined, 'Aashish');
    const { agent: b, id: bId } = await join(ctx, 'sita@example.com', 'admin', a);
    expect((await a.put(`/admin/team/members/${aId}`).send({ role: 'editor' }).expect(400)).body.message).toMatch(/your own/);
    const [x, y] = await Promise.all([
      a.put(`/admin/team/members/${bId}`).send({ role: 'editor' }),
      b.put(`/admin/team/members/${aId}`).send({ role: 'editor' }),
    ]);
    // one wins; the other is refused, as "last admin" (400) or, if it started after the first committed, as no longer an admin (403)
    const [ok, refused] = [x.status, y.status].sort();
    expect(ok).toBe(200);
    expect([400, 403]).toContain(refused);
    const { rows } = await ctx.pool.query("SELECT count(*)::int AS n FROM staff WHERE role = 'admin' AND disabled_at IS NULL");
    expect(rows[0].n).toBe(1);
  });

  it('rotates admin refresh tokens and records who did what', async () => {
    const { agent: admin } = await join(ctx, 'aashish@example.com', 'admin');
    const r = await admin.post('/admin/auth/refresh').expect(200);
    expect(cookie(r, 'piverse_admin_rt')).toMatch(/Path=\/admin\/auth/);
    await admin.post('/admin/team/invites').send({ email: 'sita@example.com', role: 'editor' }).expect(201);
    const { rows } = await ctx.pool.query('SELECT action, target FROM staff_audit ORDER BY id');
    expect(rows.map((x) => x.action)).toEqual(['invite.create', 'invite.accept', 'invite.create']);
    await admin.post('/admin/auth/logout').expect(204);
    await admin.get('/admin/auth/me').expect(401);
  });
});

describe('admin panel, review fixes', () => {
  it('limits sign-in attempts, not everyday work in the panel', async () => {
    const ctx = await setup({ auth: 4 });
    try {
      const { agent } = await join(ctx, 'aashish@example.com', 'admin', undefined, 'Aashish Shrestha'); // 2 sign-in calls
      for (let i = 0; i < 6; i++) await agent.get('/admin/team').expect(200);
    } finally {
      await ctx.pool.end();
    }
  });

  it('stops an admin who was demoted a moment ago from changing anyone', async () => {
    const ctx = await setup();
    try {
      const { agent: a } = await join(ctx, 'a@example.com', 'admin', undefined, 'Aashish Shrestha');
      const { id: bId } = await join(ctx, 'b@example.com', 'admin', a, 'Bina Gurung');
      const { id: cId } = await join(ctx, 'c@example.com', 'editor', a, 'Chandra Rai');
      // b's request was already past requireStaff (it read b as admin) when a's demotion committed
      const { createStaffService } = await import('../src/services/staffService.js');
      const { ADMIN_TOKENS, createTokenService } = await import('../src/services/tokenService.js');
      const { createLogger } = await import('../src/utils/logger.js');
      const { testEnv } = await import('./helpers.js');
      const staff = createStaffService({ pool: ctx.pool, mailer: ctx.mail, log: createLogger(testEnv), tokens: createTokenService(ctx.pool, testEnv.JWT_SECRET, ADMIN_TOKENS), adminOrigin: ADMIN_ORIGIN });
      const staleB = await staff.actor(bId);
      await a.put(`/admin/team/members/${bId}`).send({ role: 'editor' }).expect(200);
      await expect(staff.changeMember(staleB, cId, { role: 'admin' }, null)).rejects.toMatchObject({ code: 'forbidden' });
    } finally {
      await ctx.pool.end();
    }
  });

  it('answers two invites to the same email at once without a server error', async () => {
    const ctx = await setup();
    try {
      const { agent } = await join(ctx, 'a@example.com', 'admin', undefined, 'Aashish Shrestha');
      const codes = await Promise.all([1, 2, 3].map(() => agent.post('/admin/team/invites').send({ email: 'sita@example.com', role: 'editor' }).then((r) => r.status)));
      expect(codes.every((c) => c === 201)).toBe(true);
      const { rows } = await ctx.pool.query("SELECT count(*)::int AS n FROM staff_invites WHERE email = 'sita@example.com' AND accepted_at IS NULL AND revoked_at IS NULL");
      expect(rows[0].n).toBe(1);
    } finally {
      await ctx.pool.end();
    }
  });
});
