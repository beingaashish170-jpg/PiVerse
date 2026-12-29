// types only, so the check script can load this file without the app
export type Climber = {
  id: string; name: string; photo: boolean; xp: number;
  /** shared by equal scores; `place` is the line in the list, so it never repeats */
  rank: number; tied: boolean; place: number;
  average: number; levels: number; subjects: number; fullMarks: number; you: boolean;
};
export type SubjectScore = { id: string; name: string; nameNe: string; appKey: string | null; average: number | null; levels: number };
export type Next =
  | { kind: 'retake'; level: { id: string; title: string; final: boolean; subject: string; appKey: string; percent: number }; target: number; rank: number }
  | { kind: 'subject'; subject: { name: string; appKey: string } }
  | { kind: 'levels'; goal: number; left: number }
  | { kind: 'first' };
/** The leaderboard as the server sends it (server/src/services/leaderboardService.ts). `entries`: the page asked for, and the lines around the student. */
export type Board = { grade: number; subject: string | null; total: number; offset: number; limit: number; /** finished levels needed to hold a peak */ peakLevels: number; entries: Climber[]; me: Climber | null; subjects: SubjectScore[]; next: Next | null };

export const PAGE = 25;

/** 88.75%, 80%: the two decimals the ranking compares, without empty zeros. */
export const percent = (n: number) => `${Number(n.toFixed(2))}%`;
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
/** Who holds the three peaks. Students short of the levels it takes are ranked after everyone who has them, so they start the trail. */
export const onPeaks = (b: Board) => b.entries.filter((e) => e.place <= 3 && e.levels >= b.peakLevels);
const plural = new Intl.PluralRules('en', { type: 'ordinal' });
export const ordinal = (n: number) => `${n.toLocaleString('en')}${{ one: 'st', two: 'nd', few: 'rd', other: 'th', zero: 'th', many: 'th' }[plural.select(n)]}`;

/**
 * The pages loaded so far as one list, with a gap wherever lines are missing. The latest page wins, so nobody shows twice
 * when the ranking moved in between. `from`: the first place listed here (the summit already shows the ones above).
 */
export function trail(pages: Board[], from: number): (Climber | { gap: number; after: number })[] {
  const byId = new Map(pages.flatMap((p) => p.entries).map((e) => [e.id, e]));
  const lines = [...new Map([...byId.values()].map((e) => [e.place, e])).values()].filter((e) => e.place >= from).sort((a, b) => a.place - b.place);
  const total = pages.at(-1)?.total ?? 0;
  const out: ReturnType<typeof trail> = [];
  let last = from - 1;
  for (const e of lines) {
    if (e.place > last + 1) out.push({ gap: e.place - last - 1, after: last });
    out.push(e);
    last = e.place;
  }
  if (total > last) out.push({ gap: total - last, after: last });
  return out;
}
