/** Shapes the Home page reads. They mirror the JSON a backend should return from GET /me/home. */
export type ChapterStatus = 'locked' | 'open' | 'current' | 'done';
export type BossStatus = 'locked' | 'ready' | 'passed';

export type ChapterView = {
  id: string;
  code: string;          // "1.2"
  title: string;         // "Real numbers"
  status: ChapterStatus;
  levels: number;
  levelsDone: number;
  stars: number;         // stars earned across the chapter's levels (max levels × 3)
  boss: BossStatus;
};
export type UnitView = { id: string; n: number; en: string; ne: string; hours: number; option?: string; chapters: ChapterView[] };

export type ContinuePoint = {
  isNew: boolean;        // true until the first level is finished
  chapterId: string; chapterCode: string; chapterTitle: string;
  levelId: string; level: number; levels: number;
  step: number;          // 0..4: Theory, Video, Worked example, Practice, References
};

export type Stats = {
  streakDays: number; xp: number; xpToday: number;
  minutesToday: number; goalMinutes: number;
  chaptersDone: number; chaptersTotal: number;
};

export type Activity = { id: string; kind: 'level' | 'boss' | 'joined'; title: string; detail: string; xp?: number; at: string };

export type NextBoss = { chapterId: string; code: string; title: string; status: BossStatus; levelsLeft: number } | null;

export type HomeData = {
  course: { id: string; grade: number; en: string; ne: string };
  units: UnitView[];
  continue: ContinuePoint;
  stats: Stats;
  nextBoss: NextBoss;
  activity: Activity[];
};
