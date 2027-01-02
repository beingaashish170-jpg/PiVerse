import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DEEP, inside, roomOf, ROOMS, walkway } from './school.ts';
import { closeUp, PAGE, SCREEN, spotFor } from './rooms.ts';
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
// close to the screen or the book the camera is still inside the room, whatever the shape of the window, and the picture fits it
for (const [W, H] of [[1920, 1080], [1280, 720], [3440, 1440], [1024, 768], [820, 1180], [390, 844], [360, 640], [844, 390]] as const) for (const kind of ['screen', 'page'] as const) {
  const c = closeUp(kind, W, H, 0), s = spotFor(kind, W, H), x = kind === 'screen' ? SCREEN.x : PAGE.x;
  assert(Math.abs(c.eye.x - x) < 2.5 && c.eye.y > 0.6 && c.eye.y < 5 && c.eye.z < -0.5 && c.eye.z > -14, `${kind} at ${W}x${H}: the camera stands at ${c.eye.toArray().map((v) => v.toFixed(1))}`);
  assert(s.x >= 0 && s.y >= 0 && s.x + s.w <= W + 1 && s.y + s.h <= H, `${kind} at ${W}x${H} runs off the window`);
}
console.log('school: ok');
