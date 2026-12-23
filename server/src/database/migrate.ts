import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'pg';
import { tx } from './pool.js';

const DIR = fileURLToPath(new URL('../migrations/', import.meta.url));
const LOCK_ID = 7_340_111; // any fixed number: stops two processes migrating at once

/** Lists migration files not yet recorded in schema_migrations. Read-only: creates nothing. */
export async function pendingMigrations(pool: Pool): Promise<string[]> {
  const files = (await readdir(DIR)).filter((f) => f.endsWith('.sql')).sort();
  const { rows: t } = await pool.query<{ exists: boolean }>("SELECT to_regclass('schema_migrations') IS NOT NULL AS exists");
  if (!t[0]?.exists) return files;
  const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations');
  const done = new Set(rows.map((r) => r.name));
  return files.filter((f) => !done.has(f));
}

/** Applies pending .sql files in name order, each in its own transaction. Returns the names applied. */
export async function migrate(pool: Pool): Promise<string[]> {
  const applied: string[] = [];
  await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  for (const name of await pendingMigrations(pool)) {
    const sql = await readFile(DIR + name, 'utf8');
    await tx(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
      const { rowCount } = await c.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
      if (rowCount) return; // another process applied it while we waited
      await c.query(sql);
      await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      applied.push(name);
    });
  }
  return applied;
}
