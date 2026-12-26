import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inDays, setup, verifiedStudent, type Agent } from './helpers.js';
import { join, type Ctx } from './adminHelpers.js';

type Node = { id: string; parentId: string | null; kind: string; title: string; position: number };
type Level = { id: string; code: string; title: string; final: boolean; ready: boolean; status: string; stars: number };
type Chapter = { id: string; code: string; title: string; status: string; levels: Level[] };
type Course = { subject: { name: string }; units: { title: string; chapters: Chapter[] }[] };

function got<T>(x: T | undefined | null): T {
  if (x === undefined || x === null) throw new Error('missing test data');
  return x;
}

const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const doc = (...questions: object[]) => ({ blocks: [
  { id: 'h1', type: 'heading', level: 1, text: 'What a set is' },
  { id: 't1', type: 'text', text: 'A **set** is a collection. `n(A)` counts it.' },
  ...questions.map((question, i) => ({ id: `q${i + 1}`, type: 'question', question })),
] });
const choice = { kind: 'choice', prompt: 'n({a, b})?', options: ['1', '2'], correct: [1], explanation: 'Two members.' };
const wrongPrompt = { kind: 'truefalse', prompt: 'A set can be empty.', correct: true };

describe('level content', () => {
  let ctx: Ctx;
  let admin: Agent;
  let editor: Agent;
  let reviewer: Agent;
  let mathsId: string;
  let nodes: Node[];

  beforeEach(async () => {
    ctx = await setup();
    admin = (await join(ctx, 'aashish@example.com', 'admin', undefined, 'Aashish Shrestha')).agent;
    editor = (await join(ctx, 'sita@example.com', 'editor', admin, 'Sita Rai')).agent;
    reviewer = (await join(ctx, 'ram@example.com', 'reviewer', admin, 'Ram Thapa')).agent;
    const grades = (await admin.get('/admin/curriculum').expect(200)).body.grades as { level: number; subjects: { id: string; name: string }[] }[];
    mathsId = got(got(grades.find((g) => g.level === 10)).subjects.find((s) => s.name === 'Mathematics')).id;
    nodes = (await admin.get(`/admin/curriculum/subjects/${mathsId}`).expect(200)).body.nodes as Node[];
  });
  afterEach(async () => {
    await ctx.pool.end();
  });

  const chapter = (title: string) => got(nodes.find((n) => n.kind === 'chapter' && n.title === title));
  const topicsOf = (chapterId: string) => nodes.filter((n) => n.parentId === chapterId && n.kind === 'topic').sort((a, b) => a.position - b.position);
  const publish = async (nodeId: string, d: object) => {
    await editor.put(`/admin/content/${nodeId}`).send({ doc: d }).expect(200);
    await reviewer.post(`/admin/content/${nodeId}/publish`).expect(200);
  };
  const grade10 = async () => (await verifiedStudent(ctx, {
    email: 'pema10@example.com',
    profile: { guide: 'gurung', grade: 10, subjects: ['maths', 'science'], examDate: inDays(90), examDateExact: false, goal: 'board-exam' },
  })).agent;

  describe('in the admin panel', () => {
    it('gives every topic a level and every chapter a final level', async () => {
      const sets = chapter('Sets');
      const [first] = topicsOf(sets.id);
      const level = (await reviewer.get(`/admin/content/${got(first).id}`).expect(200)).body;
      expect(level).toMatchObject({ code: '1.1', title: 'Set language and Venn diagrams', final: false, draft: { blocks: [] }, published: null, chapter: { code: '1', title: 'Sets' } });
      const final = (await reviewer.get(`/admin/content/${sets.id}`).expect(200)).body;
      expect(final).toMatchObject({ code: '1.4', title: 'Final level', final: true });
      const unit = got(nodes.find((n) => n.kind === 'unit'));
      expect((await reviewer.get(`/admin/content/${unit.id}`).expect(400)).body.message).toMatch(/topics and chapters/);
    });

    it('lets editors save drafts and reviewers publish them', async () => {
      const topic = got(topicsOf(chapter('Sets').id)[0]);
      await reviewer.put(`/admin/content/${topic.id}`).send({ doc: doc(choice) }).expect(403);
      await editor.put(`/admin/content/${topic.id}`).send({ doc: doc(choice) }).expect(200);
      await editor.post(`/admin/content/${topic.id}/publish`).expect(403);
      const res = await reviewer.post(`/admin/content/${topic.id}/publish`).expect(200);
      expect(res.body).toMatchObject({ published: doc({ ...choice, marks: 1 }), changed: false });
      await editor.put(`/admin/content/${topic.id}`).send({ doc: doc() }).expect(200);
      expect((await admin.get(`/admin/content/${topic.id}`).expect(200)).body.changed).toBe(true);
      const { rows } = await ctx.pool.query<{ action: string }>("SELECT action FROM staff_audit WHERE action LIKE 'content.%' ORDER BY id");
      expect(rows.map((r) => r.action)).toEqual(['content.save', 'content.publish', 'content.save']);
    });

    it('explains what is wrong with a draft, and what blocks publishing', async () => {
      const topic = got(topicsOf(chapter('Sets').id)[0]);
      const bad = await editor.put(`/admin/content/${topic.id}`).send({ doc: doc({ ...choice, correct: [5] }) }).expect(400);
      expect(bad.body).toMatchObject({ code: 'validation', field: 'doc.blocks.2.question.correct' });
      await editor.put(`/admin/content/${topic.id}`).send({ doc: { blocks: [{ id: 'i1', type: 'image', alt: 'Venn diagram' }] } }).expect(200);
      const blocked = await reviewer.post(`/admin/content/${topic.id}/publish`).expect(400);
      expect(blocked.body.message).toMatch(/Block 1.*picture/);
    });

    it('refuses to publish or save over a draft that changed since the page was opened', async () => {
      const topic = got(topicsOf(chapter('Sets').id)[0]);
      await editor.put(`/admin/content/${topic.id}`).send({ doc: doc(choice) }).expect(200);
      const seen = (await reviewer.get(`/admin/content/${topic.id}`).expect(200)).body.draftAt as string;
      const later = (await editor.put(`/admin/content/${topic.id}`).send({ doc: doc(), draftAt: seen }).expect(200)).body.draftAt as string;
      const stale = await reviewer.post(`/admin/content/${topic.id}/publish`).send({ draftAt: seen }).expect(409);
      expect(stale.body.message).toMatch(/changed/);
      await editor.put(`/admin/content/${topic.id}`).send({ doc: doc(choice), draftAt: seen }).expect(409); // another editor's older copy
      await reviewer.post(`/admin/content/${topic.id}/publish`).send({ draftAt: later }).expect(200);
    });

    it('turns away students and visitors', async () => {
      const topic = got(topicsOf(chapter('Sets').id)[0]);
      const student = await grade10();
      expect([401, 403]).toContain((await student.get(`/admin/content/${topic.id}`)).status);
      expect([401, 403]).toContain((await (await ctx.agent()).put(`/admin/content/${topic.id}`).send({ doc: doc() })).status);
    });

    it('takes long levels', async () => {
      const topic = got(topicsOf(chapter('Sets').id)[0]);
      const long = { blocks: Array.from({ length: 300 }, (_, i) => ({ id: `b${i}`, type: 'text', text: 'नेपाली पाठ '.repeat(60) })) };
      await editor.put(`/admin/content/${topic.id}`).send({ doc: long }).expect(200);
    });

    it('stores uploads and serves them to the student app', async () => {
      const up = await editor.post('/admin/media?name=venn.png').set('Content-Type', 'image/png').send(PNG).expect(201);
      const media = (up.body as { media: { id: string; kind: string; url: string } }).media;
      expect(media).toMatchObject({ kind: 'image', url: `/media/${media.id}` });
      const res = await editor.get(media.url).expect(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
      expect(Buffer.compare(res.body as Buffer, PNG)).toBe(0);
      expect((await editor.post('/admin/media?name=x.svg').set('Content-Type', 'image/svg+xml').send('<svg/>').expect(400)).body.message).toMatch(/JPG/);
      await reviewer.post('/admin/media?name=venn.png').set('Content-Type', 'image/png').send(PNG).expect(403);
      await editor.post('/admin/media?name=big.png').set('Content-Type', 'image/png').send(Buffer.alloc(16 * 1024 * 1024)).expect(413);
      await editor.get('/media/00000000-0000-4000-8000-000000000000').expect(404);
      await ctx.pool.query("UPDATE media SET storage_key = 'gone/missing.png' WHERE id = $1", [media.id]);
      await editor.get(media.url).expect(404); // the record is there, the file isn't
    });
  });

  describe('for students', () => {
    it('shows the subject for the student’s grade as camps and levels, in curriculum order', async () => {
      const student = await grade10();
      const course = (await student.get('/learn/subjects/maths').expect(200)).body as Course;
      expect(course.subject.name).toBe('Mathematics');
      const chapters = course.units.flatMap((u) => u.chapters);
      expect(chapters.map((c) => c.code)).toEqual(Array.from({ length: 15 }, (_, i) => String(i + 1)));
      const sets = got(chapters[0]);
      expect(sets.levels.map((l) => [l.code, l.title, l.final])).toEqual([
        ['1.1', 'Set language and Venn diagrams', false], ['1.2', 'Cardinality of two sets', false], ['1.3', 'Cardinality of three sets', false], ['1.4', 'Final level', true],
      ]);
      expect(sets.levels.every((l) => !l.ready)).toBe(true); // nothing published yet
      await student.get('/learn/subjects/physics').expect(404); // not one of their subjects
      const other = (await verifiedStudent(ctx, { email: 'g11@example.com' })).agent; // Grade 11: no chapters written yet
      expect(((await other.get('/learn/subjects/maths').expect(200)).body as Course).units.flatMap((u) => u.chapters)).toEqual([]);
    });

    it('tells the bus which of the student’s subjects have camps open', async () => {
      const student = await grade10();
      expect((await student.get('/learn/subjects').expect(200)).body).toEqual({ open: [] });
      await publish(got(topicsOf(chapter('Sets').id)[0]).id, doc(choice));
      expect((await student.get('/learn/subjects').expect(200)).body).toEqual({ open: ['maths'] });
    });

    it('shows only published content, without the answers', async () => {
      const student = await grade10();
      const topic = got(topicsOf(chapter('Sets').id)[0]);
      await editor.put(`/admin/content/${topic.id}`).send({ doc: doc(choice) }).expect(200);
      await student.get(`/learn/levels/${topic.id}`).expect(404); // a draft only
      await reviewer.post(`/admin/content/${topic.id}/publish`).expect(200);
      await editor.put(`/admin/content/${topic.id}`).send({ doc: doc() }).expect(200); // a newer draft stays hidden
      const level = (await student.get(`/learn/levels/${topic.id}`).expect(200)).body;
      expect(level).toMatchObject({ code: '1.1', final: false, chapter: { code: '1', title: 'Sets' } });
      expect(level.doc.blocks).toHaveLength(3);
      expect(JSON.stringify(level)).not.toContain('Two members');
      const wrong = (await student.post(`/learn/levels/${topic.id}/check`).send({ questionId: 'q1', answer: 0 }).expect(200)).body;
      expect(wrong).toMatchObject({ correct: false, answer: '2', explanation: 'Two members.' });
    });

    it('opens the next level when one is finished, and the next camp when the final level is passed', async () => {
      const student = await grade10();
      const sets = chapter('Sets');
      const topics = topicsOf(sets.id);
      for (const t of topics) await publish(t.id, doc(choice));
      await publish(sets.id, doc(choice, wrongPrompt));
      const status = async () => {
        const chapters = ((await student.get('/learn/subjects/maths').expect(200)).body as Course).units.flatMap((u) => u.chapters);
        return { camps: chapters.slice(0, 2).map((c) => c.status), levels: got(chapters[0]).levels.map((l) => l.status) };
      };
      // Camp 2 has nothing published yet: it shows as coming soon and doesn't block the camps after it
      expect(await status()).toEqual({ camps: ['current', 'soon'], levels: ['current', 'locked', 'locked', 'locked'] });
      await student.post(`/learn/levels/${got(topics[1]).id}/complete`).send({ answers: {} }).expect(400); // not open yet
      const done = (await student.post(`/learn/levels/${got(topics[0]).id}/complete`).send({ answers: { q1: 1 } }).expect(200)).body;
      expect(done).toMatchObject({ percent: 100, stars: 3, passed: true });
      expect((await status()).levels).toEqual(['done', 'current', 'locked', 'locked']);
      for (const t of topics.slice(1)) await student.post(`/learn/levels/${t.id}/complete`).send({ answers: { q1: 0 } }).expect(200);
      const failed = (await student.post(`/learn/levels/${sets.id}/complete`).send({ answers: { q1: 1, q2: false } }).expect(200)).body;
      expect(failed).toMatchObject({ percent: 50, passed: false });
      expect((await status()).camps).toEqual(['current', 'soon']);
      const passed = (await student.post(`/learn/levels/${sets.id}/complete`).send({ answers: { q1: 1, q2: true } }).expect(200)).body;
      expect(passed).toMatchObject({ percent: 100, passed: true, results: { q1: { correct: true }, q2: { correct: true } } });
      expect(await status()).toEqual({ camps: ['done', 'soon'], levels: ['done', 'done', 'done', 'done'] });
      await publish(got(topicsOf(chapter('Compound Interest').id)[0]).id, doc(choice));
      expect((await status()).camps).toEqual(['done', 'current']);
    });

    it('never shows the final level’s answers before it is passed', async () => {
      const student = await grade10();
      const sets = chapter('Sets');
      for (const t of topicsOf(sets.id)) await publish(t.id, doc(choice));
      await publish(sets.id, doc(choice, wrongPrompt));
      await student.get(`/learn/levels/${sets.id}`).expect(403); // locked until the topics are done
      await student.post(`/learn/levels/${sets.id}/check`).send({ questionId: 'q1', answer: 0 }).expect(403);
      for (const t of topicsOf(sets.id)) await student.post(`/learn/levels/${t.id}/complete`).send({ answers: {} }).expect(200);
      await student.post(`/learn/levels/${sets.id}/check`).send({ questionId: 'q1', answer: 0 }).expect(400);
      const failed = (await student.post(`/learn/levels/${sets.id}/complete`).send({ answers: {} }).expect(200)).body;
      expect(failed).toMatchObject({ passed: false, results: { q1: { correct: false } } });
      expect(JSON.stringify(failed)).not.toContain('Two members');
      expect(failed.results.q1).not.toHaveProperty('answer');
    });

    it('keeps later camps open when new content is added to an earlier one', async () => {
      const student = await grade10();
      const sets = chapter('Sets');
      const [t1, t2] = topicsOf(sets.id);
      await publish(got(t1).id, doc(choice));
      await student.post(`/learn/levels/${got(t1).id}/complete`).send({ answers: {} }).expect(200);
      const next = got(topicsOf(chapter('Compound Interest').id)[0]);
      await publish(next.id, doc(choice));
      await student.post(`/learn/levels/${next.id}/complete`).send({ answers: {} }).expect(200); // camp 1 done, now in camp 2
      await publish(got(t2).id, doc(choice)); // new topic in camp 1
      await publish(sets.id, doc(choice)); // and its final level
      const chapters = ((await student.get('/learn/subjects/maths').expect(200)).body as Course).units.flatMap((u) => u.chapters);
      expect(chapters.slice(0, 2).map((c) => c.status)).toEqual(['done', 'done']);
      expect(got(chapters[0]).levels.map((l) => l.status)).toEqual(['done', 'current', 'soon', 'locked']); // the new work is open to do
      await student.get(`/learn/levels/${next.id}`).expect(200);
    });

    it('skips levels that have nothing published, so students are never stuck', async () => {
      const student = await grade10();
      const sets = chapter('Sets');
      const [t1, t2] = topicsOf(sets.id);
      await publish(got(t2).id, doc(choice));
      const chapters = ((await student.get('/learn/subjects/maths').expect(200)).body as Course).units.flatMap((u) => u.chapters);
      expect(got(chapters[0]).levels.map((l) => [l.ready, l.status])).toEqual([[false, 'soon'], [true, 'current'], [false, 'soon'], [false, 'soon']]);
      await student.get(`/learn/levels/${got(t1).id}`).expect(404);
    });

    it('leaves out retired chapters and topics', async () => {
      const student = await grade10();
      await admin.put(`/admin/curriculum/nodes/${chapter('Sets').id}`).send({ retired: true }).expect(200);
      const chapters = ((await student.get('/learn/subjects/maths').expect(200)).body as Course).units.flatMap((u) => u.chapters);
      expect(chapters.map((c) => c.title).slice(0, 2)).toEqual(['Compound Interest', 'Growth and Depreciation']);
      expect(got(chapters[0]).code).toBe('1');
    });
  });
});
