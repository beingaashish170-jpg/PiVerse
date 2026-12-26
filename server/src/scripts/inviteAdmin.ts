import { loadEnv } from '../config/env.js';
import { createPool } from '../database/pool.js';
import { createMailer } from '../emails/mailer.js';
import { ROLES } from '../validators/adminSchemas.js';
import { email as emailSchema } from '../validators/authSchemas.js';
import { createStaffService } from '../services/staffService.js';
import { ADMIN_TOKENS, createTokenService } from '../services/tokenService.js';
import { createLogger } from '../utils/logger.js';
import { parseInviteArgs } from './inviteArgs.js';

/**
 * Invites someone to the admin panel from the server's command line, which is how the first admin gets in:
 *   npm run admin:invite -- you@example.com              (an admin)
 *   npm run admin:invite -- teacher@example.com --role editor
 * Prints a one-time link (and emails it). No password ever passes through the terminal.
 */
const { address, role } = parseInviteArgs(process.argv.slice(2));

const parsed = emailSchema.safeParse(address ?? '');
if (!parsed.success || !ROLES.includes(role as (typeof ROLES)[number])) {
  console.error('Usage: npm run admin:invite -- you@example.com [--role admin|editor|reviewer]');
  process.exit(1);
}

const env = loadEnv();
if (!env.adminOrigin) {
  console.error('ADMIN_ORIGIN is not set, so the admin panel is switched off. Add it to server/.env first.');
  process.exit(1);
}
const pool = createPool(env.DATABASE_URL);
const log = createLogger(env);
try {
  const staff = createStaffService({ pool, mailer: createMailer(env, log), log, tokens: createTokenService(pool, env.JWT_SECRET, ADMIN_TOKENS), adminOrigin: env.adminOrigin });
  const { link, emailed } = await staff.inviteFromCommandLine(parsed.data, role as (typeof ROLES)[number]);
  console.log(`\nInvitation for ${parsed.data} (${role}). ${emailed ? 'It was also emailed.' : 'The email could not be sent.'}`);
  console.log(`Open this link to choose a password (works once, for 7 days):\n\n  ${link}\n`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
