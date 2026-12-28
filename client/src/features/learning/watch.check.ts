// Self-check for what counts as watched: node --experimental-strip-types src/features/learning/watch.check.ts
import assert from 'node:assert/strict';
import { clock, played, whole, type Stretch } from './watch.ts';

const play = (...at: number[]) => at.reduce<Stretch[]>(played, []);
assert.deepEqual(play(0, 0.25, 0.5, 1.4, 2.6), [[0, 2.6]], 'playing on is one stretch');
assert.deepEqual(whole(play(0, 1, 2, 90, 91, 92)), [[0, 2], [90, 92]], 'the skipped part is not watched');
assert.deepEqual(whole(play(50, 51, 52, 10, 11)), [[50, 52], [10, 11]], 'going back starts a new stretch');
assert.deepEqual(whole(play(30)), [], 'opening a video watches nothing');
assert.deepEqual([clock(0), clock(65), clock(3725)], ['0:00', '1:05', '1:02:05']);
console.log('watch: ok');
