import type { Part } from './levelParts';

/** What the student's guide (PI Didi / PI Daju) says inside a level. One voice: short, warm, specific, never a quiz answer. */

/** What the level holds, so every line the guide says is true for this level. minutes 0: nothing to read. */
type Level = { code: string; final: boolean; videos: number; minutes: number; questions: number; passMark: number; examples?: number };
const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

/** name: the student's first name, or null for the plain description. */
export function greeting(name: string | null, l: Level) {
  if (l.final) return `This is the last climb of the camp${name ? `, ${name}` : ''}. Cross the bridge with ${l.passMark}% or more and the next camp opens.`;
  const bits = [l.videos && n(l.videos, 'video'), l.minutes && `a ${l.minutes} min read`, l.questions && n(l.questions, 'question')].filter(Boolean) as string[];
  const list = bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}` : bits[0] ?? 'a short stretch';
  return `Level ${l.code} is ${list}.${name ? ` I’ll walk it with you, ${name}.` : ''}`;
}

export const FORK = 'Which trail first? Both meet at the bridge, and you can switch any time.';

export function partLine(p: Part, l: Level) {
  if (p === 'watch') {
    const first = l.videos > 1 ? 'Watch them in order.' : 'Watch this one first.';
    return l.minutes ? `${first} If something goes too fast, the Read trail has it written down.` : `${first} Pause and replay any part as often as you like.`;
  }
  if (p === 'read') return l.examples ? 'Read at your own pace. In the worked examples, try the next step yourself before you open it.' : 'Read at your own pace, and come back to any part whenever you need it.';
  return l.final ? `One plank for each question. Answer them all, then send; I'll be waiting on the far side.` : `One plank for each question. Check each answer and I'll tell you how you did.`;
}

// a different line for each question, the same line every time for the same question: varied, but never random
const RIGHT = ['Bhayo! On to the next plank.', 'Ekdam ramro! That’s it.', 'Sharp. Keep that up.', 'Right, and steady on the bridge.', 'Yes! You’re crossing fast.'];
const WRONG = ['Not this time. Read why, then keep going.', 'Close. The explanation shows the way.', 'Every climber slips. The next plank is yours.', 'Hmm, not quite. Look at the right answer, then go on.'];
export const reaction = (right: boolean, i: number) => (right ? RIGHT : WRONG)[i % (right ? RIGHT : WRONG).length]!;

export type Ask = 'what' | 'how' | 'stuck';
export const ASKS: Record<Ask, string> = { what: 'What’s in this level?', how: 'How do I finish it?', stuck: 'I’m stuck' };

export function answer(a: Ask, l: Level) {
  if (a === 'what') return greeting(null, l);
  if (a === 'how') return l.final
    ? `Answer every question on the bridge, then send them. ${l.passMark}% or more passes, and you can try again as many times as you need.`
    : `Go through the parts, then finish the quiz at the end. Any score finishes the level, so the quiz is for practice.`;
  const parts = [l.videos && 'Watch', l.minutes && 'Read'].filter(Boolean).join(' and ');
  const keep = parts.includes(' and ') ? `Switch between ${parts} whenever you like: your place and your answers stay where they are.` : `Your answers stay where they are while you go back over the lesson.`;
  return l.final
    ? `${keep} On this bridge your answers are marked together at the end, and you can change any of them before you send.`
    : `${keep} In the quiz, every check shows the right answer and why.`;
}
