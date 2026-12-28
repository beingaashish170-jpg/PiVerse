import type { Answer, LevelDoc, LevelSettings, Question } from '../validators/contentSchemas.js';

/** Used until an admin sets a level's own. A topic is done once finished; a final level needs 70% of the marks that can be checked. */
export const settingsOf = (doc: LevelDoc | undefined, final: boolean): LevelSettings =>
  doc?.settings ?? { difficulty: final ? 'hard' : 'medium', passPercent: final ? 70 : 0, xp: final ? 60 : 20, needsPrevious: true };

export type Result = { correct: boolean | null; earned: number; possible: number };

const normalise = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.。]$/, '');
const asNumber = (s: string) => (/^[-+]?\d*\.?\d+$/.test(s) ? Number(s) : null);
const indices = (a: Answer) => (typeof a === 'number' ? [a] : Array.isArray(a) ? a : null);

/** Marks one answer. Written answers are for the student to compare with the model answer, so they score nothing. */
export function grade(q: Question, a: Answer | undefined): Result {
  if (q.kind === 'written') return { correct: null, earned: 0, possible: 0 };
  let ok = false;
  if (a !== undefined) {
    if (q.kind === 'truefalse') ok = a === q.correct;
    else if (q.kind === 'short') {
      const given = typeof a === 'string' ? normalise(a) : '';
      ok = given !== '' && q.accepted.some((acc) => {
        const want = normalise(acc);
        const [n, m] = [asNumber(given), asNumber(want)];
        return n !== null && m !== null ? Math.abs(n - m) < 1e-9 : given === want;
      });
    } else {
      const picked = indices(a);
      ok = !!picked && picked.length === q.correct.length && q.correct.every((i) => picked.includes(i));
    }
  }
  return { correct: ok, earned: ok ? q.marks : 0, possible: q.marks };
}

/** Marks every question of a level. A level with nothing to mark counts as 100%. */
export function score(doc: LevelDoc, answers: Record<string, Answer>) {
  const results: Record<string, Result> = {};
  let earned = 0, possible = 0;
  for (const b of doc.blocks) {
    const r = grade(b.question, answers[b.id]);
    results[b.id] = r;
    earned += r.earned;
    possible += r.possible;
  }
  return { results, earned, possible, percent: possible ? Math.round((earned / possible) * 100) : 100 };
}

export const starsFor = (percent: number) => (percent >= 90 ? 3 : percent >= 60 ? 2 : 1);

/** What a student may see of a question before answering: no right answers, explanations or model answers. */
function publicQuestion(q: Question) {
  return { kind: q.kind, prompt: q.prompt, marks: q.marks, ...('options' in q ? { options: q.options } : {}) };
}

export const publicDoc = (doc: LevelDoc) => ({ blocks: doc.blocks.map((b) => ({ id: b.id, type: b.type, question: publicQuestion(b.question) })) });

/** What a student sees after answering: the right answer in words, the explanation, and the model answer. */
export function reveal(q: Question) {
  const answer = q.kind === 'choice' || q.kind === 'multi' ? q.correct.map((i) => q.options[i]).join(', ')
    : q.kind === 'truefalse' ? (q.correct ? 'True' : 'False')
    : q.kind === 'short' ? q.accepted[0] ?? ''
    : q.model;
  return { answer, explanation: q.explanation, ...('correct' in q && q.kind !== 'truefalse' ? { correctOptions: q.correct } : {}) };
}
