import request from 'supertest';
import { setup, type Agent } from './helpers.js';

export const ADMIN_ORIGIN = 'http://localhost:5174';
export type Ctx = Awaited<ReturnType<typeof setup>>;

/** A browser on the admin panel: its own origin and CSRF token. */
export async function adminAgent(ctx: Ctx): Promise<Agent> {
  const agent = request.agent(ctx.app) as Agent;
  const res = await agent.get('/admin/auth/csrf').set('Origin', ADMIN_ORIGIN);
  agent.csrf = (res.body as { csrfToken: string }).csrfToken;
  agent.set('Origin', ADMIN_ORIGIN).set('X-CSRF-Token', agent.csrf);
  return agent;
}

/** The token from the latest invite email to this address (it sits after # in the link). */
export function inviteToken(ctx: Ctx, to: string): string {
  const m = ctx.mail.sent.filter((x) => x.to === to).at(-1);
  const token = m ? /\/invite#([A-Za-z0-9_-]{43})/.exec(m.text)?.[1] : undefined;
  if (!token) throw new Error(`no invite mailed to ${to}`);
  return token;
}

/** Invites (from an admin agent, or the command line when none) and accepts, returning the new member's agent. */
export async function join(ctx: Ctx, email: string, role: 'admin' | 'editor' | 'reviewer', by?: Agent, name = 'Sita Rai') {
  if (by) await by.post('/admin/team/invites').send({ email, role }).expect(201);
  else await cliInvite(ctx, email, role);
  const agent = await adminAgent(ctx);
  const res = await agent.post('/admin/auth/invite/accept').send({ token: inviteToken(ctx, email), name, password: 'himal2083' }).expect(201);
  return { agent, id: (res.body as { staff: { id: string } }).staff.id };
}

/** What `npm run admin:invite` does, through the same service. */
export async function cliInvite(ctx: Ctx, email: string, role: 'admin' | 'editor' | 'reviewer' = 'admin') {
  const { createStaffService } = await import('../src/services/staffService.js');
  const { ADMIN_TOKENS, createTokenService } = await import('../src/services/tokenService.js');
  const { createLogger } = await import('../src/utils/logger.js');
  const { testEnv } = await import('./helpers.js');
  const staff = createStaffService({ pool: ctx.pool, mailer: ctx.mail, log: createLogger(testEnv), tokens: createTokenService(ctx.pool, testEnv.JWT_SECRET, ADMIN_TOKENS), adminOrigin: ADMIN_ORIGIN });
  return staff.inviteFromCommandLine(email, role);
}
