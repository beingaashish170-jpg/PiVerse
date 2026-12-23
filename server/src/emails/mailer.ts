import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import nodemailer from 'nodemailer';
import type { Logger } from 'pino';
import type { Env } from '../config/env.js';

export type Mail = { to: string; subject: string; html: string; text: string };

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

/** SMTP when configured. Otherwise (development only) each email is written to server/.dev-mail/ and never to the log. */
export function createMailer(env: Env, log: Logger): Mailer {
  if (env.smtp) {
    const transport = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465, // 465 = TLS from the start; 587 upgrades with STARTTLS
      requireTLS: env.smtp.port !== 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      // nodemailer's defaults allow minutes of waiting; a stalled provider must fail fast instead
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    return {
      async send(m) {
        await transport.sendMail({ from: env.MAIL_FROM, ...m });
      },
    };
  }
  if (env.NODE_ENV === 'production') throw new Error('SMTP is required in production'); // loadEnv already refuses this
  const dir = join(process.cwd(), '.dev-mail');
  return {
    async send(m) {
      await mkdir(dir, { recursive: true });
      const base = `${new Date().toISOString().replace(/[:.]/g, '-')}-${m.to.replace(/[^\w.@-]/g, '_')}`;
      await writeFile(join(dir, `${base}.html`), m.html);
      await writeFile(join(dir, `${base}.txt`), `To: ${m.to}\nSubject: ${m.subject}\n\n${m.text}`);
      log.info({ file: `.dev-mail/${base}.html` }, 'development email saved (no SMTP configured)');
    },
  };
}
