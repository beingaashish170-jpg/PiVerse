import { Group, InstancedMesh, Matrix4, Mesh } from 'three';
import { clamp, C, M, Mold } from '../kit.ts';
import { ground } from '../land.ts';

/**
 * The things in the square that answer: the temple's bell, a row of prayer wheels, and the doors people go in and out by.
 * `fixed` is what holds them, and never moves: the walk map knows it.
 */
const BELL = { x: 10.6, z: -7.4 }, ROW = { x: -11.3, z: -1.2, n: 6, gap: 0.78 };
export const BELL_AT = { x: BELL.x, z: BELL.z + 1.15 };
export const wheelZ = (i: number) => ROW.z + (i - (ROW.n - 1) / 2) * ROW.gap;
export const WHEELS_X = ROW.x + 0.95;
const TAU = Math.PI * 2;

export function buildProps() {
  const fixed = new Group(), moving = new Group(), m = new Mold(), by = ground(BELL.x, BELL.z), wy = ground(ROW.x, ROW.z);
  m.at(BELL.x, by, BELL.z, 0, () => { // two stone posts with a carved beam, after the great bell of Patan
    m.box(2.5, 0.35, 1.3, C.stone, 0, -0.1, 0); for (const s of [-1, 1]) { m.box(0.34, 2.3, 0.34, C.stoneLt, s * 0.95, 0.25, 0); m.box(0.46, 0.16, 0.46, C.stoneDk, s * 0.95, 2.5, 0); }
    m.box(2.5, 0.22, 0.3, C.woodDk, 0, 2.62, 0); m.at(0, 2.84, 0, 0, () => { m.box(2.9, 0.1, 1.3, C.tile, 0, 0, 0); m.box(1.9, 0.12, 0.8, C.tileDk, 0, 0.1, 0); m.cone(0.13, 0.42, C.gold, 0, 0.22, 0, 6); });
  });
  m.at(ROW.x, wy, ROW.z, Math.PI / 2, () => {
    const w = ROW.n * ROW.gap + 0.3; m.box(w, 0.6, 0.7, C.stone, 0, -0.15, 0); m.box(w + 0.1, 0.08, 0.8, C.stoneLt, 0, 0.45, 0);
    for (const x of [-w / 2 + 0.07, w / 2 - 0.07]) m.box(0.13, 1.35, 0.13, C.woodDk, x, 0.45, 0); m.box(w + 0.3, 0.1, 1, C.tile, 0, 1.78, 0); m.box(w - 0.1, 0.1, 0.5, C.tileDk, 0, 1.87, 0);
  });
  fixed.add(m.mesh());

  const b = new Mold(0.01); b.post(0.4, 0.3, 0.14, C.gold, 0, -1.02, 0, 14); b.post(0.3, 0.24, 0.5, C.gold, 0, -0.9, 0, 14); b.ball(0.24, C.gold, 0, -0.4, 0, 0.7); b.post(0.035, 0.035, 0.28, C.woodDk, 0, -0.26, 0, 6); b.ball(0.07, C.woodDk, 0, -1.06, 0);
  const bell = b.mesh(M.soft); bell.position.set(BELL.x, by + 2.62, BELL.z); moving.add(bell);
  const c = new Mold(0.01); c.post(0.27, 0.27, 0.8, C.gold, 0, 0, 0, 12); for (const y of [0.06, 0.68]) c.post(0.285, 0.285, 0.07, C.lali, 0, y, 0, 12); for (let i = 0; i < 8; i++) c.box(0.07, 0.34, 0.02, C.woodDk, Math.sin((i / 8) * TAU) * 0.268, 0.23, Math.cos((i / 8) * TAU) * 0.268, (i / 8) * TAU); c.post(0.025, 0.025, 1.05, C.woodDk, 0, -0.1, 0, 5);
  const cyl = c.mesh(M.soft), drums = new InstancedMesh(cyl.geometry, cyl.material, ROW.n), turn = new Matrix4(), angle = Array<number>(ROW.n).fill(0), speed = Array<number>(ROW.n).fill(0); drums.frustumCulled = false; moving.add(drums);
  const draw = (i: number) => { drums.setMatrixAt(i, turn.makeRotationY(angle[i]!).setPosition(ROW.x, wy + 0.62, wheelZ(i))); }; for (let i = 0; i < ROW.n; i++) draw(i);
  moving.traverse((o) => { o.castShadow = false; });
  let swing = 0, t = 0;

  // a doorway that stands open for a moment: three are enough for everyone
  const dark = new Mold(0); dark.box(1.1, 1.95, 0.03, '#1D1420', 0, 0, 0); const wood = new Mold(0.01); wood.box(0.53, 1.93, 0.05, C.woodDk, 0.265, 0, 0); wood.box(0.4, 0.7, 0.07, C.wood, 0.265, 0.2, 0); wood.box(0.4, 0.7, 0.07, C.wood, 0.265, 1.05, 0);
  const dg = dark.mesh(), lg = wood.mesh(), ways = Array.from({ length: 3 }, () => { const g = new Group(), l = new Mesh(lg.geometry, lg.material), r = new Mesh(lg.geometry, lg.material); g.add(new Mesh(dg.geometry, dg.material), l, r); l.position.set(-0.55, 0, 0.05); r.position.set(0.55, 0, 0.05); r.rotation.y = Math.PI; g.visible = false; moving.add(g); return { g, l, r, open: 0, hold: 0 }; });

  return {
    fixed, moving,
    ring() { swing = 0.5; t = 0; },
    spin(i: number, by_ = 7) { speed[i] = Math.max(speed[i]!, by_); },
    /** Someone goes through the door at (x, y, z), seen from outside along `yaw`. */
    door(x: number, y: number, z: number, yaw: number) {
      const w = ways.find((k) => k.hold > 0 && Math.hypot(k.g.position.x - x, k.g.position.z - z) < 0.5) ?? ways.find((k) => k.hold <= 0 && k.open === 0); if (!w) return;
      w.g.position.set(x, y, z); w.g.rotation.y = yaw; w.g.visible = true; w.hold = 1.5;
    },
    tick(dt: number, passers: { x: number; z: number; speed: number }[]) {
      t += dt; if (swing > 0.002) { swing *= Math.exp(-dt * 0.55); bell.rotation.x = Math.sin(t * 3.3) * swing; }
      for (const p of passers) if (p.speed > 0.3 && p.x - ROW.x > 0.4 && p.x - ROW.x < 1.25) for (let i = 0; i < ROW.n; i++) if (Math.abs(p.z - wheelZ(i)) < 0.35) this.spin(i, 5); // a hand on each wheel in passing
      let moved = false; for (let i = 0; i < ROW.n; i++) if (speed[i]! > 0.02) { angle[i] = (angle[i]! + speed[i]! * dt) % TAU; speed[i]! *= Math.exp(-dt * 0.5); draw(i); moved = true; } if (moved) drums.instanceMatrix.needsUpdate = true;
      for (const w of ways) { if (!w.g.visible) continue; w.hold -= dt; w.open = clamp(w.open + (w.hold > 0 ? dt : -dt) * 2.6); w.l.rotation.y = -w.open * 1.7; w.r.rotation.y = Math.PI + w.open * 1.7; if (w.hold <= 0 && w.open === 0) w.g.visible = false; }
    },
  };
}
export type Props = ReturnType<typeof buildProps>;
