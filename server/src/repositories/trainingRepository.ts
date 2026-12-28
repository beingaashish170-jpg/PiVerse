import type { Db } from '../database/pool.js';
import type { ConceptsDoc, TechniquesDoc } from '../validators/contentSchemas.js';
import type { ReadingSession, Session, VideoFields, Watch } from '../validators/trainingSchemas.js';

export type ReadingDoc = ConceptsDoc | TechniquesDoc;
export type ReadingRow = {
  chapter_id: string; session: ReadingSession; draft: ReadingDoc; draft_at: Date; published: ReadingDoc | null; published_at: Date | null;
  draft_by_name: string | null; published_by_name: string | null;
};
export type PublishedVideo = VideoFields & { position: number };
export type VideoRow = {
  id: string; chapter_id: string; position: number; title: string; description: string; media_id: string | null; url: string | null; duration: number | null;
  draft_at: Date; published: PublishedVideo | null; published_at: Date | null; archived_at: Date | null;
};
export type WatchRow = { video_id: string; position: number; watched: number; duration: number | null; completed_at: Date | null };
export type SessionRow = { chapter_id: string; session: Session; last_opened_at: Date; completed_at: Date | null };
export type ImportRow = { id: string; source_title: string; source_block: string; target_id: string; review_note: string };

// ---- a chapter's settings

export async function settings(db: Db, chapterIds: string[]): Promise<Map<string, { description: string; anyOrder: boolean }>> {
  const { rows } = await db.query<{ chapter_id: string; description: string; any_order: boolean }>(
    'SELECT chapter_id, description, any_order FROM training_settings WHERE chapter_id = ANY($1::uuid[])', [chapterIds]);
  return new Map(rows.map((r) => [r.chapter_id, { description: r.description, anyOrder: r.any_order }]));
}

export async function saveSettings(db: Db, chapterId: string, s: { description: string; anyOrder: boolean }, staffId: string): Promise<void> {
  await db.query(`INSERT INTO training_settings (chapter_id, description, any_order, updated_by) VALUES ($1, $2, $3, $4)
    ON CONFLICT (chapter_id) DO UPDATE SET description = $2, any_order = $3, updated_by = $4, updated_at = now()`, [chapterId, s.description, s.anyOrder, staffId]);
}

// ---- concepts and techniques

export async function findReading(db: Db, chapterId: string, session: ReadingSession, lock = false): Promise<ReadingRow | null> {
  const { rows } = await db.query<ReadingRow>(`
    SELECT c.chapter_id, c.session, c.draft, c.draft_at, c.published, c.published_at, d.name AS draft_by_name, p.name AS published_by_name
    FROM training_content c LEFT JOIN staff d ON d.id = c.draft_by LEFT JOIN staff p ON p.id = c.published_by
    WHERE c.chapter_id = $1 AND c.session = $2${lock ? ' FOR UPDATE OF c' : ''}`, [chapterId, session]);
  return rows[0] ?? null;
}

export async function saveReading(db: Db, chapterId: string, session: ReadingSession, doc: ReadingDoc, staffId: string): Promise<void> {
  await db.query(`INSERT INTO training_content (chapter_id, session, draft, draft_by) VALUES ($1, $2, $3, $4)
    ON CONFLICT (chapter_id, session) DO UPDATE SET draft = $3, draft_by = $4, draft_at = now()`, [chapterId, session, JSON.stringify(doc), staffId]);
}

export async function publishReading(db: Db, chapterId: string, session: ReadingSession, staffId: string, on: boolean): Promise<void> {
  await db.query(`UPDATE training_content SET published = CASE WHEN $4 THEN draft END, published_by = CASE WHEN $4 THEN $3::uuid END, published_at = CASE WHEN $4 THEN now() END
    WHERE chapter_id = $1 AND session = $2`, [chapterId, session, staffId, on]);
}

// ---- videos

const VIDEO = 'id, chapter_id, position, title, description, media_id, url, duration, draft_at, published, published_at, archived_at';

export async function listVideos(db: Db, chapterId: string, lock = false): Promise<VideoRow[]> {
  return (await db.query<VideoRow>(`SELECT ${VIDEO} FROM video_lessons WHERE chapter_id = $1 ORDER BY position, created_at, id${lock ? ' FOR UPDATE' : ''}`, [chapterId])).rows;
}

export async function findVideo(db: Db, id: string, lock = false): Promise<VideoRow | null> {
  return (await db.query<VideoRow>(`SELECT ${VIDEO} FROM video_lessons WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id])).rows[0] ?? null;
}

export async function insertVideo(db: Db, chapterId: string, v: VideoFields, staffId: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(`
    INSERT INTO video_lessons (chapter_id, position, title, description, media_id, url, duration, draft_by)
    VALUES ($1, (SELECT COALESCE(max(position), 0) + 1 FROM video_lessons WHERE chapter_id = $1), $2, $3, $4, $5, $6, $7) RETURNING id`,
  [chapterId, v.title, v.description, v.mediaId, v.url, v.duration, staffId]);
  return rows[0]?.id ?? '';
}

export async function updateVideo(db: Db, id: string, v: VideoFields, staffId: string): Promise<void> {
  await db.query('UPDATE video_lessons SET title = $2, description = $3, media_id = $4, url = $5, duration = $6, draft_by = $7, draft_at = now() WHERE id = $1',
    [id, v.title, v.description, v.mediaId, v.url, v.duration, staffId]);
}

export async function setVideoPosition(db: Db, id: string, position: number): Promise<void> {
  await db.query('UPDATE video_lessons SET position = $2 WHERE id = $1', [id, position]);
}

/** Copies the working copy to the one students see, with its place in the list; null takes it away from them. */
export async function setVideoPublished(db: Db, id: string, v: PublishedVideo | null, staffId: string): Promise<void> {
  await db.query(`UPDATE video_lessons SET published = $2::jsonb, published_by = CASE WHEN $2::jsonb IS NULL THEN NULL ELSE $3::uuid END,
    published_at = CASE WHEN $2::jsonb IS NULL THEN NULL ELSE now() END WHERE id = $1`, [id, v && JSON.stringify(v), staffId]);
}

export async function setVideoArchived(db: Db, id: string, archived: boolean): Promise<void> {
  await db.query(`UPDATE video_lessons SET archived_at = CASE WHEN $2 THEN COALESCE(archived_at, now()) END, published = CASE WHEN $2 THEN NULL ELSE published END,
    published_by = CASE WHEN $2 THEN NULL ELSE published_by END, published_at = CASE WHEN $2 THEN NULL ELSE published_at END WHERE id = $1`, [id, archived]);
}

// ---- migrated content waiting for a person to look at it

const REVIEW = `SELECT i.id, n.title AS source_title, i.source_block, i.target_id, i.review_note FROM training_imports i JOIN curriculum_nodes n ON n.id = i.source_node
  WHERE i.review_note IS NOT NULL AND i.reviewed_at IS NULL AND i.version = 'draft'`;

export const listReviews = async (db: Db, chapterId: string) => (await db.query<ImportRow>(`${REVIEW} AND i.chapter_id = $1 ORDER BY i.id`, [chapterId])).rows;
export const findReview = async (db: Db, id: string) =>
  (await db.query<ImportRow & { chapter_id: string }>(`${REVIEW.replace('SELECT', 'SELECT i.chapter_id,')} AND i.id = $1 FOR UPDATE OF i`, [id])).rows[0] ?? null;

/** The published copy of the same block is settled with it. */
export async function markReviewed(db: Db, targetId: string, staffId: string): Promise<void> {
  await db.query('UPDATE training_imports SET reviewed_by = $2, reviewed_at = now() WHERE target_id = $1 AND reviewed_at IS NULL', [targetId, staffId]);
}

// ---- what students see

export type Available = { chapter_id: string; videos: string[]; concepts: boolean; techniques: number };

/** What is published for each of these chapters; chapters with nothing don't appear. */
export async function available(db: Db, chapterIds: string[]): Promise<Map<string, Available>> {
  const { rows } = await db.query<Available>(`
    SELECT c.id AS chapter_id,
      ARRAY(SELECT v.id FROM video_lessons v WHERE v.chapter_id = c.id AND v.published IS NOT NULL ORDER BY (v.published ->> 'position')::int, v.id) AS videos,
      EXISTS (SELECT 1 FROM training_content t WHERE t.chapter_id = c.id AND t.session = 'concepts' AND t.published IS NOT NULL) AS concepts,
      COALESCE((SELECT jsonb_array_length(t.published -> 'techniques') FROM training_content t WHERE t.chapter_id = c.id AND t.session = 'techniques' AND t.published IS NOT NULL), 0) AS techniques
    FROM unnest($1::uuid[]) AS c (id)`, [chapterIds]);
  return new Map(rows.filter((r) => r.videos.length || r.concepts || r.techniques).map((r) => [r.chapter_id, r]));
}

/** Live chapters per subject that have something published to learn from. */
export async function readyChapters(db: Db): Promise<Map<string, number>> {
  const { rows } = await db.query<{ subject_id: string; n: number }>(`
    SELECT c.subject_id, count(*)::int AS n FROM curriculum_nodes c JOIN curriculum_nodes u ON u.id = c.parent_id
    WHERE c.kind = 'chapter' AND c.retired_at IS NULL AND u.retired_at IS NULL
      AND (EXISTS (SELECT 1 FROM video_lessons v WHERE v.chapter_id = c.id AND v.published IS NOT NULL)
        OR EXISTS (SELECT 1 FROM training_content t WHERE t.chapter_id = c.id AND t.published IS NOT NULL))
    GROUP BY c.subject_id`);
  return new Map(rows.map((r) => [r.subject_id, r.n]));
}

const WATCH = `video_id, position, COALESCE((SELECT sum(upper(r) - lower(r)) FROM unnest(watched) r), 0)::int AS watched, duration, completed_at`;

export async function watchFor(db: Db, userId: string, videoIds: string[]): Promise<Map<string, WatchRow>> {
  const { rows } = await db.query<WatchRow>(`SELECT ${WATCH} FROM video_progress WHERE user_id = $1 AND video_id = ANY($2::uuid[])`, [userId, videoIds]);
  return new Map(rows.map((r) => [r.video_id, r]));
}

/** Adds the seconds just played to the ones already seen; the same seconds never count twice. */
export async function addWatch(db: Db, userId: string, videoId: string, w: Watch): Promise<WatchRow> {
  const ranges = `{${w.watched.map(([a, b]) => `[${a},${b})`).join(',')}}`;
  const { rows } = await db.query<WatchRow>(`
    INSERT INTO video_progress (user_id, video_id, position, watched, duration) VALUES ($1, $2, $3, $4::int4multirange, $5)
    ON CONFLICT (user_id, video_id) DO UPDATE SET position = EXCLUDED.position, watched = video_progress.watched + EXCLUDED.watched,
      duration = COALESCE(EXCLUDED.duration, video_progress.duration), updated_at = now()
    RETURNING ${WATCH}`, [userId, videoId, w.position, ranges, w.duration]);
  const [row] = rows;
  if (!row) throw new Error('expected a row');
  return row;
}

export async function completeVideo(db: Db, userId: string, videoId: string, by: 'watched' | 'marked'): Promise<void> {
  await db.query(`INSERT INTO video_progress (user_id, video_id, completed_at, completed_by) VALUES ($1, $2, now(), $3)
    ON CONFLICT (user_id, video_id) DO UPDATE SET completed_at = now(), completed_by = $3, updated_at = now() WHERE video_progress.completed_at IS NULL`, [userId, videoId, by]);
}

export async function sessionsFor(db: Db, userId: string, chapterIds: string[]): Promise<SessionRow[]> {
  return (await db.query<SessionRow>(
    'SELECT chapter_id, session, last_opened_at, completed_at FROM session_progress WHERE user_id = $1 AND chapter_id = ANY($2::uuid[])', [userId, chapterIds])).rows;
}

export async function openSession(db: Db, userId: string, chapterId: string, session: Session): Promise<void> {
  await db.query(`INSERT INTO session_progress (user_id, chapter_id, session) VALUES ($1, $2, $3)
    ON CONFLICT (user_id, chapter_id, session) DO UPDATE SET last_opened_at = now()`, [userId, chapterId, session]);
}

export async function completeSession(db: Db, userId: string, chapterId: string, session: Session): Promise<void> {
  await db.query(`INSERT INTO session_progress (user_id, chapter_id, session, completed_at) VALUES ($1, $2, $3, now())
    ON CONFLICT (user_id, chapter_id, session) DO UPDATE SET completed_at = COALESCE(session_progress.completed_at, now())`, [userId, chapterId, session]);
}

export async function preparedAt(db: Db, userId: string, chapterIds: string[]): Promise<Map<string, Date>> {
  const { rows } = await db.query<{ chapter_id: string; prepared_at: Date }>(
    'SELECT chapter_id, prepared_at FROM chapter_preparation WHERE user_id = $1 AND chapter_id = ANY($2::uuid[])', [userId, chapterIds]);
  return new Map(rows.map((r) => [r.chapter_id, r.prepared_at]));
}

export async function markPrepared(db: Db, userId: string, chapterId: string): Promise<void> {
  await db.query('INSERT INTO chapter_preparation (user_id, chapter_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, chapterId]);
}
