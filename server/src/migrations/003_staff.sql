-- 003_staff.sql: accounts for the admin panel (staff), their login sessions, invitations and an audit log.
-- Staff are not students: they get their own tables, so a student account can never be turned into an admin
-- and an admin login never shares sessions or cookies with the student app.
-- Creates new objects only. Nothing is dropped, renamed or rewritten.

-- One row per staff member. Roles: admin (everything, including the team), editor (writes content),
-- reviewer (checks and publishes content). Accounts are never deleted, only turned off (disabled_at).
CREATE TABLE staff (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email               text NOT NULL,
  name                text NOT NULL,
  password_hash       text NOT NULL,
  role                text NOT NULL,
  disabled_at         timestamptz,
  last_login_at       timestamptz,
  password_changed_at timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT staff_email_key   UNIQUE (email),
  CONSTRAINT staff_email_check CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT staff_name_check  CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  CONSTRAINT staff_role_check  CHECK (role IN ('admin', 'editor', 'reviewer'))
);

CREATE TRIGGER staff_set_updated_at BEFORE UPDATE ON staff
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Same shape as sessions (001), one row per refresh token, for staff.
CREATE TABLE staff_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
  family_id   uuid NOT NULL,
  token_hash  text NOT NULL,             -- SHA-256 of the refresh token; the token itself is never stored
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  replaced_by uuid REFERENCES staff_sessions (id) ON DELETE SET NULL,
  user_agent  text,
  ip          inet,
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT staff_sessions_token_hash_key UNIQUE (token_hash),
  CONSTRAINT staff_sessions_user_agent_check CHECK (char_length(user_agent) <= 512)
);

CREATE INDEX staff_sessions_user_id_idx   ON staff_sessions (user_id);
CREATE INDEX staff_sessions_family_id_idx ON staff_sessions (family_id);

-- An invitation to join the team. The emailed link carries a random token; only its SHA-256 is stored.
-- invited_by is NULL for the first admin, invited from the server's command line.
CREATE TABLE staff_invites (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL,
  role        text NOT NULL,
  token_hash  text NOT NULL,
  invited_by  uuid REFERENCES staff (id) ON DELETE SET NULL,
  expires_at  timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT staff_invites_token_hash_key UNIQUE (token_hash),
  CONSTRAINT staff_invites_email_check CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT staff_invites_role_check  CHECK (role IN ('admin', 'editor', 'reviewer'))
);

-- At most one open invitation per email: sending a new one closes the old one first.
CREATE UNIQUE INDEX staff_invites_open_email_key ON staff_invites (email) WHERE accepted_at IS NULL AND revoked_at IS NULL;

-- Who did what in the admin panel. Kept even when the staff member's account is gone.
CREATE TABLE staff_audit (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  staff_id   uuid REFERENCES staff (id) ON DELETE SET NULL,
  action     text NOT NULL,
  target     text,
  detail     jsonb NOT NULL DEFAULT '{}',
  ip         inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX staff_audit_created_at_idx ON staff_audit (created_at DESC);
