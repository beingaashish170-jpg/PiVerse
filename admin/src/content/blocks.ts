import type { Block, Question, QuestionKind } from './types';

/** What each block is called in the editor. */
export const BLOCK_NAMES: Record<Block['type'], string> = {
  heading: 'Heading', text: 'Text', note: 'Note', example: 'Worked example', formula: 'Formula',
  image: 'Picture', video: 'Video', file: 'File (PDF)', question: 'Question',
};
export const KIND_NAMES: Record<QuestionKind, string> = {
  choice: 'Choose one', multi: 'Choose all that apply', truefalse: 'True or false', short: 'Type the answer', written: 'Written answer',
};
/** A question changed to another kind, keeping what still fits (the question, explanation, marks and options). */
export function convert(q: Question, kind: QuestionKind): Question {
  const base = { prompt: q.prompt, explanation: q.explanation, marks: q.marks };
  const options = 'options' in q ? q.options : ['', ''];
  if (kind === 'choice') return { kind, ...base, options, correct: ['correct' in q && Array.isArray(q.correct) && q.correct[0] !== undefined ? q.correct[0] : 0] };
  if (kind === 'multi') return { kind, ...base, options, correct: 'correct' in q && Array.isArray(q.correct) && q.correct.length ? q.correct : [0] };
  if (kind === 'truefalse') return { kind, ...base, correct: true };
  if (kind === 'short') return { kind, ...base, accepted: 'accepted' in q ? q.accepted : [''] };
  return { kind, ...base, model: 'model' in q ? q.model : '' };
}

export const newQuestion = (kind: QuestionKind): Question => convert({ kind: 'choice', prompt: '', explanation: '', marks: 1, options: ['', ''], correct: [0] }, kind);

