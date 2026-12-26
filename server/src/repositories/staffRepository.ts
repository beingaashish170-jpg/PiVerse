import type { Db } from '../database/pool.js';

export type Role = 'admin' | 'editor' | 'reviewer';

export type StaffRow = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  disabled_at: Date | null;
  last_login_at: Date | null;
  created_at: Date;
};

export type InviteRow = {
  id: string;
  email: string;
  role: Role;
  invited_by_name: string | null;
  expires_at: Date;
  created_at: Date;
  expired: boolean;
};

const STAFF = 'id, email, name, password_hash, role, disabled_at, last_login_at, created_at';

export async function findStaffByEmail(db: Db, email: string): Promise<StaffRow | null> {
  const { rows } = await db.query<StaffRow>(`SELECT ${STAFF} FROM staff WHERE email = $1`, [email]);
  return rows[0] ?? null;
}

export async function findStaffById(db: Db, id: string): Promise<StaffRow | null> {
  const { rows } = await db.query<StaffRow>(`SELECT ${STAFF} FROM staff WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function insertStaff(db: Db, s: { email: string; name: string; passwordHash: string; role: Role }): Promise<StaffRow> {
  const { rows } = await db.query<StaffRow>(
    `INSERT INTO staff (email, name, password_hash, role, last_login_at) VALUES ($1, $2, $3, $4, now()) RETURNING ${STAFF}`,
    [s.email, s.name, s.passwordHash, s.role],
  );
  return rows[0] as StaffRow;
}

export async function touchLogin(db: Db, id: string): Promise<void> {
  await db.query('UPDATE staff SET last_login_at = now() WHERE id = $1', [id]);
}

export async function listStaff(db: Db): Promise<StaffRow[]> {
  const { rows } = await db.query<StaffRow>(`SELECT ${STAFF} FROM staff ORDER BY disabled_at IS NOT NULL, created_at`);
  return rows;
}

/** Locks every active admin row until the transaction ends, so two admins can't demote each other at the same moment. */
export async function lockActiveAdmins(db: Db): Promise<string[]> {
  const { rows } = await db.query<{ id: string }>("SELECT id FROM staff WHERE role = 'admin' AND disabled_at IS NULL FOR UPDATE");
  return rows.map((r) => r.id);
}

export async function updateStaff(db: Db, id: string, change: { role?: Role; active?: boolean }): Promise<StaffRow | null> {
  const { rows } = await db.query<StaffRow>(
    `UPDATE staff SET role = coalesce($2, role),
       disabled_at = CASE WHEN $3::boolean IS NULL THEN disabled_at WHEN $3 THEN NULL ELSE coalesce(disabled_at, now()) END
     WHERE id = $1 RETURNING ${STAFF}`,
    [id, change.role ?? null, change.active ?? null],
  );
  return rows[0] ?? null;
}

// ---- invites

/** Closes any open invitation for this email (a new one replaces it). */
export async function closeOpenInvites(db: Db, email: string): Promise<void> {
  await db.query('UPDATE staff_invites SET revoked_at = now() WHERE email = $1 AND accepted_at IS NULL AND revoked_at IS NULL', [email]);
}

export async function insertInvite(db: Db, i: { email: string; role: Role; tokenHash: string; invitedBy: string | null; ttlDays: number }): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO staff_invites (email, role, token_hash, invited_by, expires_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(days => $5)) RETURNING id`,
    [i.email, i.role, i.tokenHash, i.invitedBy, i.ttlDays],
  );
  return (rows[0] as { id: string }).id;
}

const INVITE = `i.id, i.email, i.role, s.name AS invited_by_name, i.expires_at, i.created_at, i.expires_at <= now() AS expired
  FROM staff_invites i LEFT JOIN staff s ON s.id = i.invited_by`;

/** An open (not accepted, not revoked) invitation by its token hash. With lock, holds the row for the transaction. */
export async function findOpenInvite(db: Db, tokenHash: string, lock = false): Promise<InviteRow | null> {
  const { rows } = await db.query<InviteRow>(
    `SELECT ${INVITE} WHERE i.token_hash = $1 AND i.accepted_at IS NULL AND i.revoked_at IS NULL${lock ? ' FOR UPDATE OF i' : ''}`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function markInviteAccepted(db: Db, id: string): Promise<void> {
  await db.query('UPDATE staff_invites SET accepted_at = now() WHERE id = $1', [id]);
}

/** Open invitations, newest first, expired ones included so they can be sent again. */
export async function listOpenInvites(db: Db): Promise<InviteRow[]> {
  const { rows } = await db.query<InviteRow>(`SELECT ${INVITE} WHERE i.accepted_at IS NULL AND i.revoked_at IS NULL ORDER BY i.created_at DESC`);
  return rows;
}

export async function revokeInvite(db: Db, id: string): Promise<boolean> {
  const { rowCount } = await db.query('UPDATE staff_invites SET revoked_at = now() WHERE id = $1 AND accepted_at IS NULL AND revoked_at IS NULL', [id]);
  return rowCount === 1;
}

// ---- audit

export async function audit(db: Db, e: { staffId: string | null; action: string; target?: string; detail?: Record<string, unknown>; ip: string | null }): Promise<void> {
  await db.query('INSERT INTO staff_audit (staff_id, action, target, detail, ip) VALUES ($1, $2, $3, $4, $5::inet)', [
    e.staffId, e.action, e.target ?? null, JSON.stringify(e.detail ?? {}), e.ip,
  ]);
}
