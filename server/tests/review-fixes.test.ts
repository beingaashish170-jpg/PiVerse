import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createPool } from '../src/database/pool.js';
import { pendingMigrations } from '../src/database/migrate.js';
import type { Mail, Mailer } from '../src/emails/mailer.js';
import { MemoryMailer, resetSchema, setup, student, TEST_DATABASE_URL, until, verifiedStudent } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setup>> | undefined;
afterEach(async () => { await ctx?.pool.end(); ctx = undefined; });

/** An SMTP server that accepts the connection and then never answers, until released. */
class StalledMailer implements Mailer {
  waiting: (() => void)[] = [];
  private open = false;
  send(_m: Mail): Promise<void> { return this.open ? Promise.resolve() : new Promise((r) => { this.waiting.push(r); }); }
  releaseAll() { this.open = true; this.waiting.forEach((r) => { r(); }); }
}

describe('review fixes', () => {
  it('a stalled email server does not take the database pool (and login) down with it', async () => {
    const stalled = new StalledMailer();
    ctx = await setup({}, undefined, stalled);
    const a = await ctx.agent();
    const pending = Array.from({ length: 12 }, (_, i) => a.post('/auth/signup').send(student({ email: `s${i}@example.com` })).then((r) => r.status));
    await until(() => stalled.waiting.length === 12, 15_000); // every sign-up is now stuck talking to "SMTP"
    const started = Date.now();
    const health = await request(ctx.app).get('/health');
    expect(health.status).toBe(200);
    expect(Date.now() - started).toBeLessThan(1500);
    stalled.releaseAll();
    expect(await Promise.all(pending)).toEqual(Array(12).fill(201));
  });

  it('when the verification email cannot be sent, no account is left behind and the student can retry', async () => {
    const failing: Mailer = { send: () => Promise.reject(new Error('smtp down')) };
    ctx = await setup({}, undefined, failing);
    const a = await ctx.agent();
    const r = await a.post('/auth/signup').send(student()).expect(503);
    expect(r.body.code).toBe('server');
    const { rows } = await ctx.pool.query('SELECT count(*)::int AS n FROM users');
    expect(rows[0].n).toBe(0);
  });

  it('the migration dry run creates nothing in the database', async () => {
    const pool = createPool(TEST_DATABASE_URL);
    try {
      await resetSchema(pool);
      expect(await pendingMigrations(pool)).toEqual(['001_auth.sql', '002_guide_exam_photo.sql', '003_staff.sql', '004_curriculum.sql', '005_content.sql', '006_training_centre.sql', '007_settings.sql']);
      const { rows } = await pool.query("SELECT to_regclass('public.schema_migrations') AS t");
      expect(rows[0].t).toBeNull();
    } finally {
      await pool.end();
    }
  });

  it('a database error while checking the session is a 500, not a logout (401)', async () => {
    ctx = await setup();
    const { agent } = await verifiedStudent(ctx);
    await ctx.pool.query('ALTER TABLE sessions RENAME TO sessions_away');
    const r = await agent.get('/auth/me');
    await ctx.pool.query('ALTER TABLE sessions_away RENAME TO sessions');
    expect(r.status).toBe(500);
  });

  it('forgot-password answers before doing any account work (no timing signal), and the email still arrives', async () => {
    const mail = new MemoryMailer();
    const slow: Mailer = { send: (m) => { void mail.send(m); return Promise.resolve(); } };
    ctx = await setup({}, undefined, slow);
    await verifiedStudent({ ...ctx, mail });
    const a = await ctx.agent();
    // hold the database for the duration of the request: if the handler waited on account work, it would block
    const client = await ctx.pool.connect();
    await client.query('BEGIN');
    await client.query('LOCK TABLE verification_codes IN ACCESS EXCLUSIVE MODE');
    const t0 = Date.now();
    await a.post('/auth/forgot-password').send({ email: 'pema@example.com' }).expect(204);
    const elapsed = Date.now() - t0;
    await client.query('COMMIT');
    client.release();
    expect(elapsed).toBeLessThan(500);
    await until(() => mail.sent.length === 2);
  });
});
