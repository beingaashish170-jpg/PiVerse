import { Group, Mesh, type Object3D } from 'three';
import { axles, pose, springs, WHEELBASE } from './drive';
import { board, C, lerp, M, Mold, ring } from './kit';
import type { Road } from './land';

/**
 * The PiVerse bus: front toward +z, standing on y = 0, its door on the left (+x), as buses are in Nepal.
 * It is painted like the ones on the highway: a bright body, a decorated brow over the windscreen, and luggage on the roof.
 */
export type Bus = {
  root: Group; lamp: Object3D;
  doors: (open: number) => void;
  /** Stands or drives `s` metres along a road: the front axle on it, the rear one drawn after it, every wheel turned as far as it has rolled. */
  at: (r: Road, s: number) => void;
  /** The body on its springs, `dt` seconds on. speed in m/s, push: speeding up (+) or braking (-) in m/s each second. The pull of a bend comes from how it is turning. */
  sway: (dt: number, speed: number, push?: number) => void;
};

export function buildBus(): Bus {
  const root = new Group(), hull = new Group(), m = new Mold(0.015), lit = new Mold(0.01), soft = new Mold(0.01);
  const L = 8.2, W = 2.5;
  // chassis, body, window band, roof
  m.box(W - 0.2, 0.3, L - 0.3, C.night, 0, 0.42, 0);
  m.box(W, 0.98, L, C.sky, 0, 0.62, 0); m.box(W + 0.03, 0.2, L + 0.03, C.lali, 0, 0.95, 0); m.box(W + 0.035, 0.08, L + 0.035, C.glow, 0, 1.16, 0);
  m.box(W - 0.06, 1.02, L - 0.1, C.glass, 0, 1.6, 0);
  m.box(W, 0.34, L, C.snow, 0, 2.6, 0); m.box(W - 0.25, 0.14, L - 0.3, C.snow, 0, 2.93, 0); m.box(W + 0.03, 0.09, L + 0.03, C.peach, 0, 2.62, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) if (!(s === 1 && i === 6)) m.box(0.07, 1.04, 0.14, C.snow, s * (W / 2 - 0.02), 1.59, -3.98 + i * 1.12);
  for (const x of [-1.16, 1.16]) for (const z of [-4.02, 4.02]) m.box(0.2, 1.04, 0.2, C.snow, x, 1.59, z);
  // marigold-coloured triangles along the skirt, the way every highway bus is painted
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const z = -3.8 + i * 0.44; if (s === 1 && z > 2.3) continue; m.add(ring(0.12, 0.028, 4), i % 2 ? C.glow : C.snow, s * (W / 2 + 0.02), 1.38, z, 1, 1, 1, 0, Math.PI / 2); }
  // face: windscreen, brow, grille, lamps, bumper, garland, mirrors
  m.box(2.16, 1.05, 0.05, '#5D7FC0', 0, 1.6, L / 2); m.box(0.05, 1.05, 0.07, C.night, 0, 1.6, L / 2 + 0.01);
  for (const s of [-1, 1]) m.bar([s * 0.5, 1.63, L / 2 + 0.07], [s * 0.16, 2.2, L / 2 + 0.07], 0.018, C.night);
  m.box(2.3, 0.46, 0.34, C.lali, 0, 2.72, L / 2 - 0.02); m.box(1.2, 0.5, 0.06, C.night, 0, 0.72, L / 2 + 0.02);
  for (let i = 0; i < 4; i++) m.box(1.1, 0.045, 0.05, C.stoneLt, 0, 0.8 + i * 0.1, L / 2 + 0.06);
  m.box(W + 0.12, 0.24, 0.24, C.snow, 0, 0.4, L / 2 + 0.04); m.box(W + 0.12, 0.24, 0.24, C.snow, 0, 0.4, -L / 2 - 0.04);
  for (const s of [-1, 1]) {
    lit.post(0.18, 0.18, 0.06, '#FFF3CF', s * 0.92, 0.97, L / 2 + 0.05, 12, Math.PI / 2); m.add(ring(0.2, 0.035, 12), C.stoneLt, s * 0.92, 1, L / 2 + 0.05);
    lit.box(0.16, 0.26, 0.05, '#FF6A5A', s * 1.05, 0.95, -L / 2 - 0.01);
    m.bar([s * 1.2, 2.45, L / 2 - 0.1], [s * 1.5, 2.35, L / 2 + 0.25], 0.03, C.night); m.box(0.12, 0.42, 0.2, C.night, s * 1.52, 1.98, L / 2 + 0.26);
  }
  for (let i = 0; i <= 14; i++) { const x = -1 + i / 7; m.ball(0.075, i % 2 ? C.glow : '#F07B2E', x, 1.62 - 0.26 * (1 - x * x), L / 2 + 0.1); }
  // the back: window, ladder and the words every truck carries
  m.box(1.7, 0.8, 0.05, '#4B62A0', 0, 1.68, -L / 2); for (const x of [0.75, 1.05]) m.bar([x, 0.7, -L / 2 - 0.12], [x, 3.1, -L / 2 - 0.12], 0.03, C.stoneLt); for (let i = 0; i < 6; i++) m.bar([0.75, 0.9 + i * 0.4, -L / 2 - 0.12], [1.05, 0.9 + i * 0.4, -L / 2 - 0.12], 0.025, C.stoneLt);
  // roof rack and what travels on it
  for (const s of [-1, 1]) { m.bar([s * 1.02, 3.32, -3.5], [s * 1.02, 3.32, 2.1], 0.03, C.stoneLt); for (let i = 0; i < 6; i++) m.bar([s * 1.02, 3.05, -3.5 + i * 1.12], [s * 1.02, 3.32, -3.5 + i * 1.12], 0.025, C.stoneLt); }
  m.box(1.1, 0.55, 0.8, '#B4623F', -0.35, 3.07, -2.8); m.box(0.7, 0.42, 1, C.dusk, 0.55, 3.07, -2.5, 0.1); m.box(1.3, 0.38, 0.7, C.ochre, 0.1, 3.07, -1.4, -0.08); m.post(0.3, 0.3, 1.3, C.leaf, -0.6, 2.75, -0.35, 8, Math.PI / 2, 0); m.box(0.8, 0.5, 0.6, C.lali, 0.45, 3.07, -0.4); m.ball(0.34, C.woodLt, -0.45, 3.35, 0.7, 0.85);
  // inside, seen through the open door: floor, steps, seats
  m.box(0.9, 0.06, 1.1, C.stoneDk, 0.85, 0.66, 2.95);
  // the doorway itself: dark, with a warm light over the steps
  m.box(0.08, 2.0, 1.1, '#141B45', W / 2 - 0.015, 0.58, 2.95); lit.box(0.04, 0.08, 0.9, C.lit, W / 2 + 0.03, 2.5, 2.95);
  m.box(0.05, 0.12, 1.0, C.glow, W / 2 + 0.035, 0.6, 2.95); m.box(0.05, 0.1, 1.0, C.woodLt, W / 2 + 0.035, 0.95, 2.95);
  // wheel arches
  for (const s of [-1, 1]) for (const z of [-2.55, 2]) m.post(0.6, 0.6, 0.06, C.night, s * (W / 2 + 0.01), 0.5, z, 14, 0, Math.PI / 2);
  hull.add(m.mesh(), lit.mesh(M.lit)); if (!soft.empty) hull.add(soft.mesh(M.soft));
  const sign = board([{ t: 'पाइभर्स  π', size: 0.3, ne: true }], { w: 1.9, h: 0.38, bg: C.night, fg: C.glow, px: 128 }); sign.position.set(0, 2.95, L / 2 + 0.16); hull.add(sign);
  const back = board([{ t: 'फेरि भेटौंला', size: 0.24, ne: true }], { w: 1.5, h: 0.3, bg: C.lali, fg: C.snow, px: 128 }); back.position.set(-0.2, 1.33, -L / 2 - 0.02); back.rotation.y = Math.PI; hull.add(back);
  const side = [1, -1].map((s) => { const b = board([{ t: 'PiVerse', size: 0.3 }], { w: 1.6, h: 0.36, bg: C.snow, fg: C.night, px: 96 }); b.position.set(s * (W / 2 + 0.03), 2.78, s === 1 ? -1.2 : 0); b.rotation.y = (s * Math.PI) / 2; return b; });
  hull.add(...side);

  // two folding door leaves
  const leaves = [-1, 1].map((s) => {
    const g = new Group(), d = new Mold(0.01);
    d.box(0.06, 1.9, 0.53, C.sky, 0, 0, -s * 0.265); d.box(0.07, 0.95, 0.37, '#7FA3DC', 0, 0.85, -s * 0.265); d.box(0.07, 0.1, 0.53, C.lali, 0, 0.36, -s * 0.265);
    g.add(d.mesh()); g.position.set(W / 2 + 0.05, 0.64, 2.95 + s * 0.53); hull.add(g); return g;
  });
  const wheel = new Mold(0.01);
  wheel.post(0.5, 0.5, 0.3, '#2A2A35', 0, -0.15, 0, 16); wheel.post(0.27, 0.27, 0.34, C.stoneLt, 0, -0.17, 0, 10); for (let i = 0; i < 5; i++) wheel.ball(0.05, C.night, Math.cos(i * 1.257) * 0.17, 0.18, Math.sin(i * 1.257) * 0.17);
  const wg = wheel.geometry(), wheels: Mesh[] = [], steer: Group[] = [];
  for (const s of [-1, 1]) for (const z of [-2.55, 2]) { const hub = new Group(), w = new Mesh(wg, M.flat); hub.rotation.z = -s * (Math.PI / 2); hub.position.set(s * 1.13, 0.5, z); hub.add(w); wheels.push(w); w.userData.s = s;
    const arm = new Group(); arm.position.copy(hub.position); hub.position.set(0, 0, 0); arm.add(hub); root.add(arm); if (z > 0) steer.push(arm);
  }
  root.add(hull);
  const lamp = new Group(); lamp.position.set(0, 1, L / 2 + 0.3); root.add(lamp);
  root.traverse((o) => { o.castShadow = false; }); // it moves, and the shadows are baked: it carries its own soft one
  const now = pose(), body = springs();
  let on: Road | null = null, s0 = 0, yaw = 0, off = 0, offAt = 0, yawRate = 0;
  return {
    root, lamp,
    doors(open) { leaves[0]!.rotation.y = -open * 1.45; leaves[1]!.rotation.y = open * 1.45; },
    at(r, s) {
      axles(r, s, now);
      const mid = 2 / WHEELBASE, x = lerp(now.front.x, now.rear.x, mid), z = lerp(now.front.z, now.rear.z, mid);
      // the same spot on another road: whatever angle it stood at there is driven out over the first metres, never corrected on the spot
      if (r !== on) { const d = yaw - now.yaw, near = on !== null && Math.hypot(x - root.position.x, z - root.position.z) < 1.5; off = near ? Math.atan2(Math.sin(d), Math.cos(d)) : 0; offAt = s; on = r; }
      const left = off * Math.max(0, 1 - Math.abs(s - offAt) / 9), was = yaw; yaw = now.yaw + left;
      const turned = Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was)); yawRate = Math.abs(s - s0) > 1e-4 && Math.abs(s - s0) < 6 ? turned / (s - s0) : 0; s0 = s;
      root.position.set(x, lerp(now.front.y, now.rear.y, mid) + 0.06, z);
      root.rotation.set(-Math.atan2(now.front.y - now.rear.y, WHEELBASE), yaw, 0, 'YXZ');
      for (const k of steer) k.rotation.y = Math.max(-0.75, Math.min(0.75, now.steer - left));
      for (const w of wheels) w.rotation.y = -w.userData.s * (s / 0.5);
    },
    sway(dt, speed, push = 0) {
      body.tick(dt, speed, push, yawRate * speed * speed, s0);
      hull.position.y = body.now.heave; hull.rotation.x = body.now.pitch; hull.rotation.z = body.now.roll;
    },
  };
}
