import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';
import { normalizeNepalPhone } from '../src/utils/phone.js';
import { hashPassword, hmac, randomCode, randomToken, safeEqual, verifyPassword } from '../src/utils/crypto.js';

const base = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/piverse',
  CLIENT_ORIGIN: 'http://localhost:5173',
  JWT_SECRET: 'j'.repeat(32),
  CODE_SECRET: 'c'.repeat(32),
};

describe('loadEnv', () => {
  it('accepts ADMIN_ORIGIN only as a bare origin different from the student app', () => {
    expect(loadEnv({ ...base, ADMIN_ORIGIN: 'http://localhost:5174/' }).adminOrigin).toBe('http://localhost:5174');
    expect(() => loadEnv({ ...base, ADMIN_ORIGIN: 'http://localhost:5174/admin' })).toThrow(/ADMIN_ORIGIN/);
    expect(() => loadEnv({ ...base, ADMIN_ORIGIN: 'http://localhost:5173' })).toThrow(/ADMIN_ORIGIN/);
  });
  it('fills defaults in development', () => {
    const env = loadEnv(base);
    expect(env.PORT).toBe(4000);
    expect(env.COOKIE_SAMESITE).toBe('lax');
    expect(env.smtp).toBeNull();
    expect(env.limits).toEqual({ auth: 100, credential: 10 });
  });
  it('rejects short secrets', () => {
    expect(() => loadEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });
  it('refuses production without SMTP', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', CLIENT_ORIGIN: 'https://piverse.app' })).toThrow(/SMTP/);
  });
  it('refuses SameSite=None over plain http in production', () => {
    const smtp = { SMTP_HOST: 'smtp.x.com', SMTP_PORT: '587', SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM: 'PIVERSE <a@b.co>' };
    expect(() => loadEnv({ ...base, ...smtp, NODE_ENV: 'production', CLIENT_ORIGIN: 'http://piverse.app' })).toThrow(/https/);
    expect(loadEnv({ ...base, ...smtp, NODE_ENV: 'production', CLIENT_ORIGIN: 'https://piverse.app' }).smtp?.host).toBe('smtp.x.com');
  });
});

describe('normalizeNepalPhone', () => {
  it.each(['9812345678', '+977 981-234-5678', '009779812345678', '+9779712345678', '977 9612345678'])('accepts %s', (raw) => {
    expect(normalizeNepalPhone(raw)).toMatch(/^\+9779[678]\d{8}$/);
  });
  it('normalises to one format', () => {
    expect(normalizeNepalPhone('+977 981-234-5678')).toBe('+9779812345678');
  });
  it.each(['9512345678', '98123', 'abc', '01-4412345', '98123456789'])('rejects %s', (raw) => {
    expect(normalizeNepalPhone(raw)).toBeNull();
  });
});

describe('crypto', () => {
  it('makes 6-digit codes', () => {
    for (let i = 0; i < 50; i++) expect(randomCode()).toMatch(/^\d{6}$/);
  });
  it('makes distinct url-safe tokens of 32 bytes', () => {
    const a = randomToken();
    expect(a).toMatch(/^[\w-]{43}$/);
    expect(randomToken()).not.toBe(a);
  });
  it('hashes passwords with argon2id and verifies them', async () => {
    const h = await hashPassword('abc12345');
    expect(h.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(h, 'abc12345')).toBe(true);
    expect(await verifyPassword(h, 'abc12346')).toBe(false);
  });
  it('hmac depends on the secret, and safeEqual compares', () => {
    expect(hmac('a'.repeat(32), '123456')).not.toBe(hmac('b'.repeat(32), '123456'));
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});
