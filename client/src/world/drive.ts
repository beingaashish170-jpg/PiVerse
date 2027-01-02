import { Vector3 } from 'three';
import { clamp, lerp, noise } from './kit.ts';
import { along, type Road } from './land.ts';

/**
 * How a bus drives: the front wheels follow the road, the rear ones are pulled after them, it brakes before a bend and
 * not in it, and the body leans, squats and nods on its springs. Nothing here draws; drive.check.ts drives every road.
 */

/** From the front axle to the rear one, and how far the front one is ahead of the bus's middle. */
export const WHEELBASE = 4.55, NOSE = 2;

const STEP = 0.12, BEFORE = 50, AFTER = 70, trails = new WeakMap<Road, Float32Array>(), f = new Vector3(), g = new Vector3();
/** Where the rear axle is for every place of the front one: it is dragged along, so it never slides sideways. */
function trail(r: Road) {
  let t = trails.get(r);
  if (!t) {
    const n = Math.ceil((r.len + BEFORE + AFTER) / STEP) + 1; t = new Float32Array(n * 2);
    along(r, -BEFORE, f); along(r, -BEFORE - 1, g); let x = f.x + (g.x - f.x) * WHEELBASE, z = f.z + (g.z - f.z) * WHEELBASE;
    for (let i = 0; i < n; i++) { along(r, i * STEP - BEFORE, f); const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz) || 1; x = f.x + (dx / d) * WHEELBASE; z = f.z + (dz / d) * WHEELBASE; t[i * 2] = x; t[i * 2 + 1] = z; }
    trails.set(r, t);
  }
  return t;
}
export type Pose = { front: Vector3; rear: Vector3; yaw: number; /** how far the front wheels are turned */ steer: number };
/** The bus's two axles when its middle is `s` metres along a road, each at the road's height, and the angle of its front wheels. */
export function axles(r: Road, s: number, o: Pose): Pose {
  const t = trail(r), at = s + NOSE, x = clamp((at + BEFORE) / STEP, 0, t.length / 2 - 1.001), i = Math.floor(x), k = x - i;
  along(r, at - WHEELBASE, o.rear); o.rear.x = lerp(t[i * 2]!, t[i * 2 + 2]!, k); o.rear.z = lerp(t[i * 2 + 1]!, t[i * 2 + 3]!, k);
  along(r, at + 0.6, f); along(r, at - 0.6, g); along(r, at, o.front);
  o.yaw = Math.atan2(o.front.x - o.rear.x, o.front.z - o.rear.z);
  const turn = Math.atan2(f.x - g.x, f.z - g.z) - o.yaw; o.steer = Math.atan2(Math.sin(turn), Math.cos(turn));
  return o;
}
export const pose = (): Pose => ({ front: new Vector3(), rear: new Vector3(), yaw: 0, steer: 0 });

/** How sharply a road bends here, in radians a metre: plus is to the left. */
export function bend(r: Road, s: number) {
  along(r, s + 3, f); along(r, s, g); const a = Math.atan2(f.x - g.x, f.z - g.z); along(r, s - 3, f); const b = Math.atan2(g.x - f.x, g.z - f.z);
  return Math.atan2(Math.sin(a - b), Math.cos(a - b)) / 3;
}

export type Drive = { time: number; /** metres done, and metres a second, after t seconds */ done: (t: number) => number; speed: (t: number) => number; /** when `u` of the way is done */ when: (u: number) => number };
/** Limits of the drive: top speed, pull, brakes and how hard it takes a bend. The second trip on a road is fast forward. */
const FEEL = { top: 21, pull: 5.2, brake: 5.4, grip: 13, ease: 0.7, most: 14 }, FAST = { top: 40, pull: 17, brake: 17, grip: 60, ease: 0.45, most: 7.4 };
export function drive(r: Road, start: number, end: number, quick: boolean): Drive {
  const { top, pull, brake, grip, ease, most } = quick ? FAST : FEEL, len = end - start, n = Math.max(8, Math.ceil(len / 0.5)), ds = len / n, v = new Float32Array(n + 1), clock = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) v[i] = Math.min(top, Math.sqrt(grip / Math.max(1e-4, Math.abs(bend(r, start + i * ds)))));
  v[0] = v[n] = 0;
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * pull * ds)); // no faster than the engine
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * brake * ds)); // slow enough for what is coming
  for (let i = 1; i <= n; i++) clock[i] = clock[i - 1]! + (2 * ds) / Math.max(0.3, v[i]! + v[i - 1]!);
  const hurry = Math.min(1, most / clock[n]!); if (hurry < 1) clock.forEach((c, i) => { clock[i] = c * hurry; }); // a long road is driven a little faster, not sat through
  const raw = (t: number) => { if (t <= 0) return 0; if (t >= clock[n]!) return len; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (clock[m]! <= t) a = m; else b = m; } return (a + (t - clock[a]!) / (clock[b]! - clock[a]!)) * ds; };
  // nobody stamps on a pedal: every change of speed is spread over `ease` seconds
  const rate = 60, N = Math.ceil((clock[n]! + ease) * rate), time = N / rate, W = Math.round(ease * rate), s = new Float32Array(N + 1);
  const sum = [0]; for (let i = 0; i <= N; i++) sum.push(sum[i]! + raw(i / rate));
  for (let i = 0; i <= N; i++) s[i] = (sum[i + 1]! - sum[Math.max(0, i - W)]!) / (W + 1);
  s[N] = len;
  const done = (t: number) => { const x = clamp(t * rate, 0, N - 1e-6), i = Math.floor(x); return lerp(s[i]!, s[i + 1]!, x - i); };
  return { time, done, speed: (t) => (t <= 0 || t >= time - 1e-3 ? 0 : (done(t + 0.03) - done(t - 0.03)) / 0.06), when: (u) => { let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (s[m]! < u * len) a = m; else b = m; } return b / rate; } };
}

/** The body on its springs: up and down, nose and tail, side to side. Each is a weight on a damped spring. */
export function springs() {
  const now = { heave: 0, pitch: 0, roll: 0 }, v = { heave: 0, pitch: 0, roll: 0 }, rough = (s: number) => noise(s * 0.55, 3) * 0.022 + noise(s * 1.9, 8) * 0.009;
  return {
    now,
    /** `push`: metres a second gained each second; `side`: the pull of the bend, plus to the bus's right; `s`: where it is, for the bumps. */
    tick(dt: number, speed: number, push: number, side: number, s: number) {
      const a = rough(s + NOSE), b = rough(s + NOSE - WHEELBASE), k = Math.min(1, speed / 5), hum = Math.sin(s * 9) * 0.002 * k + (speed < 0.3 ? 0.0015 : 0);
      const goal = { heave: ((a + b) / 2) * k + hum, pitch: clamp(-push * 0.0055, -0.035, 0.035) + ((b - a) / WHEELBASE) * k, roll: clamp(side * 0.0052, -0.054, 0.054) };
      for (let left = Math.min(dt, 0.25); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        for (const [c, w, z] of [['heave', 11, 0.42], ['pitch', 8.2, 0.34], ['roll', 7.2, 0.38]] as const) { v[c] += ((goal[c] - now[c]) * w * w - 2 * z * w * v[c]) * h; now[c] += v[c] * h; }
      }
    },
  };
}
