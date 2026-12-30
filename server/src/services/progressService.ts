import type { Pool } from 'pg';
import * as repo from '../repositories/progressRepository.js';

const before = (day: string, n: number) => new Date(Date.parse(day) - n * 86_400_000).toISOString().slice(0, 10);

/** Runs of days without a gap, from a list of days, newest first. The current run still stands if today isn't used yet. */
export function streaks(days: string[], today: string) {
  let best = 0, run = 0, now = 0;
  days.forEach((d, i) => {
    run = i > 0 && days[i - 1] === before(d, -1) ? run + 1 : 1;
    best = Math.max(best, run);
    if (run === i + 1 && (days[0] === today || days[0] === before(today, 1))) now = run;
  });
  return { now, best };
}

/** A student's own progress, for the medal shop, the office and the top bar. Reads only. */
export function createProgressService(pool: Pool) {
  return {
    async of(userId: string) {
      const [{ today, ...totals }, days, camps, last] = await Promise.all([repo.totals(pool, userId), repo.activeDays(pool, userId), repo.camps(pool, userId), repo.lastChapter(pool, userId)]);
      const since = before(today, 27);
      return { ...totals, today, streak: streaks(days.map((d) => d.day), today), days: days.filter((d) => d.day >= since), camps, last };
    },
  };
}
