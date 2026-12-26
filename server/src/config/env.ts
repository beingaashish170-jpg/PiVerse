import { z } from 'zod';

const secret = (name: string) => z.string().min(32, `${name} must be at least 32 characters (use: openssl rand -base64 48)`);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Comma-separated list of frontend origins allowed to call the API with cookies. */
    CLIENT_ORIGIN: z.string().min(1),
    /** The admin panel's origin. Leave empty in production to keep the admin API switched off. */
    ADMIN_ORIGIN: z.string().optional(),
    JWT_SECRET: secret('JWT_SECRET'),
    CODE_SECRET: secret('CODE_SECRET'),
    COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    /** Proxy hops in front of the app (0 locally, usually 1 behind a host's load balancer). Needed for correct client IPs. */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    /** Requests per 15 minutes per IP across /auth. Raise it if many students share one IP (a school lab behind one router). */
    RATE_LIMIT_AUTH: z.coerce.number().int().min(10).default(100),
    /** Requests per 15 minutes per IP + email on each sensitive route (login, signup, codes, reset). */
    RATE_LIMIT_SENSITIVE: z.coerce.number().int().min(3).default(10),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string().default('PIVERSE <no-reply@localhost>'),
    /** Where uploaded files go when no S3 storage is set: a folder, relative to where the server runs. */
    MEDIA_DIR: z.string().min(1).default('uploads'),
    /** Largest video upload, in megabytes. Images are capped at 15 MB and other files at 50 MB. */
    MEDIA_MAX_VIDEO_MB: z.coerce.number().int().min(10).max(10_000).default(1024),
    /** S3-compatible storage (SeaweedFS in development, any S3 later). Set S3_BUCKET to switch from the folder to it. */
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY: z.string().optional(),
    S3_SECRET_KEY: z.string().optional(),
  })
  .transform((e, ctx) => {
    const origins = e.CLIENT_ORIGIN.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
    for (const o of origins) {
      if (!URL.canParse(o)) ctx.addIssue({ code: 'custom', path: ['CLIENT_ORIGIN'], message: `not a URL: ${o}` });
    }
    const prod = e.NODE_ENV === 'production';
    // development and tests get the local admin app by default; production only when it is set
    const adminOrigin = (e.ADMIN_ORIGIN?.trim() || (prod ? '' : 'http://localhost:5174')).replace(/\/$/, '') || null;
    if (adminOrigin && (!URL.canParse(adminOrigin) || new URL(adminOrigin).origin !== adminOrigin)) ctx.addIssue({ code: 'custom', path: ['ADMIN_ORIGIN'], message: `must be just scheme://host[:port], got ${adminOrigin}` });
    if (adminOrigin && origins.includes(adminOrigin)) ctx.addIssue({ code: 'custom', path: ['ADMIN_ORIGIN'], message: 'must differ from CLIENT_ORIGIN, or the admin origin check means nothing' });
    if (prod && adminOrigin && !adminOrigin.startsWith('https://')) ctx.addIssue({ code: 'custom', path: ['ADMIN_ORIGIN'], message: 'production origins must use https' });
    if (prod && origins.some((o) => !o.startsWith('https://'))) {
      ctx.addIssue({ code: 'custom', path: ['CLIENT_ORIGIN'], message: 'production origins must use https' });
    }
    const smtp = e.SMTP_HOST && e.SMTP_PORT && e.SMTP_USER && e.SMTP_PASS
      ? { host: e.SMTP_HOST, port: e.SMTP_PORT, user: e.SMTP_USER, pass: e.SMTP_PASS }
      : null;
    if (prod && !smtp) ctx.addIssue({ code: 'custom', path: ['SMTP_HOST'], message: 'production needs SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS' });
    const s3 = e.S3_BUCKET ? { endpoint: e.S3_ENDPOINT?.trim() || undefined, region: e.S3_REGION, bucket: e.S3_BUCKET, accessKey: e.S3_ACCESS_KEY ?? '', secretKey: e.S3_SECRET_KEY ?? '' } : null;
    if (s3 && (!s3.accessKey || !s3.secretKey)) ctx.addIssue({ code: 'custom', path: ['S3_ACCESS_KEY'], message: 'S3_BUCKET is set, so S3_ACCESS_KEY and S3_SECRET_KEY are needed too' });
    if (s3?.endpoint && !URL.canParse(s3.endpoint)) ctx.addIssue({ code: 'custom', path: ['S3_ENDPOINT'], message: `not a URL: ${s3.endpoint}` });
    if (prod && e.MAIL_FROM.includes('@localhost')) ctx.addIssue({ code: 'custom', path: ['MAIL_FROM'], message: 'set MAIL_FROM to your real sender address' });
    return {
      NODE_ENV: e.NODE_ENV,
      PORT: e.PORT,
      DATABASE_URL: e.DATABASE_URL,
      origins,
      adminOrigin,
      /** Every origin allowed to call the API with cookies: the student app's and the admin panel's. */
      allOrigins: adminOrigin ? [...origins, adminOrigin] : origins,
      JWT_SECRET: e.JWT_SECRET,
      CODE_SECRET: e.CODE_SECRET,
      COOKIE_SAMESITE: e.COOKIE_SAMESITE,
      /** Secure cookies everywhere except local http development and tests. */
      secureCookies: prod || e.COOKIE_SAMESITE === 'none',
      TRUST_PROXY: e.TRUST_PROXY,
      limits: { auth: e.RATE_LIMIT_AUTH, credential: e.RATE_LIMIT_SENSITIVE },
      LOG_LEVEL: e.LOG_LEVEL,
      smtp,
      MAIL_FROM: e.MAIL_FROM,
      media: { dir: e.MEDIA_DIR, maxVideoBytes: e.MEDIA_MAX_VIDEO_MB * 1024 * 1024, s3 },
    };
  });

export type Env = z.output<typeof schema>;

/** Parses configuration once at startup and throws a readable error listing every problem. Secrets never appear in it. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`);
    throw new Error(`Invalid configuration:\n${lines.join('\n')}`);
  }
  return parsed.data;
}
