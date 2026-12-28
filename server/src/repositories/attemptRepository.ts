import type { Db } from '../database/pool.js';
import type { Answer } from '../validators/contentSchemas.js';

/** The student's attempt under way at this level, started if there is none, and locked so two requests can't mark it at once. */
export async function openAttempt(db: Db, userId: string, nodeId: string): Promise<string> {
  // updating nothing still locks and returns the row that is already there
  const { rows } = await db.query<{ id: string }>(`
    INSERT INTO assessment_attempts (user_id, node_id) VALUES ($1, $2)
    ON CONFLICT (user_id, node_id) WHERE submitted_at IS NULL DO UPDATE SET started_at = assessment_attempts.started_at
    RETURNING id`, [userId, nodeId]);
  const [row] = rows;
  if (!row) throw new Error('expected a row');
  return row.id;
}

export async function answersOf(db: Db, attemptId: string): Promise<Map<string, Answer>> {
  const { rows } = await db.query<{ question_id: string; answer: Answer }>('SELECT question_id, answer FROM assessment_answers WHERE attempt_id = $1', [attemptId]);
  return new Map(rows.map((r) => [r.question_id, r.answer]));
}

export async function openAnswers(db: Db, userId: string, nodeId: string): Promise<Map<string, Answer>> {
  const { rows } = await db.query<{ id: string }>('SELECT id FROM assessment_attempts WHERE user_id = $1 AND node_id = $2 AND submitted_at IS NULL', [userId, nodeId]);
  return rows[0] ? answersOf(db, rows[0].id) : new Map();
}

/** Keeps the first answer to a question and returns it; a later one changes nothing. */
export async function recordFirst(db: Db, attemptId: string, questionId: string, answer: Answer): Promise<Answer> {
  await db.query('INSERT INTO assessment_answers (attempt_id, question_id, answer) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [attemptId, questionId, JSON.stringify(answer)]);
  const { rows } = await db.query<{ answer: Answer }>('SELECT answer FROM assessment_answers WHERE attempt_id = $1 AND question_id = $2', [attemptId, questionId]);
  return rows[0]?.answer ?? answer;
}

export async function recordLatest(db: Db, attemptId: string, questionId: string, answer: Answer): Promise<void> {
  await db.query(`INSERT INTO assessment_answers (attempt_id, question_id, answer) VALUES ($1, $2, $3)
    ON CONFLICT (attempt_id, question_id) DO UPDATE SET answer = EXCLUDED.answer, answered_at = now()`, [attemptId, questionId, JSON.stringify(answer)]);
}

export type Marked = { questionId: string; answer: Answer; correct: boolean | null; earned: number };

export async function markAnswers(db: Db, attemptId: string, marked: Marked[]): Promise<void> {
  await db.query(`
    INSERT INTO assessment_answers (attempt_id, question_id, answer, correct, earned)
    SELECT $1, x ->> 'questionId', x -> 'answer', (x ->> 'correct')::boolean, (x ->> 'earned')::int FROM jsonb_array_elements($2::jsonb) x
    ON CONFLICT (attempt_id, question_id) DO UPDATE SET answer = EXCLUDED.answer, correct = EXCLUDED.correct, earned = EXCLUDED.earned`,
  [attemptId, JSON.stringify(marked)]);
}

export async function submit(db: Db, attemptId: string, r: { earned: number; possible: number; percent: number; stars: number; passed: boolean; xpAwarded: number }): Promise<void> {
  await db.query(`UPDATE assessment_attempts SET submitted_at = now(), earned = $2, possible = $3, percent = $4, stars = $5, passed = $6, xp_awarded = $7 WHERE id = $1`,
    [attemptId, r.earned, r.possible, r.percent, r.stars, r.passed, r.xpAwarded]);
}

/** Gives a level's XP the first time it is passed; returns what was given now (0 on every later pass). */
export async function awardXp(db: Db, userId: string, nodeId: string, attemptId: string, xp: number): Promise<number> {
  if (xp === 0) return 0;
  const { rowCount } = await db.query('INSERT INTO xp_awards (user_id, node_id, attempt_id, xp) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [userId, nodeId, attemptId, xp]);
  if (!rowCount) return 0;
  await db.query('UPDATE users SET xp = xp + $2 WHERE id = $1', [userId, xp]);
  return xp;
}

export async function xpOf(db: Db, userId: string): Promise<number> {
  const { rows } = await db.query<{ xp: number }>('SELECT xp FROM users WHERE id = $1', [userId]);
  return rows[0]?.xp ?? 0;
}

export async function awards(db: Db, userId: string) {
  const { rows } = await db.query<{ levelId: string; title: string; xp: number; at: Date }>(`
    SELECT a.node_id AS "levelId", n.title, a.xp, a.created_at AS at FROM xp_awards a JOIN curriculum_nodes n ON n.id = a.node_id
    WHERE a.user_id = $1 ORDER BY a.created_at DESC LIMIT 100`, [userId]);
  return rows;
}

export async function history(db: Db, userId: string, nodeId: string) {
  const { rows } = await db.query<{ id: string; at: Date; earned: number; possible: number; percent: number; stars: number; passed: boolean; xpAwarded: number }>(`
    SELECT id, submitted_at AS at, earned, possible, percent, stars, passed, xp_awarded AS "xpAwarded" FROM assessment_attempts
    WHERE user_id = $1 AND node_id = $2 AND submitted_at IS NOT NULL ORDER BY submitted_at DESC LIMIT 20`, [userId, nodeId]);
  return rows;
}
