import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setup, type Agent } from './helpers.js';
import { join, type Ctx } from './adminHelpers.js';

type Subject = { id: string; name: string; kind: string; retired: boolean; counts: Record<string, number> };
type Grade = { id: string; level: number; name: string; retired: boolean; subjects: Subject[] };
type Node = { id: string; parentId: string | null; kind: string; title: string; position: number; retired: boolean };

/** The value, or a clear failure when the test data isn't what we expect. */
function got<T>(x: T | undefined | null): T {
  if (x === undefined || x === null) throw new Error('missing test data');
  return x;
}

const grades = async (a: Agent) => (await a.get('/admin/curriculum').expect(200)).body.grades as Grade[];
const grade10 = async (a: Agent) => got((await grades(a)).find((g) => g.level === 10));
const subjectOf = async (a: Agent, name: string) => got((await grade10(a)).subjects.find((s) => s.name === name));
const tree = async (a: Agent, subjectId: string) => (await a.get(`/admin/curriculum/subjects/${subjectId}`).expect(200)).body.nodes as Node[];
const nodeOf = async (a: Agent, subjectId: string, test: (n: Node) => boolean) => got((await tree(a, subjectId)).find(test));

describe('curriculum', () => {
  let ctx: Ctx;
  let admin: Agent;
  let editor: Agent;
  let reviewer: Agent;
  beforeEach(async () => {
    ctx = await setup();
    admin = (await join(ctx, 'aashish@example.com', 'admin', undefined, 'Aashish Shrestha')).agent;
    editor = (await join(ctx, 'sita@example.com', 'editor', admin, 'Sita Rai')).agent;
    reviewer = (await join(ctx, 'ram@example.com', 'reviewer', admin, 'Ram Thapa')).agent;
  });
  afterEach(async () => {
    await ctx.pool.end();
  });

  it('starts with Grades 10 to 12 and the whole Grade 10 Mathematics outline', async () => {
    const g = await grades(reviewer);
    expect(g.map((x) => x.name)).toEqual(['Grade 10', 'Grade 11', 'Grade 12']);
    expect((await grade10(reviewer)).subjects.filter((s) => s.kind === 'compulsory').map((s) => s.name))
      .toEqual(['Nepali', 'English', 'Mathematics', 'Science and Technology', 'Social Studies']);
    const m = await subjectOf(reviewer, 'Mathematics');
    expect(m.counts).toEqual({ unit: 7, chapter: 15, topic: 38, concept: 112, problem_type: 72 });
    const nodes = await tree(reviewer, m.id);
    expect(nodes).toHaveLength(244);
    expect(nodes.filter((n) => n.parentId === null).map((n) => n.title)[0]).toBe('Sets');
  });

  it('lets only admins change grades and subjects', async () => {
    const g10 = await grade10(admin);
    await editor.post('/admin/curriculum/subjects').send({ gradeId: g10.id, name: 'Health', kind: 'optional' }).expect(403);
    await editor.post('/admin/curriculum/grades').send({ level: 9, name: 'Grade 9' }).expect(403);
    const res = await admin.post('/admin/curriculum/subjects').send({ gradeId: g10.id, name: 'Health', nameNe: 'स्वास्थ्य', kind: 'optional' }).expect(201);
    expect(res.body.subject).toMatchObject({ name: 'Health', nameNe: 'स्वास्थ्य', kind: 'optional', retired: false });
    expect((await grade10(admin)).subjects.map((s) => s.name).at(-1)).toBe('Health');
  });

  it('checks grade and subject details', async () => {
    const bad = await admin.post('/admin/curriculum/grades').send({ level: 10, name: 'Grade 10 again' }).expect(400);
    expect(bad.body).toMatchObject({ code: 'validation', field: 'level' });
    const g9 = await admin.post('/admin/curriculum/grades').send({ level: 9, name: 'Grade 9', note: 'Basic level' }).expect(201);
    const g9id = (g9.body as { grade: { id: string } }).grade.id;
    expect((await grades(admin)).map((x) => x.level)).toEqual([9, 10, 11, 12]);
    const empty = await admin.post('/admin/curriculum/subjects').send({ gradeId: g9id, name: '  ', kind: 'optional' }).expect(400);
    expect(empty.body.field).toBe('name');
    await admin.put(`/admin/curriculum/grades/${g9id}`).send({ retired: true }).expect(200);
    const toRetired = await admin.post('/admin/curriculum/subjects').send({ gradeId: g9id, name: 'Science', kind: 'compulsory' }).expect(400);
    expect(toRetired.body.message).toMatch(/retired/i);
  });

  it('lets admins and editors build the outline, and reviewers only read it', async () => {
    const m = await subjectOf(editor, 'Mathematics');
    const sets = await nodeOf(editor, m.id, (n) => n.kind === 'chapter' && n.title === 'Sets');
    const res = await editor.post(`/admin/curriculum/subjects/${m.id}/nodes`).send({ parentId: sets.id, kind: 'topic', title: 'Sets in daily life' }).expect(201);
    const added = (res.body as { node: Node }).node;
    expect(added).toMatchObject({ parentId: sets.id, kind: 'topic', title: 'Sets in daily life', retired: false });
    await reviewer.post(`/admin/curriculum/subjects/${m.id}/nodes`).send({ parentId: sets.id, kind: 'topic', title: 'No' }).expect(403);
    await reviewer.put(`/admin/curriculum/nodes/${sets.id}`).send({ title: 'No' }).expect(403);
    await editor.put(`/admin/curriculum/nodes/${added.id}`).send({ title: 'Sets around us', titleNe: 'हाम्रो वरिपरि समूह' }).expect(200);
    expect((await nodeOf(admin, m.id, (n) => n.id === added.id)).title).toBe('Sets around us');
  });

  it('keeps each kind in its place', async () => {
    const m = await subjectOf(admin, 'Mathematics');
    const chapter = await nodeOf(admin, m.id, (n) => n.kind === 'chapter');
    const unit = await nodeOf(admin, m.id, (n) => n.kind === 'unit');
    const add = (body: object) => admin.post(`/admin/curriculum/subjects/${m.id}/nodes`).send(body);
    expect((await add({ parentId: chapter.id, kind: 'concept', title: 'x' }).expect(400)).body.message).toMatch(/topic/i);
    await add({ parentId: unit.id, kind: 'unit', title: 'x' }).expect(400);
    await add({ parentId: null, kind: 'chapter', title: 'x' }).expect(400);
    await add({ parentId: unit.id, kind: 'problem_type', title: 'x' }).expect(400);
    const english = await subjectOf(admin, 'English');
    await admin.post(`/admin/curriculum/subjects/${english.id}/nodes`).send({ parentId: chapter.id, kind: 'topic', title: 'x' }).expect(400);
    const u = await admin.post(`/admin/curriculum/subjects/${english.id}/nodes`).send({ parentId: null, kind: 'unit', title: 'Reading' }).expect(201);
    expect((u.body as { node: Node }).node.position).toBe(1);
  });

  it('retires instead of deleting, and keeps retired parts out of the counts', async () => {
    const m = await subjectOf(admin, 'Mathematics');
    const sets = await nodeOf(admin, m.id, (n) => n.kind === 'chapter' && n.title === 'Sets');
    await admin.put(`/admin/curriculum/nodes/${sets.id}`).send({ retired: true }).expect(200);
    const nodes = await tree(admin, m.id);
    expect(nodes).toHaveLength(244);
    expect(got(nodes.find((n) => n.id === sets.id)).retired).toBe(true);
    expect((await subjectOf(admin, 'Mathematics')).counts).toEqual({ unit: 7, chapter: 14, topic: 35, concept: 100, problem_type: 60 });
    const topic = got(nodes.find((n) => n.parentId === sets.id && n.kind === 'topic'));
    await admin.post(`/admin/curriculum/subjects/${m.id}/nodes`).send({ parentId: sets.id, kind: 'topic', title: 'x' }).expect(400);
    await admin.put(`/admin/curriculum/nodes/${topic.id}`).send({ retired: true }).expect(200);
    const blocked = await admin.put(`/admin/curriculum/nodes/${topic.id}`).send({ retired: false }).expect(400);
    expect(blocked.body.message).toMatch(/chapter/i);
    await admin.put(`/admin/curriculum/nodes/${sets.id}`).send({ retired: false }).expect(200);
    expect((await subjectOf(admin, 'Mathematics')).counts.chapter).toBe(15);
  });

  it('moves an item up and down among its neighbours', async () => {
    const m = await subjectOf(editor, 'Mathematics');
    const units = async () => (await tree(editor, m.id)).filter((x) => x.kind === 'unit').sort((a, b) => a.position - b.position).map((x) => x.title);
    const sets = await nodeOf(editor, m.id, (n) => n.kind === 'unit' && n.title === 'Sets');
    await editor.post(`/admin/curriculum/nodes/${sets.id}/move`).send({ direction: 'down' }).expect(200);
    expect((await units()).slice(0, 2)).toEqual(['Arithmetic', 'Sets']);
    await editor.post(`/admin/curriculum/nodes/${sets.id}/move`).send({ direction: 'up' }).expect(200);
    await editor.post(`/admin/curriculum/nodes/${sets.id}/move`).send({ direction: 'up' }).expect(200); // already first: stays
    expect((await units())[0]).toBe('Sets');
    const english = await subjectOf(admin, 'English');
    await admin.post(`/admin/curriculum/subjects/${english.id}/move`).send({ direction: 'up' }).expect(200);
    expect((await grade10(admin)).subjects.slice(0, 2).map((s) => s.name)).toEqual(['English', 'Nepali']);
  });

  it('records every change in the audit log', async () => {
    const m = await subjectOf(admin, 'Mathematics');
    await admin.put(`/admin/curriculum/subjects/${m.id}`).send({ nameNe: 'गणित' }).expect(200);
    const { rows } = await ctx.pool.query<{ action: string; target: string }>("SELECT action, target FROM staff_audit WHERE action LIKE 'curriculum.%'");
    expect(rows).toEqual([{ action: 'curriculum.subject.update', target: m.id }]);
  });

  it('moves topics among topics, even where problem types share the chapter', async () => {
    const m = await subjectOf(editor, 'Mathematics');
    const sets = await nodeOf(editor, m.id, (n) => n.kind === 'chapter' && n.title === 'Sets');
    const topics = async () => (await tree(editor, m.id)).filter((n) => n.parentId === sets.id && n.kind === 'topic')
      .sort((a, b) => a.position - b.position).map((n) => n.title);
    const first = await nodeOf(editor, m.id, (n) => n.parentId === sets.id && n.kind === 'topic' && n.title === 'Set language and Venn diagrams');
    await editor.post(`/admin/curriculum/nodes/${first.id}/move`).send({ direction: 'down' }).expect(200);
    expect(await topics()).toEqual(['Cardinality of two sets', 'Set language and Venn diagrams', 'Cardinality of three sets']);
  });

  it('refuses changes it cannot make, without logging them', async () => {
    const m = await subjectOf(admin, 'Mathematics');
    const unit = await nodeOf(admin, m.id, (n) => n.kind === 'unit');
    await reviewer.post(`/admin/curriculum/nodes/${unit.id}/move`).send({ direction: 'down' }).expect(403);
    await admin.put(`/admin/curriculum/nodes/${unit.id}`).send({ retired: true }).expect(200);
    await admin.post(`/admin/curriculum/nodes/${unit.id}/move`).send({ direction: 'down' }).expect(400);
    await admin.put(`/admin/curriculum/subjects/${m.id}`).send({ retired: true }).expect(200);
    await admin.put(`/admin/curriculum/nodes/${unit.id}`).send({ title: 'Sets again' }).expect(400);
    const { rows } = await ctx.pool.query<{ action: string }>("SELECT action FROM staff_audit WHERE action LIKE 'curriculum.%' ORDER BY id");
    expect(rows.map((r) => r.action)).toEqual(['curriculum.node.update', 'curriculum.subject.update']);
  });

  it('puts a subject at the end of its new list when it changes between compulsory and optional', async () => {
    const english = await subjectOf(admin, 'English');
    await admin.put(`/admin/curriculum/subjects/${english.id}`).send({ kind: 'optional' }).expect(200);
    expect((await grade10(admin)).subjects.filter((s) => s.kind === 'optional').map((s) => s.name))
      .toEqual(['Optional Mathematics', 'Computer Science', 'English']);
  });

  it('keeps a retired grade’s subjects as they are', async () => {
    const g10 = await grade10(admin);
    const nepali = await subjectOf(admin, 'Nepali');
    await admin.put(`/admin/curriculum/grades/${g10.id}`).send({ retired: true }).expect(200);
    const res = await admin.put(`/admin/curriculum/subjects/${nepali.id}`).send({ name: 'Nepali language' }).expect(400);
    expect(res.body.message).toMatch(/Grade 10 is retired/);
  });

  it('links a subject to the student app’s subject, once per grade', async () => {
    const m = await subjectOf(admin, 'Mathematics');
    expect((await admin.get(`/admin/curriculum/subjects/${m.id}`).expect(200)).body.subject.appKey).toBe('maths');
    const g10 = await grade10(admin);
    const res = await admin.post('/admin/curriculum/subjects').send({ gradeId: g10.id, name: 'Maths again', kind: 'optional', appKey: 'maths' }).expect(400);
    expect(res.body).toMatchObject({ field: 'appKey' });
    expect(res.body.message).toMatch(/Mathematics/);
    const health = await admin.post('/admin/curriculum/subjects').send({ gradeId: g10.id, name: 'Health', kind: 'optional', appKey: 'hpca' }).expect(201);
    expect((health.body as { subject: { appKey: string } }).subject.appKey).toBe('hpca');
    await admin.put(`/admin/curriculum/subjects/${m.id}`).send({ appKey: 'nope' }).expect(400);
  });
});
