/// <reference types="node" />
// Lets some minutes go by in the real valley, without drawing it: node --experimental-strip-types src/world/live/live.check.ts
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { along, ROADS } from '../land.ts';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { measure } from './scenery.check.ts';
import { floorAt, kindAt, NO, pack, route, unpack } from './grid.ts';
import { buildPeople, type Around, type Doing, type Role } from './people.ts';
import { SPOTS, WAYS } from './places.ts';
import { openPhysics, PACE, STEP } from './physics.ts';
import { driver } from './driver.ts';

/* ---------- the map that is shipped is the valley that is drawn ---------- */
const [grid] = await Promise.all((['rich', 'lite'] as const).map(async (kind) => {
  const b = gunzipSync(readFileSync(new URL(`../../../public/models/walk-${kind}.bin`, import.meta.url)));
  assert.ok(Buffer.from(pack(await measure(kind === 'rich'))).equals(b), `walk-${kind}.bin is older than the valley: npm run walkmap`);
  return unpack(new Uint8Array(b).buffer);
}));
assert.ok(grid);

let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/* ---------- ways ---------- */
for (const w of WAYS) assert.ok(route(grid, [1, 10], [w.x, w.z]), `one can walk from the square to ${w.id}`);
{ const r = route(grid, [0, 9], [3, -60])!; for (let i = 1; i < r.length; i++) for (let k = 0; k <= 40; k++) { const x = r[i - 1]![0] + ((r[i]![0] - r[i - 1]![0]) * k) / 40, z = r[i - 1]![1] + ((r[i]![1] - r[i - 1]![1]) * k) / 40; assert.ok(!grid.solid[Math.floor((x - grid.x0) * 2) + Math.floor((z - grid.z0) * 2) * grid.w], 'a way never cuts through something'); } }

/* ---------- people and bus, some minutes ---------- */
const roles: Role[] = ['pupil', 'elder', 'shopper', 'walker', 'monk'], cast = Array.from({ length: 18 }, (_, i) => ({ look: 'x', role: roles[i % 5]! })), folk = buildPeople(grid, SPOTS, cast, rnd);
console.log(`spots: ${folk.spots.length} of ${SPOTS.length} can be reached`); assert.ok(folk.spots.length >= SPOTS.length * 0.85);
const ph = await openPhysics(grid, folk.souls.length), bus = driver(ph); ph.put(1, 9, 0);
const seen = new Map<Doing, number>(), still = new Map<number, number>(), FREE: Doing[] = ['walking', 'running', 'idle', 'looking', 'reading', 'praying', 'talking', 'buying'];
let top = 0, worst = 0, laps = 0, was = bus.s, tilt = 0, hits = 0, touch = 0, lowest = 4, calls = 0, slowest = 0, opened = 0, lastOpen = -1;
const around: Around = { me: null, vehicles: [bus.vehicle], eye: { x: 0, z: 0 } }, MIN = Number(process.env.MINUTES ?? 4);
for (let i = 0; i < (MIN * 60) / STEP; i++) {
  const t0 = performance.now(), old = folk.souls.map((a) => [a.x, a.z, a.away] as const);
  folk.step(STEP, around); bus.step(STEP, folk.souls.filter((a) => !a.away && a.doing !== 'boarding' && a.doing !== 'getting off').map((a) => ({ x: a.x, z: a.z, vx: Math.sin(a.yaw) * a.speed, vz: Math.cos(a.yaw) * a.speed })), folk.souls.some((a) => a.doing === 'boarding' || a.doing === 'getting off')); ph.step();
  slowest = Math.max(slowest, performance.now() - t0); calls += performance.now() - t0;
  const b = ph.bus(); top = Math.max(top, b.speed); worst = Math.max(worst, bus.off); tilt = Math.max(tilt, 2 * Math.hypot(b.q[0], b.q[2])); if (i > 60) lowest = Math.min(lowest, ph.grip()); if (bus.s < was - 20) laps++; was = bus.s;
  if (bus.vehicle.open !== lastOpen) { lastOpen = bus.vehicle.open; if (lastOpen >= 0) opened++; }
  const c = Math.cos(bus.vehicle.yaw), s = Math.sin(bus.vehicle.yaw);
  folk.souls.forEach((a, n) => {
    seen.set(a.doing, (seen.get(a.doing) ?? 0) + STEP);
    if (FREE.includes(a.doing)) { assert.ok(kindAt(grid, a.x, a.z) !== NO, `${a.id} stands in a wall while ${a.doing} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`); }
    const o = old[n]!; if (!a.away && !o[2]) assert.ok(Math.hypot(a.x - o[0], a.z - o[1]) < 0.35, `${a.id} jumped ${Math.hypot(a.x - o[0], a.z - o[1]).toFixed(2)} m while ${a.doing}`);
    if (a.doing === 'walking' && a.speed < 0.1) { still.set(a.id, (still.get(a.id) ?? 0) + STEP); assert.ok(still.get(a.id)! < 14, `${a.id} is stuck at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`); } else still.set(a.id, 0);
    if (!a.away && a.doing !== 'boarding' && a.doing !== 'getting off') { const dx = a.x - b.x, dz = a.z - b.z; if (Math.abs(dx * c - dz * s) < 1.3 && Math.abs(dx * s + dz * c) < 4.15 && bus.vehicle.speed > 0.3) { if (hits++ % 6 === 0) console.log(`  overlap at ${(i * STEP).toFixed(1)} s: ${a.id} ${a.doing} ${a.speed.toFixed(1)} m/s, bus ${bus.vehicle.speed.toFixed(1)} m/s, ${(dx * c - dz * s).toFixed(2)} aside, ${(dx * s + dz * c).toFixed(2)} ahead, on ${kindAt(grid, a.x, a.z)}`); } }
  });
  for (let j = 0; j < folk.souls.length; j++) for (let k = j + 1; k < folk.souls.length; k++) { const p = folk.souls[j]!, q = folk.souls[k]!; if (FREE.includes(p.doing) && FREE.includes(q.doing) && Math.hypot(p.x - q.x, p.z - q.z) < 0.4) touch++; }
}
console.log(`people: ${[...seen].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}s`).join(', ')}`);
console.log(`bus: ${laps} laps, ${opened} stops, top ${(top * 3.6).toFixed(0)} km/h, at most ${worst.toFixed(2)} m off its line, leans ${((tilt * 180) / Math.PI).toFixed(1)}°, ${lowest}+ wheels down; each step ${(calls / ((MIN * 60) / STEP)).toFixed(2)} ms, slowest ${slowest.toFixed(0)} ms`);
assert.equal(hits, 0, 'the bus never runs anyone over'); assert.ok(touch < 60, `people stand in each other for ${touch} steps`);
for (const d of ['walking', 'sitting', 'talking', 'buying', 'praying', 'aboard', 'inside', 'waiting'] as const) assert.ok(seen.get(d), `somebody is ${d}`);
assert.ok(laps >= 1 && opened >= 3 && worst < 1.1 && tilt < 0.25, 'the bus goes round, stops, and keeps to the road');

/* ---------- it stops for the student ---------- */
{
  let least = 99;
  while (bus.vehicle.speed < 6) { bus.step(STEP, [], false); ph.step(); }
  const at = along(ROADS.ring, (bus.s + 19) % ROADS.ring.len, new Vector3()), me = { x: at.x, z: at.z, vx: 0, vz: 0 }, q = ph.bus(), v0 = q.speed; let time = 0;
  for (; time < 9 && bus.vehicle.speed > 0.12; time += STEP) { bus.step(STEP, [me], false); ph.step(); const b = ph.bus(); least = Math.min(least, Math.hypot(me.x - b.x, me.z - b.z) - 4.1); }
  console.log(`brakes: from ${(v0 * 3.6).toFixed(0)} km/h in ${time.toFixed(1)} s, ${least.toFixed(1)} m before the student`); assert.ok(least > 0.8 && time > 1 && time < 7);
}
/* ---------- the student on foot ---------- */
ph.people(folk.souls.map((a) => ({ ...a, away: true }))); ph.placeBus(38, 2, -10, 0); // out of the way
const stroll = (x: number, z: number, dx: number, dz: number, secs: number, run = false) => { ph.put(x, z, 0); let up = 0; for (let i = 0; i < secs / STEP; i++) { ph.walk(dx, dz, run); ph.step(); up = Math.max(up, Math.abs(ph.walker.y - floorAt(grid, ph.walker.x, ph.walker.z))); } return { ...ph.walker, up }; };
{ const a = stroll(-6, 10.5, 1, 0, 3); assert.ok(Math.abs(a.speed - PACE.walk) < 0.15 && a.x > -1.4, `walks at ${a.speed}`); assert.ok(a.up < 0.15, `feet ${a.up} m off the floor`); }
{ const a = stroll(-8, 14, 1, 0, 3, true); assert.ok(Math.abs(a.speed - PACE.run) < 0.3, `runs at ${a.speed}`); ph.walk(0, 0, false); ph.step(); const x = ph.walker.x; for (let i = 0; i < 60; i++) { ph.walk(0, 0, false); ph.step(); } assert.ok(ph.walker.speed < 0.02 && ph.walker.x - x < 1.2, 'stops within a stride or two'); }
{ let bad = 0; for (let i = 0; i < 40; i++) { const t = (i / 40) * Math.PI * 2, a = stroll(0.5, 9, Math.sin(t), Math.cos(t), 9, true), c = Math.floor((a.x - grid.x0) * 2) + Math.floor((a.z - grid.z0) * 2) * grid.w; if (grid.solid[c] || a.up > 0.6) bad++; } assert.equal(bad, 0, 'running every way from the square ends before a wall, on the ground'); }

/* ---------- on foot over the kerb, and the camera in front of the bus ---------- */
{
  const ph = await openPhysics(grid, 0); ph.placeBus(0, floorAt(grid, 0, 14), 14, Math.PI / 2); ph.step();
  assert.ok(ph.clear(0, 1.5, 10, 0, 0, 1, 6) < 3, 'the camera looks through the bus');
  for (const x of [2.6, 8]) { ph.put(x, 10.2, 0); for (let i = 0; i < 120; i++) { ph.walk(0, -1, false); ph.step(); } assert.ok(ph.walker.z < 7.4, `the kerb at x = ${x} stops a walker: they got to z = ${ph.walker.z.toFixed(1)}`); }
  for (let i = 0; i < 60; i++) ph.step();
  const at = { ...ph.ball().p }; ph.put(at.x - 1.5, at.z, 0); for (let i = 0; i < 90; i++) { ph.walk(i < 45 ? 1 : 0, 0, false); ph.step(); } const to = ph.ball().p; assert.ok(to.x - at.x > 1 && to.x - at.x < 12, `a kick sends the ball ${(to.x - at.x).toFixed(1)} m`);
  ph.close();
}

console.log('living valley: ok');
