import type { DatabaseError } from 'pg';
import type { Db } from '../database/pool.js';

export type CodePurpose = 'verify_email' | 'reset_password' | 'reset_grant';

export type LiveCode = { id: string; code_hash: string; attempts: number; expired: boolean };

/** True when a code for this purpose was created within the last `seconds`. */
export async function issuedWithin(db: Db, userId: string, purpose: CodePurpose, seconds: number): Promise<boolean> {
  const { rowCount } = await db.query(
    `SELECT 1 FROM verification_codes
      WHERE user_id = $1 AND purpose = $2 AND created_at > now() - make_interval(secs => $3) LIMIT 1`,
    [userId, purpose, seconds],
  );
  return Boolean(rowCount);
}

/** Retires any live code for this purpose, then stores the new hash. Returns false if a concurrent request won. */
export async function replaceCode(db: Db, userId: string, purpose: CodePurpose, codeHash: string, ttlMinutes: number): Promise<boolean> {
  await db.query(
    `UPDATE verification_codes SET consumed_at = now() WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL`,
    [userId, purpose],
  );
  try {
    await db.query(
      `INSERT INTO verification_codes (user_id, purpose, channel, code_hash, expires_at)
       VALUES ($1, $2, 'email', $3, now() + make_interval(mins => $4))`,
      [userId, purpose, codeHash, ttlMinutes],
    );
    return true;
  } catch (err) {
    if ((err as DatabaseError).constraint === 'verification_codes_one_live_idx') return false;
    throw err;
  }
}

/** Counts one attempt against the live code and returns it (attempts already incremented), or null if none. */
export async function recordAttempt(db: Db, userId: string, purpose: CodePurpose): Promise<LiveCode | null> {
  const { rows } = await db.query<LiveCode>(
    `UPDATE verification_codes SET attempts = attempts + 1
      WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL
      RETURNING id, code_hash, attempts, expires_at <= now() AS expired`,
    [userId, purpose],
  );
  return rows[0] ?? null;
}

/** Marks a code used. Returns false if another request already used it. */
export async function consumeCode(db: Db, id: string): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE verification_codes SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL`,
    [id],
  );
  return rowCount === 1;
}

/** Uses up a reset grant found by its hash. Returns the student's id, or null if unknown, used or expired. */
export async function consumeGrant(db: Db, codeHash: string): Promise<string | null> {
  const { rows } = await db.query<{ user_id: string }>(
    `UPDATE verification_codes SET consumed_at = now()
      WHERE purpose = 'reset_grant' AND code_hash = $1 AND consumed_at IS NULL AND expires_at > now()
      RETURNING user_id`,
    [codeHash],
  );
  return rows[0]?.user_id ?? null;
}
