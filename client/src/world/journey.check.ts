import { strict as assert } from 'node:assert';
import { journeys, kindOf, next, placeAt, type RideEvent } from './journey.ts';

assert.equal(placeAt('/piverse/'), 'home'); assert.equal(placeAt('/piverse/training/chapters/9/videos'), 'training'); assert.equal(placeAt('/piverse/climb/maths/camp/1'), 'trek');
assert.equal(placeAt('/'), 'landing'); assert.equal(placeAt('/about'), null); assert.equal(placeAt('/piverse/trekking'), null);

assert.equal(kindOf('landing', 'stop'), null, 'the camera flies to the counter; no bus before there is a ticket'); assert.equal(kindOf('stop', 'home'), 'ride');
for (const p of ['trek', 'training', 'board', 'tea', 'medals', 'office'] as const) { assert.equal(kindOf('home', p), 'ride'); assert.equal(kindOf(p, 'home'), 'ride'); }
assert.equal(kindOf('board', 'trek'), 'meet'); assert.equal(kindOf('training', 'training'), null, 'inside one place nobody rides');
assert.equal(kindOf('home', 'landing'), null, 'logging out is not a journey'); assert.equal(kindOf('home', 'stop'), null); assert.equal(kindOf(null, 'home'), null, 'a direct address opens at once');

assert.equal(next('travelling', 'boarding'), 'travelling', 'never backwards'); assert.equal(next('idle', 'moving'), 'idle'); assert.equal(next('calling', 'moving'), 'travelling');

let late: (() => void) | null = null;
const j = journeys({ set: (f) => { late = f; return 1; }, clear: () => { late = null; } });
let first!: (e: RideEvent) => void, second!: (e: RideEvent) => void;
j.start('home', 'tea', false, (_, on) => { first = on; return true; });
first('boarding'); assert.equal(j.get()?.step, 'boarding');
j.start('home', 'board', false, (_, on) => { second = on; return true; });
first('arrived'); assert.equal(j.get()?.to, 'board', 'the old ride can’t end the new one');
second('moving'); second('stopping'); second('arrived'); assert.equal(j.get(), null); assert.equal(late, null, 'nothing left waiting');
j.start('tea', 'home', true, () => true); late!(); assert.equal(j.get(), null, 'a ride that never arrives lets the page go');
assert.equal(j.start('tea', 'home', true, () => false), false); assert.equal(j.get(), null, 'no world, no ride');
console.log('journeys: ok');
