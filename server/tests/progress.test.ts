import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { streaks } from '../src/services/progressService.js';
import request from 'supertest';
import { setup, verifiedStudent } from './helpers.js';

describe('streaks', () => {
  it('counts days in a row, and keeps the longest run', () => {
    expect(streaks([], '2026-12-30')).toEqual({ now: 0, best: 0 });
    expect(streaks(['2026-12-30', '2026-12-29', '2026-12-28', '2026-12-20'], '2026-12-30')).toEqual({ now: 3, best: 3 });
    expect(streaks(['2026-12-29', '2026-12-28'], '2026-12-30')).toEqual({ now: 2, best: 2 }); // today isn't over
    expect(streaks(['2026-12-28', '2026-12-27', '2026-12-20'], '2026-12-30')).toEqual({ now: 0, best: 2 });
    expect(streaks(['2027-01-01', '2026-12-30', '2026-12-29', '2026-12-28'], '2027-01-01')).toEqual({ now: 1, best: 3 });
  });
});

describe('GET /learn/progress', () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => { ctx = await setup(); });
  afterEach(() => ctx.pool.end());

  it('needs a signed-in student', async () => { await request(ctx.app).get('/learn/progress').expect(401); });

  it('adds up the student’s own work, by the day in Nepal', async () => {
    const { agent } = await verifiedStudent(ctx, { email: 'pema@example.com' });
    const q = async (sql: string, v: unknown[] = []) => (await ctx.pool.query<{ id: string }>(sql, v)).rows[0]?.id ?? '';
    expect((await agent.get('/learn/progress').expect(200)).body).toMatchObject({ xp: 0, levels: 0, stars: 0, streak: { now: 0, best: 0 }, days: [], camps: [], last: null });

    const me = await q("UPDATE users SET xp = 70 WHERE email = 'pema@example.com' RETURNING id");
    const other = await q(`INSERT INTO users (email, password_hash, name, guide, grade, subjects, goal, email_verified_at) VALUES ('ram@example.com', 'x', 'Ram', 'gurung', 10, '{maths}', 'keep-up', now()) RETURNING id`);
    const subject = await q("SELECT s.id FROM subjects s JOIN grades g ON g.id = s.grade_id JOIN users u ON u.grade = g.level AND u.id = $1 WHERE s.app_key = u.subjects[1]", [me]);
    const node = (parent: string | null, kind: string, title: string) => q('INSERT INTO curriculum_nodes (subject_id, parent_id, kind, title, position) VALUES ($1, $2, $3, $4, 900) RETURNING id', [subject, parent, kind, title]);
    const chapter = await node(await node(null, 'unit', 'Unit'), 'chapter', 'Sets'), topic = await node(chapter, 'topic', 'Union');
    const attempt = (user: string, n: string, at: string, percent: number, possible = 10) => q('INSERT INTO assessment_attempts (user_id, node_id, started_at, submitted_at, earned, possible, percent, stars, passed) VALUES ($1, $2, $3, $3, 1, $4, $5, 3, true) RETURNING id', [user, n, at, possible, percent]);
    const today = (await ctx.pool.query<{ id: string }>("SELECT to_char(now() AT TIME ZONE 'Asia/Kathmandu', 'YYYY-MM-DD') AS id")).rows[0]?.id ?? '';
    // 00:30 in Nepal is still the day before in UTC
    await attempt(me, topic, `${today}T00:30:00+05:45`, 100);
    await attempt(me, chapter, `${today}T00:40:00+05:45`, 100, 0); // nothing to mark: not full marks
    await attempt(other, topic, `${today}T00:30:00+05:45`, 100);
    for (const n of [topic, chapter]) await ctx.pool.query('INSERT INTO level_progress (user_id, node_id, percent, stars, passed) VALUES ($1, $2, 100, 3, true)', [me, n]);

    const body = (await agent.get('/learn/progress').expect(200)).body as { camps: { title: string }[] };
    expect(body).toMatchObject({ xp: 70, levels: 2, stars: 6, fullMarks: 1, today, streak: { now: 1, best: 1 }, days: [{ day: today, levels: 2, rooms: 0, videos: 0 }], last: { id: chapter, title: 'Sets', where: 'mountain' } });
    expect(body.camps.map((c) => c.title)).toEqual(['Sets']);
  });
});
