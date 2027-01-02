/** Where there is music and where there must be none. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mixOf } from './mix.ts';
import type { Scene } from '../../world/stage.ts';
import list from './effects.json' with { type: 'json' };
import lines from './lines.json' with { type: 'json' };
import { linesOf } from './lines.ts';
import { DESTINATIONS, GATE, PLACES } from '../../pages/piverse/placeList.ts';
import { reaction } from '../learning/guideTalk.ts';
import { SUBJECTS } from '../../data/curriculum.ts';

const at = (shot: Scene['shot'] | null, more: Partial<Parameters<typeof mixOf>[0]> = {}) => mixOf({ path: '/piverse', scene: shot && { shot }, tale: null, step: 'idle', playing: false, ...more });
for (const shot of ['videos', 'concepts', 'techniques', 'level', 'office'] as const) assert.deepEqual(at(shot), { music: null, level: 0, air: 0 }, `${shot} is silent`);
for (const shot of ['home', 'deck', 'walk', 'board', 'tea'] as const) { assert.equal(at(shot).music, 'village'); assert.ok(at(shot).air > 0); }
for (const shot of ['centre', 'map', 'hall'] as const) { assert.equal(at(shot).air, 0, `no birds inside (${shot})`); assert.ok(at(shot).level < at('home').level); }
assert.equal(at('home', { playing: true }).music, null, 'a video plays alone');
assert.equal(at('office', { step: 'travelling' }).music, 'village', 'on the way to the office it still plays');
assert.equal(at('deck', { tale: { line: -1 } }).music, 'intro'); assert.equal(at('deck', { tale: 'over' }).music, 'village');
assert.equal(at('home', { path: '/preview/level' }).music, null); assert.equal(at(null).music, null);
for (const f of ['village', 'intro', 'air', 'effects']) assert.ok(existsSync(new URL(`../../../public/audio/${f}.mp3`, import.meta.url)), `${f}.mp3`);
let end = 0; for (const [n, [t, d]] of Object.entries(list.effects) as [string, [number, number]][]) { assert.ok(t >= end, `${n} starts after the one before`); end = t + d; }

// what the characters say: every line is recorded by whoever can say it, and the words on the page find it
const voice = (who: string, id: string) => existsSync(new URL(`../../../public/audio/voice/${who}/${id}.mp3`, import.meta.url));
for (const id of Object.keys(lines)) for (const who of id.startsWith('story-') ? ['student'] : id.startsWith('ride-') ? ['daju'] : ['didi', 'daju']) assert.ok(voice(who, id), `nobody recorded ${who}/${id}: run sound/speak.py`);
const all = (text: string, n: number, name?: string) => assert.equal(linesOf(text, name).length, n, `not all of this is spoken: ${text}`);
for (const p of [...PLACES, GATE]) all(`${p.en}. ${p.says}`, p === GATE ? 3 : 2);
for (const d of Object.values(DESTINATIONS)) all(`${d.en} it is! ${d.ask}`, 3);
const rooms = [...readFileSync(new URL('../learning/training.ts', import.meta.url), 'utf8').matchAll(/name: '([^']+)', ne: '[^']+', does: '([^']+)'/g)]; assert.equal(rooms.length, 3); // read, not imported: it needs a browser
for (const [, name, does] of rooms) all(`${name}. ${does}`, 2);
for (const s of Object.values(SUBJECTS)) all(`${s.en}! Let’s open it.`, 2);
for (let i = 0; i < 5; i++) for (const right of [true, false]) all(reaction(right, i), reaction(right, i).split(/(?<=[.!?]) /).length);
assert.deepEqual(linesOf('नमस्ते, Asha! 40 days to the SEE. This is your village.', 'Asha'), ['namaste', 'your-village'], 'no name, and no number nobody recorded');
assert.deepEqual(linesOf('We’re at Quadratic Equation. You’re 40% through it. Shall we carry on?'), ['we-are-at', 'through-it', 'carry-on']);
console.log('sound: silent where one works, music where one walks');
