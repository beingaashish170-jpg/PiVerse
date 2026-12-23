import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { pendingMigrations } from './database/migrate.js';
import { createPool } from './database/pool.js';
import { createMailer } from './emails/mailer.js';
import { createLogger } from './utils/logger.js';

const env = loadEnv();
const log = createLogger(env);
const pool = createPool(env.DATABASE_URL);

const pending = await pendingMigrations(pool);
if (pending.length) {
  log.fatal({ pending }, 'database is not migrated: run `npm run migrate` to review, then `npm run migrate -- --apply`');
  await pool.end();
  process.exit(1);
}

if (env.NODE_ENV === 'production' && env.TRUST_PROXY === 0) {
  log.warn('TRUST_PROXY is 0: behind a hosting load balancer every student would share one IP for rate limits. Set it (usually 1).');
}

const app = createApp({ env, pool, mailer: createMailer(env, log), log });
const server = app.listen(env.PORT, () => {
  log.info({ port: env.PORT, origins: env.origins, smtp: Boolean(env.smtp) }, 'PIVERSE API listening');
});

function shutdown(signal: string) {
  log.info({ signal }, 'shutting down');
  server.close(() => {
    void pool.end().then(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => { shutdown('SIGTERM'); });
process.on('SIGINT', () => { shutdown('SIGINT'); });
