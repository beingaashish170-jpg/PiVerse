import type { Db } from '../database/pool.js';
import type { LevelDoc } from '../validators/contentSchemas.js';

export type ContentRow = {
  node_id: string; draft: LevelDoc; draft_at: Date; published: LevelDoc | null; published_at: Date | null;
  draft_by_name: string | null; published_by_name: string | null;
};
export type MediaRow = { id: string; kind: 'image' | 'video' | 'file'; filename: string; mime: string; size_bytes: string; storage_key: string };
export type ProgressRow = { node_id: string; percent: number; stars: number; passed: boolean };

export async function findContent(db: Db, nodeId: string): Promise<ContentRow | null> {
  const { rows } = await db.query<ContentRow>(`
    SELECT c.node_id, c.draft, c.draft_at, c.published, c.published_at, d.name AS draft_by_name, p.name AS published_by_name
    FROM level_content c LEFT JOIN staff d ON d.id = c.draft_by LEFT JOIN staff p ON p.id = c.published_by
    WHERE c.node_id = $1`, [nodeId]);
  return rows[0] ?? null;
}

/** When this level's draft was last saved (to the millisecond, as the admin page sees it), locking the row until the transaction ends. */
export async function lockDraft(db: Db, nodeId: string): Promise<string | null> {
  const { rows } = await db.query<{ at: Date }>('SELECT draft_at AS at FROM level_content WHERE node_id = $1 FOR UPDATE', [nodeId]);
  return rows[0] ? rows[0].at.toISOString() : null;
}

/** Which of these levels have a draft, a published copy, and whether the draft differs from what students see. */
export async function contentStates(db: Db, nodeIds: string[]): Promise<Map<string, { published: boolean; changed: boolean }>> {
  const { rows } = await db.query<{ node_id: string; published: boolean; changed: boolean }>(`
    SELECT node_id, published IS NOT NULL AS published, published IS DISTINCT FROM draft AS changed
    FROM level_content WHERE node_id = ANY($1::uuid[])`, [nodeIds]);
  return new Map(rows.map((r) => [r.node_id, { published: r.published, changed: r.changed }]));
}

export async function saveDraft(db: Db, nodeId: string, doc: LevelDoc, staffId: string): Promise<void> {
  await db.query(`
    INSERT INTO level_content (node_id, draft, draft_by, draft_at) VALUES ($1, $2, $3, now())
    ON CONFLICT (node_id) DO UPDATE SET draft = EXCLUDED.draft, draft_by = EXCLUDED.draft_by, draft_at = now()`,
  [nodeId, JSON.stringify(doc), staffId]);
}

export async function publish(db: Db, nodeId: string, staffId: string): Promise<void> {
  await db.query('UPDATE level_content SET published = draft, published_by = $2, published_at = now() WHERE node_id = $1', [nodeId, staffId]);
}

/** The published documents of these levels; only levels with something published appear. */
export async function publishedDocs(db: Db, nodeIds: string[]): Promise<Map<string, LevelDoc>> {
  const { rows } = await db.query<{ node_id: string; published: LevelDoc }>(
    'SELECT node_id, published FROM level_content WHERE node_id = ANY($1::uuid[]) AND published IS NOT NULL', [nodeIds]);
  return new Map(rows.map((r) => [r.node_id, r.published]));
}

export async function insertMedia(db: Db, m: { id: string; kind: string; filename: string; mime: string; size: number; key: string; by: string }): Promise<void> {
  await db.query('INSERT INTO media (id, kind, filename, mime, size_bytes, storage_key, uploaded_by) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [m.id, m.kind, m.filename, m.mime, m.size, m.key, m.by]);
}

export async function findMedia(db: Db, id: string): Promise<MediaRow | null> {
  const { rows } = await db.query<MediaRow>('SELECT id, kind, filename, mime, size_bytes, storage_key FROM media WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function progressFor(db: Db, userId: string, nodeIds: string[]): Promise<Map<string, ProgressRow>> {
  const { rows } = await db.query<ProgressRow>(
    'SELECT node_id, percent, stars, passed FROM level_progress WHERE user_id = $1 AND node_id = ANY($2::uuid[])', [userId, nodeIds]);
  return new Map(rows.map((r) => [r.node_id, r]));
}

/** Keeps each student's best result: a weaker retry never undoes a pass. */
export async function recordProgress(db: Db, userId: string, nodeId: string, r: { percent: number; stars: number; passed: boolean }): Promise<ProgressRow> {
  const { rows } = await db.query<ProgressRow>(`
    INSERT INTO level_progress (user_id, node_id, percent, stars, passed) VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (user_id, node_id) DO UPDATE SET
      percent = GREATEST(level_progress.percent, EXCLUDED.percent), stars = GREATEST(level_progress.stars, EXCLUDED.stars),
      passed = level_progress.passed OR EXCLUDED.passed
    RETURNING node_id, percent, stars, passed`, [userId, nodeId, r.percent, r.stars, r.passed]);
  const [row] = rows;
  if (!row) throw new Error('expected a row');
  return row;
}

export async function findStudentSubject(db: Db, appKey: string, grade: number): Promise<{ id: string; name: string; name_ne: string } | null> {
  const { rows } = await db.query<{ id: string; name: string; name_ne: string }>(`
    SELECT s.id, s.name, s.name_ne FROM subjects s JOIN grades g ON g.id = s.grade_id
    WHERE s.app_key = $1 AND g.level = $2 AND s.retired_at IS NULL AND g.retired_at IS NULL`, [appKey, grade]);
  return rows[0] ?? null;
}

export async function studentOf(db: Db, userId: string): Promise<{ grade: number; subjects: string[] } | null> {
  const { rows } = await db.query<{ grade: number; subjects: string[] }>('SELECT grade, subjects FROM users WHERE id = $1', [userId]);
  return rows[0] ?? null;
}

/** Which of these student-app subjects, in this grade, have at least one published level. */
export async function openSubjects(db: Db, grade: number, appKeys: string[]): Promise<string[]> {
  // shortcut: a level under a retired unit or chapter still counts here; the mountain itself leaves it out
  const { rows } = await db.query<{ app_key: string }>(`
    SELECT s.app_key FROM subjects s JOIN grades g ON g.id = s.grade_id
    WHERE g.level = $1 AND s.app_key = ANY($2::text[]) AND s.retired_at IS NULL AND g.retired_at IS NULL
      AND EXISTS (SELECT 1 FROM level_content c JOIN curriculum_nodes n ON n.id = c.node_id
                  WHERE n.subject_id = s.id AND n.retired_at IS NULL AND c.published IS NOT NULL)
    ORDER BY s.app_key`, [grade, appKeys]);
  return rows.map((r) => r.app_key);
}
