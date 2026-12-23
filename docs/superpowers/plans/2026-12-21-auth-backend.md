# PIVERSE Auth Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `server/` Express + TypeScript + PostgreSQL backend that gives PIVERSE email sign-up with OTP, login, refresh, logout, `/me` and password reset, wired into the existing `client/`.

**Architecture:** Layers: routes → controllers (HTTP only) → services (rules) → repositories (SQL). Plain SQL migrations applied by a small runner. Cookies carry tokens; a double-submit CSRF token guards writes.

**Tech Stack:** Node 22, Express 5.3, TypeScript 6.0, zod 4, pg 8, argon2 0.45, jose 6, helmet 9, cors 2, cookie-parser 1, express-rate-limit 8, pino 10 + pino-http 11, nodemailer 10; vitest 5 + supertest 7; tsx for dev.

**Spec:** `docs/superpowers/specs/2026-12-21-auth-backend-design.md`

## Global Constraints

- Every SQL statement parameterized (`$1`), no string-built SQL.
- Request bodies parsed with `z.strictObject` (unknown keys → 400 `validation`).
- Error body is always `{ code, message, field? }`; codes the client knows: `email_taken`, `invalid_credentials`, `email_not_verified`, `invalid_code`, `validation`, `unauthorized`, `rate_limited`, `csrf`, `server`.
- Never log passwords, codes, tokens or cookies.
- No `any`; `strict: true`; `erasableSyntaxOnly: true` (matches client).
- Env read once in `src/config/env.ts`; app refuses to start on invalid env.

## Review Focus

1. Email with capitals or spaces (`  Pema@Gmail.com `) → same account as `pema@gmail.com` (Task 3, 5).
2. Phone given as `9812345678`, `+977 981-234-5678` or `+9779812345678` → stored `+9779812345678`; `0123` → 400 on `phone` (Task 3).
3. Two refresh calls racing with the same token → one wins, the other is treated as reuse and the family is revoked (Task 6).
4. Requesting reset for an unknown email → 204 with no timing or body difference worth exploiting (Task 7).
5. Signing up again with an email that exists but is unverified → `email_taken` (the student logs in to get a code) (Task 5).

## File Structure

```
server/
  package.json  tsconfig.json  eslint.config.js  vitest.config.ts  .env.example  .gitignore  README.md
  src/
    server.ts                 start: env, migrate check, listen
    app.ts                    createApp(deps): middleware + routes
    config/env.ts             zod-parsed env -> Env
    database/pool.ts          pg Pool, tx(fn)
    database/migrate.ts       apply src/database/migrations/*.sql in order, record in schema_migrations
    database/migrations/001_auth.sql
    repositories/userRepository.ts  sessionRepository.ts  codeRepository.ts
    services/authService.ts   tokenService.ts  codeService.ts
    emails/mailer.ts          Mailer interface, smtp + dev-file + memory implementations
    emails/templates.ts       verifyEmail(), resetPassword() -> { subject, html, text }
    controllers/authController.ts
    routes/authRoutes.ts
    middlewares/csrf.ts  requireAuth.ts  rateLimits.ts  errorHandler.ts
    validators/authSchemas.ts
    utils/errors.ts  crypto.ts  phone.ts  cookies.ts
  tests/  helpers.ts  phone.test.ts  signup.test.ts  login.test.ts  session.test.ts  reset.test.ts  security.test.ts
client/ (modified) features/auth/*, features/onboarding/*, pages/auth/*, .env.example moved to client/
```

---

### Task 1: Scaffold, config, database, migrations

**Files:** Create `server/package.json`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts`, `.gitignore`, `.env.example`, `src/config/env.ts`, `src/database/pool.ts`, `src/database/migrate.ts`, `src/database/migrations/001_auth.sql`, `tests/helpers.ts`.

**Interfaces – Produces:**
- `loadEnv(source = process.env): Env` with fields `NODE_ENV, PORT, DATABASE_URL, CLIENT_ORIGIN, JWT_SECRET (>=32 chars), CODE_SECRET (>=32 chars), COOKIE_SAMESITE ('lax'|'strict'|'none'), SMTP_HOST?, SMTP_PORT?, SMTP_USER?, SMTP_PASS?, MAIL_FROM`. Production without SMTP → throws.
- `createPool(url): Pool`, `tx<T>(pool, fn: (c: PoolClient) => Promise<T>): Promise<T>`.
- `migrate(pool): Promise<string[]>` (names applied). CLI: `npm run migrate`.
- Schema (001_auth.sql):
  - `users(id uuid pk default gen_random_uuid(), email text not null unique, email_verified_at timestamptz, phone text check (phone ~ '^\+9779[678][0-9]{8}$'), phone_verified_at timestamptz, password_hash text not null, name text not null check (char_length(name) between 2 and 40), avatar text not null, grade smallint not null check (grade between 6 and 12), stream text check (stream in ('science','management')), subjects text[] not null default '{}', daily_minutes smallint not null check (daily_minutes in (15,30,45,60)), goal text not null, xp integer not null default 0, password_changed_at timestamptz not null default now(), created_at, updated_at timestamptz not null default now())`
  - `sessions(id uuid pk, user_id uuid not null references users on delete cascade, family_id uuid not null, token_hash text not null unique, expires_at timestamptz not null, revoked_at timestamptz, replaced_by uuid references sessions, user_agent text, ip inet, created_at timestamptz not null default now())` + index `(user_id)`, `(family_id)`.
  - `verification_codes(id uuid pk, user_id uuid not null references users on delete cascade, purpose text not null check (purpose in ('verify_email','reset_password','reset_grant')), channel text not null default 'email' check (channel in ('email','sms')), code_hash text not null, attempts smallint not null default 0, expires_at timestamptz not null, consumed_at timestamptz, created_at timestamptz not null default now())` + index `(user_id, purpose, created_at desc)`.
- `tests/helpers.ts`: `testApp()` returns `{ app, pool, mail: MemoryMailer, agent }` on a fresh schema per test file (database `piverse_test`, truncate between tests); `csrf(agent)` fetches a token.

- [ ] Step 1: `tests/migrate.test.ts`: `migrate()` twice returns `['001_auth.sql']` then `[]`; inserting a user with phone `'98123'` throws (check constraint).
- [ ] Step 2: Run `npm test -- migrate` → FAIL (no module).
- [ ] Step 3: Implement files above. `migrate` runs each file inside `tx` and records it in `schema_migrations(name text pk, applied_at)`.
- [ ] Step 4: `npm test -- migrate` → PASS; `npx tsc --noEmit` clean.
- [ ] Step 5: Commit `feat(server): scaffold, env, migrations`.

### Task 2: Errors, crypto, phone utilities

**Files:** `src/utils/errors.ts`, `src/utils/crypto.ts`, `src/utils/phone.ts`, `tests/phone.test.ts`.

**Produces:**
- `class AppError extends Error { status: number; code: ErrorCode; field?: string }` (fields assigned in constructor, no parameter properties).
- `hashPassword(p): Promise<string>` (argon2id, memoryCost 19456, timeCost 2), `verifyPassword(hash, p): Promise<boolean>`, `DUMMY_HASH` (hash of a random string computed at startup, for timing equality).
- `randomToken(): string` (32 bytes base64url), `sha256(s): string`, `hmac(secret, s): string`, `randomCode(): string` (`crypto.randomInt(0, 1e6)` padded to 6), `safeEqual(a, b): boolean`.
- `normalizeNepalPhone(raw: string): string | null` → `+9779XXXXXXXX` or null.

- [ ] Step 1: Tests: `normalizeNepalPhone('9812345678')`, `('+977 981-234-5678')`, `('009779812345678')` → `'+9779812345678'`; `('9512345678')`, `('98123')`, `('abc')` → `null`; `randomCode()` matches `/^\d{6}$/`; `verifyPassword(await hashPassword('abc12345'),'abc12345')` true, wrong → false.
- [ ] Step 2: Run → FAIL. Step 3: implement. Step 4: run → PASS. Step 5: commit.

### Task 3: Validators and user repository

**Files:** `src/validators/authSchemas.ts`, `src/repositories/userRepository.ts`.

**Produces:**
- Schemas: `signupSchema {name, email, phone?, password, profile{avatar, grade, stream?, subjects, dailyMinutes, goal}}`, `loginSchema {email, password}`, `emailSchema {email}`, `verifyCodeSchema {email, code}`, `resetPasswordSchema {resetToken, password}`. Email: trimmed, lowercased, `z.email()`, max 254. Password rule from spec. Subjects: array (max 12) of the 16 SubjectIds in `client/src/data/curriculum.ts`. Avatars `dhaka|pangden|uniform|himal`; goals `keep-up|board-exam|catch-up`. Grade 11/12 requires stream.
- `userRepository`: `create(c, data): Promise<UserRow>`, `findByEmail(c, email)`, `findById(c, id)`, `markEmailVerified(c, id)`, `updatePassword(c, id, hash)`. Unique violation (`23505`) on email → `AppError(409,'email_taken','email')`.
- `toPublicUser(row): PublicUser` = `{ id, name, email, phone, emailVerified, profile, xp, createdAt }`.

- [ ] Covered by Task 5 tests (schemas reject unknown keys, bad phone, weak password). Commit with Task 5.

### Task 4: Mailer and templates

**Files:** `src/emails/mailer.ts`, `src/emails/templates.ts`.

**Produces:** `interface Mailer { send(m: { to: string; subject: string; html: string; text: string }): Promise<void> }`; `createMailer(env, log): Mailer` (SMTP if configured; else dev → file in `.dev-mail/`; prod without SMTP is impossible by Task 1). `class MemoryMailer implements Mailer { sent: Message[]; lastCode(to): string }` for tests. Templates `verifyEmail(name, code)`, `resetPassword(name, code)`: table-based HTML, PIVERSE navy `#17205A` header, glow `#FFB534` code block, plain-text twin, states expiry (10 minutes) and "ignore if this wasn't you". Never include links with tokens.

- [ ] Used by Task 5 tests (`mail.lastCode(email)`). Commit with Task 5.

### Task 5: Sign-up, email verification, resend

**Files:** `src/services/codeService.ts`, `src/repositories/codeRepository.ts`, `src/services/tokenService.ts` (issue only), `src/services/authService.ts` (signup, verifyEmail, resendVerification), `src/controllers/authController.ts`, `src/routes/authRoutes.ts`, `src/middlewares/{csrf,errorHandler,rateLimits}.ts`, `src/utils/cookies.ts`, `src/app.ts`, `tests/signup.test.ts`.

**Produces:**
- `codeService.issue(c, userId, purpose): Promise<string | null>` → code, or null if a code for that purpose was issued < 60 s ago. Invalidates older live codes of the same purpose. `codeService.check(c, userId, purpose, code): Promise<boolean>` → increments attempts first; false if expired, consumed, attempts > 5 or mismatch; marks consumed on success.
- `tokenService.startSession(c, userId, meta): Promise<{ access, refresh }>`; `setAuthCookies(res, tokens, env)`, `clearAuthCookies(res, env)`.
- Routes: `GET /auth/csrf` → `{ csrfToken }`; `POST /auth/signup` → 201 `{ email }` (sends code; no cookies); `POST /auth/verify-email {email, code}` → 200 `{ user }` + cookies; `POST /auth/resend-verification {email}` → 204 always.
- `createApp({ env, pool, mailer, log })`: helmet, cors (`origin: env.CLIENT_ORIGIN, credentials: true`), `express.json({ limit: '20kb' })`, cookie-parser, pino-http (redacted), csrf on non-GET, routes, 404, errorHandler. `app.set('trust proxy', 1)` only in production.

- [ ] Step 1: Tests in `signup.test.ts`: valid signup → 201, user row with `email_verified_at` null, phone `+9779812345678`, one mail; password stored ≠ plain and starts `$argon2id$`; duplicate email (different case) → 409 `email_taken`; unknown key `role:'admin'` → 400 `validation`; weak password `'password'` → 400 field `password`; wrong code ×5 then the right one → 400 `invalid_code`; expired code (set `expires_at` past in SQL) → 400; right code → 200 with `piverse_at`/`piverse_rt` cookies `HttpOnly`, user `emailVerified: true`; code reused → 400; resend within 60 s → 204 and no new mail; resend for unknown email → 204; verify-email on already-verified user → 400 `invalid_code` (no codes live); POST without CSRF header → 403 `csrf`.
- [ ] Step 2: Run → FAIL. Step 3: implement. Step 4: run → PASS, `tsc` clean. Step 5: commit `feat(server): signup and email verification`.

### Task 6: Login, refresh, logout, me

**Files:** `authService` (login, refresh, logout), `tokenService` (rotate, revokeFamily, verifyAccess), `sessionRepository`, `middlewares/requireAuth.ts`, routes, `tests/login.test.ts`, `tests/session.test.ts`.

**Produces:** `POST /auth/login` → 200 `{ user }` + cookies | 401 `invalid_credentials` | 403 `email_not_verified` (and issues a code if cooldown allows); `POST /auth/refresh` → 200 `{ user }` + new cookies | 401 `unauthorized` (clears cookies); `POST /auth/logout` → 204, revokes current session, clears cookies; `GET /auth/me` → `{ user }` | 401. `requireAuth` verifies JWT (alg HS256 pinned, `iss: 'piverse'`, `aud: 'piverse-web'`), sets `req.userId`; rejects tokens issued before `password_changed_at`.
- Refresh rotation inside a transaction with `SELECT ... FOR UPDATE` on the session row; a token whose row is already revoked → revoke the family and 401.

- [ ] Step 1: Tests: login ok (email in caps) → 200 + cookies; wrong password and unknown email both → 401 with identical body; unverified → 403 and one mail; `/auth/me` with cookie → user, without → 401; tampered JWT (alg `none`, wrong secret) → 401; refresh → new `piverse_rt` differing from old; old `piverse_rt` replayed → 401 and the new one is now also rejected (family revoked); two parallel refreshes with one token → one 200, one 401; logout → 204, then refresh with that token → 401 and `/auth/me` with the old access cookie → 401 (the access check confirms the token's `sid` session is not revoked).
- [ ] Step 2–4 as before. Step 5: commit `feat(server): login, refresh rotation, logout`.

### Task 7: Forgot and reset password

**Files:** `authService` (forgotPassword, verifyResetCode, resetPassword), routes, `tests/reset.test.ts`.

**Produces:** `POST /auth/forgot-password {email}` → 204 always (code sent only if the account exists, verified or not, cooldown respected; unknown emails still run a dummy hash for timing); `POST /auth/verify-reset-code {email, code}` → 200 `{ resetToken }` | 400 `invalid_code`; `POST /auth/reset-password {resetToken, password}` → 204, updates hash and `password_changed_at`, marks email verified (they proved inbox access), revokes all sessions.

- [ ] Step 1: Tests: unknown email → 204, no mail; known → 204, one mail; verify-email code cannot be used as reset code (purpose check) → 400; wrong reset code 5× locks it; right code → resetToken; token reused → 400; expired token → 400; reset → old password login 401, new password login 200, previously issued refresh cookie → 401.
- [ ] Steps 2–5 as before; commit `feat(server): password reset`.

### Task 8: Rate limits and security pass

**Files:** `middlewares/rateLimits.ts`, `tests/security.test.ts`, README.

**Produces:** `authLimiter` (100/15 min/IP) on `/auth/*`; `credentialLimiter` (10/15 min keyed `ip + lower(email)`) on login, verify-email, verify-reset-code; responses 429 `rate_limited` with `Retry-After`. Limits configurable via `createApp` deps for tests.
- [ ] Tests: 11th wrong login for one email → 429; Helmet headers present (`x-content-type-options`, no `x-powered-by`); CORS preflight from another origin gets no `access-control-allow-origin`; JSON body > 20 kb → 413; error responses never contain `stack`.
- [ ] Run `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm audit --omit=dev`, Semgrep (if CLI is installable), code review. Fix findings. Commit.

### Task 9: Frontend integration

**Files (client):** `features/auth/types.ts`, `authApi.ts`, `httpAuthApi.ts`, `client.ts`, `AuthContext.tsx`, `validation.ts`; delete `mockAuthApi.ts`; `features/learning/mockLearningApi.ts` (key progress by user id instead of mock session); `features/onboarding/{flow.ts,Steps.tsx}` (Email field + optional mobile field; new `verify` step after `account`); `pages/auth/LoginPage.tsx` (Email label; on `email_not_verified` show code entry); `pages/auth/ForgotPasswordPage.tsx` (email → code → new password); move `src/.env.example` → `client/.env.example`.

**Produces:** `AuthApi` = `signup(p): Promise<{ email }>`, `verifyEmail(email, code): Promise<User>`, `resendVerification(email)`, `login(p): Promise<User>`, `logout()`, `me(): Promise<User | null>`, `forgotPassword(email)`, `verifyResetCode(email, code): Promise<string>`, `resetPassword(token, password)`. HTTP client fetches CSRF once (cached), sends `X-CSRF-Token`, on 401 from a non-auth route calls `/auth/refresh` once and retries. `addXp` kept as a no-op returning 0 until a progress API exists.
- [ ] Verify with Playwright against the running server + Vite: sign-up → code from `.dev-mail` → warm-up → Home; logout; login; forgot → reset → login with new password. `npm run build` and `npm run lint` in client.
- [ ] Commit `feat(client): connect auth to backend`.

### Task 10: Docs and handoff

`server/README.md` (setup, env table, endpoints with request/response, email provider setup), final review, package changed files.
