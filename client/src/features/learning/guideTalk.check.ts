// Self-check for the guide's words: node --experimental-strip-types src/features/learning/guideTalk.check.ts
import assert from 'node:assert/strict';
import { answer, greeting, partLine, reaction } from './guideTalk.ts';

const l = { code: '1.1', final: false, videos: 2, minutes: 4, questions: 6, passMark: 70 };
assert.equal(greeting('Sita', l), 'Level 1.1 is 2 videos, a 4 min read and 6 questions. I’ll walk it with you, Sita.');
assert.equal(greeting(null, { ...l, videos: 0, minutes: 0, questions: 1 }), 'Level 1.1 is 1 question.', 'only what the level has, singular');
assert.equal(answer('what', l), 'Level 1.1 is 2 videos, a 4 min read and 6 questions.');
assert.match(greeting('Sita', { ...l, final: true }), /last climb of the camp, Sita\. Cross the bridge with 70%/);
assert.equal(reaction(true, 0), reaction(true, 5), 'the same question always gets the same line');
assert.notEqual(reaction(true, 0), reaction(true, 1), 'neighbouring questions get different lines');
assert.doesNotMatch(partLine('watch', { ...l, minutes: 0 }), /Read/, 'no Read trail to point at');
assert.doesNotMatch(partLine('read', l), /worked example/, 'no worked examples to talk about');
assert.match(partLine('read', { ...l, examples: 2 }), /worked examples/);
assert.doesNotMatch(answer('stuck', { ...l, final: true }), /every check shows the right answer/, 'a final level has no checks');
console.log('guide talk: ok');
