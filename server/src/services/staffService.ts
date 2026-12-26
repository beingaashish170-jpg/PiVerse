import type { Pool } from 'pg';
import type { Logger } from 'pino';
import { tx } from '../database/pool.js';
import type { Mailer } from '../emails/mailer.js';
import { staffInviteMessage } from '../emails/templates.js';
import type { SessionMeta } from '../repositories/sessionRepository.js';
import { sessionsIn } from '../repositories/sessionRepository.js';
import * as staff from '../repositories/staffRepository.js';
import type { InviteRow, Role, StaffRow } from '../repositories/staffRepository.js';
import { dummyHash, hashPassword, randomToken, sha256, verifyPassword } from '../utils/crypto.js';
import { AppError, forbidden, unauthorized } from '../utils/errors.js';
import type { TokenService, Tokens } from './tokenService.js';

export const INVITE_TTL_DAYS = 7;

/** What the admin panel may see about a staff member: never the password hash. */
export type PublicStaff = { id: string; email: string; name: string; role: Role; active: boolean; lastLoginAt: string | null; createdAt: string };
export type PublicInvite = { id: string; email: string; role: Role; invitedBy: string | null; expiresAt: string; expired: boolean };

const toPublic = (s: StaffRow): PublicStaff => ({
  id: s.id, email: s.email, name: s.name, role: s.role, active: s.disabled_at === null,
  lastLoginAt: s.last_login_at?.toISOString() ?? null, createdAt: s.created_at.toISOString(),
});
const toInvite = (i: InviteRow): PublicInvite => ({
  id: i.id, email: i.email, role: i.role, invitedBy: i.invited_by_name, expiresAt: i.expires_at.toISOString(), expired: i.expired,
});

const badCredentials = () => new AppError(401, 'invalid_credentials', 'That email and password don’t match.');
const invalidInvite = () => new AppError(400, 'invalid_invite', 'This invite link isn’t valid any more. Ask an admin to send you a new one.');
const disabled = () => new AppError(403, 'account_disabled', 'This account is turned off. Ask an admin to turn it back on.');

/** The signed-in staff member making a request, read fresh from the database (see requireStaff). */
export type Actor = { id: string; role: Role; name: string };
const mustBeAdmin = (a: Actor) => {
  if (a.role !== 'admin') throw forbidden();
};

export function createStaffService(deps: { pool: Pool; mailer: Mailer; log: Logger; tokens: TokenService; adminOrigin: string }) {
  const { pool, mailer, log, tokens, adminOrigin } = deps;
  const staffSessions = sessionsIn('staff_sessions');
  // the token goes after #, so it never reaches a server log or a Referer header
  const linkFor = (token: string) => `${adminOrigin}/invite#${token}`;

  /** Creates an invitation and emails it. Returns the link too, so an admin can share it another way if email fails. */
  async function createInvite(email: string, role: Role, actor: Actor | null, ip: string | null) {
    if (await staff.findStaffByEmail(pool, email)) throw new AppError(409, 'email_taken', `${email} is already on the team.`, 'email');
    const token = randomToken();
    const id = await tx(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`invite:${email}`]); // one invite change per email at a time
      await staff.closeOpenInvites(c, email);
      const inviteId = await staff.insertInvite(c, { email, role, tokenHash: sha256(token), invitedBy: actor?.id ?? null, ttlDays: INVITE_TTL_DAYS });
      await staff.audit(c, { staffId: actor?.id ?? null, action: 'invite.create', target: email, detail: { role }, ip });
      return inviteId;
    });
    const link = linkFor(token);
    let emailed = true;
    try {
      await mailer.send({ to: email, ...staffInviteMessage({ inviter: actor?.name ?? null, role, link, days: INVITE_TTL_DAYS }) });
    } catch (err) {
      emailed = false;
      log.error({ err }, 'invite email failed');
    }
    return { id, link, emailed };
  }

  return {
    async login(email: string, password: string, meta: SessionMeta): Promise<{ staff: PublicStaff; tokens: Tokens }> {
      const s = await staff.findStaffByEmail(pool, email);
      const ok = await verifyPassword(s?.password_hash ?? (await dummyHash), password);
      if (!s || !ok) throw badCredentials();
      if (s.disabled_at) throw disabled(); // only after a correct password, so it doesn't reveal which emails exist
      const t = await tx(pool, async (c) => {
        await staff.touchLogin(c, s.id);
        await staff.audit(c, { staffId: s.id, action: 'login', ip: meta.ip });
        return tokens.startSession(c, s.id, meta);
      });
      return { staff: toPublic(s), tokens: t };
    },

    async refresh(refreshToken: string | undefined, meta: SessionMeta): Promise<{ staff: PublicStaff; tokens: Tokens }> {
      if (!refreshToken) throw unauthorized();
      const { userId, tokens: next } = await tokens.rotate(refreshToken, meta);
      const s = await staff.findStaffById(pool, userId);
      if (!s || s.disabled_at) throw unauthorized();
      return { staff: toPublic(s), tokens: next };
    },

    async logout(refreshToken: string | undefined): Promise<void> {
      if (refreshToken) await tokens.revoke(refreshToken);
    },

    /** The active staff member behind a verified access token, or 401. */
    async actor(id: string): Promise<Actor & { row: StaffRow }> {
      const s = await staff.findStaffById(pool, id);
      if (!s || s.disabled_at) throw unauthorized();
      return { id: s.id, role: s.role, name: s.name, row: s };
    },

    me: (row: StaffRow) => toPublic(row),

    invite: (actor: Actor, email: string, role: Role, ip: string | null) => {
      mustBeAdmin(actor);
      return createInvite(email, role, actor, ip);
    },

    /** The first admin, from the server's command line: whoever can run it already controls the database. */
    inviteFromCommandLine: (email: string, role: Role) => createInvite(email, role, null, null),

    /** What the invite page shows before the person chooses a password. */
    async checkInvite(token: string): Promise<{ email: string; role: Role; invitedBy: string | null }> {
      const i = await staff.findOpenInvite(pool, sha256(token));
      if (!i || i.expired) throw invalidInvite();
      return { email: i.email, role: i.role, invitedBy: i.invited_by_name };
    },

    async acceptInvite(token: string, name: string, password: string, meta: SessionMeta): Promise<{ staff: PublicStaff; tokens: Tokens }> {
      const passwordHash = await hashPassword(password); // slow on purpose: done before the transaction holds any lock
      return tx(pool, async (c) => {
        const i = await staff.findOpenInvite(c, sha256(token), true);
        if (!i || i.expired || (await staff.findStaffByEmail(c, i.email))) throw invalidInvite();
        const s = await staff.insertStaff(c, { email: i.email, name, passwordHash, role: i.role });
        await staff.markInviteAccepted(c, i.id);
        await staff.audit(c, { staffId: s.id, action: 'invite.accept', target: s.email, detail: { role: s.role }, ip: meta.ip });
        return { staff: toPublic(s), tokens: await tokens.startSession(c, s.id, meta) };
      });
    },

    async team(actor: Actor): Promise<{ members: PublicStaff[]; invites: PublicInvite[] }> {
      mustBeAdmin(actor);
      const [members, invites] = await Promise.all([staff.listStaff(pool), staff.listOpenInvites(pool)]);
      return { members: members.map(toPublic), invites: invites.map(toInvite) };
    },

    async revokeInvite(actor: Actor, id: string, ip: string | null): Promise<void> {
      mustBeAdmin(actor);
      await tx(pool, async (c) => {
        if (!(await staff.revokeInvite(c, id))) throw new AppError(404, 'not_found', 'That invitation was already used or cancelled.');
        await staff.audit(c, { staffId: actor.id, action: 'invite.revoke', target: id, ip });
      });
    },

    /** Changes someone's role or turns their account off or on. The team always keeps at least one active admin. */
    async changeMember(actor: Actor, id: string, change: { role?: Role; active?: boolean }, ip: string | null): Promise<PublicStaff> {
      mustBeAdmin(actor);
      if (id === actor.id) throw new AppError(400, 'validation', 'You can’t change your own role or turn off your own account. Ask another admin.');
      return tx(pool, async (c) => {
        const admins = await staff.lockActiveAdmins(c);
        if (!admins.includes(actor.id)) throw forbidden(); // re-checked under the lock: they may have lost admin a moment ago
        const target = await staff.findStaffById(c, id);
        if (!target) throw new AppError(404, 'not_found', 'That person isn’t on the team.');
        const losesAdmin = admins.includes(id) && ((change.role !== undefined && change.role !== 'admin') || change.active === false);
        if (losesAdmin && admins.length <= 1) throw new AppError(400, 'validation', 'PiVerse needs at least one active admin.');
        const updated = await staff.updateStaff(c, id, change);
        if (change.active === false) await staffSessions.revokeAllForUser(c, id); // signs them out everywhere, now
        await staff.audit(c, { staffId: actor.id, action: 'member.change', target: target.email, detail: change, ip });
        return toPublic(updated as StaffRow);
      });
    },
  };
}

export type StaffService = ReturnType<typeof createStaffService>;
