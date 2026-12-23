-- 001_auth.sql: accounts, login sessions and one-time codes for PIVERSE authentication.
-- Creates new objects only. Nothing is dropped, renamed or rewritten.
-- Run by `npm run migrate` inside one transaction; recorded in schema_migrations.

-- Keeps updated_at honest on every UPDATE.
CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- One row per student. Email is the login; phone is optional contact info only (not verified, not a login).
CREATE TABLE users (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email               text NOT NULL,
  email_verified_at   timestamptz,
  phone               text,
  phone_verified_at   timestamptz,          -- reserved for future SMS verification; always NULL for now
  password_hash       text NOT NULL,
  name                text NOT NULL,
  avatar              text NOT NULL,
  grade               smallint NOT NULL,
  stream              text,
  subjects            text[] NOT NULL DEFAULT '{}',
  daily_minutes       smallint NOT NULL,
  goal                text NOT NULL,
  xp                  integer NOT NULL DEFAULT 0,
  password_changed_at timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT users_email_key           UNIQUE (email),
  CONSTRAINT users_email_check         CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT users_phone_check         CHECK (phone ~ '^\+9779[678][0-9]{8}$'),
  CONSTRAINT users_phone_verified_check CHECK (phone_verified_at IS NULL OR phone IS NOT NULL),
  CONSTRAINT users_name_check          CHECK (char_length(btrim(name)) BETWEEN 2 AND 40),
  CONSTRAINT users_avatar_check        CHECK (avatar IN ('dhaka', 'pangden', 'uniform', 'himal')),
  CONSTRAINT users_grade_check         CHECK (grade BETWEEN 6 AND 12),
  CONSTRAINT users_stream_check        CHECK (stream IN ('science', 'management')),
  CONSTRAINT users_subjects_check      CHECK (cardinality(subjects) <= 16),
  CONSTRAINT users_daily_minutes_check CHECK (daily_minutes IN (15, 30, 45, 60)),
  CONSTRAINT users_goal_check          CHECK (goal IN ('keep-up', 'board-exam', 'catch-up')),
  CONSTRAINT users_xp_check            CHECK (xp >= 0)
);

CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- One row per refresh token. A login starts a family; every refresh replaces the row with a new one in the same family.
CREATE TABLE sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  family_id   uuid NOT NULL,
  token_hash  text NOT NULL,             -- SHA-256 of the refresh token; the token itself is never stored
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  replaced_by uuid REFERENCES sessions (id) ON DELETE SET NULL,
  user_agent  text,
  ip          inet,
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT sessions_token_hash_key UNIQUE (token_hash),
  CONSTRAINT sessions_user_agent_check CHECK (char_length(user_agent) <= 512)
);

CREATE INDEX sessions_user_id_idx   ON sessions (user_id);
CREATE INDEX sessions_family_id_idx ON sessions (family_id);

-- One-time codes and reset tokens, stored only as HMAC-SHA256 hashes.
-- channel is 'email' today; 'sms' is allowed so phone verification can be added later without a schema change.
CREATE TABLE verification_codes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  purpose     text NOT NULL,
  channel     text NOT NULL DEFAULT 'email',
  code_hash   text NOT NULL,
  attempts    smallint NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT verification_codes_purpose_check  CHECK (purpose IN ('verify_email', 'reset_password', 'reset_grant')),
  CONSTRAINT verification_codes_channel_check  CHECK (channel IN ('email', 'sms')),
  CONSTRAINT verification_codes_attempts_check CHECK (attempts >= 0)
);

-- At most one live code per student and purpose.
CREATE UNIQUE INDEX verification_codes_one_live_idx
  ON verification_codes (user_id, purpose) WHERE consumed_at IS NULL;
CREATE INDEX verification_codes_lookup_idx
  ON verification_codes (user_id, purpose, created_at DESC);
-- Reset tokens are looked up by their hash alone.
CREATE INDEX verification_codes_code_hash_idx
  ON verification_codes (code_hash);
