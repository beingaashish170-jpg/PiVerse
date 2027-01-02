import { Quaternion, Vector3 } from 'three';
import type { Bus } from '../bus';
import { cues } from '../stage';
import { C, clamp, lerp, M, Mold } from '../kit';
import type { Person } from './cast';
import { driver } from './driver';
import { nearest } from './grid';
import { pad, walking, type Near } from './pad';
import { openPhysics, STEP, type BusPose } from './physics';
import { WAYS, type Spot } from './places';
import { BELL_AT, wheelZ, WHEELS_X, type Props } from './props';
import type { Village } from './village';

/** The student on foot: keys or a thumb move them, the physics keeps them on the ground and out of the walls, and the camera comes after. The bus goes its rounds meanwhile. */
const KEYS: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export async function openExplore(v: Village, bus: Bus, props: Props, from: { x: number; z: number; yaw: number }, touch: boolean) {
  const ph = await openPhysics(v.grid, v.people.souls.length), man = driver(ph), at = nearest(v.grid, from.x, from.z, 6) ?? [1, 9]; ph.put(at[0], at[1], from.yaw);
  const made = new Mold(0); made.ball(0.13, C.snow, 0, 0, 0); for (let i = 0; i < 6; i++) { const t = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][i]!; made.ball(0.055, C.night, t[0]! * 0.09, t[1]! * 0.09, t[2]! * 0.09); }
  const ball = made.mesh(M.soft); ball.matrixAutoUpdate = true; ball.castShadow = false; v.group.add(ball);
  const held = new Set<string>(), eye = new Vector3(), look = new Vector3(), a = new Vector3(), q0 = new Quaternion(), q1 = new Quaternion(), me = ph.walker;
  let yaw = from.yaw + Math.PI, tilt = 0.24, far = touch ? 5.4 : 4.7, left = 0, calm = 0, seat: { s: Spot; t: number; up: number; x: number; z: number; from: number } | null = null, wave = 0, gone = 0;
  let was = { x: me.x, y: me.y, z: me.z, yaw: me.yaw }, old: BusPose = ph.bus(), nu = old; let y = me.y;
  const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  const down = (e: KeyboardEvent) => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (KEYS[e.code]) { held.add(e.code); e.preventDefault(); } else if (e.code.startsWith('Shift')) held.add('run'); };
  const up = (e: KeyboardEvent) => { held.delete(e.code); if (e.code.startsWith('Shift')) held.delete('run'); }, none = () => { held.clear(); pad.x = pad.y = 0; };
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', none);

  /** What one can do here. The nearest thing wins. */
  function near(): Near | null {
    if (seat) return seat.up ? null : 'stand';
    let best: Near | null = null, d = 99; const offer = (n: Near, x: number, z: number, r: number) => { const k = Math.hypot(me.x - x, me.z - z); if (k < r && k / r < d) { d = k / r; best = n; } };
    for (const w of WAYS) if (w.id !== 'tickets') offer(w.id, w.x, w.z, w.r);
    if (man.vehicle.open >= 0) { a.set(2.1, 0, 2.95).applyMatrix4(bus.root.matrixWorld); offer('tickets', a.x, a.z, 1.9); }
    offer('bell', BELL_AT.x, BELL_AT.z, 1.3); for (let i = 0; i < 6; i++) offer('wheels', WHEELS_X, wheelZ(i), 0.9);
    const s = v.spotNear(me.x, me.z); if (s) offer(s.act === 'tea' ? 'chiya' : 'sit', s.x, s.z, 1.5);
    return best;
  }
  /** Where to look at someone seated from: their face if there is room, else the side with the most. */
  const sideOf = (s: Spot) => { let best = s.yaw, room = 0; for (const o of [0.7, -0.7, 0.2, 1.4, -1.4, 2.2, -2.2, 3.1]) { const w = s.yaw + o, k = ph.clear(s.x, v.floor(s.x, s.z) + 1.15, s.z, Math.sin(w) * 0.95, 0.3, Math.cos(w) * 0.95, 3.2); if (k > room + 0.3) { room = k; best = w; } } return best; };
  walking.act = () => {
    const n = walking.get().near;
    if (n === 'bell') { props.ring(); cues.say('bell'); wave = 1.2; } else if (n === 'wheels') { for (let i = 0; i < 6; i++) if (Math.abs(me.z - wheelZ(i)) < 1) props.spin(i, 9); cues.say('wheel'); wave = 0.9; }
    else if (n === 'sit' || n === 'chiya') { const s = v.spotNear(me.x, me.z); if (s) { seat = { s, t: 0, up: 0, x: me.x, z: me.z, from: sideOf(s) }; calm = 0; tilt = Math.max(tilt, 0.3); } } else if (n === 'stand' && seat) seat.up = 1e-3;
  };
  const others = () => { const l = v.people.souls.filter((s) => !s.away && s.doing !== 'boarding' && s.doing !== 'getting off').map((s) => ({ x: s.x, z: s.z, vx: Math.sin(s.yaw) * s.speed, vz: Math.cos(s.yaw) * s.speed })); l.push({ x: me.x, z: me.z, vx: Math.sin(me.yaw) * me.speed, vz: Math.cos(me.yaw) * me.speed }); return l; };

  return {
    vehicle: man.vehicle, ph, man, eye, look,
    get me() { return { x: me.x, z: me.z, speed: me.speed }; }, get yaw() { return me.yaw; },
    /** One picture on: `body` is the student's figure. */
    tick(dt: number, clock: number, body: Person) {
      // the view follows a drag, and drifts back behind the student while they walk straight on
      if (pad.dx || pad.dy) { yaw -= pad.dx * 0.0052; tilt = clamp(tilt + pad.dy * 0.004, -0.12, 0.95); pad.dx = pad.dy = 0; calm = 1.6; }
      let x = pad.x, z = pad.y; for (const k of held) { const d = KEYS[k]; if (d) { x += d[0]; z += d[1]; } } const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; }
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), gx = fx * z - fz * x, gz = fz * z + fx * x, run = held.has('run') || pad.run;
      if (seat && n > 0.3 && seat.t > 1.1 && !seat.up) seat.up = 1e-3;
      calm = Math.max(0, calm - dt); if (n > 0.2 && !calm && !seat) yaw = turnTo(yaw, me.yaw + Math.PI, 1 - Math.exp(-dt * (Math.abs(x) > 0.8 && z < 0.2 ? 0.9 : 1.5) * (z < -0.5 ? 0 : 1)));
      if (seat && !seat.up && !calm && seat.t < 4) yaw = turnTo(yaw, seat.from, 1 - Math.exp(-dt * 1.8)); // round to their face
      // the world moves in even steps, however the screen does
      left = Math.min(left + dt, STEP * 5);
      while (left >= STEP) {
        left -= STEP; was = { x: me.x, y: me.y, z: me.z, yaw: me.yaw }; old = nu;
        if (!seat) ph.walk(gx, gz, run); man.step(STEP, others(), v.people.souls.some((s) => s.doing === 'boarding' || s.doing === 'getting off')); ph.people(v.people.souls); ph.step(); nu = ph.bus();
      }
      if (!seat && (gone += me.speed * dt) > 0.8) { gone = 0; cues.say('step'); }
      const k = left / STEP, o = body.root; bus.from({ ...nu, x: lerp(old.x, nu.x, k), y: lerp(old.y, nu.y, k), z: lerp(old.z, nu.z, k), q: q0.set(...old.q).slerp(q1.set(...nu.q), k).toArray() as BusPose['q'] }); bus.root.updateMatrixWorld(); bus.doors(man.doors); bus.signal({ ...man.lights, head: nu.speed > 0.5 }, clock);
      if (seat) { // down onto the bench, or a glass of tea, and up again
        const s = seat.s, back = seat.up > 0; if (back) seat.up += dt; seat.t += dt; const e = clamp(back ? 1 - seat.up : seat.t), g = e * e * (3 - 2 * e);
        o.position.set(lerp(seat.x, s.x, g), lerp(y, v.floor(s.x + Math.sin(s.yaw) * 0.45, s.z + Math.cos(s.yaw) * 0.45), g), lerp(seat.z, s.z, g)); o.rotation.y = turnTo(o.rotation.y, s.yaw, 1 - Math.exp(-dt * 7)); body.pose = back ? 'standup' : seat.t < 1.1 ? 'sitdown' : s.act === 'tea' ? 'drink' : 'sit'; body.speed = 0;
        if (back && seat.up >= 1) { ph.put(seat.x, seat.z, s.yaw); was = { x: me.x, y: me.y, z: me.z, yaw: me.yaw }; seat = null; }
      } else {
        const ny = lerp(was.y, me.y, k); y = Math.abs(ny - y) > 1 ? ny : lerp(y, ny, 1 - Math.exp(-dt * 18)); o.position.set(lerp(was.x, me.x, k), y, lerp(was.z, me.z, k)); o.rotation.y = turnTo(was.yaw, me.yaw, k); wave = Math.max(0, wave - dt);
        body.pose = me.speed > 0.15 ? 'walk' : wave > 0 ? 'reach' : 'idle'; body.speed = me.speed;
      }
      const f = ph.ball(); ball.position.set(f.p.x, f.p.y, f.p.z); ball.quaternion.set(f.q.x, f.q.y, f.q.z, f.q.w);
      // the camera stays on this side of whatever is solid, comes closer at once and goes back slowly
      const p = o.position, h = seat ? 1.15 : 1.5, c = Math.cos(tilt), dx = Math.sin(yaw) * c, dy = Math.sin(tilt), dz = Math.cos(yaw) * c, want = touch ? 5.4 : 4.7, can = ph.clear(p.x, p.y + h, p.z, dx, dy, dz, want); far = can < far ? Math.max(can, 0.7) : Math.min(can, far + dt * 3.2);
      look.set(p.x, p.y + h, p.z); eye.set(p.x + dx * far, p.y + h + dy * far, p.z + dz * far); eye.y = Math.max(eye.y, v.floor(eye.x, eye.z) + 0.35); o.visible = far > 1;
      walking.set({ near: near() });
    },
    close() { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', none); none(); walking.act = null; walking.set({ ready: false, near: null }); ball.removeFromParent(); ball.geometry.dispose(); ph.close(); },
  };
}
export type Explore = Awaited<ReturnType<typeof openExplore>>;
/** Where a walk begins when the student has not been out yet: in the middle of the square, the bus behind them. */
export const DOORSTEP = { x: 2.2, z: 6.6, yaw: Math.PI };
