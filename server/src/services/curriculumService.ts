import type { Pool } from 'pg';
import { tx } from '../database/pool.js';
import * as cur from '../repositories/curriculumRepository.js';
import type { GradeRow, NodeRow, SubjectFields, SubjectRow } from '../repositories/curriculumRepository.js';
import { audit } from '../repositories/staffRepository.js';
import { AppError, forbidden } from '../utils/errors.js';
import type { NodeKind } from '../validators/curriculumSchemas.js';
import type { Actor } from './staffService.js';

/** Which kind may sit directly under which; null is the top of a subject. */
const CHILDREN: Record<NodeKind | 'top', NodeKind[]> = {
  top: ['unit'], unit: ['chapter'], chapter: ['topic', 'problem_type'], topic: ['concept'], concept: [], problem_type: [],
};
const WORD: Record<NodeKind, string> = { unit: 'unit', chapter: 'chapter', topic: 'topic', concept: 'concept', problem_type: 'problem type' };
const EMPTY_COUNTS = (): Record<NodeKind, number> => ({ unit: 0, chapter: 0, topic: 0, concept: 0, problem_type: 0 });

const invalid = (message: string, field?: string) => new AppError(400, 'validation', message, field);
const notFound = () => new AppError(404, 'not_found', 'Not found. Someone may have changed it; reload the page.');
const mustBeAdmin = (a: Actor) => {
  if (a.role !== 'admin') throw forbidden();
};
const mustEdit = (a: Actor) => {
  if (a.role === 'reviewer') throw new AppError(403, 'forbidden', 'Reviewers can read the curriculum but not change it.');
};

const toGrade = (g: GradeRow) => ({ id: g.id, level: g.level, name: g.name, note: g.note, retired: g.retired_at !== null });
const toSubject = (s: SubjectRow) => ({
  id: s.id, gradeId: s.grade_id, name: s.name, nameNe: s.name_ne, kind: s.kind, code: s.code, choiceGroup: s.choice_group,
  marks: s.marks, note: s.note, appKey: s.app_key, position: s.position, retired: s.retired_at !== null,
});
const linkTaken = (other: SubjectRow) => invalid(`${other.name} is already linked to that student-app subject in this grade. Unlink it first.`, 'appKey');
const toNode = (n: NodeRow) => ({
  id: n.id, parentId: n.parent_id, kind: n.kind, title: n.title, titleNe: n.title_ne, marks: n.marks, position: n.position, retired: n.retired_at !== null,
});

/** Swaps an item with its neighbour, then numbers the whole row 1, 2, 3 so gaps and ties never pile up. */
async function move(siblings: { id: string }[], id: string, direction: 'up' | 'down', save: (id: string, position: number) => Promise<void>) {
  const order = siblings.map((s) => s.id);
  const i = order.indexOf(id);
  if (i < 0) throw invalid('Retired items can’t be moved. Restore it first.');
  const j = direction === 'up' ? i - 1 : i + 1;
  const other = order[j];
  if (other === undefined) return false; // already first or last: nothing to do
  order[j] = id;
  order[i] = other;
  for (const [k, x] of order.entries()) await save(x, k + 1);
  return true;
}

export function createCurriculumService(deps: { pool: Pool }) {
  const { pool } = deps;

  async function liveSubject(db: Parameters<typeof cur.findSubject>[0], id: string) {
    const s = await cur.findSubject(db, id, true);
    if (!s) throw notFound();
    const g = await cur.findGrade(db, s.grade_id);
    if (s.retired_at || g?.retired_at) throw invalid('This subject is retired. Restore it first.');
    return s;
  }

  return {
    /** Every grade with its subjects and how much is in each outline. */
    async overview() {
      const [grades, subjects, counts] = await Promise.all([cur.listGrades(pool), cur.listSubjects(pool), cur.activeCounts(pool)]);
      const bySubject = new Map<string, Record<NodeKind, number>>();
      for (const c of counts) {
        const row = bySubject.get(c.subject_id) ?? EMPTY_COUNTS();
        row[c.kind] = c.n;
        bySubject.set(c.subject_id, row);
      }
      return {
        grades: grades.map((g) => ({
          ...toGrade(g),
          subjects: subjects.filter((s) => s.grade_id === g.id).map((s) => ({ ...toSubject(s), counts: bySubject.get(s.id) ?? EMPTY_COUNTS() })),
        })),
      };
    },

    async createGrade(actor: Actor, g: { level: number; name: string; note: string }, ip: string | null) {
      mustBeAdmin(actor);
      return tx(pool, async (c) => {
        const row = await cur.insertGrade(c, g);
        if (!row) throw invalid(`There is already a grade ${g.level}.`, 'level');
        await audit(c, { staffId: actor.id, action: 'curriculum.grade.create', target: row.id, detail: { level: g.level }, ip });
        return { grade: toGrade(row) };
      });
    },

    async updateGrade(actor: Actor, id: string, g: { name?: string; note?: string; retired?: boolean }, ip: string | null) {
      mustBeAdmin(actor);
      return tx(pool, async (c) => {
        const row = await cur.updateGrade(c, id, g);
        if (!row) throw notFound();
        await audit(c, { staffId: actor.id, action: 'curriculum.grade.update', target: id, detail: g, ip });
        return { grade: toGrade(row) };
      });
    },

    async createSubject(actor: Actor, gradeId: string, s: SubjectFields, ip: string | null) {
      mustBeAdmin(actor);
      return tx(pool, async (c) => {
        const g = await cur.findGrade(c, gradeId);
        if (!g) throw invalid('Choose a grade.', 'gradeId');
        if (g.retired_at) throw invalid(`${g.name} is retired. Restore it before adding subjects.`, 'gradeId');
        await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`subjects:${gradeId}`]); // one link change per grade at a time
        const taken = await cur.subjectWithAppKey(c, gradeId, s.appKey, null);
        if (taken) throw linkTaken(taken);
        const row = await cur.insertSubject(c, gradeId, s);
        await audit(c, { staffId: actor.id, action: 'curriculum.subject.create', target: row.id, detail: { gradeId, name: s.name }, ip });
        return { subject: toSubject(row) };
      });
    },

    async updateSubject(actor: Actor, id: string, s: Partial<SubjectFields> & { retired?: boolean }, ip: string | null) {
      mustBeAdmin(actor);
      return tx(pool, async (c) => {
        const current = await cur.findSubject(c, id, true);
        if (!current) throw notFound();
        const g = await cur.findGrade(c, current.grade_id);
        if (g?.retired_at) throw invalid(`${g.name} is retired. Restore it before changing its subjects.`);
        await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`subjects:${current.grade_id}`]);
        const key = s.appKey ?? current.app_key;
        const taken = (s.appKey !== undefined || s.retired === false) && key ? await cur.subjectWithAppKey(c, current.grade_id, key, id) : null;
        if (taken) throw linkTaken(taken);
        const row = await cur.updateSubject(c, id, s);
        if (!row) throw notFound();
        await audit(c, { staffId: actor.id, action: 'curriculum.subject.update', target: id, detail: s, ip });
        return { subject: toSubject(row) };
      });
    },

    async moveSubject(actor: Actor, id: string, direction: 'up' | 'down', ip: string | null) {
      mustBeAdmin(actor);
      return tx(pool, async (c) => {
        const s = await cur.findSubject(c, id);
        if (!s) throw notFound();
        const moved = await move(await cur.lockSubjectSiblings(c, s.grade_id, s.kind), id, direction, (x, p) => cur.setSubjectPosition(c, x, p));
        if (moved) await audit(c, { staffId: actor.id, action: 'curriculum.subject.move', target: id, detail: { direction }, ip });
        return {};
      });
    },

    /** One subject and its whole outline, retired parts included (marked), for the outline editor. */
    async subject(id: string) {
      const s = await cur.findSubject(pool, id);
      if (!s) throw notFound();
      const [g, nodes] = await Promise.all([cur.findGrade(pool, s.grade_id), cur.listNodes(pool, id)]);
      if (!g) throw notFound();
      return { grade: toGrade(g), subject: toSubject(s), nodes: nodes.map(toNode) };
    },

    async createNode(actor: Actor, subjectId: string, n: { parentId: string | null; kind: NodeKind; title: string; titleNe: string; marks: string }, ip: string | null) {
      mustEdit(actor);
      return tx(pool, async (c) => {
        await liveSubject(c, subjectId);
        const parent = n.parentId ? await cur.findNode(c, n.parentId, true) : null;
        if (n.parentId && (!parent || parent.subject_id !== subjectId)) throw invalid('That place isn’t in this subject. Reload the page.', 'parentId');
        const allowed = CHILDREN[parent?.kind ?? 'top'];
        if (!allowed.includes(n.kind)) {
          const where = parent ? `a ${WORD[parent.kind]}` : 'the top of a subject';
          throw invalid(allowed.length ? `Only ${allowed.map((k) => `a ${WORD[k]}`).join(' or ')} can go under ${where}.` : `Nothing can go under ${where}.`, 'kind');
        }
        if (parent && (await cur.isUnderRetired(c, parent.id))) throw invalid(`This ${WORD[parent.kind]} is retired. Restore it first.`, 'parentId');
        const row = await cur.insertNode(c, { subjectId, ...n });
        await audit(c, { staffId: actor.id, action: 'curriculum.node.create', target: row.id, detail: { subjectId, kind: n.kind, title: n.title }, ip });
        return { node: toNode(row) };
      });
    },

    async updateNode(actor: Actor, id: string, n: { title?: string; titleNe?: string; marks?: string; retired?: boolean }, ip: string | null) {
      mustEdit(actor);
      return tx(pool, async (c) => {
        const found = await cur.findNode(c, id);
        if (!found) throw notFound();
        await liveSubject(c, found.subject_id); // subject before node, the same order every change locks in
        const current = await cur.findNode(c, id, true);
        if (!current) throw notFound();
        if (n.retired === false && current.parent_id && (await cur.isUnderRetired(c, current.parent_id))) {
          const parent = await cur.findNode(c, current.parent_id);
          throw invalid(`The ${parent ? WORD[parent.kind] : 'item'} above it is retired. Restore that first.`);
        }
        const row = await cur.updateNode(c, id, n);
        if (!row) throw notFound();
        await audit(c, { staffId: actor.id, action: 'curriculum.node.update', target: id, detail: n, ip });
        return { node: toNode(row) };
      });
    },

    async moveNode(actor: Actor, id: string, direction: 'up' | 'down', ip: string | null) {
      mustEdit(actor);
      return tx(pool, async (c) => {
        const n = await cur.findNode(c, id);
        if (!n) throw notFound();
        await liveSubject(c, n.subject_id);
        const moved = await move(await cur.lockNodeSiblings(c, n.subject_id, n.parent_id, n.kind), id, direction, (x, p) => cur.setNodePosition(c, x, p));
        if (moved) await audit(c, { staffId: actor.id, action: 'curriculum.node.move', target: id, detail: { direction }, ip });
        return {};
      });
    },
  };
}

export type CurriculumService = ReturnType<typeof createCurriculumService>;
