import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { join, type Ctx } from './adminHelpers.js';
import { inDays, resetSchema, setup, TEST_DATABASE_URL, verifiedStudent, type Agent } from './helpers.js';

function got<T>(x: T | undefined | null): T {
  if (x === undefined || x === null) throw new Error('missing test data');
  return x;
}
type Video = { id: string; title: string; state: string; draftAt: string; archived: boolean };
type Overview = { videos: Video[]; concepts: { state: string }; techniques: { state: string; count: number }; reviews: { id: string; block: { id: string } }[] };
type Chapter = { id: string; title: string; status: string; percent: number; description: string; preparedAt: string | null; lastSession: string | null; sessions: { session: string; ready: boolean; count: number; completedAt: string | null; after: string | null }[] };

const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const concepts = { blocks: [{ id: 'h', type: 'heading', level: 1, text: 'What a set is' }, { id: 't', type: 'table', caption: 'Signs', rows: [['Sign', 'Meaning'], ['∈', 'belongs to']] }] };
const techniques = { techniques: [{ id: 'a', title: 'Fill the middle first', when: 'Two sets overlap', blocks: [{ id: 's', type: 'steps', title: '', steps: ['Write n(A∩B)', 'Take it away'] }] }] };

describe('training centre', () => {
  let ctx: Ctx;
  let admin: Agent, editor: Agent, reviewer: Agent;
  let sets: string, interest: string, maths: string;

  beforeEach(async () => {
    ctx = await setup();
    admin = (await join(ctx, 'aashish@example.com', 'admin')).agent;
    editor = (await join(ctx, 'sita@example.com', 'editor', admin)).agent;
    reviewer = (await join(ctx, 'ram@example.com', 'reviewer', admin)).agent;
    const { rows } = await ctx.pool.query<{ id: string; title: string; subject_id: string }>("SELECT id, title, subject_id FROM curriculum_nodes WHERE kind = 'chapter'");
    const find = (t: string) => got(rows.find((r) => r.title === t));
    sets = find('Sets').id;
    maths = find('Sets').subject_id;
    interest = find('Compound Interest').id;
  });
  afterEach(() => ctx.pool.end());

  const student = async (email = 'pema10@example.com', grade = 10) => (await verifiedStudent(ctx, {
    email, profile: { guide: 'gurung', grade, ...(grade > 10 && { stream: 'science' }), subjects: ['maths'], examDate: inDays(90), examDateExact: false, goal: 'board-exam' },
  })).agent;
  const addVideo = async (title: string, over: object = {}) => {
    const o = (await editor.post(`/admin/training/${sets}/videos`).send({ title, url: YT, ...over }).expect(201)).body as Overview;
    return got(o.videos.find((v) => v.title === title));
  };
  const show = (id: string, published = true) => reviewer.post(`/admin/videos/${id}/publish`).send({ published });
  const write = async (session: 'concepts' | 'techniques', doc: object, chapter = sets) => {
    await editor.put(`/admin/training/${chapter}/${session}`).send({ doc }).expect(200);
    await reviewer.post(`/admin/training/${chapter}/${session}/publish`).send({ published: true }).expect(200);
  };
  const chapterOf = async (s: Agent) => (await s.get(`/learn/training/chapters/${sets}`).expect(200)).body as Chapter;

  it('keeps writing, publishing and settings to the roles that may do them', async () => {
    const v = await addVideo('Sets in five minutes');
    await reviewer.post(`/admin/training/${sets}/videos`).send({ title: 'No', url: YT }).expect(403);
    await reviewer.put(`/admin/videos/${v.id}`).send({ title: 'No', url: YT }).expect(403);
    await reviewer.post(`/admin/videos/${v.id}/move`).send({ direction: 'up' }).expect(403);
    await reviewer.put(`/admin/training/${sets}/concepts`).send({ doc: concepts }).expect(403);
    await editor.put(`/admin/training/${sets}/concepts`).send({ doc: concepts }).expect(200);
    await editor.post(`/admin/training/${sets}/concepts/publish`).send({ published: true }).expect(403);
    await editor.post(`/admin/videos/${v.id}/publish`).send({ published: true }).expect(403);
    await editor.post(`/admin/training/${sets}/videos/order`).expect(403);
    await show(v.id).expect(200);
    await editor.post(`/admin/videos/${v.id}/publish`).send({ published: false }).expect(403);
    await editor.post(`/admin/videos/${v.id}/archive`).send({ archived: true }).expect(403); // it would vanish for students
    for (const a of [editor, reviewer]) await a.put(`/admin/training/${sets}/settings`).send({ description: '', anyOrder: false }).expect(403);
    await admin.put(`/admin/training/${sets}/settings`).send({ description: 'Sets and counting.', anyOrder: false }).expect(200);
    const s = await student();
    for (const url of [`/admin/training/${sets}`, `/admin/training/${sets}/concepts`]) expect([401, 403]).toContain((await s.get(url)).status);
  });

  it('shows students only what was published, in the published order', async () => {
    const [a, b] = [await addVideo('First'), await addVideo('Second')];
    const s = await student();
    await s.get(`/learn/training/chapters/${sets}`).expect(404);
    await show(a.id).expect(200);
    await show(b.id).expect(200);
    const titles = async () => ((await s.get(`/learn/training/chapters/${sets}/videos`).expect(200)).body as { videos: Video[] }).videos.map((v) => v.title);
    await editor.put(`/admin/videos/${a.id}`).send({ title: 'First, rewritten', url: YT }).expect(200);
    const moved = (await editor.post(`/admin/videos/${b.id}/move`).send({ direction: 'up' }).expect(200)).body as Overview;
    expect(moved.videos.map((v) => [v.title, v.state])).toEqual([['Second', 'changed'], ['First, rewritten', 'changed']]);
    expect(await titles()).toEqual(['First', 'Second']);
    await reviewer.post(`/admin/training/${sets}/videos/order`).expect(200);
    expect(await titles()).toEqual(['Second', 'First']); // the order went out, the new title didn't
    await reviewer.post(`/admin/videos/${a.id}/publish`).send({ published: true, draftAt: a.draftAt }).expect(409); // changed since they looked
    await admin.post(`/admin/videos/${b.id}/archive`).send({ archived: true }).expect(200);
    expect(await titles()).toEqual(['First']);
  });

  it('refuses videos without a source, links it can’t play, uploads that aren’t videos, and lessons with questions in them', async () => {
    const empty = await addVideo('To film', { url: null });
    expect((await show(empty.id).expect(400)).body.message).toMatch(/no video yet/);
    await editor.post(`/admin/training/${sets}/videos`).send({ title: 'x', url: 'https://example.com/a.mp4' }).expect(400);
    await editor.post(`/admin/training/${sets}/videos`).send({ title: 'x', url: 'javascript:alert(1)' }).expect(400);
    const png = (await editor.post('/admin/media?name=a.png').set('Content-Type', 'image/png').send(Buffer.from('89504e47', 'hex')).expect(201)).body as { media: { id: string } };
    await editor.post(`/admin/training/${sets}/videos`).send({ title: 'x', mediaId: png.media.id }).expect(400);
    const q = { id: 'q', type: 'question', question: { kind: 'truefalse', prompt: 'x', correct: true } };
    expect((await editor.put(`/admin/training/${sets}/concepts`).send({ doc: { blocks: [q] } }).expect(400)).body.message).toMatch(/questions on the mountain/);
    await editor.put(`/admin/training/${sets}/concepts`).send({ doc: { blocks: [{ id: 't', type: 'table', rows: [['a', 'b'], ['c']] }] } }).expect(400);
    await editor.put(`/admin/training/${sets}/techniques`).send({ doc: { techniques: [{ id: 'a', title: 'Empty', blocks: [] }] } }).expect(200);
    expect((await reviewer.post(`/admin/training/${sets}/techniques/publish`).send({ published: true }).expect(400)).body.message).toMatch(/“Empty” is empty/);
  });

  it('counts a video as watched only for the seconds really played', async () => {
    const png = await editor.post('/admin/media?name=a.mp4').set('Content-Type', 'video/mp4').send(Buffer.from('00000018', 'hex')).expect(201);
    const v = await addVideo('Uploaded', { url: null, mediaId: (png.body as { media: { id: string } }).media.id });
    await show(v.id).expect(200);
    const s = await student();
    await s.get(`/learn/training/chapters/${sets}/videos`).expect(200);
    expect((await chapterOf(s)).sessions[0]?.completedAt).toBeNull(); // opening it is not watching it
    await s.post(`/learn/training/videos/${v.id}/complete`).expect(400); // uploads are followed, not ticked off
    const watch = async (body: object) => (await s.post(`/learn/training/videos/${v.id}/progress`).send({ duration: 100, ...body }).expect(200)).body as { watched: number; completed: boolean };
    expect(await watch({ position: 99, watched: [[95, 99]] })).toEqual({ watched: 4, completed: false }); // skipped to the end
    expect(await watch({ position: 40, watched: [[0, 40]] })).toEqual({ watched: 44, completed: false });
    expect(await watch({ position: 40, watched: [[0, 40]] })).toEqual({ watched: 44, completed: false }); // the same part again
    const list = (await s.get(`/learn/training/chapters/${sets}/videos`).expect(200)).body as { videos: { position: number; watched: number }[] };
    expect(list.videos[0]).toMatchObject({ position: 40, watched: 44 });
    expect(await watch({ position: 90, watched: [[40, 90]] })).toEqual({ watched: 94, completed: true });
    expect(await watch({ position: 3, watched: [[0, 3]] })).toMatchObject({ completed: true });
    expect(await chapterOf(s)).toMatchObject({ status: 'prepared', percent: 100 }); // videos were all this chapter had
    await s.post(`/learn/training/videos/${v.id}/progress`).send({ position: 1, watched: [[9, 2]] }).expect(400);
  });

  it('prepares a chapter once all its sessions are done, apart from the mountain, and keeps it prepared', async () => {
    const v = await addVideo('Linked');
    await show(v.id).expect(200);
    await write('concepts', concepts);
    await write('techniques', techniques);
    const s = await student();
    expect(await chapterOf(s)).toMatchObject({ status: 'new', percent: 0, lastSession: null });
    expect((await s.get(`/learn/training/chapters/${sets}/techniques`).expect(200)).body).toMatchObject({ doc: techniques, completedAt: null }); // any order by default
    expect(await chapterOf(s)).toMatchObject({ status: 'started', percent: 0, lastSession: 'techniques' });
    await s.post(`/learn/training/chapters/${sets}/techniques/complete`).expect(200);
    await s.post(`/learn/training/videos/${v.id}/complete`).expect(200);
    expect(await chapterOf(s)).toMatchObject({ status: 'started', percent: 67, preparedAt: null });
    const done = (await s.post(`/learn/training/chapters/${sets}/concepts/complete`).expect(200)).body as Chapter;
    expect(done).toMatchObject({ status: 'prepared', percent: 100 });
    await s.post(`/learn/training/chapters/${sets}/concepts/complete`).expect(200);
    expect((await chapterOf(s)).preparedAt).toBe(done.preparedAt);
    await show((await addVideo('Added later')).id).expect(200);
    expect(await chapterOf(s)).toMatchObject({ status: 'prepared' });
    expect((await s.get('/learn/xp').expect(200)).body).toEqual({ xp: 0, awards: [] });
    expect((await ctx.pool.query('SELECT 1 FROM level_progress')).rowCount).toBe(0);
    const other = await student('tashi@example.com');
    expect(await chapterOf(other)).toMatchObject({ status: 'new' }); // progress is each student's own
  });

  it('holds the order when an admin asks for it, skipping sessions with nothing in them', async () => {
    await write('concepts', concepts);
    await write('techniques', techniques);
    await admin.put(`/admin/training/${sets}/settings`).send({ description: 'Counting with circles.', anyOrder: false }).expect(200);
    const s = await student();
    const c = await chapterOf(s);
    expect(c).toMatchObject({ description: 'Counting with circles.', sessions: [{ ready: false, after: null }, { ready: true, after: null }, { ready: true, after: 'concepts' }] });
    expect((await s.get(`/learn/training/chapters/${sets}/techniques`).expect(403)).body.message).toMatch(/concepts first/);
    await s.post(`/learn/training/chapters/${sets}/techniques/complete`).expect(403);
    await s.get(`/learn/training/chapters/${sets}/videos`).expect(404);
    await s.post(`/learn/training/chapters/${sets}/concepts/complete`).expect(200);
    await s.get(`/learn/training/chapters/${sets}/techniques`).expect(200);
  });

  it('lists grades and subjects from the curriculum, and never dresses up an empty one', async () => {
    await write('concepts', concepts, interest);
    const s = await student('g11@example.com', 11);
    const centre = (await s.get('/learn/training').expect(200)).body as { grade: number; grades: { level: number; subjects: { name: string; chapters: number; mine: boolean }[] }[] };
    expect(centre.grade).toBe(11);
    expect(centre.grades.map((g) => g.level)).toEqual([10, 11, 12]);
    expect(centre.grades[0]?.subjects.filter((x) => x.chapters > 0)).toMatchObject([{ name: 'Mathematics', chapters: 1, mine: false }]);
    expect(centre.grades[1]?.subjects.every((x) => x.chapters === 0)).toBe(true);
    const subject = (await s.get(`/learn/training/subjects/${maths}`).expect(200)).body as { units: { chapters: Chapter[] }[] };
    const chapters = subject.units.flatMap((u) => u.chapters);
    expect(chapters.slice(0, 2).map((c) => [c.title, c.status])).toEqual([['Sets', 'soon'], ['Compound Interest', 'new']]);
    expect((await s.get(`/learn/training/chapters/${interest}`).expect(200)).body).toMatchObject({ mountain: null, next: null }); // not their grade's mountain
    await admin.put(`/admin/curriculum/nodes/${interest}`).send({ retired: true }).expect(200);
    await s.get(`/learn/training/chapters/${interest}`).expect(404);
    await (await ctx.agent()).get('/learn/training').expect(401);
  });
});

describe('migration 006', () => {
  it('splits lessons from questions and loses nothing', async () => {
    const pool = createPool(TEST_DATABASE_URL);
    try {
      await resetSchema(pool);
      await pool.query('CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
      for (const f of ['001_auth.sql', '002_guide_exam_photo.sql', '003_staff.sql', '004_curriculum.sql', '005_content.sql']) {
        await pool.query(await readFile(new URL(`../src/migrations/${f}`, import.meta.url), 'utf8'));
        await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
      }
      const nodes = (await pool.query<{ id: string; title: string; parent_id: string }>(`SELECT t.id, t.title, t.parent_id FROM curriculum_nodes t JOIN curriculum_nodes c ON c.id = t.parent_id
        WHERE c.title = 'Sets' AND t.kind = 'topic' ORDER BY t.position`)).rows;
      const [t1, t2, t3] = [got(nodes[0]), got(nodes[1]), got(nodes[2])];
      const chapter = t1.parent_id;
      const media = got((await pool.query<{ id: string }>("INSERT INTO media (kind, filename, mime, size_bytes, storage_key) VALUES ('video', 'a.mp4', 'video/mp4', 9, 'k') RETURNING id")).rows[0]).id;
      const q = { id: 'q1', type: 'question', question: { kind: 'truefalse', prompt: 'A set can be empty.', correct: true, marks: 1, explanation: '' } };
      const put = (node: string, draft: object[], published: object[] | null) => pool.query(
        `INSERT INTO level_content (node_id, draft, published, published_at) VALUES ($1, $2, $3::jsonb, CASE WHEN $3 IS NOT NULL THEN now() END)`,
        [node, JSON.stringify({ blocks: draft }), published && JSON.stringify({ blocks: published })]);
      const text = (id: string, t: string) => ({ id, type: 'text', text: t });
      const one = [{ id: 'v1', type: 'video', mediaId: media, caption: 'Sets, slowly' }, text('a', 'Read me'), { id: 'e', type: 'example', title: 'Two sets', text: 'n(A)=5' }, text('b', 'Use this table:'), q];
      await put(t1.id, [...one, text('new', 'Only in the draft')], one);
      await put(t2.id, [text('a', 'Second topic, same block id'), { id: 'v1', type: 'video', url: YT, caption: '' }], null); // draft only
      await put(t3.id, [text('a', 'Reading, no questions')], [text('a', 'Reading, no questions')]);
      await put(chapter, [q], [q]);
      const user = got((await pool.query<{ id: string }>("INSERT INTO users (email, password_hash, name, guide, grade, goal, xp) VALUES ('a@b.co', 'x', 'Pema', 'gurung', 10, 'keep-up', 120) RETURNING id")).rows[0]).id;
      await pool.query('INSERT INTO level_progress (user_id, node_id, percent, stars, passed) VALUES ($1, $2, 80, 2, true)', [user, t1.id]);

      expect(await migrate(pool)).toEqual(['006_training_centre.sql', '007_settings.sql']);

      const level = async (id: string) => got((await pool.query<{ draft: object; published: object | null }>('SELECT draft, published FROM level_content WHERE node_id = $1', [id])).rows[0]);
      expect(await level(t1.id)).toEqual({ draft: { blocks: [q] }, published: { blocks: [q] } });
      expect(await level(t2.id)).toEqual({ draft: { blocks: [] }, published: null });
      expect(await level(t3.id)).toEqual({ draft: { blocks: [] }, published: null });
      expect(await level(chapter)).toEqual({ draft: { blocks: [q] }, published: { blocks: [q] } });

      const c = got((await pool.query<{ session: string; draft: { blocks: { id: string; type: string; text: string }[] }; published: { blocks: { text: string }[] } }>('SELECT * FROM training_content')).rows[0]);
      expect(c.session).toBe('concepts');
      expect(c.draft.blocks.map((b) => b.text)).toEqual([t1.title, 'Read me', 'n(A)=5', 'Use this table:', 'Only in the draft', t2.title, 'Second topic, same block id', t3.title, 'Reading, no questions']);
      expect(c.published.blocks.map((b) => b.text)).toEqual([t1.title, 'Read me', 'n(A)=5', 'Use this table:', t3.title, 'Reading, no questions']);
      expect(new Set(c.draft.blocks.map((b) => b.id)).size).toBe(9);
      expect((await pool.query("SELECT 1 FROM training_content WHERE session = 'techniques'")).rowCount).toBe(0);

      const videos = (await pool.query('SELECT title, media_id, url, published FROM video_lessons ORDER BY position')).rows;
      expect(videos).toMatchObject([{ title: 'Sets, slowly', media_id: media, url: null, published: { title: 'Sets, slowly', mediaId: media } }, { title: t2.title, media_id: null, url: YT, published: null }]);

      const flagged = (await pool.query("SELECT source_block, source_node FROM training_imports WHERE review_note IS NOT NULL AND version = 'draft' ORDER BY id")).rows;
      expect(flagged).toEqual([{ source_block: 'e', source_node: t1.id }, { source_block: 'b', source_node: t1.id }]);
      expect((await pool.query('SELECT 1 FROM training_imports')).rowCount).toBe(4 + 5 + 2 + 2);

      expect((await pool.query('SELECT draft FROM level_content_archive WHERE node_id = $1', [t1.id])).rows).toEqual([{ draft: { blocks: [...one, text('new', 'Only in the draft')] } }]);
      expect((await pool.query('SELECT xp FROM users')).rows).toEqual([{ xp: 120 }]);
      expect((await pool.query('SELECT percent, stars, passed FROM level_progress')).rows).toEqual([{ percent: 80, stars: 2, passed: true }]);
    } finally {
      await pool.end();
    }
  });
});
