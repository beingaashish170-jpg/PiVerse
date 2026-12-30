import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Pool } from 'pg';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { Env } from './config/env.js';
import { createAdminController } from './controllers/adminController.js';
import { createAuthController } from './controllers/authController.js';
import { createContentController, createLearnController, mediaHandler } from './controllers/contentController.js';
import { createCurriculumController } from './controllers/curriculumController.js';
import { createProgressController } from './controllers/progressController.js';
import { createProgressService } from './services/progressService.js';
import { createLeaderboardController } from './controllers/leaderboardController.js';
import { createTrainingAdminController, createTrainingController } from './controllers/trainingController.js';
import type { Mailer } from './emails/mailer.js';
import { createCsrf } from './middleware/csrf.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { authLimiter } from './middleware/rateLimits.js';
import { requireAuth } from './middleware/requireAuth.js';
import { adminOriginOnly, requireStaff } from './middleware/requireStaff.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { learnRoutes } from './routes/learnRoutes.js';
import { createAuthService } from './services/authService.js';
import { createCodeService } from './services/codeService.js';
import { createContentService } from './services/contentService.js';
import { createCurriculumService } from './services/curriculumService.js';
import { createLeaderboardService } from './services/leaderboardService.js';
import { createStaffService } from './services/staffService.js';
import { ADMIN_TOKENS, createTokenService } from './services/tokenService.js';
import { createTrainingService } from './services/trainingService.js';
import { createStorage } from './storage/storage.js';

/** Requests per 15 minutes: `auth` per IP across /auth, `credential` per IP+email on each sensitive route. */
export type AppLimits = { auth: number; credential: number };

export type AppDeps = { env: Env; pool: Pool; mailer: Mailer; log: Logger; limits?: AppLimits };

export function createApp({ env, pool, mailer, log, limits = env.limits }: AppDeps): Express {
  const tokens = createTokenService(pool, env.JWT_SECRET);
  const codes = createCodeService(pool, env.CODE_SECRET);
  const auth = createAuthService({ pool, mailer, log, codes, tokens });
  const controller = createAuthController(auth, env);
  const csrf = createCsrf(env);
  const storage = createStorage(env.media);
  const content = createContentService({ pool, storage, maxVideoBytes: env.media.maxVideoBytes });
  const training = createTrainingService({ pool });

  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(
    pinoHttp({
      logger: log,
      genReqId: () => randomUUID(),
      // only method, path and status: no headers, cookies or bodies reach the log
      serializers: {
        req: (req: { id: unknown; method: string; url: string }) => ({ id: req.id, method: req.method, path: req.url.split('?')[0] }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(helmet());
  app.use(
    cors({
      origin: env.allOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
      maxAge: 600,
    }),
  );
  app.use(express.json({
    limit: '20kb',
    // a level's questions (up to 3 MB) and a chapter's lessons (up to 5 MB) are read later, only once a staff member is signed in (see adminRoutes)
    type: (req) => /^application\/json\b/i.test(req.headers['content-type'] ?? '') && !(req.method === 'PUT' && /^\/admin\/(content\/|training\/[^/?]+\/(concepts|techniques)\b)/.test(req.url ?? '')),
  }));
  app.use(cookieParser());

  app.get('/health', async (_req, res) => {
    const db = await pool.query('SELECT 1').then(() => 'ok', () => 'down');
    res.status(db === 'ok' ? 200 : 503).json({ status: db === 'ok' ? 'ok' : 'degraded', db, timestamp: new Date().toISOString() });
  });

  app.get('/media/:id', mediaHandler(content, storage));

  app.use(csrf.protect);
  app.use('/auth', authLimiter(limits.auth), authRoutes(controller, csrf.issue, requireAuth(tokens), limits.credential));
  app.use('/learn', learnRoutes(createLearnController(content), createTrainingController(training), createLeaderboardController(createLeaderboardService({ pool })), createProgressController(createProgressService(pool)), requireAuth(tokens)));
  if (env.adminOrigin) {
    // the admin panel: its own tokens, cookies and origin check (see 003_staff.sql)
    const adminTokens = createTokenService(pool, env.JWT_SECRET, ADMIN_TOKENS);
    const staff = createStaffService({ pool, mailer, log, tokens: adminTokens, adminOrigin: env.adminOrigin });
    app.use('/admin/auth', authLimiter(limits.auth)); // sign-in calls only; everyday panel work is not rate limited per IP
    app.use('/admin', adminOriginOnly(env.adminOrigin),
      adminRoutes(createAdminController(staff, env), createCurriculumController(createCurriculumService({ pool })), createContentController(content), createTrainingAdminController(training), csrf.issue, requireStaff(adminTokens, staff), limits.credential));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
