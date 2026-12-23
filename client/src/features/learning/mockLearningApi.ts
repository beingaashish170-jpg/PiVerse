import { GRADE11_MATHS, LEVELS_PER_CHAPTER } from '../../data/grade11Maths';
import type { Learner, LearningApi } from './learningApi';
import type { Activity, ChapterView, HomeData, UnitView } from './types';

/**
 * Development stand-in for GET /me/home. Progress lives in localStorage per user.
 * A brand-new student starts at Chapter 1.1. Add ?demo=progress to the URL once to load a sample
 * returning student (mock only), and ?demo=reset to start over.
 */
type Progress = {
  levelsDone: Record<string, number>;
  stars: Record<string, number>;
  bossPassed: string[];
  step: number;
  xp: number; xpToday: number; streakDays: number; minutesToday: number;
  activity: Activity[];
};
let learnerId = 'guest';
const key = () => `piverse:mock-progress:${learnerId}`;
const empty = (): Progress => ({ levelsDone: {}, stars: {}, bossPassed: [], step: 0, xp: 0, xpToday: 0, streakDays: 0, minutesToday: 0, activity: [] });
const ago = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();

function sample(): Progress {
  return {
    levelsDone: { 'algebra-1.1': 4, 'algebra-1.2': 4, 'algebra-1.3': 2 },
    stars: { 'algebra-1.1': 10, 'algebra-1.2': 9, 'algebra-1.3': 5 },
    bossPassed: ['algebra-1.1', 'algebra-1.2'],
    step: 2, xp: 640, xpToday: 60, streakDays: 5, minutesToday: 18,
    activity: [
      { id: 'a1', kind: 'level', title: '1.3 Function · Level 2', detail: '2 of 3 stars', xp: 40, at: ago(3) },
      { id: 'a2', kind: 'level', title: '1.3 Function · Level 1', detail: '3 of 3 stars', xp: 50, at: ago(26) },
      { id: 'a3', kind: 'boss', title: 'Boss test passed: 1.2 Real numbers', detail: '82%, Chapter 1.3 unlocked', xp: 120, at: ago(50) },
    ],
  };
}

function read(): Progress {
  const q = new URLSearchParams(location.search).get('demo');
  if (q === 'progress') localStorage.setItem(key(), JSON.stringify(sample()));
  if (q === 'reset') localStorage.removeItem(key());
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(key()) || '{}') }; } catch { return empty(); }
}

export function createMockLearningApi(): LearningApi {
  return {
    async getHome(learner: Learner): Promise<HomeData> {
      learnerId = learner.id;
      await new Promise((r) => setTimeout(r, 650));
      const p = read();
      // chapters open in order: a chapter opens once the previous chapter's boss test is passed.
      // Unit 7's two options both follow 6.3.
      let prevPassed = true;
      let afterCalculus = false;
      let current: ChapterView | null = null;
      const units: UnitView[] = GRADE11_MATHS.map((u) => {
        let localPrev = u.n === 7 ? afterCalculus : prevPassed;
        const chapters = u.chapters.map((c) => {
          const id = `${u.id}-${c.code}`;
          const done = p.levelsDone[id] ?? 0;
          const passed = p.bossPassed.includes(id);
          const open = localPrev;
          const status: ChapterView['status'] = passed ? 'done' : open ? 'open' : 'locked';
          const ch: ChapterView = { id, code: c.code, title: c.title, status, levels: LEVELS_PER_CHAPTER, levelsDone: done, stars: p.stars[id] ?? 0,
            boss: passed ? 'passed' : open && done >= LEVELS_PER_CHAPTER ? 'ready' : 'locked' };
          if (!current && status === 'open') { ch.status = 'current'; current = ch; }
          localPrev = passed;
          return ch;
        });
        if (u.id === 'calculus') afterCalculus = localPrev;
        if (u.n !== 7) prevPassed = localPrev;
        return { id: u.id, n: u.n, en: u.en, ne: u.ne, hours: u.hours, option: u.option, chapters };
      });
      const cur = (current ?? units[0].chapters[0]) as ChapterView;
      const level = Math.min(cur.levels, cur.levelsDone + 1);
      const all = units.filter((u) => u.id !== 'mechanics').flatMap((u) => u.chapters);
      return {
        course: { id: 'g11-maths', grade: 11, en: 'Mathematics', ne: 'गणित' },
        units,
        continue: { isNew: p.xp === 0 && !p.activity.length, chapterId: cur.id, chapterCode: cur.code, chapterTitle: cur.title, levelId: `${cur.id}-l${level}`, level, levels: cur.levels, step: p.step },
        stats: { streakDays: p.streakDays, xp: p.xp, xpToday: p.xpToday, minutesToday: p.minutesToday, goalMinutes: learner.dailyMinutes, chaptersDone: all.filter((c) => c.status === 'done').length, chaptersTotal: all.length },
        nextBoss: { chapterId: cur.id, code: cur.code, title: cur.title, status: cur.boss, levelsLeft: Math.max(0, cur.levels - cur.levelsDone) },
        activity: p.activity,
      };
    },
  };
}
