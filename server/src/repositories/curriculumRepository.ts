import type { Db } from '../database/pool.js';
import type { NodeKind } from '../validators/curriculumSchemas.js';

export type GradeRow = { id: string; level: number; name: string; note: string; retired_at: Date | null };
export type SubjectRow = {
  id: string; grade_id: string; name: string; name_ne: string; kind: 'compulsory' | 'optional'; code: string;
  choice_group: string; marks: string; note: string; position: number; retired_at: Date | null; app_key: string;
};
export type NodeRow = {
  id: string; subject_id: string; parent_id: string | null; kind: NodeKind; title: string; title_ne: string;
  marks: string; position: number; retired_at: Date | null;
};
export type CountRow = { subject_id: string; kind: NodeKind; n: number };

/** The single row an INSERT ... RETURNING always gives back. */
function one<T>(rows: T[]): T {
  const [row] = rows;
  if (!row) throw new Error('expected a row');
  return row;
}

const SUBJECT = 'id, grade_id, name, name_ne, kind, code, choice_group, marks, note, position, retired_at, app_key';
const NODE = 'id, subject_id, parent_id, kind, title, title_ne, marks, position, retired_at';

export const listGrades = async (db: Db) => (await db.query<GradeRow>('SELECT id, level, name, note, retired_at FROM grades ORDER BY level')).rows;
export const listSubjects = async (db: Db) => (await db.query<SubjectRow>(`SELECT ${SUBJECT} FROM subjects ORDER BY position, created_at, id`)).rows;

/** Items per subject and kind, leaving out anything retired or sitting under something retired. */
export async function activeCounts(db: Db): Promise<CountRow[]> {
  const { rows } = await db.query<CountRow>(`
    WITH RECURSIVE live AS (
      SELECT id, subject_id, kind FROM curriculum_nodes WHERE parent_id IS NULL AND retired_at IS NULL
      UNION ALL
      SELECT n.id, n.subject_id, n.kind FROM curriculum_nodes n JOIN live ON n.parent_id = live.id WHERE n.retired_at IS NULL
    )
    SELECT subject_id, kind, count(*)::int AS n FROM live GROUP BY subject_id, kind`);
  return rows;
}

export async function findGrade(db: Db, id: string): Promise<GradeRow | null> {
  const { rows } = await db.query<GradeRow>('SELECT id, level, name, note, retired_at FROM grades WHERE id = $1', [id]);
  return rows[0] ?? null;
}

/** null when a grade with that level already exists. */
export async function insertGrade(db: Db, g: { level: number; name: string; note: string }): Promise<GradeRow | null> {
  const { rows } = await db.query<GradeRow>(
    'INSERT INTO grades (level, name, note) VALUES ($1, $2, $3) ON CONFLICT (level) DO NOTHING RETURNING id, level, name, note, retired_at',
    [g.level, g.name, g.note]);
  return rows[0] ?? null;
}

export async function updateGrade(db: Db, id: string, g: { name?: string; note?: string; retired?: boolean }): Promise<GradeRow | null> {
  const { rows } = await db.query<GradeRow>(`
    UPDATE grades SET name = COALESCE($2, name), note = COALESCE($3, note),
      retired_at = CASE WHEN $4::boolean IS NULL THEN retired_at WHEN $4 THEN COALESCE(retired_at, now()) ELSE NULL END
    WHERE id = $1 RETURNING id, level, name, note, retired_at`, [id, g.name ?? null, g.note ?? null, g.retired ?? null]);
  return rows[0] ?? null;
}

export async function findSubject(db: Db, id: string, lock = false): Promise<SubjectRow | null> {
  const { rows } = await db.query<SubjectRow>(`SELECT ${SUBJECT} FROM subjects WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id]);
  return rows[0] ?? null;
}

export type SubjectFields = { name: string; nameNe: string; kind: 'compulsory' | 'optional'; code: string; choiceGroup: string; marks: string; note: string; appKey: string };

export async function insertSubject(db: Db, gradeId: string, s: SubjectFields): Promise<SubjectRow> {
  const { rows } = await db.query<SubjectRow>(`
    INSERT INTO subjects (grade_id, name, name_ne, kind, code, choice_group, marks, note, app_key, position)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, (SELECT COALESCE(max(position), 0) + 1 FROM subjects WHERE grade_id = $1))
    RETURNING ${SUBJECT}`, [gradeId, s.name, s.nameNe, s.kind, s.code, s.choiceGroup, s.marks, s.note, s.appKey]);
  return one(rows);
}

export async function updateSubject(db: Db, id: string, s: Partial<SubjectFields> & { retired?: boolean }): Promise<SubjectRow | null> {
  const { rows } = await db.query<SubjectRow>(`
    UPDATE subjects SET
      -- a subject that changes list goes to the end of the new one
      position = CASE WHEN $4::text IS NOT NULL AND $4 <> kind
        THEN (SELECT COALESCE(max(position), 0) + 1 FROM subjects s2 WHERE s2.grade_id = subjects.grade_id AND s2.kind = $4) ELSE position END,
      name = COALESCE($2, name), name_ne = COALESCE($3, name_ne), kind = COALESCE($4, kind),
      code = COALESCE($5, code), choice_group = COALESCE($6, choice_group), marks = COALESCE($7, marks), note = COALESCE($8, note),
      app_key = COALESCE($10, app_key),
      retired_at = CASE WHEN $9::boolean IS NULL THEN retired_at WHEN $9 THEN COALESCE(retired_at, now()) ELSE NULL END
    WHERE id = $1 RETURNING ${SUBJECT}`,
    [id, s.name ?? null, s.nameNe ?? null, s.kind ?? null, s.code ?? null, s.choiceGroup ?? null, s.marks ?? null, s.note ?? null, s.retired ?? null, s.appKey ?? null]);
  return rows[0] ?? null;
}

/** Subjects of one grade and kind, locked, in order: the neighbours a subject can move among. */
export async function lockSubjectSiblings(db: Db, gradeId: string, kind: string): Promise<SubjectRow[]> {
  const { rows } = await db.query<SubjectRow>(
    `SELECT ${SUBJECT} FROM subjects WHERE grade_id = $1 AND kind = $2 AND retired_at IS NULL ORDER BY position, created_at, id FOR UPDATE`, [gradeId, kind]);
  return rows;
}

export async function setSubjectPosition(db: Db, id: string, position: number): Promise<void> {
  await db.query('UPDATE subjects SET position = $2 WHERE id = $1', [id, position]);
}

export async function listNodes(db: Db, subjectId: string): Promise<NodeRow[]> {
  const { rows } = await db.query<NodeRow>(`SELECT ${NODE} FROM curriculum_nodes WHERE subject_id = $1 ORDER BY position, created_at, id`, [subjectId]);
  return rows;
}

export async function findNode(db: Db, id: string, lock = false): Promise<NodeRow | null> {
  const { rows } = await db.query<NodeRow>(`SELECT ${NODE} FROM curriculum_nodes WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id]);
  return rows[0] ?? null;
}

/** True when the node or anything above it is retired. */
export async function isUnderRetired(db: Db, id: string): Promise<boolean> {
  const { rows } = await db.query<{ hit: boolean }>(`
    WITH RECURSIVE up AS (
      SELECT id, parent_id, retired_at FROM curriculum_nodes WHERE id = $1
      UNION ALL
      SELECT n.id, n.parent_id, n.retired_at FROM curriculum_nodes n JOIN up ON n.id = up.parent_id
    )
    SELECT bool_or(retired_at IS NOT NULL) AS hit FROM up`, [id]);
  return rows[0]?.hit ?? false;
}

export async function insertNode(db: Db, n: { subjectId: string; parentId: string | null; kind: NodeKind; title: string; titleNe: string; marks: string }): Promise<NodeRow> {
  const { rows } = await db.query<NodeRow>(`
    INSERT INTO curriculum_nodes (subject_id, parent_id, kind, title, title_ne, marks, position)
    VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(max(position), 0) + 1 FROM curriculum_nodes
      WHERE subject_id = $1 AND parent_id IS NOT DISTINCT FROM $2))
    RETURNING ${NODE}`, [n.subjectId, n.parentId, n.kind, n.title, n.titleNe, n.marks]);
  return one(rows);
}

export async function updateNode(db: Db, id: string, n: { title?: string; titleNe?: string; marks?: string; retired?: boolean }): Promise<NodeRow | null> {
  const { rows } = await db.query<NodeRow>(`
    UPDATE curriculum_nodes SET title = COALESCE($2, title), title_ne = COALESCE($3, title_ne), marks = COALESCE($4, marks),
      retired_at = CASE WHEN $5::boolean IS NULL THEN retired_at WHEN $5 THEN COALESCE(retired_at, now()) ELSE NULL END
    WHERE id = $1 RETURNING ${NODE}`, [id, n.title ?? null, n.titleNe ?? null, n.marks ?? null, n.retired ?? null]);
  return rows[0] ?? null;
}

/** The live items of one kind sharing a node's parent, locked, in order (topics and problem types are separate lists). */
export async function lockNodeSiblings(db: Db, subjectId: string, parentId: string | null, kind: NodeKind): Promise<NodeRow[]> {
  const { rows } = await db.query<NodeRow>(`SELECT ${NODE} FROM curriculum_nodes
    WHERE subject_id = $1 AND parent_id IS NOT DISTINCT FROM $2 AND kind = $3 AND retired_at IS NULL
    ORDER BY position, created_at, id FOR UPDATE`, [subjectId, parentId, kind]);
  return rows;
}

export async function setNodePosition(db: Db, id: string, position: number): Promise<void> {
  await db.query('UPDATE curriculum_nodes SET position = $2 WHERE id = $1', [id, position]);
}

/** The live subject of a grade already linked to this student-app subject, if any. */
export async function subjectWithAppKey(db: Db, gradeId: string, appKey: string, except: string | null): Promise<SubjectRow | null> {
  const { rows } = await db.query<SubjectRow>(`SELECT ${SUBJECT} FROM subjects
    WHERE grade_id = $1 AND app_key = $2 AND app_key <> '' AND retired_at IS NULL AND id IS DISTINCT FROM $3`, [gradeId, appKey, except]);
  return rows[0] ?? null;
}
