import type { DatabaseError } from 'pg';
import type { Db } from '../database/pool.js';
import { AppError } from '../utils/errors.js';
import type { SignupInput } from '../validators/authSchemas.js';

export type UserRow = {
  id: string;
  email: string;
  email_verified_at: Date | null;
  phone: string | null;
  password_hash: string;
  name: string;
  guide: string;
  grade: number;
  stream: string | null;
  subjects: string[];
  daily_minutes: number;
  exam_date: string | null;
  exam_date_exact: boolean;
  photo: Buffer | null;
  goal: string;
  xp: number;
  created_at: Date;
};

/** What the API may show about a student. Never includes hashes or session data. */
export type PublicUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  /** data:image/jpeg;base64,… or null */
  photo: string | null;
  profile: {
    guide: string; grade: number; stream?: string; subjects: string[]; dailyMinutes: number;
    examDate: string | null; examDateExact: boolean; goal: string;
  };
  xp: number;
  createdAt: string;
};

export function toPublicUser(u: UserRow): PublicUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    emailVerified: u.email_verified_at !== null,
    phone: u.phone,
    photo: u.photo ? `data:image/jpeg;base64,${u.photo.toString('base64')}` : null,
    profile: {
      guide: u.guide,
      grade: u.grade,
      ...(u.stream ? { stream: u.stream } : {}),
      subjects: u.subjects,
      dailyMinutes: u.daily_minutes,
      examDate: u.exam_date,
      examDateExact: u.exam_date_exact,
      goal: u.goal,
    },
    xp: u.xp,
    createdAt: u.created_at.toISOString(),
  };
}

const COLS = `id, email, email_verified_at, phone, password_hash, name, guide, grade, stream, subjects, daily_minutes,
  to_char(exam_date, 'YYYY-MM-DD') AS exam_date, exam_date_exact, photo, goal, xp, created_at`;

export async function createUser(db: Db, input: Omit<SignupInput, 'password'> & { passwordHash: string }): Promise<UserRow> {
  const p = input.profile;
  try {
    const { rows } = await db.query<UserRow>(
      `INSERT INTO users (email, phone, password_hash, name, guide, grade, stream, subjects, exam_date, exam_date_exact, goal)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING ${COLS}`,
      [input.email, input.phone, input.passwordHash, input.name, p.guide, p.grade, p.stream, p.subjects, p.examDate, p.examDateExact, p.goal],
    );
    return rows[0] as UserRow;
  } catch (err) {
    if ((err as DatabaseError).constraint === 'users_email_key') {
      throw new AppError(409, 'email_taken', 'An account already uses this email. Log in instead.', 'email');
    }
    throw err;
  }
}

export async function findUserByEmail(db: Db, email: string): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>(`SELECT ${COLS} FROM users WHERE email = $1`, [email]);
  return rows[0] ?? null;
}

export async function findUserById(db: Db, id: string): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>(`SELECT ${COLS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Removes an account that never got verified (used when its first email could not be sent). */
export async function deleteUnverifiedUser(db: Db, id: string): Promise<void> {
  await db.query('DELETE FROM users WHERE id = $1 AND email_verified_at IS NULL', [id]);
}

export async function markEmailVerified(db: Db, id: string): Promise<UserRow> {
  const { rows } = await db.query<UserRow>(
    `UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1 RETURNING ${COLS}`,
    [id],
  );
  return rows[0] as UserRow;
}

/** Sets a new password. A successful reset also proves the student owns the inbox, so the email counts as verified. */
export async function setPhoto(db: Db, id: string, photo: Buffer): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>(`UPDATE users SET photo = $2 WHERE id = $1 RETURNING ${COLS}`, [id, photo]);
  return rows[0] ?? null;
}

export async function updatePassword(db: Db, id: string, passwordHash: string): Promise<void> {
  await db.query(
    `UPDATE users SET password_hash = $2, password_changed_at = now(), email_verified_at = coalesce(email_verified_at, now())
     WHERE id = $1`,
    [id, passwordHash],
  );
}
