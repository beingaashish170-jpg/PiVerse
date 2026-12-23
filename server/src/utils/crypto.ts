import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';

// OWASP-recommended Argon2id minimum (19 MiB, 2 passes, 1 lane).
const ARGON = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string): Promise<string> => argon2.hash(password, ARGON);

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false; // malformed hash: treat as a failed match, never as success
  }
}

/** A real Argon2id hash of a random string. Verifying against it when no account exists keeps login timing the same. */
export const dummyHash: Promise<string> = hashPassword(randomBytes(16).toString('hex'));

/** 32 random bytes, base64url: refresh tokens, reset tokens and CSRF tokens. */
export const randomToken = (): string => randomBytes(32).toString('base64url');

/** Six digits from a CSPRNG, zero-padded. */
export const randomCode = (): string => randomInt(0, 1_000_000).toString().padStart(6, '0');

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export const hmac = (secret: string, value: string): string => createHmac('sha256', secret).update(value).digest('hex');

/** Constant-time string comparison. Unequal lengths are compared via their hashes so length is not leaked by timing. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}
