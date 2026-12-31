import { strict as assert } from 'node:assert';
import { Vector3 } from 'three';
import { axles, drive, pose, springs } from './drive.ts';
import { plan, SOLID } from './film.ts';
import { kindOf, type Place } from './journey.ts';
import { along, ROADS, type Road } from './land.ts';

/** Drives every trip there is and measures it the way an examiner would: on the road, no sliding, no jerks, and no longer than it has to be. */
const places: Place[] = ['home', 'trek', 'training', 'board', 'tea', 'medals', 'office'], loud = process.argv.includes('-v'), wrong: string[] = [];

// all the roads as one net: how far is it from here to there, whichever way you go?
const net = Object.values(ROADS).flatMap((r) => r.p.filter((_, i) => i % 2 === 0));
function shortest(a: Vector3, b: Vector3) {
  const d = net.map(() => Infinity), done = new Set<number>(), near = (p: Vector3) => net.reduce((best, q, i) => (q.distanceTo(p) < net[best]!.distanceTo(p) ? i : best), 0), end = near(b);
  d[near(a)] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < d.length; i++) if (!done.has(i) && d[i]! < (u < 0 ? Infinity : d[u]!)) u = i;
    if (u < 0) return Infinity; if (u === end) return d[u]!; done.add(u);
    for (let i = 0; i < d.length; i++) { const e = Math.abs(net[i]!.x - net[u]!.x) > 2.2 ? 9 : net[i]!.distanceTo(net[u]!); if (e < 2.2) d[i] = Math.min(d[i]!, d[u]! + e); }
  }
}
const nearest = (r: Road, x: number, z: number) => r.p.reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.z - z)), Infinity);
// what a bus needs to turn round: once in the bus park, and once more where a road ends
const TURN = 54, turns = (from: Place) => (from === 'trek' || from === 'training' ? 2 : 1);

const EDGE = 2.75 - 1.13; // half a road, less half a bus
const a = new Vector3(), b = new Vector3(), now = pose(), was = pose();
for (const from of places) for (const to of places) for (const quick of [false, true]) {
  const kind = kindOf(from, to); if (kind !== 'ride') continue;
  const f = plan(from, to, kind, quick), r = ROADS[f.road], name = `${from}>${to}${quick ? ' quick' : ''}`, len = f.end - f.start;
  let steer = 0, slide = 0, off = 0, jerk = 0, fast = 0, v0 = 0, pull0 = 0, twist = 0, close = 9, lurch = 0, at = '';
  const body = springs(), DT = 1 / 60;
  for (let t = 0; t <= f.there; t += DT) {
    const s = f.bus(t), v = f.speed(t); axles(r, s, now);
    if (t > 0) {
      const moved = now.rear.clone().sub(was.rear), yaw = (now.yaw + was.yaw) / 2; // the rear axle may only go where the bus points
      if (moved.length() > 0.01) slide = Math.max(slide, Math.abs(moved.x * Math.cos(yaw) - moved.z * Math.sin(yaw)) / moved.length());
      const pull = (v - v0) / DT; if (t > f.aboard + 0.1) jerk = Math.max(jerk, Math.abs(pull - pull0) / DT); pull0 = pull;
      const turned = Math.atan2(Math.sin(now.yaw - was.yaw), Math.cos(now.yaw - was.yaw)); twist = Math.max(twist, Math.abs(turned) / DT); body.tick(DT, v, pull, (turned / DT) * v, s);
      lurch = Math.max(lurch, Math.abs(body.now.roll) / 0.1, Math.abs(body.now.pitch) / 0.08, Math.abs(body.now.heave) / 0.08);
    }
    v0 = v; fast = Math.max(fast, v); steer = Math.max(steer, Math.abs(now.steer)); const cut = nearest(r, now.rear.x, now.rear.z); if (cut > off) { off = cut; at = `${now.rear.x.toFixed(0)},${now.rear.z.toFixed(0)}`; }
    for (const [x, z, reach] of SOLID) { const mid = now.front.clone().add(now.rear).multiplyScalar(0.5); close = Math.min(close, Math.hypot(mid.x - x, mid.z - z) - reach - 1.4); }
    was.front.copy(now.front); was.rear.copy(now.rear); was.yaw = now.yaw;
  }
  const least = quick ? 0 : shortest(along(r, f.start, a), along(r, f.end, b));
  if (loud) console.log(name.padEnd(20), `${len.toFixed(0)} m, shortest ${least.toFixed(0)}`, `${(f.there - f.aboard).toFixed(1)} s`, `top ${fast.toFixed(0)}`, `steer ${((steer * 180) / Math.PI).toFixed(0)}°`, `cuts ${off.toFixed(2)} m`, `slide ${slide.toFixed(3)}`, `jerk ${jerk.toFixed(0)}`, `turn ${((twist * 180) / Math.PI).toFixed(0)}°/s`, `walls ${close.toFixed(1)}`, `lurch ${lurch.toFixed(2)}`);
  if (!quick && len > least + TURN * turns(from)) wrong.push(`${name}: ${len.toFixed(0)} m, but there is a way of ${least.toFixed(0)} m`);
  if (steer > 0.75) wrong.push(`${name}: the front wheels can't turn that far`);
  if (off > EDGE) wrong.push(`${name}: a rear wheel leaves the road by ${(off - EDGE).toFixed(2)} m at ${at}`);
  if (slide > 0.03) wrong.push(`${name}: the rear axle slides sideways`);
  if (lurch > 1) wrong.push(`${name}: the body is thrown about`);
  if (close < 0) wrong.push(`${name}: the bus goes through a wall`);
  if (Math.abs(f.speed(f.there)) > 0.01 || Math.abs(f.bus(f.there) - f.end) > 0.01) wrong.push(`${name}: it doesn't stop at its stop`);
}
const d = drive(ROADS.ring, 0, 100, false); let s0 = -1; for (let t = 0; t < d.time; t += 0.05) { assert.ok(d.done(t) >= s0 - 1e-6); s0 = d.done(t); } assert.ok(Math.abs(d.done(d.time) - 100) < 0.01);
assert.deepEqual(wrong, []);
console.log('drives: ok');
