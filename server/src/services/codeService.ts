import type { Pool } from 'pg';
import { tx, type Db } from '../database/pool.js';
import * as codes from '../repositories/codeRepository.js';
import { hmac, randomCode, randomToken, safeEqual } from '../utils/crypto.js';

export const CODE_TTL_MINUTES = 10;
export const RESEND_COOLDOWN_SECONDS = 60;
export const MAX_ATTEMPTS = 5;
const GRANT_TTL_MINUTES = 15;

type OtpPurpose = 'verify_email' | 'reset_password';

/** Purpose and student are part of the hashed value, so a code can never be replayed for another purpose or account. */
const hashCode = (secret: string, purpose: OtpPurpose, userId: string, code: string) => hmac(secret, `${purpose}:${userId}:${code}`);
const hashGrant = (secret: string, token: string) => hmac(secret, `reset_grant:${token}`);

export function createCodeService(pool: Pool, secret: string) {
  return {
    /**
     * Creates a fresh 6-digit code (replacing any live one) and returns it, or null while the resend cooldown runs.
     * Pass `db` to run inside the caller's transaction.
     */
    async issue(userId: string, purpose: OtpPurpose, db?: Db): Promise<string | null> {
      const run = async (c: Db) => {
        if (await codes.issuedWithin(c, userId, purpose, RESEND_COOLDOWN_SECONDS)) return null;
        const code = randomCode();
        const stored = await codes.replaceCode(c, userId, purpose, hashCode(secret, purpose, userId, code), CODE_TTL_MINUTES);
        return stored ? code : null;
      };
      return db ? run(db) : tx(pool, run);
    },

    /** True once for the right, unexpired code within MAX_ATTEMPTS tries; the code is then used up. */
    async check(userId: string, purpose: OtpPurpose, code: string): Promise<boolean> {
      const live = await codes.recordAttempt(pool, userId, purpose); // counted before comparing, so failures always cost a try
      if (!live || live.expired || live.attempts > MAX_ATTEMPTS) return false;
      if (!safeEqual(live.code_hash, hashCode(secret, purpose, userId, code))) return false;
      return codes.consumeCode(pool, live.id);
    },

    /** A single-use token that allows one password change for 15 minutes. */
    async issueResetGrant(userId: string): Promise<string> {
      const token = randomToken();
      await tx(pool, (c) => codes.replaceCode(c, userId, 'reset_grant', hashGrant(secret, token), GRANT_TTL_MINUTES));
      return token;
    },

    /** Uses up a reset token inside the caller's transaction; returns the student's id or null. */
    consumeResetGrant(db: Db, token: string): Promise<string | null> {
      return codes.consumeGrant(db, hashGrant(secret, token));
    },
  };
}

export type CodeService = ReturnType<typeof createCodeService>;
