import { jwtVerify, SignJWT } from 'jose';
import type { Pool } from 'pg';
import { tx, type Db } from '../database/pool.js';
import { sessionsIn, type SessionMeta, type SessionTable } from '../repositories/sessionRepository.js';
import { randomToken, sha256 } from '../utils/crypto.js';
import { unauthorized } from '../utils/errors.js';

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_DAYS = 30;
const ISSUER = 'piverse';

/** Staff sessions are shorter and use their own audience and table: a student token never opens the admin panel, nor the reverse. */
export const ADMIN_ACCESS_TTL_SECONDS = 10 * 60;
export const ADMIN_REFRESH_TTL_DAYS = 7;
export const ADMIN_TOKENS = { audience: 'piverse-admin', table: 'staff_sessions', accessTtlSeconds: ADMIN_ACCESS_TTL_SECONDS, refreshTtlDays: ADMIN_REFRESH_TTL_DAYS } as const;

type TokenOptions = { audience: string; table: SessionTable; accessTtlSeconds: number; refreshTtlDays: number };
const STUDENT_TOKENS: TokenOptions = { audience: 'piverse-web', table: 'sessions', accessTtlSeconds: ACCESS_TTL_SECONDS, refreshTtlDays: REFRESH_TTL_DAYS };

export type Tokens = { access: string; refresh: string };
export type AccessClaims = { userId: string; sessionId: string };

export function createTokenService(pool: Pool, jwtSecret: string, opts: TokenOptions = STUDENT_TOKENS) {
  const key = new TextEncoder().encode(jwtSecret);
  const AUDIENCE = opts.audience;
  const sessions = sessionsIn(opts.table);

  const signAccess = (userId: string, sessionId: string) =>
    new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${opts.accessTtlSeconds}s`)
      .sign(key);

  async function newSession(db: Db, userId: string, familyId: string | null, meta: SessionMeta) {
    const refresh = randomToken();
    const row = await sessions.insertSession(db, { userId, familyId, tokenHash: sha256(refresh), ttlDays: opts.refreshTtlDays, ...meta });
    return { id: row.id, tokens: { access: await signAccess(userId, row.id), refresh } };
  }

  return {
    /** A new login: a new session family. */
    async startSession(db: Db, userId: string, meta: SessionMeta): Promise<Tokens> {
      return (await newSession(db, userId, null, meta)).tokens;
    },

    /**
     * Exchanges a refresh token for a new pair. The old token is used up.
     * Presenting a used token again is treated as theft: the whole family is revoked.
     */
    async rotate(refresh: string, meta: SessionMeta): Promise<{ userId: string; tokens: Tokens }> {
      const result = await tx(pool, async (c) => {
        const row = await sessions.lockByTokenHash(c, sha256(refresh));
        if (!row) return null;
        if (row.revoked_at) {
          await sessions.revokeFamily(c, row.family_id);
          return null;
        }
        if (row.expired) return null;
        const next = await newSession(c, row.user_id, row.family_id, meta);
        await sessions.markReplaced(c, row.id, next.id);
        return { userId: row.user_id, tokens: next.tokens };
      });
      if (!result) throw unauthorized();
      return result;
    },

    /** Revokes the session behind a refresh token, if any. */
    revoke: (refresh: string) => sessions.revokeByTokenHash(pool, sha256(refresh)),

    /** Verifies signature, algorithm, issuer, audience and expiry, then that the session is still active. */
    async verifyAccess(token: string): Promise<AccessClaims> {
      let userId: unknown, sessionId: unknown;
      try {
        const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE });
        userId = payload.sub;
        sessionId = payload.sid;
      } catch {
        throw unauthorized(); // invalid, expired or tampered
      }
      // outside the try: a database failure must surface as a 500, not sign anyone out
      if (typeof userId === 'string' && typeof sessionId === 'string' && (await sessions.isActive(pool, sessionId, userId))) {
        return { userId, sessionId };
      }
      throw unauthorized();
    },
  };
}

export type TokenService = ReturnType<typeof createTokenService>;
