// Self-check for marking, worked examples and landmarks: node --experimental-strip-types src/features/learning/levelParts.check.ts
import assert from 'node:assert/strict';
import type { Checked, FullQuestion } from './content.ts';
import { answered, completeLocally, exampleSteps, placeFor, readingMinutes } from './levelParts.ts';

const choice: FullQuestion = { kind: 'choice', prompt: 'Pick', marks: 1, options: ['a', 'b'], correct: [1] };

assert.equal(readingMinutes([{ id: 't', type: 'text', text: 'word '.repeat(540) }]), 3);
assert.equal(readingMinutes([{ id: 's', type: 'steps', title: '', steps: ['word '.repeat(200), 'word '.repeat(160)] }]), 2, 'steps are read too');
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
const qs: { id: string; question: FullQuestion }[] = [{ id: 'q1', question: choice }, { id: 'q2', question: { kind: 'written', prompt: 'Explain', marks: 1, model: 'Because' } }];
const fail = completeLocally(qs, { q1: 0 }, 70, mark as never);
assert.deepEqual([fail.percent, fail.passed, fail.stars, fail.possible], [0, false, 0, 1], 'written answers are not marked');
assert.deepEqual(fail.results.q1, { correct: false }, 'a failed level keeps its answers hidden');
const pass = completeLocally(qs, { q1: 1 }, 70, mark as never);
assert.deepEqual([pass.percent, pass.passed, pass.stars, pass.results.q1?.answer], [100, true, 3, 'b']);
assert.equal(completeLocally(qs, {}, 0, mark as never).passed, true, 'with no pass mark, any score finishes the level');

assert.deepEqual(['1.1', '1.2', '1.3', '1.4', '12.10', 'x'].map((c) => placeFor(c, false)), ['stupa', 'pagoda', 'chautari', 'stupa', 'stupa', 'stupa'], 'each level gets a landmark, in turn');
assert.equal(placeFor('1.4', true), 'summit', 'a final level is up on the snow');

console.log('level parts: ok');
