/// <reference types="node" />
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { flight, flightTime } from '../components/landingpage/deck/flight.ts';
import { SOLID } from './film.ts';
import { ground } from './land.ts';
import { STAND } from './places.ts';
import { BEAT, deckAt, LAB, PEAK, storyAt } from './take.ts';

/** The landing is one take: this walks its whole path, on a wide screen and on a phone, and looks for cuts, jolts, walls and ground. */
const wrong: string[] = [], eye = new Vector3(), at = new Vector3(), was = new Vector3(), dir = new Vector3(), wasDir = new Vector3();
const walls = (name: string, e: Vector3) => {
  for (const [x, z, r, top] of SOLID) if (Math.hypot(x - STAND.library.x, z - STAND.library.z) > 1 && Math.hypot(e.x - x, e.z - z) < r && e.y < ground(x, z) + top) wrong.push(`${name}: inside a building`);
  if (e.y < ground(e.x, e.z) + 0.5) wrong.push(`${name}: in the ground`);
  { const s = STAND.counter, dx = e.x - s.x, dz = e.z - s.z, x = dx * Math.cos(s.ry) - dz * Math.sin(s.ry), z = dx * Math.sin(s.ry) + dz * Math.cos(s.ry); if (Math.abs(x) < 5 && Math.abs(z) < 3 && e.y < s.y + 5.8) wrong.push(`${name}: inside the ticket counter`); }
  const L = STAND.library, x = e.x - L.x, z = e.z - L.z, y = e.y - L.y; // in and out by its two doors only
  if (y < 7.5 && Math.abs(Math.abs(z) - 10.3) < 0.5 && Math.abs(x) < 8 && (Math.abs(x) > 1.5 || y > 4.6)) wrong.push(`${name}: through the library's wall`);
  if (y < 7.5 && Math.abs(z) < 10.3 && Math.abs(Math.abs(x) - 7.8) < 0.4) wrong.push(`${name}: through the library's side`);
};
for (const tall of [false, true]) {
  const size = tall ? 'phone' : 'wide';
  let fast = 0, whip = 0;
  for (let t = 0; t <= BEAT.over; t += 1 / 30) {
    storyAt(t, tall, eye, at); dir.subVectors(at, eye).normalize(); walls(`story ${size} ${t.toFixed(1)} s`, eye);
    if (t) { fast = Math.max(fast, eye.distanceTo(was) * 30); whip = Math.max(whip, (dir.angleTo(wasDir) * 180) / Math.PI * 30); } was.copy(eye); wasDir.copy(dir);
  }
  const first = deckAt(0, tall), end = storyAt(BEAT.over, tall, eye, at);
  assert.ok(eye.distanceTo(first.eye) < 1e-6 && at.distanceTo(first.at) < 1e-6 && Math.abs(end.fov - first.fov) < 1e-6 && Math.abs(end.shift[0] - first.shift[0]) < 1e-6, 'the story ends exactly in the first stop');
  for (let n = 0; n < 5; n++) for (const [a, b] of [[n, n + 1], [n + 1, n]] as const) {
    const f = flight(a, 0, b);
    for (let t = 0; t <= f.over; t += 1 / 30) { const d = deckAt(f.at(t)[0], tall); dir.subVectors(d.at, d.eye).normalize(); walls(`${a} to ${b} ${size} ${t.toFixed(1)} s`, d.eye); if (t) { fast = Math.max(fast, d.eye.distanceTo(was) * 30); whip = Math.max(whip, (dir.angleTo(wasDir) * 180) / Math.PI * 30); } was.copy(d.eye); wasDir.copy(dir); }
  }
  console.log(size, `fastest ${fast.toFixed(0)} m/s, quickest turn ${whip.toFixed(0)}°/s`);
  if (fast > 75) wrong.push(`${size}: the camera jolts, ${fast.toFixed(0)} m/s`);
  if (whip > 130) wrong.push(`${size}: the camera whips round, ${whip.toFixed(0)}°/s`);
}
// a flight starts at the place and speed it has, and comes to rest at the stop
{ const f = flight(1.3, 0.2, 3), [p, v] = f.at(0), [q, w] = f.at(f.over); assert.ok(Math.abs(p - 1.3) < 1e-9 && Math.abs(v - 0.2) < 1e-9 && q === 3 && w === 0); assert.ok(flightTime(0, 5) <= 9); }
// the sum at the tree: 6 m away, the top 60 degrees up, so the tree is 6√3 = 10.39 m above the eye
assert.ok(Math.abs((Math.atan2(LAB.top.y - LAB.eye.y, LAB.far) * 180) / Math.PI - 60) < 0.01, 'the line of sight is at 60 degrees');
assert.ok(Math.abs(LAB.top.y - LAB.eye.y - 6 * Math.sqrt(3)) < 0.001, 'the tree is as high as the answer');
// the last stop looks at the mountain's highest point as it was modelled
{ const file = readFileSync(new URL('../../public/models/mountain.glb', import.meta.url)), json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { nodes: { name?: string; mesh?: number }[]; meshes: { primitives: { attributes: { POSITION: number } }[] }[]; accessors: { max: number[] }[] };
  const top = json.accessors[json.meshes[json.nodes.find((n) => n.name === 'Ground')!.mesh!]!.primitives[0]!.attributes.POSITION]!.max[1]!; assert.ok(Math.abs(top - PEAK.y) < 1, `the peak is ${top.toFixed(1)} m high`); }
assert.deepEqual([...new Set(wrong.map((w) => w.replace(/ [\d.]+ s:/, ':')))], [], wrong.slice(0, 12).join('\n'));
console.log('the landing is one take: no cut, no wall, no jolt');
