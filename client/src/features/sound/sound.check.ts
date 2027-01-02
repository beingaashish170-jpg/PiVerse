/** Where there is music and where there must be none. */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mixOf } from './mix.ts';
import type { Scene } from '../../world/stage.ts';
import list from './effects.json' with { type: 'json' };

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
console.log('sound: silent where one works, music where one walks');
