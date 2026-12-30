import type { Db } from '../database/pool.js';

export type ActiveDay = { day: string; levels: number; rooms: number; videos: number };

/**
 * The days (in Nepal) this student finished something, newest first: a level handed in, a training room or a video finished.
 * shortcut: the last 400 active days, so a longest run beyond 400 days would stop growing.
 */
export async function activeDays(db: Db, userId: string): Promise<ActiveDay[]> {
  const { rows } = await db.query<ActiveDay>(`
    SELECT to_char(at AT TIME ZONE 'Asia/Kathmandu', 'YYYY-MM-DD') AS day, count(*) FILTER (WHERE kind = 'level')::int AS levels,
      count(*) FILTER (WHERE kind = 'room')::int AS rooms, count(*) FILTER (WHERE kind = 'video')::int AS videos
    FROM (
      SELECT submitted_at AS at, 'level' AS kind FROM assessment_attempts WHERE user_id = $1 AND submitted_at IS NOT NULL
      UNION ALL SELECT completed_at, 'room' FROM session_progress WHERE user_id = $1 AND completed_at IS NOT NULL
      UNION ALL SELECT completed_at, 'video' FROM video_progress WHERE user_id = $1 AND completed_at IS NOT NULL
    ) x GROUP BY 1 ORDER BY 1 DESC LIMIT 400`, [userId]);
  return rows;
}

export type Totals = { xp: number; levels: number; stars: number; prepared: number; fullMarks: number; today: string };

/** What the student has so far. A level with nothing to mark is recorded as 100%, so full marks are counted from attempts that had marks. */
export async function totals(db: Db, userId: string): Promise<Totals> {
  const { rows } = await db.query<Totals>(`
    SELECT u.xp, (SELECT count(*) FROM level_progress WHERE user_id = u.id AND passed)::int AS levels,
      (SELECT COALESCE(sum(stars), 0) FROM level_progress WHERE user_id = u.id)::int AS stars,
      (SELECT count(*) FROM chapter_preparation WHERE user_id = u.id)::int AS prepared,
      (SELECT count(DISTINCT node_id) FROM assessment_attempts WHERE user_id = u.id AND submitted_at IS NOT NULL AND percent = 100 AND possible > 0)::int AS "fullMarks",
      to_char(now() AT TIME ZONE 'Asia/Kathmandu', 'YYYY-MM-DD') AS today
    FROM users u WHERE u.id = $1`, [userId]);
  return rows[0] ?? { xp: 0, levels: 0, stars: 0, prepared: 0, fullMarks: 0, today: '' };
}

/** The camps this student has passed (a chapter's final level), first one first. */
export async function camps(db: Db, userId: string) {
  const { rows } = await db.query<{ id: string; title: string; subject: string; appKey: string | null; at: Date }>(`
    SELECT n.id, n.title, s.name AS subject, s.app_key AS "appKey", p.completed_at AS at
    FROM level_progress p JOIN curriculum_nodes n ON n.id = p.node_id JOIN subjects s ON s.id = n.subject_id
    WHERE p.user_id = $1 AND p.passed AND n.kind = 'chapter' ORDER BY p.completed_at, n.id`, [userId]);
  return rows;
}

/** The chapter the student worked in last, on the mountain or in the Training Centre, if it is still in their grade's curriculum. */
export async function lastChapter(db: Db, userId: string) {
  const { rows } = await db.query<{ id: string; title: string; subject: string; appKey: string | null; where: 'mountain' | 'training' }>(`
    SELECT c.id, c.title, s.name AS subject, s.app_key AS "appKey", x.place AS where
    FROM (
      SELECT CASE WHEN n.kind = 'chapter' THEN n.id ELSE n.parent_id END AS chapter, 'mountain' AS place, COALESCE(a.submitted_at, a.started_at) AS at
      FROM assessment_attempts a JOIN curriculum_nodes n ON n.id = a.node_id WHERE a.user_id = $1
      UNION ALL SELECT chapter_id, 'training', last_opened_at FROM session_progress WHERE user_id = $1
    ) x JOIN curriculum_nodes c ON c.id = x.chapter AND c.retired_at IS NULL JOIN subjects s ON s.id = c.subject_id
    JOIN grades g ON g.id = s.grade_id JOIN users u ON u.id = $1 AND u.grade = g.level
    WHERE x.place = 'training' OR s.app_key = ANY(u.subjects) ORDER BY x.at DESC LIMIT 1`, [userId]);
  return rows[0] ?? null;
}
