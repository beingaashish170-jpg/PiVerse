import type { Pool } from 'pg';
import { tx } from '../database/pool.js';
import { openSubjects, studentOf } from '../repositories/contentRepository.js';
import * as board from '../repositories/leaderboardRepository.js';
import type { MyLevelRow, StandingRow, SubjectScoreRow } from '../repositories/leaderboardRepository.js';
import { AppError, unauthorized } from '../utils/errors.js';

type Score = { average: number; levels: number };

/** What would move this student up, or the next thing worth reaching. Always from their real results. */
export type Next =
  | { kind: 'retake'; level: { id: string; title: string; final: boolean; subject: string; appKey: string; percent: number }; target: number; rank: number }
  | { kind: 'subject'; subject: { name: string; appKey: string } }
  | { kind: 'levels'; goal: number; left: number }
  | { kind: 'first' };

const MILESTONES = [10, 25, 50, 100, 200];

/**
 * The mark on their weakest level that is still open which would lift them to `better`'s rank, or null when no single
 * level can. Rounds the way the ranking does, so the promise holds.
 */
export function retakeFor(levels: MyLevelRow[], better: Score): { level: MyLevelRow; target: number } | null {
  const level = levels.find((l) => l.open && l.percent < 100); // weakest first, so the most room
  if (!level) return null;
  const sum = levels.reduce((a, l) => a + l.percent, 0);
  for (let target = level.percent + 1; target <= 100; target++) {
    const average = Math.round(((sum - level.percent + target) * 100) / levels.length) / 100;
    if (average > better.average || (average === better.average && levels.length >= better.levels)) return { level, target };
  }
  return null;
}

const entry = (r: StandingRow, userId: string) => ({
  id: r.id, name: r.name, photo: r.photo, xp: r.xp, rank: r.rank, tied: r.tied, place: r.place,
  average: r.average, levels: r.levels, subjects: r.subjects, fullMarks: r.full_marks, you: r.id === userId,
});

export function createLeaderboardService({ pool }: { pool: Pool }) {
  async function nextFor(grade: number, userId: string, better: StandingRow | undefined, subjects: SubjectScoreRow[]): Promise<Next> {
    const levels = await board.myLevels(pool, grade, userId);
    if (!levels.length) return { kind: 'first' };
    if (levels.length < board.PEAK_LEVELS) return { kind: 'levels', goal: board.PEAK_LEVELS, left: board.PEAK_LEVELS - levels.length };
    const retake = better && retakeFor(levels, better);
    if (retake) {
      const { id, title, final, subject, appKey, percent } = retake.level;
      return { kind: 'retake', level: { id, title, final, subject, appKey: appKey ?? '', percent }, target: retake.target, rank: better.rank };
    }
    const untried = subjects.filter((s) => !s.levels && s.appKey);
    const open = await openSubjects(pool, grade, untried.map((s) => s.appKey ?? ''));
    const subject = untried.find((s) => open.includes(s.appKey ?? ''));
    if (subject) return { kind: 'subject', subject: { name: subject.name, appKey: subject.appKey ?? '' } };
    const goal = MILESTONES.find((m) => m > levels.length) ?? (Math.floor(levels.length / 100) + 1) * 100;
    return { kind: 'levels', goal, left: goal - levels.length };
  }

  return {
    /** The student's own grade, always: the ranking overall, or in one of the grade's subjects. */
    async standings(userId: string, q: { subject?: string | undefined; offset: number; limit: number }) {
      const me = await studentOf(pool, userId);
      if (!me) throw unauthorized();
      const [{ total, rows }, subjects] = await Promise.all([
        tx(pool, (c) => board.standings(c, { grade: me.grade, userId, subjectId: q.subject ?? null, offset: q.offset, limit: q.limit })),
        board.subjectScores(pool, me.grade, userId),
      ]);
      if (q.subject && !subjects.some((s) => s.id === q.subject)) throw new AppError(404, 'not_found', 'That subject isn’t one of yours.');
      const mine = rows.find((r) => r.id === userId);
      const better = mine && rows.find((r) => r.place === mine.rank - 1);
      const near = (r: StandingRow) => !!mine && Math.abs(r.place - mine.place) <= 2;
      return {
        grade: me.grade, subject: q.subject ?? null, total, offset: q.offset, limit: q.limit, peakLevels: board.PEAK_LEVELS,
        // the line fetched only to work out what is next stays out of the list
        entries: rows.filter((r) => (r.place > q.offset && r.place <= q.offset + q.limit) || near(r)).map((r) => entry(r, userId)),
        me: mine ? entry(mine, userId) : null,
        subjects,
        next: q.subject || q.offset ? null : await nextFor(me.grade, userId, better, subjects),
      };
    },

    async photo(userId: string, id: string): Promise<Buffer> {
      const me = await studentOf(pool, userId);
      const photo = me && (await board.photoInGrade(pool, id, me.grade, userId));
      if (!photo) throw new AppError(404, 'not_found', 'Not found.');
      return photo;
    },
  };
}

export type LeaderboardService = ReturnType<typeof createLeaderboardService>;
