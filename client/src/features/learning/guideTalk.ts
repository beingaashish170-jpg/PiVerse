import { DIFFICULTY, type Difficulty } from './levelWords.ts';

/** What the student's guide (PI Didi / PI Daju) says inside a level. One voice: short, warm, specific, never a quiz answer. */

/** What the level asks, so every line the guide says is true for this level. passMark 0: any score finishes it. */
export type Facts = { code: string; final: boolean; questions: number; marks: number; passMark: number; difficulty: Difficulty; xp: number };
const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

/** name: the student's first name, or null for the plain description. */
export function greeting(name: string | null, l: Facts) {
  if (l.final) return `This is the last climb of the camp${name ? `, ${name}` : ''}. ${l.passMark ? `Cross the bridge with ${l.passMark}% or more and the next camp opens.` : 'Cross the bridge and the next camp opens.'}`;
  return `Level ${l.code} is ${n(l.questions, 'question')}, ${DIFFICULTY[l.difficulty].toLowerCase()}.${name ? ` I’ll cross with you, ${name}.` : ''}`;
}

export const bridgeLine = (l: Facts) => (l.final
  ? `One plank for each question. Answer them all, then send; I'll be waiting on the far side.`
  : `One plank for each question. Check each answer and I'll tell you how you did.`);

// a different line for each question, the same line every time for the same question: varied, but never random
const RIGHT = ['Bhayo! On to the next plank.', 'Ekdam ramro! That’s it.', 'Sharp. Keep that up.', 'Right, and steady on the bridge.', 'Yes! You’re crossing fast.'];
const WRONG = ['Not this time. See why, then keep going.', 'Close. The explanation shows the way.', 'Every climber slips. The next plank is yours.', 'Hmm, not quite. Look at the right answer, then go on.'];
export const reaction = (right: boolean, i: number) => (right ? RIGHT : WRONG)[i % (right ? RIGHT : WRONG).length]!;

export type Ask = 'what' | 'how' | 'stuck';
export const ASKS: Record<Ask, string> = { what: 'What’s in this level?', how: 'How do I pass it?', stuck: 'I’m stuck' };

export function answer(a: Ask, l: Facts) {
  if (a === 'what') return `${n(l.questions, 'question')}, ${n(l.marks, 'mark')}, ${DIFFICULTY[l.difficulty].toLowerCase()}.${l.xp ? ` The first time you pass, you earn ${l.xp} XP.` : ''}`;
  if (a === 'how') return l.final
    ? `Answer every question on the bridge, then send them. ${l.passMark ? `${l.passMark}% or more passes, and` : 'Any score passes, and'} you can try again as many times as you need.`
    : l.passMark ? `Check each answer as you go, then finish. You need ${l.passMark}% to pass, and you can try again as often as you like.`
    : `Check each answer as you go, then finish. Any score finishes this level; a better one earns more stars.`;
  return l.final
    ? `Skip a hard one and come back to it: you can change any answer before you send. If the chapter still feels steep, the bus can take you to the Training Centre first.`
    : `Skip it and try the next plank. If the topic still feels steep, the bus can take you to the Training Centre first.`;
}
