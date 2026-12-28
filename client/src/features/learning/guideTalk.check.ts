// Self-check for the guide's words: node --experimental-strip-types src/features/learning/guideTalk.check.ts
import assert from 'node:assert/strict';
import { answer, bridgeLine, greeting, reaction, type Facts } from './guideTalk.ts';

const l: Facts = { code: '1.1', final: false, questions: 6, marks: 8, passMark: 0, difficulty: 'medium', xp: 20 };
assert.equal(greeting('Sita', l), 'Level 1.1 is 6 questions, medium. I’ll cross with you, Sita.');
assert.equal(greeting(null, { ...l, questions: 1 }), 'Level 1.1 is 1 question, medium.', 'singular');
assert.match(greeting('Sita', { ...l, final: true, passMark: 70 }), /last climb of the camp, Sita\. Cross the bridge with 70%/);
assert.doesNotMatch(greeting(null, { ...l, final: true }), /0%/, 'no pass mark, no percentage');
assert.equal(answer('what', { ...l, xp: 0, marks: 1 }), '6 questions, 1 mark, medium.', 'no XP to promise');
assert.match(answer('how', { ...l, passMark: 60 }), /need 60% to pass/);
assert.match(answer('how', l), /Any score finishes/);
assert.equal(reaction(true, 0), reaction(true, 5), 'the same question always gets the same line');
assert.notEqual(reaction(true, 0), reaction(true, 1), 'neighbouring questions get different lines');
for (const f of [l, { ...l, final: true, passMark: 70 }]) {
  const said = [greeting('Sita', f), bridgeLine(f), ...(['what', 'how', 'stuck'] as const).map((a) => answer(a, f))].join(' ');
  assert.doesNotMatch(said, /video|watch|lesson|reading/i, 'the mountain only talks about questions');
}
console.log('guide talk: ok');
