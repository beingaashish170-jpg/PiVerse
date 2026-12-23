import { jwtVerify, SignJWT } from 'jose';
import type { Pool } from 'pg';
import { tx, type Db } from '../database/pool.js';
import * as sessions from '../repositories/sessionRepository.js';
import type { SessionMeta } from '../repositories/sessionRepository.js';
import { randomToken, sha256 } from '../utils/crypto.js';
import { unauthorized } from '../utils/errors.js';

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_DAYS = 30;
const ISSUER = 'piverse';
const AUDIENCE = 'piverse-web';

export type Tokens = { access: string; refresh: string };
export type AccessClaims = { userId: string; sessionId: string };

export function createTokenService(pool: Pool, jwtSecret: string) {
  const key = new TextEncoder().encode(jwtSecret);

  const signAccess = (userId: string, sessionId: string) =>
    new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
      .sign(key);

  async function newSession(db: Db, userId: string, familyId: string | null, meta: SessionMeta) {
    const refresh = randomToken();
    const row = await sessions.insertSession(db, { userId, familyId, tokenHash: sha256(refresh), ttlDays: REFRESH_TTL_DAYS, ...meta });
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
      // outside the try: a database failure must surface as a 500, not sign the student out
      if (typeof userId === 'string' && typeof sessionId === 'string' && (await sessions.isActive(pool, sessionId, userId))) {
        return { userId, sessionId };
      }
      throw unauthorized();
    },
  };
}

export type TokenService = ReturnType<typeof createTokenService>;
