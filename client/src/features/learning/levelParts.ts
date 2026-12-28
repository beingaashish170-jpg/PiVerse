import type { Answer, Block, Checked, Completed, FullQuestion } from './content.ts';

/** Minutes to read the written part, at 180 words a minute (school readers, often in a second language). */
export function readingMinutes(blocks: Block[]) {
  const text = (b: Block) => ('text' in b ? b.text : b.type === 'steps' ? b.steps.join(' ') : b.type === 'table' ? b.rows.flat().join(' ') : '');
  const words = blocks.reduce((n, b) => n + text(b).split(/\s+/).filter(Boolean).length, 0);
  return Math.max(1, Math.round(words / 180));
}

/** A worked example's text in parts: what is given, the numbered steps, and what follows them. */
export function exampleSteps(text: string) {
  const lines = text.split('\n');
  const first = lines.findIndex((l) => /^\s*\d+[.)]\s+/.test(l));
  if (first < 0) return { intro: text, steps: [] as string[], outro: '' };
  let last = first;
  while (last + 1 < lines.length && /^\s*\d+[.)]\s+/.test(lines[last + 1] ?? '')) last++;
  return {
    intro: lines.slice(0, first).join('\n').trim(),
    steps: lines.slice(first, last + 1).map((l) => l.replace(/^\s*\d+[.)]\s+/, '')),
    outro: lines.slice(last + 1).join('\n').trim(),
  };
}

/** Has the student given an answer? An empty text box or no ticked option counts as no answer. */
export const answered = (a: Answer | undefined) => a !== undefined && a !== '' && !(Array.isArray(a) && a.length === 0);

/** The server's end-of-level marking (server/src/services/contentService.ts `complete`), for the admin preview. */
export function completeLocally(questions: { id: string; question: FullQuestion }[], answers: Record<string, Answer>, passMark: number,
  check: (q: FullQuestion, a: Answer) => Checked): Completed {
  let earned = 0, possible = 0;
  const marked = questions.map(({ id, question }) => {
    const r = check(question, answers[id] ?? '');
    if (r.correct !== null) { possible += question.marks; if (r.correct) earned += question.marks; }
    return [id, r] as const;
  });
  const percent = possible ? Math.round((earned / possible) * 100) : 100;
  const passed = percent >= passMark;
  const stars = !passed ? 0 : percent >= 90 ? 3 : percent >= 60 ? 2 : 1;
  // a failed level shows only which answers were wrong, as on the server
  const results = Object.fromEntries(marked.map(([id, r]) => [id, passed ? r : { correct: r.correct }]));
  return { percent, earned, possible, passed, stars, results, xpAwarded: 0 };
}

/** A YouTube link's video id, for the privacy-friendly embed. */
export function youtubeId(url: string) {
  const m = /(?:youtu\.be\/|v=|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{6,15})/.exec(url);
  return m?.[1] ?? null;
}

/** Where a level or camp stands on the mountain (components/learning/World.tsx). */
export type Place = 'stupa' | 'pagoda' | 'chautari' | 'summit' | 'camp';

const ROTATION: Place[] = ['stupa', 'pagoda', 'chautari'];

/** A level's landmark, from its place in the camp: 1.1 a stupa, 1.2 a pagoda, 1.3 a chautari, then round again. */
export function placeFor(code: string, final: boolean): Place {
  if (final) return 'summit';
  const n = Number(code.split('.').pop());
  return ROTATION[Number.isFinite(n) && n > 0 ? (n - 1) % ROTATION.length : 0]!;
}
