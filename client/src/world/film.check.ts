import { strict as assert } from 'node:assert';
import { PerspectiveCamera, Vector3 } from 'three';
import { curve, plan, shoot, SOLID } from './film.ts';
import { kindOf, type Place } from './journey.ts';
import { along, ground, ROADS } from './land.ts';
import { STAND } from './places.ts';

const mid = curve([0, 1, 2], [0, 5, 5]);
assert.equal(mid(1), 5); assert.ok([1.2, 1.5, 1.9].every((t) => mid(t) <= 5 + 1e-9), 'a shot that should rest never swings past its mark');

/** Runs every film there is, on a wide screen and on a phone, and measures the camera as a grip would: no jolts, no walls, no lost bus. */
const all: Place[] = ['landing', 'stop', 'home', 'trek', 'training', 'board', 'tea', 'medals', 'office'], loud = process.argv.includes('-v'), wrong: string[] = [];
const eye = new Vector3(), look = new Vector3(), was = new Vector3(), dir = new Vector3(), wasDir = new Vector3(), bus = new Vector3(), a = new Vector3(), b = new Vector3(), DT = 1 / 30;
/** Is there a building between the camera and this point? Its walls are a little inside the round the camera keeps clear of. */
const behind = (x: number, y: number, z: number) => SOLID.some(([cx, cz, r, top]) => { for (let k = 0.04; k < 0.97; k += 0.03) if (Math.hypot(eye.x + (x - eye.x) * k - cx, eye.z + (z - eye.z) * k - cz) < r * 0.8 && eye.y + (y - eye.y) * k < ground(cx, cz) + top) return true; return false; });
for (const from of all) for (const to of all) for (const quick of [false, true]) for (const tall of [false, true]) for (const fork of from === 'home' && (to === 'trek' || to === 'training') ? [false, true] : [false]) {
  const kind = kindOf(from, to); if (!kind) continue;
  const f = plan(from, to, kind, quick, fork), road = ROADS[f.road], cam = new PerspectiveCamera(50, tall ? 0.46 : 1.7, 0.1, 900), name = `${from}>${to}${quick ? ' quick' : ''}${tall ? ' tall' : ''}${fork ? ' from the fork' : ''}`;
  const at = ['', '', '', '']; let hid = 0, hidden = 0; let fast = 0, turn = 0, low = 99, near = 99, out = 0, n = 0, busWas = f.bus(0);
  for (let t = 0; t <= f.over; t += DT) {
    cam.fov = shoot(f, t, tall, eye, look); dir.subVectors(look, eye).normalize();
    const s = f.bus(t); assert.ok(s >= busWas - 1e-6, `${name}: the bus rolled back`); if (s - busWas > 52 * DT) wrong.push(`${name}: the bus jumped, ${((s - busWas) / DT).toFixed(0)} m/s`); busWas = s;
    if (t > 0) { const v = eye.distanceTo(was) / DT, w = (dir.angleTo(wasDir) * 180) / Math.PI / DT; if (v > fast) { fast = v; at[0] = t.toFixed(1); } if (w > turn) { turn = w; at[1] = t.toFixed(1); } }
    was.copy(eye); wasDir.copy(dir);
    low = Math.min(low, eye.y - ground(eye.x, eye.z));
    // how far it is from the bus's side, in the bus's own directions
    along(road, s + 2.3, a); along(road, s - 2.3, b); bus.addVectors(a, b).multiplyScalar(0.5); const yaw = Math.atan2(a.x - b.x, a.z - b.z), dx = eye.x - bus.x, dz = eye.z - bus.z, along_ = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)), across = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
    const gap = Math.max(along_ - 4.1, across - 1.25, eye.y - bus.y - 3.9); if (gap < near) { near = gap; at[2] = t.toFixed(1); }
    // a building may slip past in front of the bus, but not hide it: both its ends out of sight behind something, for longer than a blink
    if (t >= f.aboard && t < f.land) { hid = [-3.4, 3.4].every((e) => behind(bus.x + Math.sin(yaw) * e, bus.y + 2.6, bus.z + Math.cos(yaw) * e)) ? hid + DT : 0; if (hid > hidden) { hidden = hid; at[3] = t.toFixed(1); } }
    { const g = STAND.gate, gx = eye.x - g.x, gz = eye.z - g.z, u = gx * Math.cos(g.ry) - gz * Math.sin(g.ry), v_ = gx * Math.sin(g.ry) + gz * Math.cos(g.ry), up = eye.y - g.y; if (Math.abs(u) < 6.6 && Math.abs(v_) < 2.7 && up > 3.9 && up < 11.5) wrong.push(`${name}: in the roof of the main gate at ${t.toFixed(1)} s, ${up.toFixed(1)} m up`); }
    for (const [x, z, r, top] of SOLID) if (Math.hypot(eye.x - x, eye.z - z) < r && eye.y < ground(x, z) + top) wrong.push(`${name}: inside a building at ${t.toFixed(1)} s`);
    if (t >= f.aboard && t < f.land) { cam.aspect = tall ? 0.46 : 1.7; cam.position.copy(eye); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const p = [0, 3.4, -3.4].map((e) => bus.clone().add(new Vector3(Math.sin(yaw) * e, 1.8, Math.cos(yaw) * e)).project(cam)); n++; if (!p.some((q) => q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1.05)) out++; }
  }
  if (loud) console.log(name.padEnd(28), `${f.over.toFixed(1)}s late ${f.late.toFixed(1)}`, `fastest ${fast.toFixed(0)} m/s at ${at[0]}`, `turn ${turn.toFixed(0)}°/s at ${at[1]}`, `ground ${low.toFixed(1)}`, `bus ${near.toFixed(1)}`, `unseen ${((out / Math.max(1, n)) * 100).toFixed(0)}%`);
  if (hidden > 0.5) wrong.push(`${name}: a building hides the bus for ${hidden.toFixed(1)} s, until ${at[3]} s`);
  if (f.late > 0.6) wrong.push(`${name}: too many shots, one comes ${f.late.toFixed(1)} s late`);
  if (fast > 75) wrong.push(`${name}: the camera jolts, ${fast.toFixed(0)} m/s at ${at[0]} s`);
  if (turn > 180) wrong.push(`${name}: the camera whips round, ${turn.toFixed(0)}°/s at ${at[1]} s`);
  if (low < 0.6) wrong.push(`${name}: the camera is in the ground`);
  if (near < 0.35) wrong.push(`${name}: the camera is in the bus (${near.toFixed(2)} at ${at[2]} s)`);
  if (out / n > 0.12) wrong.push(`${name}: the bus is out of the picture for ${((out / n) * 100).toFixed(0)}% of the road`);
}
assert.deepEqual([...new Set(wrong)], []);
console.log('films: ok');
