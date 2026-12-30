import { Color, Group, Vector3 } from 'three';
import type { CampMark } from './stage';
import { board, C, clamp, lerp, M, Mold, noise, reseed, rnd, smooth } from './kit';
import { AT, face, many, peak, pineShape } from './land';
import { flags, stupa } from './town';

/** The three peaks across the valley from the viewpoint, first place first. The leaders' names stand on them. */
export const PEAKS = [{ x: 88, z: -176, r: 50, h: 92, s: 3 }, { x: 47, z: -190, r: 42, h: 73, s: 12 }, { x: 124, z: -150, r: 40, h: 62, s: 27 }];
export function buildPeaks() {
  const m = new Mold(0.03);
  for (const p of PEAKS) peak(m, p.x, p.z, -6, p.r, p.h, p.s, '#7F88AC', 0.48);
  const g = m.mesh(); g.receiveShadow = false; g.castShadow = false;
  return g;
}
export const summitOf = (i: number) => { const p = PEAKS[i]!; return new Vector3(p.x, p.h - 14, p.z); };

const seedOf = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
/** What each subject's mountain is made of, so no two climbs look alike. */
const ROCK: [string, string, string][] = [['#8088B2', '#A3ABD0', '#8DB777'], ['#AC8590', '#CBA6A8', '#A5B774'], ['#728FA6', '#97B2C4', '#80B27A'], ['#8F80B0', '#B1A2CD', '#90B580'], ['#B08E80', '#D0AE9C', '#A8B874']];
const [MX, MZ] = AT.mountain, H = 74, FOOT = 52;

export type Mountain = {
  group: Group; camps: Vector3[]; summit: Vector3;
  /** a place on the trail between the camp below and camp i, 0 to 1 */
  on: (i: number, t: number) => Vector3;
  mark: (marks: CampMark[]) => void; dispose: () => void;
};

/**
 * The mountain of one subject, with one camp for each of its chapters and a trail that switches back and forth across
 * the south face, so every camp is in view. Shape, rock and ridges come from the subject's name: the same every visit.
 */
export function buildMountain(subject: string, n: number): Mountain {
  const s = seedOf(subject), [rock, light, moss] = ROCK[s % ROCK.length]!;
  const base = (x: number, z: number) => {
    const a = Math.atan2(z, x), r = Math.hypot(x * 0.94, z * 1.04) / FOOT, rib = 0.16 * noise(Math.cos(a) * 2.4 + s, Math.sin(a) * 2.4) * smooth(0, 0.5, r);
    const k = clamp(1 - r * (1 + rib)), second = 0.5 * Math.max(0, 1 - Math.hypot(x - (s % 2 ? 27 : -27), z + 12) / 30);
    return H * Math.max(k ** 1.22 + (0.035 * noise(x * 0.13, z * 0.13, s) + 0.022 * noise(x * 0.42, z * 0.42, s)) * smooth(0, 0.3, 1 - r), second ** 1.1);
  };
  /** The spot on the south face at this height and side. */
  const onFace = (x: number, h: number) => { let lo = 0, hi = FOOT; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (base(x, m) > h) lo = m; else hi = m; } return new Vector3(x, h, lo); };
  const count = Math.max(1, n), camps: Vector3[] = [];
  const hAt = (k: number) => lerp(6, H * 0.8, k), wAt = (k: number) => lerp(23, 5.5, k ** 0.8);
  // The trail climbs in long traverses, three or so camps to each, turning at the ridge: that spaces the camps evenly.
  const legs = Math.max(2, Math.ceil(count / 2.6)), trail: Vector3[] = [], steps = 26 * legs;
  const spot = (k: number) => { const l = k * legs, i = Math.min(legs - 1, Math.floor(l)), f = l - i, side = i % 2 ? -1 : 1; return onFace(side * lerp(-1, 1, f) * wAt(k), hAt(k)); };
  for (let i = 0; i <= steps; i++) trail.push(spot(i / steps));
  for (let k = 0; k < 6; k++) for (let i = 1; i < steps; i++) { const [a, b, c] = [trail[i - 1]!, trail[i]!, trail[i + 1]!]; b.set((a.x + b.x * 2 + c.x) / 4, (a.y + b.y * 2 + c.y) / 4, (a.z + b.z * 2 + c.z) / 4); }
  const stepOf = (i: number) => Math.round(steps * (count === 1 ? 0.5 : lerp(0.05, 0.965, i / (count - 1))));
  for (let i = 0; i < count; i++) camps.push(trail[stepOf(i)]!);
  const height = (x: number, z: number) => {
    let y = base(x, z);
    if (z < -6) return y;
    let d = 99, ty = 0; for (const p of trail) { const e = Math.hypot(p.x - x, (p.z - z) * 1.15); if (e < d) { d = e; ty = p.y; } }
    y = lerp(ty, y, smooth(1.5, 4.2, d));
    for (const p of camps) y = lerp(p.y, y, smooth(3.3, 6, Math.hypot(p.x - x, p.z - z)));
    return y;
  };
  const y0 = 5.5, group = new Group(), m = new Mold(0.03), g1 = 96, g2 = 86;
  const gx = (i: number) => lerp(-FOOT * 1.12, FOOT * 1.12, i / g1), gz = (j: number) => lerp(-FOOT * 0.72, FOOT * 1.02, j / g2);
  const hs = Array.from({ length: g1 + 1 }, (_, i) => Array.from({ length: g2 + 1 }, (_, j) => height(gx(i), gz(j)) - 1.5));
  const snowLine = H * (0.66 + 0.05 * noise(s, 3));
  const tri = (a: number[], b: number[], c: number[]) => {
    const h = (a[1]! + b[1]! + c[1]!) / 3; if (h < -1.2) return;
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], w = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!], ny = u[2]! * w[0]! - u[0]! * w[2]!, len = Math.hypot(u[1]! * w[2]! - u[2]! * w[1]!, ny, u[0]! * w[1]! - u[1]! * w[0]!), flat = Math.abs(ny) / len;
    const wob = 5 * noise(a[0]! * 0.2, a[2]! * 0.2, s);
    face(m, a, b, c, h + wob > snowLine && flat > 0.3 ? C.snow : h + wob < 19 && flat > 0.55 ? moss : flat > 0.62 ? light : rock);
  };
  for (let i = 0; i < g1; i++) for (let j = 0; j < g2; j++) {
    const a = [gx(i), hs[i]![j]!, gz(j)], b = [gx(i), hs[i]![j + 1]!, gz(j + 1)], c = [gx(i + 1), hs[i + 1]![j + 1]!, gz(j + 1)], d = [gx(i + 1), hs[i + 1]![j]!, gz(j)];
    if ((i + j) % 2) { tri(a, b, d); tri(b, c, d); } else { tri(a, b, c); tri(a, c, d); }
  }
  // the trail itself: flat stones, close together, from the gate's meadow to the top
  const st = new Mold(0.06);
  for (let i = 0; i < steps; i++) for (let k = 0; k < 4; k++) { const p = new Vector3().lerpVectors(trail[i]!, trail[i + 1]!, k / 4); if (camps.some((c) => c.distanceTo(p) < 2.7)) continue; st.box(1.15, 0.28, 0.95, (i + k) % 3 ? '#E8D9BC' : '#D6C29C', p.x, p.y - 1.62, p.z, Math.atan2(trail[i + 1]!.x - p.x, trail[i + 1]!.z - p.z) + 0.1 * noise(i, k)); }
  const top = new Vector3(0, base(0, 0), 0);
  const last = trail[steps]!; for (let k = 1; k < 22; k++) { const t = k / 22, x = lerp(last.x, 0, t) + Math.sin(t * 9) * 1.3 * (1 - t), h = lerp(last.y, top.y - 1, t), p = onFace(x, h); st.box(0.8, 0.26, 0.7, '#CFC9DA', p.x, p.y - 1.45, p.z, t); }
  const sm = new Mold(0.02), ss = new Mold(0.01); sm.at(0, top.y - 3.6, 0, 0, () => stupa(sm, ss, 0.62));
  // pines, boulders and snow drifts between the turns of the trail
  reseed(s + 3); const pines = [], rocks = [];
  for (let i = 0; i < 900 && pines.length < 70; i++) {
    const x = (rnd() - 0.5) * FOOT * 1.7, z = 4 + rnd() * FOOT * 0.8, h = height(x, z);
    if (h < 2 || h > 34 || trail.some((p) => Math.hypot(p.x - x, p.z - z) < 3.2) || camps.some((c) => Math.abs(c.x - x) < 3.5 && z - c.z > -4 && z - c.z < 9)) continue;
    pines.push({ x, y: h - 1.9, z, s: 0.7 + rnd() * 0.6, r: rnd() * 6 });
  }
  for (const c of camps) for (let k = 0; k < 4; k++) { const x = c.x + (k % 2 ? 1 : -1) * (3.5 + rnd() * 1.8), z = c.z - rnd() * 3.4; rocks.push({ x, y: height(x, z) - 1.6, z, s: 0.35 + rnd() * 0.5, r: rnd() * 6, c: c.y > snowLine ? '#ffffff' : light }); }
  const wrap = [many(pineShape(), pines), many(new Mold(0.05).ball(1, '#E6E4F0', 0, 0.25, 0, 0.7, 0.85).geometry(), rocks), m.mesh(), st.mesh(), sm.mesh(), ss.mesh(M.soft)];
  group.position.set(MX, y0, MZ); group.add(...wrap);
  const T = top.y + 0.4; group.add(flags([[0, T, 0, -9, top.y - 13, 5, 1.2], [0, T, 0, 9, top.y - 13, 5, 1.2]], 0.7));

  const world = (p: Vector3) => new Vector3(p.x + MX, p.y + y0 - 1.5, p.z + MZ);
  const out: Mountain = {
    group, camps: camps.map(world), summit: world(top),
    on(i, t) { const b = stepOf(i), a = i ? stepOf(i - 1) : 0, x = lerp(a, b, clamp(t)), k = Math.min(steps - 1, Math.floor(x)); return world(new Vector3().lerpVectors(trail[k]!, trail[k + 1]!, x - k)); },
    mark(marks) {
      const old = group.getObjectByName('camps'); if (old) { group.remove(old); old.traverse(drop); }
      const g = new Group(), b = new Mold(0.04), lit = new Mold(0.01); g.name = 'camps';
      camps.forEach((p, i) => b.at(p.x, p.y - 1.5, p.z, 0, () => lit.at(p.x, p.y - 1.5, p.z, 0, () => camp(b, lit, marks[i] ?? 'locked', i, i === camps.length - 1 && camps.length > 1))));
      g.add(b.mesh(M.thin, undefined)); if (!lit.empty) g.add(lit.mesh(M.lit));
      camps.forEach((p, i) => { const t = board([{ t: String(i + 1), size: 0.62, ne: false }], { w: 0.95, h: 0.8, bg: marks[i] === 'locked' || marks[i] === 'soon' ? '#7C86AE' : C.night, fg: marks[i] === 'locked' || marks[i] === 'soon' ? C.snow : C.glow, px: 48 }); t.position.set(p.x + 2.15, p.y - 0.32, p.z + 1.26); g.add(t); });
      group.add(g);
    },
    dispose() { group.traverse(drop); group.removeFromParent(); },
  };
  return out;
}
/** Frees what one object holds on the graphics chip. The shared materials in kit.ts stay. */
export function drop(o: object) {
  const x = o as { geometry?: { dispose(): void }; material?: { map?: { dispose(): void }; dispose(): void } };
  x.geometry?.dispose(); if (x.material?.map) { x.material.map.dispose(); x.material.dispose(); }
}

/** One camp on its ledge: a stone hut, a flag whose colour says how far the student is, and a fire at the one they are on. */
function camp(b: Mold, lit: Mold, k: CampMark, i: number, last: boolean) {
  const open = k === 'done' || k === 'current' || k === 'open', wall = open ? C.lime : '#A9AFCB', roof = k === 'done' ? C.tile : k === 'current' ? C.lali : k === 'open' ? C.dusk : '#8089AC';
  b.post(3.25, 2.9, 0.4, open ? C.stoneLt : '#98A0BF', 0, -0.3, 0, 11);
  b.at(0.15, 0, -1.05, 0, () => lit.at(0.15, 0, -1.05, 0, () => {
  if (k === 'soon') { // still being built: posts and beams, no walls yet
    for (const x of [-0.8, 0.8]) for (const z of [-1.1, 0.1]) b.post(0.07, 0.07, 1.6, C.woodLt, x, 0.1, z, 5);
    b.box(1.9, 0.09, 0.09, C.woodLt, 0, 1.65, -1.1); b.box(1.9, 0.09, 0.09, C.woodLt, 0, 1.65, 0.1); for (let q = 0; q < 4; q++) b.box(1.1, 0.12, 0.2, C.woodLt, 0.2, 0.1 + q * 0.12, 1.2);
  } else {
    b.box(2.3, 0.35, 1.7, C.stoneDk, 0, 0, -0.5); b.box(2.05, 1.25, 1.45, wall, 0, 0.3, -0.5); if (open) b.box(2.08, 0.4, 1.48, C.ochre, 0, 0.3, -0.5);
    b.box(0.5, 0.9, 0.06, open ? C.wood : '#6D7599', -0.45, 0.3, 0.24);
    (open ? lit : b).box(0.44, 0.42, 0.06, open ? C.lit : '#6D7599', 0.5, 0.75, 0.24);
    b.gable(2.7, 2.35, 0.95, roof, 0, 1.5, -0.5); b.box(2.74, 0.1, 0.2, C.woodDk, 0, 2.42, -0.5);
    if (!open) { b.box(2.8, 0.14, 1, C.snow, 0, 1.98, -0.05, 0, 0.68); }
  }
  }));
  // flag
  const fc = k === 'done' ? '#3FA66F' : k === 'current' ? C.glow : k === 'open' ? C.sky : '#9AA2C4', hh = k === 'current' ? 4.4 : 3.3;
  b.post(0.05, 0.045, hh, C.woodDk, -1.95, 0, 0.4, 5);
  b.at(-1.95, hh - 0.95, 0.4, 0, () => { b.box(1.25, 0.8, 0.05, fc, 0.65, 0.05, 0); if (k === 'done') { b.bar([0.4, 0.45, 0.05], [0.58, 0.27, 0.05], 0.05, C.white); b.bar([0.58, 0.27, 0.05], [0.95, 0.68, 0.05], 0.05, C.white); } });
  // numbered board's post
  b.box(0.1, 1.2, 0.1, C.woodDk, 2.15, 0, 1.2);
  if (k === 'locked') { b.box(2.2, 0.1, 0.1, C.woodLt, -0.1, 0.75, 1.75, 0, 0, 0.12); for (const x of [-1.1, 0.9]) b.post(0.07, 0.07, 1, C.wood, x, 0, 1.75, 5); }
  if (k === 'current') { for (let q = 0; q < 6; q++) b.ball(0.15, C.stoneDk, 0.75 + Math.cos(q * 1.05) * 0.36, 0.12, 1.2 + Math.sin(q * 1.05) * 0.36, 0.7); lit.cone(0.2, 0.62, '#FF9A3D', 0.75, 0.14, 1.2, 6); lit.cone(0.11, 0.42, '#FFE08A', 0.75, 0.14, 1.28, 6); }
  if (last && open) b.ball(0.3, C.glow, 1.2, 0.3, 0.9);
  if (open) { if (i % 2) { b.gable(1.3, 1.5, 0.95, C.glow, 2, 0.05, -1.3); b.box(0.4, 0.55, 0.02, C.woodDk, 2, 0.05, -0.56); } else { for (let q = 0; q < 5; q++) b.post(0.1, 0.1, 0.8, C.woodLt, 1.9 + (q % 3) * 0.21 - (q > 2 ? 0.1 : 0) * -1, -0.2 + (q > 2 ? 0.18 : 0), -1.2, 6, Math.PI / 2); } b.box(0.42, 0.5, 0.3, C.lali, -1.25, 0.08, 1.1, 0.3); b.box(0.3, 0.2, 0.08, C.dusk, -1.2, 0.15, 1.28, 0.3); }
}

const cold = new Color('#4A5488');
/** The medals on the shop's back wall: gold for what is earned, a dark outline for what is not. */
export function medal(on: boolean, i: number) {
  const m = new Mold(0), gold = on ? C.gold : `#${cold.getHexString()}`, rib = on ? [C.lali, C.dusk, '#2E9D6A', '#F07B2E', '#8A5FBF', C.lali][i]! : '#3A4377';
  for (const s of [-1, 1]) m.box(0.17, 0.5, 0.03, rib, s * 0.13, 0.16, -0.01, 0, 0, s * -0.3);
  m.post(0.34, 0.34, 0.07, gold, 0, -0.17, 0, 24, Math.PI / 2); m.post(0.27, 0.27, 0.02, on ? '#F7CF62' : '#525C92', 0, -0.145, 0.045, 24, Math.PI / 2);
  const k = on ? '#B57F14' : '#3A4377';
  if (i === 0) { m.box(0.26, 0.15, 0.03, k, 0, -0.2, 0.06); for (const x of [-0.08, 0.08]) m.post(0.04, 0.04, 0.03, k, x, -0.22, 0.06, 10, Math.PI / 2); } // the bus
  else if (i === 1) m.gable(0.32, 0.03, 0.26, k, 0, -0.27, 0.06); // a tent
  else if (i === 2) { m.box(0.05, 0.13, 0.03, k, -0.08, -0.17, 0.06, 0, 0, 0.75); m.box(0.05, 0.27, 0.03, k, 0.05, -0.13, 0.06, 0, 0, -0.65); } // a tick
  else if (i === 5) for (let q = 0; q < 3; q++) m.box(0.08, 0.1 + q * 0.07, 0.03, k, -0.1 + q * 0.1, -0.25, 0.06); // steps up
  else for (let q = 0; q < (i === 3 ? 3 : 7); q++) { const a = (q / (i === 3 ? 3 : 7)) * 6.283; m.orb(i === 3 ? 0.055 : 0.04, k, Math.sin(a) * 0.12, -0.135 + Math.cos(a) * 0.12, 0.065, 1, 0.5); }
  const g = m.mesh(M.soft); g.castShadow = false; return g;
}
