import { Group, type Mesh, Vector3 } from 'three';
import { stupa, flags } from './town.ts';
import { C, lerp, M, Mold, noise, reseed, ring, rnd } from './kit.ts';
import { AT, face, ground } from './land.ts';

/** The Hall of Achievers: a crag above the viewpoint, and on it the stone podium of the grade's three best climbers, with the real peaks behind them. */
export const SUMMIT = { x: AT.summit[0], z: AT.summit[1], y: 34, yaw: -21 };
const RAD = Math.PI / 180, TURN = SUMMIT.yaw * RAD, SIDE = [0, -2.95, 2.95], TALL = [2.9, 2.2, 1.6], FRONT = 1.32;
/** A point given in the podium's own directions: x along it, z toward the student who looks at it. */
const onTop = (x: number, y: number, z: number, o = new Vector3()) => o.set(SUMMIT.x + x * Math.cos(TURN) + z * Math.sin(TURN), SUMMIT.y + y, SUMMIT.z - x * Math.sin(TURN) + z * Math.cos(TURN));

function crag(m: Mold) {
  const seg = 15, low = ground(SUMMIT.x, SUMMIT.z) - 6, levels = [0, 0.16, 0.34, 0.55, 0.74, 0.9, 1], wide = [30, 23, 18, 14.6, 12, 10.6, 8.8];
  const at = (i: number, j: number): [number, number, number] => { const a = (j / seg) * Math.PI * 2, last = i === levels.length - 1, r = wide[i]! * (1 + 0.2 * noise(Math.cos(a) * 1.7 + 3, Math.sin(a) * 1.7 + 3) + (last ? 0.03 : 0.09) * noise(j * 1.7, i * 1.3, 5)); const back = 1 - levels[i]!; /* its foot runs out to the north-east, away from the viewpoint */ return [Math.cos(a) * r + 9 * back, lerp(low, SUMMIT.y - 0.12, levels[i]!) + (last || !i ? 0 : 1.6 * noise(j, i, 9)), Math.sin(a) * r - 12 * back]; };
  for (let i = 0; i < levels.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = at(i, j), b = at(i, (j + 1) % seg), c = at(i + 1, (j + 1) % seg), d = at(i + 1, j), n = noise(j * 0.9, i, 2), tone = i < 1 ? C.grassDk : i > 4 ? C.snow : n > 0 ? '#9C8F9E' : '#857A90';
    face(m, a, d, c, tone, SUMMIT.x, 0, SUMMIT.z); face(m, a, c, b, tone, SUMMIT.x, 0, SUMMIT.z);
  }
  for (let j = 0; j < seg; j++) face(m, [0, SUMMIT.y - 0.1, 0], at(levels.length - 1, (j + 1) % seg), at(levels.length - 1, j), j % 3 ? '#B9B1BE' : C.snow, SUMMIT.x, 0, SUMMIT.z);
}

/** One plinth, in the way of the old town's temples: stone foot, brick, a carved band, a stone lip. */
function plinth(m: Mold, h: number, first: boolean) {
  m.box(2.9, 0.26, 2.7, C.stoneDk, 0, 0, 0); m.box(2.72, 0.2, 2.54, C.stone, 0, 0.26, 0);
  m.box(2.5, h - 0.75, 2.36, first ? C.brick : C.brickDk, 0, 0.46, 0); m.box(2.62, 0.13, 2.48, first ? C.gold : C.ochre, 0, h - 0.3, 0); m.box(2.84, 0.18, 2.66, C.stoneLt, 0, h - 0.17, 0);
  for (let i = -5; i <= 5; i++) m.box(0.12, 0.1, 0.06, C.woodDk, i * 0.23, h - 0.4, 1.2);
  if (!first) return;
  for (let i = 0; i <= 14; i++) { const t = i / 14; m.ball(0.1, i % 2 ? C.glow : '#F07B2E', lerp(-1.36, 1.36, t), h - 0.1 - Math.sin(t * Math.PI) * 0.18, 1.38); }
}

/** Someone who made it: down jacket, woollen hat, both arms up. The figure stands for the climber; it is nobody's likeness. */
function climber(jacket: string, dark: string, hat: string, i: number) {
  const m = new Mold(0.02), arms = [[-0.5, 2.02], [0.52, 1.94]] as const;
  for (const s of [-1, 1]) { m.post(0.12, 0.1, 0.76, '#3A3F55', s * 0.13, 0.08, 0, 8); m.box(0.2, 0.14, 0.36, C.woodDk, s * 0.13, 0, 0.05); m.box(0.21, 0.05, 0.37, C.glow, s * 0.13, 0.13, 0.05); }
  m.post(0.29, 0.25, 0.22, jacket, 0, 0.78, 0, 10); m.post(0.31, 0.3, 0.2, dark, 0, 1, 0, 10); m.post(0.29, 0.22, 0.24, jacket, 0, 1.2, 0, 10); m.post(0.15, 0.14, 0.1, dark, 0, 1.42, 0, 9);
  m.box(0.42, 0.56, 0.24, dark, 0, 0.9, -0.34); m.post(0.1, 0.1, 0.5, C.glow, -0.25, 1.5, -0.34, 8, 0, -Math.PI / 2);
  for (const [x, y] of arms) { m.bar([Math.sign(x) * 0.24, 1.34, 0], [x * 0.92, 1.62, 0.04], 0.19, jacket); m.bar([x * 0.92, 1.62, 0.04], [x, y, 0.06], 0.16, jacket); m.ball(0.1, C.night, x, y + 0.08, 0.06); }
  const s = ['#C68A5A', '#A8693F', '#D09A6C'][i]!; m.orb(0.2, s, 0, 1.66, 0, 1.1); for (const x of [-0.07, 0.07]) m.orb(0.026, '#1B1420', x, 1.69, 0.185, 1.2); m.add(ring(0.055, 0.011, 8, Math.PI), '#8E3F38', 0, 1.6, 0.186, 1, 0.8, 1, 0, 0, Math.PI);
  m.orb(0.218, C.hair, 0, 1.69, -0.035, 1); m.post(0.222, 0.17, 0.17, hat, 0, 1.76, -0.01, 12); m.post(0.23, 0.23, 0.06, C.white, 0, 1.75, -0.01, 12); m.ball(0.075, C.white, 0, 1.98, -0.01);
  if (i === 0) { m.post(0.03, 0.03, 1.5, C.woodDk, 0.52, 1.5, 0.06, 6); m.box(0.72, 0.42, 0.03, C.lali, 0.9, 2.5, 0.06); m.box(0.72, 0.07, 0.035, C.dusk, 0.9, 2.5, 0.06); }
  return m.mesh(M.soft);
}

export function buildSummit() {
  reseed(41);
  const group = new Group(), m = new Mold(0.04), soft = new Mold(0.02), p = onTop(0, 0, 0), who: Mesh[] = [], home: Vector3[] = [];
  crag(m);
  m.at(p.x, p.y, p.z, TURN, () => {
    for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) if (rnd() < 0.9) m.box(1.42, 0.1, 1.42, rnd() < 0.5 ? '#CFC4C9' : '#BDB2BC', i * 1.5, -0.1, j * 1.5 + 0.7);
    for (const [i, x] of SIDE.entries()) m.at(x, 0, 0, 0, () => plinth(m, TALL[i]!, i === 0));
    for (const s of [-1, 1]) { m.post(0.1, 0.07, 6.4, C.woodDk, s * 5.6, -0.2, -1.6, 7); m.ball(0.17, C.gold, s * 5.6, 6.3, -1.6); for (let i = 0; i < 4; i++) m.ball(0.5 - i * 0.09, i % 2 ? C.stoneLt : C.stone, s * 6.5, 0.12 + i * 0.33, 1.9, 0.55); }
    m.at(-7.6, -0.1, -2.2, 0.5, () => soft.at(p.x, p.y, p.z, TURN, () => soft.at(-7.6, -0.1, -2.2, 0.5, () => stupa(m, soft, 0.42))));
  });
  group.add(m.mesh(), soft.mesh(M.soft));
  const a = onTop(-5.6, 6.2, -1.6), b = onTop(5.6, 6.2, -1.6), c = onTop(-8.6, -3, 3), d = onTop(8.8, -3, 2), v = [a, b].map((q) => q.toArray()), g = (q: Vector3) => q.toArray();
  group.add(flags([[...v[0]!, ...v[1]!, 0.9], [...v[0]!, ...g(c), 0.8], [...v[1]!, ...g(d), 0.8]] as Parameters<typeof flags>[0], 0.8));
  ([['#E0892B', '#B5651C', C.lali], ['#3D6FB8', '#2C4F88', C.glow], ['#2F8F6B', '#1F6A4E', '#F07B2E']] as const).forEach(([j, k, h], i) => { const f = climber(j, k, h, i); f.rotation.y = TURN - [0, -0.22, 0.22][i]!; f.scale.setScalar(1.18); onTop(SIDE[i]!, TALL[i]!, 0.1, f.position); home.push(f.position.clone()); who.push(f); group.add(f); });
  return {
    group,
    /** The climbers move; everything else in the valley was frozen where it stands. */
    thaw: () => who.forEach((f) => { f.matrixAutoUpdate = true; }),
    /** Who stands there: a place nobody holds yet stays empty. */
    hold: (ranks: number[] | undefined) => who.forEach((f, i) => { f.visible = !ranks || Boolean(ranks[i]); }),
    /** They can't keep still up there: a small hop, one after the other. */
    cheer: (t: number) => who.forEach((f, i) => { f.position.y = home[i]!.y + Math.max(0, Math.sin(t * 2.1 - i * 1.3)) ** 6 * 0.13; }),
    /** Where a climber's plaque hangs: the front of their plinth, just under its lip. */
    plaque: (i: number, o: Vector3) => onTop(SIDE[i]!, TALL[i]! - 0.42, FRONT, o),
    guide: onTop(-5.5, 0.02, 2.4),
  };
}
