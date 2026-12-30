import { authApi, useAuth } from '../auth';
import type { SubjectId } from '../../data/curriculum';
import { useLoad } from './useLoad';

/** The student's own progress, added up by the server (GET /learn/progress). Days are days in Nepal. */
export type Progress = {
  xp: number; levels: number; stars: number; prepared: number; fullMarks: number; today: string;
  streak: { now: number; best: number };
  /** the active days of the last four weeks, newest first */
  days: { day: string; levels: number; rooms: number; videos: number }[];
  camps: { id: string; title: string; subject: string; appKey: SubjectId | null; at: string }[];
  last: { id: string; title: string; subject: string; appKey: SubjectId | null; where: 'mountain' | 'training' } | null;
};

let seen: { id: string; data: Progress } | null = null; // what the last page showed, so the numbers don't blink while the next page asks again

export function useProgress(on = true) {
  const { user } = useAuth();
  const id = on ? user?.id : undefined;
  const load = useLoad(id, async () => { const data = await authApi.call<Progress>('/learn/progress'); if (id) seen = { id, data }; return data; }, 'Your progress didn’t load. Please try again.');
  return { ...load, data: load.data ?? (seen && seen.id === id ? seen.data : undefined) };
}

/** Where "carry on" leads: the chapter the student was in last. */
export const lastPlace = (p: Progress | undefined) => {
  const l = p?.last;
  if (!l) return null;
  if (l.where === 'training') return { title: l.title, to: `/piverse/training/chapters/${l.id}` };
  return l.appKey ? { title: l.title, to: `/piverse/climb/${l.appKey}/camp/${l.id}` } : null;
};

/** The six medals of the medal shop, each earned by real work. The order is the order they hang in the shop (world/peaks.ts draws them). */
export const MEDALS: { t: string; ne: string; d: string; got: (p: Progress) => number; of: number }[] = [
  { t: 'First ride', ne: 'पहिलो यात्रा', d: 'Earn your first XP', got: (p) => Math.min(1, p.xp), of: 1 },
  { t: 'First camp', ne: 'पहिलो शिविर', d: 'Pass a camp’s final level', got: (p) => p.camps.length, of: 1 },
  { t: 'Full marks', ne: 'पूर्णाङ्क', d: 'Score 100% on a level', got: (p) => p.fullMarks, of: 1 },
  { t: 'Three in a row', ne: 'तीन दिन', d: 'Learn three days running', got: (p) => p.streak.best, of: 3 },
  { t: 'Week strong', ne: 'एक हप्ता', d: 'Learn seven days running', got: (p) => p.streak.best, of: 7 },
  { t: 'Ten levels up', ne: 'दश तह', d: 'Pass ten levels', got: (p) => p.levels, of: 10 },
];
