import { authApi } from '../auth';

/**
 * Levels as the server sends them (server/src/validators/contentSchemas.ts). A level is a list of blocks in reading
 * order; teachers can use any number of headings. Students get questions without answers; the admin preview gets the
 * full draft, answers included, so it can show the feedback a student would see.
 */
export type QuestionKind = 'choice' | 'multi' | 'truefalse' | 'short' | 'written';
export type PublicQuestion = { kind: QuestionKind; prompt: string; marks: number; options?: string[] };
export type FullQuestion = PublicQuestion & { correct?: number[] | boolean; accepted?: string[]; model?: string; explanation?: string };

export type Block =
  | { id: string; type: 'heading'; level: 1 | 2 | 3; text: string }
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'note'; tone: 'tip' | 'remember' | 'warning'; text: string }
  | { id: string; type: 'example'; title: string; text: string }
  | { id: string; type: 'formula'; text: string; caption: string }
  | { id: string; type: 'image'; mediaId?: string; url?: string; alt: string; caption: string }
  | { id: string; type: 'video'; mediaId?: string; url?: string; caption: string }
  | { id: string; type: 'file'; mediaId?: string; label: string }
  | { id: string; type: 'question'; question: FullQuestion };

export type LevelDoc = { blocks: Block[] };
export type Answer = number | number[] | boolean | string;
/** A marked answer. A failed final level gives only `correct`, so its answers can't be copied into the retry. */
export type Checked = { correct: boolean | null; answer?: string; explanation?: string; correctOptions?: number[] };

export type LevelStatus = 'done' | 'current' | 'locked' | 'soon';
export type CourseLevel = { id: string; code: string; title: string; final: boolean; ready: boolean; status: LevelStatus; stars: number };
export type CourseChapter = { id: string; code: string; title: string; titleNe: string; status: LevelStatus; levels: CourseLevel[] };
export type Course = { subject: { id: string; name: string; nameNe: string } | null; units: { id: string; title: string; titleNe: string; chapters: CourseChapter[] }[] };

export type LevelView = {
  id: string; code: string; title: string; final: boolean; passMark: number | null;
  chapter: { id: string; code: string; title: string };
  subject: { name: string; appKey: string };
  doc: LevelDoc;
  next: { id: string; code: string; title: string } | null;
  progress: { percent: number; stars: number; passed: boolean } | null;
};
export type Completed = { percent: number; earned: number; possible: number; passed: boolean; stars: number; results: Record<string, Checked> };

export const learn = {
  openSubjects: () => authApi.call<{ open: string[] }>('/learn/subjects'),
  course: (subject: string) => authApi.call<Course>(`/learn/subjects/${encodeURIComponent(subject)}`),
  level: (id: string) => authApi.call<LevelView>(`/learn/levels/${encodeURIComponent(id)}`),
  check: (id: string, questionId: string, answer: Answer) => authApi.call<Checked>(`/learn/levels/${encodeURIComponent(id)}/check`, { questionId, answer }),
  complete: (id: string, answers: Record<string, Answer>) => authApi.call<Completed>(`/learn/levels/${encodeURIComponent(id)}/complete`, { answers }),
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
