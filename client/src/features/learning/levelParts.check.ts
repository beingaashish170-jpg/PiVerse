// Self-check for splitting a level into Watch, Read and Quiz: node --experimental-strip-types src/features/learning/levelParts.check.ts
import assert from 'node:assert/strict';
import type { Block, Checked, FullQuestion } from './content.ts';
import { placeFor, answered, completeLocally, exampleSteps, readingMinutes, splitLevel } from './levelParts.ts';

const q = (id: string, question: FullQuestion): Block => ({ id, type: 'question', question });
const choice: FullQuestion = { kind: 'choice', prompt: 'Pick', marks: 1, options: ['a', 'b'], correct: [1] };
const blocks: Block[] = [
  { id: 'h', type: 'heading', level: 1, text: 'Sets' },
  { id: 'v1', type: 'video', url: 'https://youtu.be/abcdefghijk', caption: '' },
  { id: 't', type: 'text', text: 'A set is a well-defined collection.' },
  { id: 'i', type: 'image', mediaId: 'x', alt: 'Venn', caption: '' },
  q('q1', choice),
  { id: 'v2', type: 'video', mediaId: 'y', caption: 'Part 2' },
  q('q2', { kind: 'written', prompt: 'Explain', marks: 1, model: 'Because' }),
];

const all = splitLevel({ blocks });
assert.deepEqual(all.videos.map((b) => b.id), ['v1', 'v2'], 'every video goes to Watch, in order');
assert.deepEqual(all.read.map((b) => b.id), ['h', 't', 'i'], 'text and pictures go to Read, videos and questions do not');
assert.deepEqual(all.questions.map((b) => b.id), ['q1', 'q2'], 'questions go to the quiz');
assert.deepEqual(all.parts, ['watch', 'read', 'quiz']);

assert.deepEqual(splitLevel({ blocks: [blocks[0]!, blocks[1]!] }).parts, ['watch'], 'a title and a video: nothing to read');
assert.deepEqual(splitLevel({ blocks: [q('q', choice)] }).parts, ['quiz'], 'a final level of questions only');
assert.deepEqual(splitLevel({ blocks: [] }).parts, []);

assert.equal(readingMinutes([{ id: 't', type: 'text', text: 'word '.repeat(540) }]), 3);
assert.equal(readingMinutes([]), 1, 'never says zero minutes');

const ex = exampleSteps('B is the set of primes below 12.\n1. List: B = {2, 3}\n2. Count them\nSo n(B) = 2.');
assert.deepEqual(ex, { intro: 'B is the set of primes below 12.', steps: ['List: B = {2, 3}', 'Count them'], outro: 'So n(B) = 2.' });
assert.deepEqual(exampleSteps('No steps here.'), { intro: 'No steps here.', steps: [], outro: '' });

assert.equal(answered(undefined), false);
assert.equal(answered(''), false);
assert.equal(answered([]), false);
assert.equal(answered(0), true, 'the first option counts as an answer');
assert.equal(answered(false), true, '"False" counts as an answer');

const mark = (fq: FullQuestion, a: unknown): Checked => ({ correct: fq.kind === 'written' ? null : a === 1, answer: 'b', explanation: 'why' });
const qs = all.questions.map((b) => ({ id: b.id, question: b.question }));
const fail = completeLocally(qs, { q1: 0 }, true, mark as never);
assert.deepEqual([fail.percent, fail.passed, fail.possible], [0, false, 1], 'written answers are not marked');
assert.deepEqual(fail.results.q1, { correct: false }, 'a failed final level keeps its answers hidden');
const pass = completeLocally(qs, { q1: 1 }, true, mark as never);
assert.deepEqual([pass.percent, pass.passed, pass.stars, pass.results.q1?.answer], [100, true, 3, 'b']);
assert.equal(completeLocally(qs, {}, false, mark as never).passed, true, 'a topic level is finished whatever the score');

assert.deepEqual(['1.1', '1.2', '1.3', '1.4', '12.10', 'x'].map((c) => placeFor(c, false)), ['stupa', 'pagoda', 'chautari', 'stupa', 'stupa', 'stupa'], 'each level gets a landmark, in turn');
assert.equal(placeFor('1.4', true), 'summit', 'a final level is up on the snow');

console.log('level parts: ok');
