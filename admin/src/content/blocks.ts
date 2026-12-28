import { newId, type Block, type Question, type QuestionKind, type Tone } from './types';

/** What each block is called in the editor. */
export const BLOCK_NAMES: Record<Block['type'], string> = {
  heading: 'Heading', text: 'Text', definition: 'Definition', note: 'Note', example: 'Worked example', steps: 'Steps', formula: 'Formula', table: 'Table',
  image: 'Picture', video: 'Video', file: 'File (PDF)', question: 'Question',
};
export const TONE_NAMES: Record<Tone, string> = {
  tip: 'Tip', remember: 'Remember', warning: 'Careful', mistake: 'Common mistake', shortcut: 'Shortcut', exam: 'In the exam',
};
/** What each session of a chapter may hold. */
export const CONCEPT_BLOCKS: Block['type'][] = ['heading', 'text', 'definition', 'formula', 'example', 'note', 'image', 'table', 'file'];
export const TECHNIQUE_BLOCKS: Block['type'][] = ['text', 'steps', 'example', 'formula', 'note', 'image', 'table', 'heading'];

export function blankBlock(type: Block['type']): Block {
  const id = newId();
  switch (type) {
    case 'heading': return { id, type, level: 1, text: '' };
    case 'text': return { id, type, text: '' };
    case 'definition': return { id, type, term: '', text: '' };
    case 'note': return { id, type, tone: 'tip', text: '' };
    case 'example': return { id, type, title: '', text: '' };
    case 'steps': return { id, type, title: '', steps: [''] };
    case 'formula': return { id, type, text: '', caption: '' };
    case 'table': return { id, type, caption: '', rows: [['', ''], ['', '']] };
    case 'image': return { id, type, alt: '', caption: '' };
    case 'video': return { id, type, caption: '' };
    case 'file': return { id, type, label: '' };
    case 'question': return { id, type, question: newQuestion('choice') };
  }
}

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

