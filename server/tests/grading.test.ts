import { describe, expect, it } from 'vitest';
import { grade, publicDoc, score, starsFor } from '../src/services/grading.js';
import { docSchema, type LevelDoc } from '../src/validators/contentSchemas.js';

const doc: LevelDoc = docSchema.parse({ blocks: [
  { id: 'h', type: 'heading', level: 1, text: 'Venn diagrams' },
  { id: 'q1', type: 'question', question: { kind: 'choice', prompt: 'n(A∪B)?', options: ['5', '7'], correct: [1], explanation: 'Add, then take away both.' } },
  { id: 'q2', type: 'question', question: { kind: 'multi', prompt: 'Which are sets?', options: ['a', 'b', 'c'], correct: [0, 2] } },
  { id: 'q3', type: 'question', question: { kind: 'truefalse', prompt: 'A ⊂ A', correct: true, marks: 2 } },
  { id: 'q4', type: 'question', question: { kind: 'short', prompt: 'n(U)?', accepted: ['40', 'forty'] } },
  { id: 'q5', type: 'question', question: { kind: 'written', prompt: 'Explain', model: 'Because…' } },
] });
const q = (id: string) => {
  const b = doc.blocks.find((x) => x.id === id);
  if (b?.type !== 'question') throw new Error('no question');
  return b.question;
};

describe('marking', () => {
  it('marks each kind of question', () => {
    expect(grade(q('q1'), 1).correct).toBe(true);
    expect(grade(q('q1'), [0]).correct).toBe(false);
    expect(grade(q('q2'), [2, 0]).correct).toBe(true);
    expect(grade(q('q2'), [0]).correct).toBe(false);
    expect(grade(q('q3'), true)).toMatchObject({ correct: true, earned: 2, possible: 2 });
    expect(grade(q('q4'), '  Forty ').correct).toBe(true);
    expect(grade(q('q4'), '40.0').correct).toBe(true);
    expect(grade(q('q4'), '4,0').correct).toBe(false);
    expect(grade(q('q5'), 'my answer')).toMatchObject({ correct: null, possible: 0 });
    expect(grade(q('q1'), 'nonsense').correct).toBe(false);
  });

  it('scores a level from the questions that can be marked', () => {
    const s = score(doc, { q1: 1, q2: [0], q3: true, q4: '40' });
    expect(s).toMatchObject({ earned: 4, possible: 5, percent: 80 });
    expect(s.results.q2?.correct).toBe(false);
    expect(score({ blocks: [] }, {}).percent).toBe(100);
    expect([starsFor(100), starsFor(75), starsFor(10)]).toEqual([3, 2, 1]);
  });

  it('never sends answers to students', () => {
    const json = JSON.stringify(publicDoc(doc));
    for (const secret of ['correct', 'accepted', 'forty', 'Because…', 'Add, then take away both.']) expect(json).not.toContain(secret);
    expect(json).toContain('Which are sets?');
  });
});
