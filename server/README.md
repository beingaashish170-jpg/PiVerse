# PIVERSE API (authentication)

Express 5 + TypeScript + PostgreSQL backend for PIVERSE accounts: email sign-up with a 6-digit code, login, session refresh, logout and password reset. The React app in `../client` talks to it with cookies.

## Architecture

```
request → helmet → cors → json (20 kb) → cookies → CSRF check → /auth rate limit → route → controller → service → repository → PostgreSQL
                                                                                                   ↘ mailer (SMTP or .dev-mail/)
```

| Layer | Folder | Does |
|---|---|---|
| Config | `src/config/env.ts` | Reads and validates every env variable once; refuses to start on bad config |
| Routes | `src/routes/authRoutes.ts` | Endpoint list and per-route rate limits |
| Controllers | `src/controllers/authController.ts` | HTTP only: validate body, call service, set cookies |
| Services | `src/services/` | Rules: `authService` (flows), `tokenService` (JWT + refresh rotation), `codeService` (codes and reset tokens) |
| Repositories | `src/repositories/` | All SQL, parameterised (`$1`) |
| Validators | `src/validators/authSchemas.ts` | Zod schemas; unknown fields are rejected |
| Middleware | `src/middleware/` | CSRF, auth guard, rate limits, error handler |
| Emails | `src/emails/` | Nodemailer transport and the two branded templates |
| Migrations | `src/migrations/*.sql` | Plain SQL, applied in name order by `src/database/migrate.ts` |

```
server/
├── src/
│   ├── app.ts                 createApp(): middleware and routes
│   ├── server.ts              entry: env, migration check, listen, graceful shutdown
│   ├── config/env.ts
│   ├── controllers/authController.ts
│   ├── database/  pool.ts  migrate.ts  migrateCli.ts
│   ├── emails/    mailer.ts  templates.ts
│   ├── middleware/ csrf.ts  errorHandler.ts  rateLimits.ts  requireAuth.ts
│   ├── migrations/001_auth.sql
│   ├── repositories/ userRepository.ts  sessionRepository.ts  codeRepository.ts
│   ├── routes/authRoutes.ts
│   ├── services/  authService.ts  tokenService.ts  codeService.ts
│   ├── utils/     cookies.ts  crypto.ts  errors.ts  logger.ts  phone.ts
│   └── validators/authSchemas.ts
├── tests/  helpers.ts  migrate  units  signup  session  reset  security (.test.ts)
├── .env.example
└── package.json
```

## Dependencies

Runtime: `express` 5, `pg`, `zod` 4, `argon2`, `jose`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `pino`, `pino-http`, `nodemailer`.
Dev: `typescript` 6, `tsx`, `vitest`, `supertest`, `eslint` + `typescript-eslint`.
Node 22 or newer (uses `--env-file`, so no `dotenv`).

## Set up locally

1. **Database.** In pgAdmin you already created the `piverse` database owned by `piverse_app`. Nothing else is needed; do not create tables by hand.
2. **Install:** `cd server && npm install`
3. **Configure:** copy `.env.example` to `.env`; set `DATABASE_URL` (your port, 5432 or 5433), `JWT_SECRET`, `CODE_SECRET`. Leave `SMTP_*` empty for now.
4. **Review the migration** (changes nothing):
   ```
   npm run migrate
   ```
   It prints the target database and the pending file (`001_auth.sql`). Read that file first.
5. **Apply it** once you're happy:
   ```
   npm run migrate -- --apply
   ```
6. **Run:** `npm run dev` → `PIVERSE API listening` on port 4000. `GET http://localhost:4000/health` → `{"status":"ok","db":"ok",...}`.
   The server refuses to start while a migration is pending.
7. **Frontend:** in `../client`, copy `.env.example` to `.env.local` (`VITE_API_URL=http://localhost:4000`), then `npm run dev` and open http://localhost:5173.

Open the app at `localhost` (not `127.0.0.1`) so the cookie site matches `CLIENT_ORIGIN`.

## Environment variables

| Variable | Required | Default | Meaning |
|---|---|---|---|
| `NODE_ENV` | | `development` | `development`, `test` or `production` |
| `PORT` | | `4000` | Listen port |
| `DATABASE_URL` | yes | | `postgresql://user:pass@host:port/db` |
| `CLIENT_ORIGIN` | yes | | Allowed frontend origin(s), comma-separated; https in production |
| `JWT_SECRET` | yes | | ≥ 32 chars; signs access tokens and CSRF tokens |
| `CODE_SECRET` | yes | | ≥ 32 chars; HMAC key for email codes and reset tokens |
| `COOKIE_SAMESITE` | | `lax` | `none` only when frontend and API are on different sites (needs https) |
| `TRUST_PROXY` | | `0` | Proxy hops in front of the app, for correct client IPs |
| `RATE_LIMIT_AUTH` | | `100` | Requests / 15 min / IP on `/auth` |
| `RATE_LIMIT_SENSITIVE` | | `10` | Requests / 15 min / IP+email on each sensitive route |
| `LOG_LEVEL` | | `info` | pino level |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | production | | SMTP server |
| `MAIL_FROM` | production | `PIVERSE <no-reply@localhost>` | Sender address |

## Email

**Development:** with `SMTP_*` empty, every email is saved to `server/.dev-mail/` as `.html` (open it in a browser) and `.txt`. The log only says which file was written; codes never appear in logs. The folder is git-ignored.

**Production:** set the four `SMTP_*` variables and `MAIL_FROM`; the server will not start without them. Any SMTP provider works, for example:
- **Brevo** (generous free tier): `smtp-relay.brevo.com`, port 587, login and SMTP key from *SMTP & API*.
- **Resend**: `smtp.resend.com`, port 465 or 587, user `resend`, password = API key.
- **Amazon SES**: `email-smtp.<region>.amazonaws.com`, 587, SMTP credentials from the SES console.

Verify your sending domain with the provider (SPF and DKIM records) or codes will land in spam.

## API

All errors use one shape: `{ "code": string, "message": string, "field"?: string, "requestId"?: string }`.
Every non-GET request needs the `X-CSRF-Token` header (from `GET /auth/csrf`) and an allowed `Origin`. Send requests with credentials (cookies).

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| GET | `/health` | | 200 `{status, db, timestamp}` | 503 if the database is down |
| GET | `/auth/csrf` | | 200 `{csrfToken}` + `piverse_csrf` cookie | |
| POST | `/auth/signup` | `{name, email, phone?, password, profile:{guide, grade, stream?, subjects, examDate, examDateExact, goal}}` | 201 `{email}`; emails a code; no session yet | 400 `validation` (+`field`), 409 `email_taken`, 503 if the email can't be sent |
| POST | `/auth/verify-email` | `{email, code}` | 200 `{user}` + auth cookies | 400 `invalid_code` |
| POST | `/auth/resend-verification` | `{email}` | 204 (always; sends only to unverified accounts, at most once a minute) | |
| POST | `/auth/login` | `{email, password}` | 200 `{user}` + auth cookies | 401 `invalid_credentials`, 403 `email_not_verified` (a fresh code is emailed) |
| POST | `/auth/refresh` | | 200 `{user}` + new cookies | 401 `unauthorized` (cookies cleared) |
| POST | `/auth/logout` | | 204, cookies cleared | |
| GET | `/auth/me` | | 200 `{user}` | 401 `unauthorized` |
| PUT | `/auth/me` | any of `name`, `phone` (`""` removes it), `guide`, `examDate`, `settings` | 200 `{user}` | 400 `validation`, 401, 403 `csrf` |
| POST | `/auth/me/password` | `current`, `password` | 204, other devices signed out | 400 `invalid_credentials` or `validation`, 401, 429 |
| GET | `/auth/me/devices` | | 200 `{devices}` | 401 |
| POST | `/auth/me/devices/end` | `id?` (without it, every device but this one) | 204 | 400, 401 |
| POST | `/auth/me/delete` | `password` | 204, account and everything on it removed | 400 `invalid_credentials`, 401, 429 |
| PUT | `/auth/me/photo` | raw `image/jpeg` body, at most 64 KB (the app sends a 256 × 256 crop) | 200 `{user}` | 401, 400 `validation` (not a JPEG), 413 too large, 403 `csrf` |
| POST | `/auth/forgot-password` | `{email}` | 204 (always) | |
| POST | `/auth/verify-reset-code` | `{email, code}` | 200 `{resetToken}` | 400 `invalid_code` |
| POST | `/auth/reset-password` | `{resetToken, password}` | 204; every session of that student is revoked | 400 `invalid_code` (field `resetToken`), 400 `validation` |

Any route can also return 403 `csrf` or 429 `rate_limited` (with a `RateLimit` header).

`user`: `{ id, name, email, emailVerified, phone, photo, profile: { guide, grade, stream?, subjects, dailyMinutes, examDate, examDateExact, goal }, xp, settings, createdAt }`. `settings` holds only what the student changed in the office (`validators/authSchemas.ts`). `guide` is `gurung | bahun | newar | madhesi`; `examDate` is `YYYY-MM-DD` (or `null` for accounts made before migration 002), `examDateExact` false when the student picked "about N months"; `photo` is a `data:image/jpeg;base64,…` URL or `null`. Never contains hashes or session data. `phone` is `+9779XXXXXXXX` or `null`.

## How authentication works

1. **Sign up** saves the account unverified (password hashed with Argon2id) and emails a code. If the email can't be sent, nothing is saved, so the student can retry.
2. **Verify email**: the right code within 10 minutes and 5 tries marks the email verified and starts a session.
3. **Session** = two HttpOnly cookies:
   - `piverse_at`: JWT (HS256, 15 min, `Path=/`) naming the user and the session row.
   - `piverse_rt`: 32 random bytes (30 days, `Path=/auth`), stored only as a SHA-256 hash in `sessions`.
   Every request with `piverse_at` also checks that its session row is still active, so logout and password reset take effect at once.
4. **Refresh** locks the session row (`SELECT … FOR UPDATE`), creates the next row in the same family and marks the old one replaced. A used refresh token presented again means it was copied: the whole family is revoked and that device must log in again.
5. **Several tabs**: tabs share one refresh cookie. The frontend serialises refreshes with the Web Locks API and tells other tabs over BroadcastChannel, so normal multi-tab use never trips the replay check.
6. **Forgot password**: always 204. A correct reset code (separate purpose from email codes) returns a 15-minute single-use reset token; setting the new password revokes every session.

**Phone numbers** are optional profile data: `98XXXXXXXX`, `+977 98…`, `00977…` are all stored as `+9779XXXXXXXX`. They are not verified and cannot be used to log in. `users.phone_verified_at` and `verification_codes.channel = 'sms'` exist so SMS can be added later without schema rework.

## Database (migration `001_auth.sql`)

- `users`: account and onboarding profile. Unique `email` (stored lower-case), checks on phone format, grade 6–12, guide, stream, goal, minutes, photo ≤ 64 KB, xp ≥ 0. Migration 002 added `guide` (replacing `avatar`), `exam_date`, `exam_date_exact` and `photo`. `updated_at` trigger.
- `sessions`: one row per refresh token; FK to `users` (cascade), `replaced_by` self-FK; indexes on `user_id`, `family_id`; unique `token_hash`.
- `verification_codes`: hashed codes and reset tokens; FK to `users` (cascade); a partial unique index allows only one live code per student and purpose; indexes for lookup.
- `schema_migrations`: created by the runner to record applied files.

The migration only creates objects. It drops, renames and rewrites nothing.

## Tests

```
npm test          # 82 integration tests against a real PostgreSQL
npm run typecheck
npm run lint
```

Tests need a throwaway database whose name ends in `_test` (the helpers refuse any other name, because they reset its schema):

```sql
CREATE DATABASE piverse_test OWNER piverse_app;
```

```
TEST_DATABASE_URL=postgresql://piverse_app:PASS@localhost:5432/piverse_test npm test
```

`../e2e/auth-flow.py` drives the real app in Chrome through every flow (sign-up, wrong and right code, refresh, three tabs refreshing at once, logout across tabs, login, reset, unverified login). See the file's header for how to run it.

## Security notes

- Argon2id (19 MiB, 2 passes). Constant-time login for unknown emails (dummy hash). Same error for wrong password and unknown email.
- Codes: CSPRNG, HMAC-SHA256 with `CODE_SECRET`, bound to purpose and student, 10 min, 5 attempts (counted before comparing), single-use, one live per purpose, 60 s resend cooldown.
- Cookies HttpOnly; `Secure` in production; `SameSite=Lax` by default. Tokens never reach page scripts or localStorage.
- CSRF: signed double-submit token + allowed-Origin check on every non-GET request.
- Helmet headers, CORS limited to `CLIENT_ORIGIN` with credentials, 20 kb body limit, strict Zod schemas (unknown fields rejected), parameterised SQL only.
- Sign-up commits to the database before contacting SMTP, and SMTP has 10–20 s timeouts, so a slow email provider can't exhaust database connections. If the first email fails, the new account is removed so the student can retry.
- Forgot-password replies before looking anything up, so its speed doesn't reveal whether an account exists.
- A database failure while checking a session returns 500, not 401, so students aren't logged out by an outage.
- `npm run migrate` without `--apply` only reads; it creates nothing.
- Logs carry only method, path, status and request id; passwords, codes, tokens and cookies are also redacted by path.
- Errors never include stack traces.

## Known limitations

- **A lost refresh response signs that device out.** If the server rotates the refresh token but the reply never reaches the browser (a dropped mobile connection at that exact moment), the next refresh uses the old token, looks like a replay, and the device must log in again. This is the price of strict replay detection; it never exposes the account.
- **Expired rows are never deleted.** `sessions` and `verification_codes` grow over time. Add a periodic cleanup, e.g. `DELETE FROM sessions WHERE expires_at < now() - interval '30 days'` and the same for `verification_codes`.
- **If a resend or reset email fails to send**, the error is logged but the student sees the normal "code sent" message and must wait the 60 s cooldown to try again.
- **Behind a load balancer, set `TRUST_PROXY`** (usually 1). The server warns at startup in production when it is 0, because every student would otherwise share one IP for rate limits.
- **Rate limits live in memory**: each server instance counts separately and a restart resets them. Before running two or more instances, move them to a shared store (for example `rate-limit-redis`).
- **Shared IPs**: 100 `/auth` requests per 15 minutes per IP can be tight for a school lab behind one router. Raise `RATE_LIMIT_AUTH` if students report "Too many tries".
- **Two tabs without Web Locks** (very old browsers) can still race into the replay check and be signed out.
- **Unverified accounts are never deleted**: an abandoned sign-up keeps its email "taken" until the student logs in (which emails a new code). A cleanup job can come later.
- **No "log out of all devices" button yet**, though a password reset does it.
- **Learning data is still beta**: the frontend keeps Home progress and XP in the browser; `/me/home` and `/progress/xp` are not built.
