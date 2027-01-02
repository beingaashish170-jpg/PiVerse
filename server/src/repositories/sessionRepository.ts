import type { Db } from '../database/pool.js';

export type SessionRow = {
  id: string;
  user_id: string;
  family_id: string;
  revoked_at: Date | null;
  expired: boolean;
};

export type DeviceRow = { id: string; userAgent: string | null; lastUsed: Date; since: Date; current: boolean };
export type SessionMeta = { userAgent: string | null; ip: string | null };

/** The two session tables share one shape: students' (sessions) and staff's (staff_sessions). */
export type SessionTable = 'sessions' | 'staff_sessions';

/** The session queries for one table. The table name is one of two fixed literals, never user input. */
export function sessionsIn(t: SessionTable) {
  async function insertSession(
    db: Db,
    s: { userId: string; familyId: string | null; tokenHash: string; ttlDays: number } & SessionMeta,
  ): Promise<{ id: string; family_id: string }> {
    const { rows } = await db.query<{ id: string; family_id: string }>(
      `INSERT INTO ${t} (user_id, family_id, token_hash, expires_at, user_agent, ip)
       VALUES ($1, coalesce($2::uuid, gen_random_uuid()), $3, now() + make_interval(days => $4), $5, $6::inet)
       RETURNING id, family_id`,
      [s.userId, s.familyId, s.tokenHash, s.ttlDays, s.userAgent?.slice(0, 512) ?? null, s.ip],
    );
    return rows[0] as { id: string; family_id: string };
  }

  /** Locks the session row for the rest of the transaction, so two refreshes with one token are handled one after the other. */
  async function lockByTokenHash(db: Db, tokenHash: string): Promise<SessionRow | null> {
    const { rows } = await db.query<SessionRow>(
      `SELECT id, user_id, family_id, revoked_at, expires_at <= now() AS expired
         FROM ${t} WHERE token_hash = $1 FOR UPDATE`,
      [tokenHash],
    );
    return rows[0] ?? null;
  }

  async function markReplaced(db: Db, id: string, replacedBy: string): Promise<void> {
    await db.query(`UPDATE ${t} SET revoked_at = now(), replaced_by = $2 WHERE id = $1`, [id, replacedBy]);
  }

  async function revokeSession(db: Db, id: string): Promise<void> {
    await db.query(`UPDATE ${t} SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL`, [id]);
  }

  async function revokeByTokenHash(db: Db, tokenHash: string): Promise<void> {
    await db.query(`UPDATE ${t} SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL`, [tokenHash]);
  }

  async function revokeFamily(db: Db, familyId: string): Promise<void> {
    await db.query(`UPDATE ${t} SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL`, [familyId]);
  }

  async function revokeAllForUser(db: Db, userId: string): Promise<void> {
    await db.query(`UPDATE ${t} SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, [userId]);
  }

  /** Signs out everywhere but here; with `family`, only that device. */
  async function revokeOthers(db: Db, userId: string, keepId: string, family: string | null = null): Promise<void> {
    await db.query(
      `UPDATE ${t} SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL AND ($3::uuid IS NULL OR family_id = $3)
         AND family_id <> (SELECT family_id FROM ${t} WHERE id = $2)`,
      [userId, keepId, family],
    );
  }

  /** The devices signed in now, one line each (a login keeps its family through every refresh), last used first. */
  async function listActive(db: Db, userId: string, currentId: string): Promise<DeviceRow[]> {
    const { rows } = await db.query<DeviceRow>(
      `SELECT s.family_id AS id, s.user_agent AS "userAgent", s.created_at AS "lastUsed", s.id = $2 AS current,
         (SELECT min(f.created_at) FROM ${t} f WHERE f.family_id = s.family_id) AS since
       FROM ${t} s WHERE s.user_id = $1 AND s.revoked_at IS NULL AND s.expires_at > now() ORDER BY current DESC, s.created_at DESC LIMIT 50`,
      [userId, currentId],
    );
    return rows;
  }

  /** True if this session belongs to the student and is neither revoked nor expired. */
  async function isActive(db: Db, id: string, userId: string): Promise<boolean> {
    const { rowCount } = await db.query(
      `SELECT 1 FROM ${t} WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL AND expires_at > now()`,
      [id, userId],
    );
    return rowCount === 1;
  }

  return { insertSession, lockByTokenHash, markReplaced, revokeSession, revokeByTokenHash, revokeFamily, revokeAllForUser, revokeOthers, listActive, isActive };
}

export type SessionRepository = ReturnType<typeof sessionsIn>;

// Students' sessions, as before.
export const { insertSession, lockByTokenHash, markReplaced, revokeSession, revokeByTokenHash, revokeFamily, revokeAllForUser, revokeOthers, listActive, isActive } = sessionsIn('sessions');
