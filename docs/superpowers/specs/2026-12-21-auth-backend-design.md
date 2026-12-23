# PIVERSE Authentication Backend: Design

Approved in chat on 2026-12-21 (option 1, refined by the owner: email required, phone optional and stored only).

## Intent

Replace the browser-only mock login with a real backend so students can sign up, verify their email, log in on any device and recover a forgotten password. It must be secure enough to hold students' accounts and be ready to add SMS later without rework.

## Goals

- Sign up with name, **email** (required), **phone** (optional, Nepali mobile, stored as `+9779XXXXXXXX`), password and the onboarding profile (avatar, grade, stream, subjects, daily minutes, goal).
- Email OTP verification before an account counts as verified. Verifying logs the student in.
- Login by email + password only. An unverified account is refused with `email_not_verified`, and a fresh code is sent if the cooldown allows.
- Short-lived access token + rotating refresh token, both in httpOnly cookies. Reuse of an old refresh token revokes that whole login family.
- Logout (this device), `/auth/me`, token refresh.
- Forgot password by email: code → short-lived reset token → new password. All sessions are revoked.
- CSRF protection, Helmet, CORS limited to the frontend origin, rate limits, generic errors, no secrets or codes in logs.
- Tests that run against a real PostgreSQL.

## Non-goals

- SMS OTP, SMS sending, phone login, phone recovery (later; the schema allows it).
- Social login, admin roles, "log out all devices" button, account deletion.
- XP and learning endpoints. `/progress/xp` stays unimplemented; the sign-up page already tolerates its failure.
- Docker, CI, deployment.

## Anti-goals

- Revealing whether an email has an account (except `email_taken` at sign-up, which the sign-up form must show).
- Tokens readable by page JavaScript or stored in localStorage.
- A mock that pretends to be the real backend once `VITE_API_URL` is set.

## Constraints

- Express 5 + TypeScript (strict), Node 22+, PostgreSQL 16+ (owner runs 19). Parameterized SQL only.
- The `piverse` database is empty and owned by `piverse_app`; migrations create everything; no destructive SQL.
- The frontend (`client/`) keeps its design; changes limited to the auth client, the email/phone fields, a code-entry step, and a set-new-password step.

## Approaches considered

1. **Express + `pg` + plain SQL migrations (chosen).** Every table change is a readable `.sql` file the owner can check before running, which the brief asks for. Fewest moving parts.
2. Express + Prisma. Generated client and Prisma 7's adapter setup add build steps and hide the SQL.
3. Server-side sessions only (opaque cookie, no JWT). Simpler, but the brief asks for access + refresh tokens.

## Decided details

- Access token: JWT HS256 (`jose`), 15 min, cookie `piverse_at`, `Path=/`.
- Refresh token: 32 random bytes, stored as SHA-256 hash, 30 days, cookie `piverse_rt`, `Path=/auth`. Rotated on every use; family revoked on reuse.
- Cookies: `HttpOnly`, `Secure` in production, `SameSite` from config (`lax` default; `none` when frontend and API are on different sites).
- CSRF: `GET /auth/csrf` returns a token and sets cookie `piverse_csrf`; every non-GET request must send `X-CSRF-Token` equal to the cookie, plus an allowed `Origin`.
- Passwords: Argon2id; 8–128 characters with letters and a number (same rule as the frontend); must not equal the email.
- OTP: 6 digits from `crypto.randomInt`, SHA-256 hashed with a server secret (HMAC), 10 min, 5 attempts, 60 s resend cooldown, one live code per user and purpose. Purposes: `verify_email`, `reset_password`, `reset_grant` (the token issued after a correct reset code, 15 min).
- Rate limits (in memory for now, Redis later): auth routes 100 / 15 min per IP; login and code checks 10 / 15 min per IP + email.
- Email: Nodemailer over SMTP from env. In development without SMTP, messages are written to `server/.dev-mail/` (gitignored), never to logs. Production refuses to start without SMTP.
- Logging: pino with redaction of cookies, authorization, password, code and token fields.

## Left to the builder

File-level structure inside `server/src`, error copy wording, email template layout (brand colours from the frontend tokens).
