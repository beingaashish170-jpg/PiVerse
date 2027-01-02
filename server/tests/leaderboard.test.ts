import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { retakeFor } from '../src/services/leaderboardService.js';
import { inDays, setup, verifiedStudent, type Agent } from './helpers.js';

type Entry = { id: string; name: string; rank: number; tied: boolean; place: number; average: number; levels: number; subjects: number; fullMarks: number; xp: number; you: boolean; photo: boolean };
type Board = { grade: number; total: number; entries: Entry[]; me: Entry | null; subjects: { id: string; appKey: string; average: number | null; levels: number }[]; next: { kind: string; target?: number; rank?: number; level?: { id: string } } | null };

describe('leaderboard', () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  let me: Agent;
  let myId: string;
  /** levels of Grade 10, by subject */
  const levels: Record<string, string[]> = {};
  const subjectIds: Record<string, string> = {};

  const profile = (grade = 10) => ({ guide: 'gurung', grade, ...(grade > 10 && { stream: 'science' }), subjects: ['maths', 'science', 'english'], examDate: inDays(90), examDateExact: false, goal: 'keep-up' });
  const idOf = async (email: string) => (await ctx.pool.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [email])).rows[0]?.id ?? '';
  /** A classmate, straight into the database. */
  const add = async (name: string, grade = 10) => (await ctx.pool.query<{ id: string }>(`
    INSERT INTO users (email, password_hash, name, guide, grade, stream, subjects, goal, email_verified_at)
    VALUES ($1, 'x', $2, 'gurung', $3, $4, '{maths,science}', 'keep-up', now()) RETURNING id`, [`${name.toLowerCase().replace(/\W/g, '')}@example.com`, name, grade, grade > 10 ? 'science' : null])).rows[0]?.id ?? '';
  /** Submits an attempt and keeps the best result, as finishing a level does. */
  const finish = async (user: string, node: string | undefined, percent: number, possible = 100) => {
    await ctx.pool.query('INSERT INTO assessment_attempts (user_id, node_id, submitted_at, earned, possible, percent, stars, passed) VALUES ($1, $2, now(), 0, $4, $3, 1, true)', [user, node, percent, possible]);
    await ctx.pool.query(`INSERT INTO level_progress (user_id, node_id, percent, stars, passed) VALUES ($1, $2, $3, 1, true)
      ON CONFLICT (user_id, node_id) DO UPDATE SET percent = GREATEST(level_progress.percent, EXCLUDED.percent)`, [user, node, percent]);
  };
  const get = async (query = '', agent = me) => (await agent.get(`/learn/leaderboard${query}`).expect(200)).body as Board;

  beforeEach(async () => {
    ctx = await setup();
    me = (await verifiedStudent(ctx, { email: 'pema@example.com', profile: profile() })).agent;
    myId = await idOf('pema@example.com');
    // two subjects of Grade 10 get enough levels to score in
    const { rows } = await ctx.pool.query<{ id: string; key: string }>("SELECT s.id, s.app_key AS key FROM subjects s JOIN grades g ON g.id = s.grade_id WHERE g.level = 10 AND s.app_key IN ('maths', 'science', 'english')");
    for (const s of rows) {
      subjectIds[s.key] = s.id;
      const add1 = async (parent: string | null, kind: string, title: string, position: number) => (await ctx.pool.query<{ id: string }>('INSERT INTO curriculum_nodes (subject_id, parent_id, kind, title, position) VALUES ($1, $2, $3, $4, $5) RETURNING id', [s.id, parent, kind, title, position])).rows[0]?.id ?? '';
      const chapter = await add1(await add1(null, 'unit', 'Test unit', 900), 'chapter', 'Test chapter', 1);
      levels[s.key] = [chapter, ...await Promise.all([1, 2, 3, 4].map((i) => add1(chapter, 'topic', `Test ${s.key} ${i}`, i)))];
    }
  });
  afterEach(() => ctx.pool.end());

  it('averages the best mark of each level across subjects, whatever the XP', async () => {
    const [m = [], s = []] = [levels.maths, levels.science];
    for (const [i, p] of [90, 85, 95].entries()) await finish(myId, m[i], p);
    for (const [i, p] of [80, 90, 95, 85, 90].entries()) await finish(myId, s[i], p);
    await finish(myId, m[0], 20); // a weaker retry changes nothing, and is no extra level
    await ctx.pool.query('INSERT INTO assessment_attempts (user_id, node_id) VALUES ($1, $2)', [myId, m[4]]); // begun, not handed in
    const rich = await add('Rich Rai');
    await finish(rich, m[0], 50);
    await ctx.pool.query('UPDATE users SET xp = 9999 WHERE id = $1', [rich]);

    const b = await get();
    expect(b).toMatchObject({ grade: 10, total: 2, me: { average: 88.75, levels: 8, subjects: 2, rank: 1, you: true, tied: false } });
    expect(b.entries.map((e) => [e.name, e.rank, e.xp])).toEqual([['Pema Sherpa', 1, 0], ['Rich Rai', 2, 9999]]);
    expect(b.subjects.find((x) => x.appKey === 'maths')).toMatchObject({ average: 90, levels: 3 });
    expect(b.subjects.find((x) => x.appKey === 'english')).toMatchObject({ average: null, levels: 0 });
  });

  it('breaks equal averages by levels finished, and shares the rank when both are equal', async () => {
    const [a, b, c, d] = [await add('Asha'), await add('Bikash'), await add('Chandra'), await add('Dolma')];
    const m = levels.maths ?? [];
    await finish(a, m[0], 80);
    for (const n of m.slice(0, 2)) await finish(b, n, 80);
    await finish(c, m[1], 80);
    await finish(d, m[1], 70);
    const { entries } = await get();
    expect(entries.map((e) => [e.name, e.rank, e.tied, e.place])).toEqual([['Bikash', 1, false, 1], ['Asha', 2, true, 2], ['Chandra', 2, true, 3], ['Dolma', 4, false, 4]]);
  });

  it('counts only levels where something was marked, and keeps results from before attempts were saved', async () => {
    const [written, reading, old, retried, hidden] = levels.maths ?? [];
    await finish(myId, written, 100, 0); // only written answers: the grader says 100%, but nothing was marked
    const progress = (node: string | undefined, p: number) => ctx.pool.query('INSERT INTO level_progress (user_id, node_id, percent, stars, passed) VALUES ($1, $2, $3, 1, true)', [myId, node, p]);
    const archive = (node: string | undefined, blocks: object[], live = true) => ctx.pool.query('INSERT INTO level_content_archive (node_id, draft, draft_at, published) VALUES ($1, $2, now(), $3)', [node, JSON.stringify({ blocks }), live ? JSON.stringify({ blocks }) : null]);
    await progress(reading, 100); await archive(reading, [{ type: 'text', text: 'Read this.' }, { type: 'question', question: { kind: 'written' } }]);
    await progress(old, 60); await archive(old, [{ type: 'question', question: { kind: 'truefalse' } }]);
    await progress(retried, 100); await archive(retried, [{ type: 'text', text: 'Read this.' }]);
    await finish(myId, retried, 40); // it has questions now: the 100% for reading must not hide the 40%
    await progress(hidden, 100); await archive(hidden, [{ type: 'question', question: { kind: 'short' } }], false); // taken offline before then: the 100% was still earned
    await ctx.pool.query('UPDATE curriculum_nodes SET retired_at = now() WHERE id = $1', [old]); // retired since, still earned
    expect((await get()).me).toMatchObject({ average: 66.67, levels: 3 });
  });

  it('puts students with five finished levels before those still short of it', async () => {
    const [m = [], s = []] = [levels.maths, levels.science];
    const steady = await add('Steady');
    for (const n of m) await finish(steady, n, 60);
    for (const n of m.slice(0, 4)) await finish(myId, n, 100);
    const b = await get();
    expect(b.entries.map((e) => [e.name, e.rank])).toEqual([['Steady', 1], ['Pema Sherpa', 2]]);
    expect(b).toMatchObject({ peakLevels: 5, next: { kind: 'levels', goal: 5, left: 1 } });
    expect((await get(`?subject=${subjectIds.maths}`)).me).toMatchObject({ rank: 1 }); // one subject has no peaks, so no minimum
    await finish(myId, s[0], 100); // the fifth, in any subject
    expect((await get()).me).toMatchObject({ rank: 1, levels: 5 });
  });

  it('keeps each grade apart, whatever the request asks for', async () => {
    const other = await add('Eleven', 11);
    await finish(other, levels.maths?.[0], 100); // even with a mark in a Grade 10 level
    expect(await get()).toMatchObject({ grade: 10, total: 0, entries: [], me: null, next: { kind: 'first' } });
    await me.get('/learn/leaderboard?grade=11').expect(400);
    await me.get('/learn/leaderboard?limit=5000').expect(400);
    await (await ctx.agent()).get('/learn/leaderboard').expect(401);
  });

  it('pages through the grade and always brings the student’s own stretch', async () => {
    const m = levels.maths ?? [];
    for (let i = 0; i < 20; i++) await finish(await add(`Student ${String(i).padStart(2, '0')}`), m[0], 99 - i);
    await finish(myId, m[0], 82); // equal with Student 17: rank 18, and P comes before S
    const first = await get('?limit=5');
    expect(first.total).toBe(21);
    expect(first.entries.map((e) => e.place)).toEqual([1, 2, 3, 4, 5, 16, 17, 18, 19, 20]);
    expect(first.me).toMatchObject({ rank: 18, tied: true });
    expect((await get('?limit=5&offset=5')).entries.map((e) => e.place)).toEqual([6, 7, 8, 9, 10, 16, 17, 18, 19, 20]);
    expect(await get('?offset=500')).toMatchObject({ total: 21 });
  });

  it('ranks one subject on its own, only from the student’s subjects', async () => {
    const strong = await add('Strong');
    await finish(strong, levels.maths?.[0], 100);
    await finish(strong, levels.science?.[0], 10);
    await finish(myId, levels.science?.[0], 70);
    const b = await get(`?subject=${subjectIds.science}`);
    expect(b.entries.map((e) => [e.name, e.average, e.levels])).toEqual([['Pema Sherpa', 70, 1], ['Strong', 10, 1]]);
    await me.get('/learn/leaderboard?subject=00000000-0000-4000-8000-000000000000').expect(404);
  });

  it('says what would really move them up, and keeps the promise', async () => {
    const m = levels.maths ?? [];
    const rival = await add('Rival');
    for (const n of m) await finish(rival, n, 80);
    for (const [i, p] of [80, 60, 90, 80, 80].entries()) await finish(myId, m[i], p);
    await ctx.pool.query(`INSERT INTO level_content (node_id, draft, published) VALUES ($1, '{"blocks":[]}', '{"blocks":[]}')`, [m[1]]);
    const { next } = await get();
    expect(next).toMatchObject({ kind: 'retake', target: 70, rank: 1, level: { id: m[1] } });
    await finish(myId, m[1], 70);
    expect((await get()).me).toMatchObject({ rank: 1, average: 80 });
    const level = (percent: number, open = true) => ({ id: 'x', title: 'x', final: false, percent, subject: 'Maths', appKey: 'maths', open });
    expect(retakeFor([level(10), level(20)], { average: 90, levels: 1 })).toBeNull(); // no single level is enough
    expect(retakeFor([level(10, false), level(80)], { average: 46, levels: 9 })).toMatchObject({ target: 83 }); // a closed level is never suggested; equal is not enough with fewer levels
  });

  it('leaves out a student who chose so, for everyone but themself', async () => {
    const friend = await add('Sita');
    await finish(friend, levels.maths?.[0], 90); await finish(myId, levels.maths?.[0], 50);
    await ctx.pool.query('UPDATE users SET photo = $1', [Buffer.from([0xff, 0xd8, 0xff, 0, 0xff, 0xd9])]);
    await ctx.pool.query(`UPDATE users SET settings = '{"board": false}' WHERE id = $1`, [friend]);
    expect((await get()).entries.map((e) => e.id)).toEqual([myId]);
    await me.get(`/learn/leaderboard/photos/${friend}`).expect(404);
    await ctx.pool.query(`UPDATE users SET settings = '{"board": false}' WHERE id = $1`, [myId]);
    expect((await get()).me?.id).toBe(myId);
    await me.get(`/learn/leaderboard/photos/${myId}`).expect(200);
  });

  it('shows nothing private, and photos only within the grade', async () => {
    const friend = await add('Friend'), outsider = await add('Outsider', 11);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 0xff, 0xd9]);
    await ctx.pool.query('UPDATE users SET photo = $1', [jpeg]);
    await me.get(`/learn/leaderboard/photos/${friend}`).expect(404); // not on the board yet
    await finish(friend, levels.maths?.[0], 80);
    await finish(outsider, levels.maths?.[0], 80);
    const res = await me.get(`/learn/leaderboard/photos/${friend}`).expect(200).expect('Content-Type', /jpeg/);
    expect(res.body).toEqual(jpeg);
    await me.get(`/learn/leaderboard/photos/${outsider}`).expect(404);
    await (await ctx.agent()).get(`/learn/leaderboard/photos/${friend}`).expect(401);
    const b = await get();
    expect(Object.keys(b.entries[0] ?? {}).sort()).toEqual(['average', 'fullMarks', 'id', 'levels', 'name', 'photo', 'place', 'rank', 'subjects', 'tied', 'xp', 'you']);
    expect(JSON.stringify(b)).not.toContain('@example.com');
  });
});
