import type { Logger } from 'pino';
import type { Pool } from 'pg';
import { tx } from '../database/pool.js';
import type { Mailer } from '../emails/mailer.js';
import { resetPasswordMessage, verifyEmailMessage } from '../emails/templates.js';
import type { DeviceRow, SessionMeta } from '../repositories/sessionRepository.js';
import { listActive, revokeAllForUser, revokeOthers } from '../repositories/sessionRepository.js';
import * as users from '../repositories/userRepository.js';
import { type PublicUser, toPublicUser, type UserRow } from '../repositories/userRepository.js';
import { dummyHash, hashPassword, verifyPassword } from '../utils/crypto.js';
import { AppError, invalidCode, unauthorized } from '../utils/errors.js';
import type { SignupInput, UpdateMe } from '../validators/authSchemas.js';
import type { CodeService } from './codeService.js';
import type { AccessClaims, Tokens, TokenService } from './tokenService.js';

type Deps = { pool: Pool; mailer: Mailer; log: Logger; codes: CodeService; tokens: TokenService };
export type Session = { user: PublicUser; tokens: Tokens };

const badCredentials = () => new AppError(401, 'invalid_credentials', 'That email and password don’t match.');

export function createAuthService({ pool, mailer, log, codes, tokens }: Deps) {
  /** Sends without making the caller wait, so response time never depends on whether an account exists. */
  function sendLater(user: UserRow, build: (name: string) => { subject: string; html: string; text: string }) {
    mailer.send({ to: user.email, ...build(user.name) }).catch((err: unknown) => {
      log.error({ err, userId: user.id }, 'email send failed');
    });
  }

  /** Asks for the password again before something that can't be taken back. */
  async function prove(userId: string, password: string, field: string): Promise<UserRow> {
    const user = await users.findUserById(pool, userId);
    if (!user) throw unauthorized();
    if (!(await verifyPassword(user.password_hash, password))) throw new AppError(400, 'invalid_credentials', 'That isn’t your current password.', field);
    return user;
  }

  return {
    /**
     * Creates the account and emails a code. The database work commits before the email is sent, so a slow mail
     * server never holds a database connection. If the email cannot be sent, the new account is removed again,
     * so the student can simply retry.
     */
    async signup(input: SignupInput): Promise<{ email: string }> {
      const passwordHash = await hashPassword(input.password);
      const { user, code } = await tx(pool, async (c) => {
        const created = await users.createUser(c, { ...input, passwordHash });
        const issued = await codes.issue(created.id, 'verify_email', c);
        if (!issued) throw new Error('fresh account already had a live code');
        return { user: created, code: issued };
      });
      try {
        await mailer.send({ to: user.email, ...verifyEmailMessage(user.name, code) });
      } catch (err) {
        log.error({ err, userId: user.id }, 'verification email failed at signup');
        await users.deleteUnverifiedUser(pool, user.id);
        throw new AppError(503, 'server', 'We couldn’t send the email just now. Please try again in a minute.');
      }
      return { email: input.email };
    },

    async verifyEmail(email: string, code: string, meta: SessionMeta): Promise<Session> {
      const user = await users.findUserByEmail(pool, email);
      if (!user || user.email_verified_at || !(await codes.check(user.id, 'verify_email', code))) throw invalidCode();
      return tx(pool, async (c) => {
        const verified = await users.markEmailVerified(c, user.id);
        return { user: toPublicUser(verified), tokens: await tokens.startSession(c, user.id, meta) };
      });
    },

    /** Always succeeds from the caller's view; sends only to unverified accounts outside the cooldown. */
    async resendVerification(email: string): Promise<void> {
      const user = await users.findUserByEmail(pool, email);
      if (!user || user.email_verified_at) return;
      const code = await codes.issue(user.id, 'verify_email');
      if (code) sendLater(user, (name) => verifyEmailMessage(name, code));
    },

    async login(email: string, password: string, meta: SessionMeta): Promise<Session> {
      const user = await users.findUserByEmail(pool, email);
      const ok = await verifyPassword(user?.password_hash ?? (await dummyHash), password);
      if (!user || !ok) throw badCredentials();
      if (!user.email_verified_at) {
        const code = await codes.issue(user.id, 'verify_email');
        if (code) sendLater(user, (name) => verifyEmailMessage(name, code));
        throw new AppError(403, 'email_not_verified', 'Confirm your email first. We’ve sent you a code.');
      }
      return { user: toPublicUser(user), tokens: await tokens.startSession(pool, user.id, meta) };
    },

    async refresh(refreshToken: string | undefined, meta: SessionMeta): Promise<Session> {
      if (!refreshToken) throw unauthorized();
      const { userId, tokens: next } = await tokens.rotate(refreshToken, meta);
      const user = await users.findUserById(pool, userId);
      if (!user) throw unauthorized();
      return { user: toPublicUser(user), tokens: next };
    },

    async logout(refreshToken: string | undefined): Promise<void> {
      if (refreshToken) await tokens.revoke(refreshToken);
    },

    async me(userId: string): Promise<PublicUser> {
      const user = await users.findUserById(pool, userId);
      if (!user) throw unauthorized();
      return toPublicUser(user);
    },

    async update(userId: string, patch: UpdateMe): Promise<PublicUser> {
      const user = await users.updateUser(pool, userId, patch);
      if (!user) throw unauthorized();
      return toPublicUser(user);
    },

    /** Needs the current password. Every other device is signed out; this one stays. */
    async changePassword({ userId, sessionId }: AccessClaims, current: string, password: string): Promise<void> {
      const user = await prove(userId, current, 'current');
      if (password.toLowerCase() === user.email) throw new AppError(400, 'validation', 'Your password can’t be your email.', 'password');
      if (password === current) throw new AppError(400, 'validation', 'That is the password you already have.', 'password');
      const passwordHash = await hashPassword(password);
      await tx(pool, async (c) => {
        await users.updatePassword(c, userId, passwordHash);
        await revokeOthers(c, userId, sessionId);
      });
    },

    devices: ({ userId, sessionId }: AccessClaims): Promise<DeviceRow[]> => listActive(pool, userId, sessionId),

    /** Signs out one other device, or all of them. */
    endDevices: ({ userId, sessionId }: AccessClaims, id?: string): Promise<void> => revokeOthers(pool, userId, sessionId, id ?? null),

    async deleteAccount(userId: string, password: string): Promise<void> {
      await prove(userId, password, 'password');
      await users.deleteUser(pool, userId);
      log.info({ userId }, 'account deleted by its owner');
    },

    /** Stores the student's photo. Only a JPEG (checked by its first and last bytes); size is capped by the route. */
    async setPhoto(userId: string, photo: Buffer): Promise<PublicUser> {
      const isJpeg = photo.length > 4 && photo[0] === 0xff && photo[1] === 0xd8 && photo[2] === 0xff && photo.at(-2) === 0xff && photo.at(-1) === 0xd9;
      if (!isJpeg) throw new AppError(400, 'validation', 'Use a JPEG photo.', 'photo');
      const user = await users.setPhoto(pool, userId, photo);
      if (!user) throw unauthorized();
      return toPublicUser(user);
    },

    /**
     * Same response, at the same speed, whether or not the email has an account: the lookup, code and email all
     * happen after the caller has been answered.
     */
    forgotPassword(email: string): void {
      void (async () => {
        const user = await users.findUserByEmail(pool, email);
        if (!user) return;
        const code = await codes.issue(user.id, 'reset_password');
        if (code) sendLater(user, (name) => resetPasswordMessage(name, code));
      })().catch((err: unknown) => {
        log.error({ err }, 'forgot-password work failed');
      });
    },

    async verifyResetCode(email: string, code: string): Promise<{ resetToken: string }> {
      const user = await users.findUserByEmail(pool, email);
      if (!user || !(await codes.check(user.id, 'reset_password', code))) throw invalidCode();
      return { resetToken: await codes.issueResetGrant(user.id) };
    },

    /** Uses the reset token once, sets the new password and signs the student out everywhere. */
    async resetPassword(resetToken: string, password: string): Promise<void> {
      const passwordHash = await hashPassword(password);
      await tx(pool, async (c) => {
        const userId = await codes.consumeResetGrant(c, resetToken);
        if (!userId) throw new AppError(400, 'invalid_code', 'This reset has expired. Start again.', 'resetToken');
        const user = await users.findUserById(c, userId);
        if (user && password.toLowerCase() === user.email) {
          throw new AppError(400, 'validation', 'Your password can’t be your email.', 'password');
        }
        await users.updatePassword(c, userId, passwordHash);
        await revokeAllForUser(c, userId);
      });
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
