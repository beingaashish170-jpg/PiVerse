import type { Db } from '../database/pool.js';

/**
 * Every student's best mark on each level of one grade ($1), from level_progress: a level counts once, however often it was
 * tried, and goes on counting after it is retired. The grader records 100% for a level with nothing to mark (written answers
 * only, or reading only before migration 006), and that is not a test result. So a 100% is checked: the kept copy of the level
 * answers for results from before attempts were saved, and the attempts themselves (best mark with marks to win) since.
 */
const results = (onlyMe: boolean) => `
  levels AS (
    SELECT n.id, n.subject_id, COALESCE(jsonb_path_exists(COALESCE(a.published, a.draft), '$.blocks[*] ? (@.type == "question" && @.question.kind != "written")'), false) AS marked_before
    FROM curriculum_nodes n JOIN subjects s ON s.id = n.subject_id JOIN grades g ON g.id = s.grade_id
    LEFT JOIN level_content_archive a ON a.node_id = n.id
    WHERE g.level = $1 AND n.kind IN ('topic', 'chapter')
  ), results AS MATERIALIZED (
    SELECT p.user_id, p.node_id, l.subject_id, CASE WHEN p.percent < 100 OR l.marked_before THEN p.percent ELSE (
      SELECT max(t.percent) FROM assessment_attempts t WHERE t.user_id = p.user_id AND t.node_id = p.node_id AND t.submitted_at IS NOT NULL AND t.possible > 0
    ) END AS percent
    FROM level_progress p JOIN levels l ON l.id = p.node_id ${onlyMe ? 'WHERE p.user_id = $2' : ''}
  )`;

export type StandingRow = {
  id: string; name: string; photo: boolean; xp: number;
  /** the same for equal scores; `place` is the line in the list, so it never repeats */
  rank: number; tied: boolean; place: number;
  average: number; levels: number; subjects: number; full_marks: number;
};

/** Finished levels a student needs before they can hold one of the three peaks. */
export const PEAK_LEVELS = 5;

/**
 * One page of a grade's ranking, and the lines around this student wherever they are: two above, two below, and the last
 * line of the group ranked just better. Averages are compared at the two decimals students see, then by levels finished.
 * Overall, students with PEAK_LEVELS or more come before those still short of it, so one perfect level can't outrank a long climb.
 * A student who chose to be left off the board is counted for nobody but themself.
 * Run it in a transaction: it sets options that must end with it.
 * shortcut: ranked afresh on every visit (about 0.3 s for a grade of 5,000 students with 288,000 results), keep each grade's
 * ranking for a minute when grades outgrow that.
 */
export async function standings(db: Db, q: { grade: number; userId: string; subjectId: string | null; offset: number; limit: number }): Promise<{ total: number; rows: StandingRow[] }> {
  // for this transaction only: compiling the query (JIT) takes longer than running it, and a big grade's sort should stay off the disk
  await db.query("SELECT set_config('jit', 'off', true), set_config('work_mem', '32MB', true)");
  const { rows } = await db.query<StandingRow & { total: number }>(`
    WITH ${results(false)}, by_subject AS (
      SELECT user_id, sum(percent) AS marks, count(*) AS levels, count(*) FILTER (WHERE percent = 100) AS full_marks
      FROM results WHERE percent IS NOT NULL AND ($3::uuid IS NULL OR subject_id = $3) GROUP BY user_id, subject_id
    ), scored AS (
      SELECT b.user_id, u.name, u.xp, u.photo IS NOT NULL AS photo, round(sum(b.marks) / sum(b.levels), 2) AS average,
        sum(b.levels)::int AS levels, ($3::uuid IS NOT NULL OR sum(b.levels) >= $6::int) AS settled, count(*)::int AS subjects, sum(b.full_marks)::int AS full_marks
      FROM by_subject b JOIN users u ON u.id = b.user_id WHERE u.grade = $1 AND (u.id = $2 OR u.settings->'board' IS DISTINCT FROM 'false') GROUP BY b.user_id, u.id
    ), ranked AS (
      SELECT s.*, (rank() OVER w)::int AS rank, (row_number() OVER (ORDER BY settled DESC, average DESC, levels DESC, name, user_id))::int AS place,
        count(*) OVER (PARTITION BY average, levels) > 1 AS tied
      FROM scored s WINDOW w AS (ORDER BY settled DESC, average DESC, levels DESC)
    ), me AS (SELECT rank, place FROM ranked WHERE user_id = $2)
    SELECT t.total, r.user_id AS id, r.name, r.photo, r.xp, r.rank, r.tied, r.place, r.average::float8 AS average, r.levels, r.subjects, r.full_marks
    FROM (SELECT count(*)::int AS total FROM scored) t
    LEFT JOIN me ON true
    LEFT JOIN ranked r ON r.place BETWEEN $4::int + 1 AND $4::int + $5::int OR r.place BETWEEN me.place - 2 AND me.place + 2 OR r.place = me.rank - 1
    ORDER BY r.place`, [q.grade, q.userId, q.subjectId, q.offset, q.limit, PEAK_LEVELS]);
  return { total: rows[0]?.total ?? 0, rows: rows.filter((r) => r.place) }; // nobody on this page: one empty row still carries the total
}

export type SubjectScoreRow = { id: string; name: string; nameNe: string; appKey: string | null; average: number | null; levels: number };

/** The subjects this student takes or has results in, with their own average in each. */
export async function subjectScores(db: Db, grade: number, userId: string): Promise<SubjectScoreRow[]> {
  const { rows } = await db.query<SubjectScoreRow>(`
    WITH ${results(true)}
    SELECT s.id, s.name, s.name_ne AS "nameNe", s.app_key AS "appKey", round(avg(r.percent), 2)::float8 AS average, count(r.node_id)::int AS levels
    FROM subjects s JOIN grades g ON g.id = s.grade_id LEFT JOIN results r ON r.subject_id = s.id AND r.percent IS NOT NULL
    WHERE g.level = $1 AND (r.node_id IS NOT NULL OR (s.retired_at IS NULL AND s.app_key = ANY (SELECT unnest(subjects) FROM users WHERE id = $2)))
    GROUP BY s.id ORDER BY s.position, s.id`, [grade, userId]);
  return rows;
}

export type MyLevelRow = { id: string; title: string; final: boolean; percent: number; subject: string; appKey: string | null; open: boolean };

/** This student's best mark on every level, weakest first. `open`: it can still be climbed, in a subject they take. */
export async function myLevels(db: Db, grade: number, userId: string): Promise<MyLevelRow[]> {
  const { rows } = await db.query<MyLevelRow>(`
    WITH ${results(true)}
    SELECT n.id, n.title, n.kind = 'chapter' AS final, r.percent, s.name AS subject, s.app_key AS "appKey",
      COALESCE(c.published IS NOT NULL AND s.app_key = ANY (u.subjects) AND s.retired_at IS NULL AND n.retired_at IS NULL
        AND chapter.retired_at IS NULL AND unit.retired_at IS NULL, false) AS open
    FROM results r JOIN users u ON u.id = r.user_id JOIN curriculum_nodes n ON n.id = r.node_id JOIN subjects s ON s.id = n.subject_id
    LEFT JOIN curriculum_nodes chapter ON chapter.id = CASE n.kind WHEN 'chapter' THEN n.id ELSE n.parent_id END
    LEFT JOIN curriculum_nodes unit ON unit.id = chapter.parent_id
    LEFT JOIN level_content c ON c.node_id = n.id
    WHERE r.percent IS NOT NULL ORDER BY r.percent, n.title, n.id`, [grade, userId]);
  return rows;
}

/** A photo from the leaderboard: only of a student in the same grade who has finished a level, and who is on the board or is the one asking. */
export async function photoInGrade(db: Db, id: string, grade: number, askedBy: string): Promise<Buffer | null> {
  const { rows } = await db.query<{ photo: Buffer | null }>(
    `SELECT photo FROM users u WHERE id = $1 AND grade = $2 AND (id = $3 OR settings->'board' IS DISTINCT FROM 'false') AND EXISTS (SELECT 1 FROM level_progress WHERE user_id = u.id)`, [id, grade, askedBy]);
  return rows[0]?.photo ?? null;
}
