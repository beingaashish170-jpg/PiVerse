import { authApi } from '../auth';
import { PAGE, type Board } from './leaderboard';
import type { Difficulty } from './levelWords';

/**
 * The mountain's levels and the Training Centre's lessons, as the server sends them
 * (server/src/validators/contentSchemas.ts). Students get questions without answers; the admin preview gets the full
 * draft, answers included, so it can show the feedback a student would see.
 */
export type QuestionKind = 'choice' | 'multi' | 'truefalse' | 'short' | 'written';
export type PublicQuestion = { kind: QuestionKind; prompt: string; marks: number; options?: string[] };
export type FullQuestion = PublicQuestion & { correct?: number[] | boolean; accepted?: string[]; model?: string; explanation?: string };

export type Tone = 'tip' | 'remember' | 'warning' | 'mistake' | 'shortcut' | 'exam';
/** A block of a lesson: Concepts and Techniques only. */
export type Block =
  | { id: string; type: 'heading'; level: 1 | 2 | 3; text: string }
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'note'; tone: Tone; text: string }
  | { id: string; type: 'definition'; term: string; text: string }
  | { id: string; type: 'example'; title: string; text: string }
  | { id: string; type: 'steps'; title: string; steps: string[] }
  | { id: string; type: 'formula'; text: string; caption: string }
  | { id: string; type: 'table'; caption: string; rows: string[][] }
  | { id: string; type: 'image'; mediaId?: string; url?: string; alt: string; caption: string }
  | { id: string; type: 'file'; mediaId?: string; label: string };
export type QuestionBlock = { id: string; type: 'question'; question: FullQuestion };

/** A level on the mountain holds questions and nothing else. */
export type LevelDoc = { blocks: QuestionBlock[] };
export type Answer = number | number[] | boolean | string;
/** A marked answer. A failed final level gives only `correct`, so its answers can't be copied into the retry. */
export type Checked = { correct: boolean | null; answer?: string; explanation?: string; correctOptions?: number[] };

export type LevelStatus = 'done' | 'current' | 'locked' | 'soon';
/** What a level asks for and what it gives. passPercent 0: any score finishes it. */
export type Assessment = { difficulty: Difficulty; passPercent: number; xp: number; questions: number; marks: number };
export type CourseLevel = { id: string; code: string; title: string; final: boolean; ready: boolean; status: LevelStatus; stars: number; best: number | null; assessment?: Assessment };
export type CourseChapter = { id: string; code: string; title: string; titleNe: string; status: LevelStatus; levels: CourseLevel[] };
export type Course = { xp: number; subject: { id: string; name: string; nameNe: string } | null; units: { id: string; title: string; titleNe: string; chapters: CourseChapter[] }[] };

export type Attempt = Record<string, { answer: Answer; checked?: Checked }>;
export type LevelView = Assessment & {
  id: string; code: string; title: string; final: boolean;
  chapter: { id: string; code: string; title: string };
  subject: { name: string; appKey: string };
  doc: LevelDoc;
  next: { id: string; code: string; title: string } | null;
  progress: { percent: number; stars: number; passed: boolean } | null;
  /** The attempt left open last time, by question. */
  attempt: Attempt;
};
export type Completed = { percent: number; earned: number; possible: number; passed: boolean; stars: number; results: Record<string, Checked>; xpAwarded: number };

export const learn = {
  openSubjects: () => authApi.call<{ open: string[] }>('/learn/subjects'),
  course: (subject: string) => authApi.call<Course>(`/learn/subjects/${encodeURIComponent(subject)}`),
  level: (id: string) => authApi.call<LevelView>(`/learn/levels/${encodeURIComponent(id)}`),
  check: (id: string, questionId: string, answer: Answer) => authApi.call<Checked>(`/learn/levels/${encodeURIComponent(id)}/check`, { questionId, answer }),
  /** Keeps an answer of a final level, so leaving loses nothing. Nothing is marked yet. */
  save: (id: string, questionId: string, answer: Answer) => authApi.call<void>(`/learn/levels/${encodeURIComponent(id)}/answers`, { questionId, answer }),
  complete: (id: string, answers: Record<string, Answer>) => authApi.call<Completed>(`/learn/levels/${encodeURIComponent(id)}/complete`, { answers }),
  xp: () => authApi.call<{ xp: number }>('/learn/xp'),
};

const normalise = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.。]$/, '');
const asNumber = (s: string) => (/^[-+]?\d*\.?\d+$/.test(s) ? Number(s) : null);

/** The server's marking (server/src/services/grading.ts), for the admin preview, which has the answers. */
export function checkLocally(q: FullQuestion, a: Answer): Checked {
  const opts = q.options ?? [];
  const correctIdx = Array.isArray(q.correct) ? q.correct : [];
  let ok: boolean | null;
  if (q.kind === 'written') ok = null;
  else if (q.kind === 'truefalse') ok = a === q.correct;
  else if (q.kind === 'short') {
    const given = typeof a === 'string' ? normalise(a) : '';
    ok = given !== '' && (q.accepted ?? []).some((acc) => {
      const [n, m] = [asNumber(given), asNumber(normalise(acc))];
      return n !== null && m !== null ? Math.abs(n - m) < 1e-9 : given === normalise(acc);
    });
  } else {
    const picked = typeof a === 'number' ? [a] : Array.isArray(a) ? a : [];
    ok = picked.length === correctIdx.length && correctIdx.every((i) => picked.includes(i));
  }
  const answer = q.kind === 'truefalse' ? (q.correct ? 'True' : 'False') : q.kind === 'short' ? q.accepted?.[0] ?? '' : q.kind === 'written' ? q.model ?? '' : correctIdx.map((i) => opts[i]).join(', ');
  return { correct: ok, answer, explanation: q.explanation ?? '', ...(q.kind === 'choice' || q.kind === 'multi' ? { correctOptions: correctIdx } : {}) };
}

/** The leaderboard of the student's own grade; the server knows which. `subject`: one subject's id, or null for all of them. */
export const board = {
  standings: ({ subject, offset = 0 }: { subject: string | null; offset?: number }) =>
    authApi.call<Board>(`/learn/leaderboard?${new URLSearchParams({ offset: String(offset), limit: String(PAGE), ...(subject && { subject }) })}`),
};
