import { loadEnv } from '../config/env.js';
import { createPool } from './pool.js';
import { migrate, pendingMigrations } from './migrate.js';

/**
 * npm run migrate            -> shows the target database and pending migrations, changes nothing
 * npm run migrate -- --apply -> applies them
 */
const env = loadEnv();
const url = new URL(env.DATABASE_URL);
const pool = createPool(env.DATABASE_URL);
try {
  console.log(`Target: ${url.hostname}:${url.port || '5432'}/${url.pathname.slice(1)} as ${decodeURIComponent(url.username)}`);
  const pending = await pendingMigrations(pool);
  if (!pending.length) console.log('Nothing to apply: the database is up to date.');
  else if (!process.argv.includes('--apply')) console.log(`Pending (not applied): ${pending.join(', ')}\nRun again with --apply to apply them.`);
  else console.log(`Applied: ${(await migrate(pool)).join(', ')}`);
} finally {
  await pool.end();
}
