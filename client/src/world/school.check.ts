import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DEEP, inside, roomOf, ROOMS, walkway } from './school.ts';
import type { Shot } from './stage';

// the camera goes from room to room by the doors: wherever it crosses the hall's wall (z = 0), a doorway is there
const at = (s: Shot) => { const r = roomOf(s); return new Vector3(r === null ? (s === 'hall' ? 0 : -24) : ROOMS[r], DEEP + 2.6, r === null ? 11 : -2); };
const all: Shot[] = ['class', 'map', 'hall', 'videos', 'concepts', 'techniques'];
for (const a of all) for (const b of all) {
  assert(inside(a) && !inside('centre'));
  const way = walkway(a, b, at(a), at(b)); if (!way) continue;
  let last = way.getPointAt(0);
  for (let i = 1; i <= 400; i++) {
    const p = way.getPointAt(i / 400);
    if (last.z * p.z <= 0) assert(ROOMS.some((x) => Math.abs(x - p.x) < 1.2), `${a} to ${b} goes through the wall at x = ${p.x.toFixed(1)}`);
    last = p;
  }
}
console.log('school: ok');
