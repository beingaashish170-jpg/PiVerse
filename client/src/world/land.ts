import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3,
  type Material,
} from 'three';
import { C, clamp, coneShape, leafy, lerp, M, Mold, noise, reseed, rnd, smooth, stream } from './kit.ts';

/**
 * The lie of the land. South is toward the camera (+z), north is the Himalaya (-z). The village stands on a flat in the
 * middle with a ring road round it; the Training Centre is on a terrace to the west, the viewpoint on a ridge to the
 * east, and the stone gate at the foot of the mountain, straight ahead.
 */
export const AT = {
  bus: [0, 14], tea: [-9.8, 3.4], medals: [10, 3.4], office: [-7.4, -11.4], temple: [7.8, -12.6], chautari: [0.4, -2.4],
  centre: [-38, -46], view: [41, -47], gate: [3, -64], stop: [44.84, 52.08], mountain: [3, -158],
  boudha: [57, 3], summit: [45, -76], durbar: [17, -37], hill: [-68, -26], fork: [-25.6, -15], library: [8, 68], pipal: [-30, -76],
} as const;

/** The brick houses round the bazaar: where, which way they face (turn), and how they are built (town.ts). */
export type House = { floors?: number; w?: number; d?: number; wall?: string; band?: string; roof?: string; dk?: string; door?: string };
export const NEIGHBOURS: [x: number, z: number, turn: number, o: House][] = [
  [19.2, -8.8, -0.5, { floors: 3, w: 5 }], [18.4, 0.4, -0.62, { floors: 2, wall: C.lime, w: 5, door: C.leafDk }], [-15, -4.6, 0.7, { floors: 2, w: 4.6, wall: C.brickDk }],
  [-0.2, -18.4, 0.05, { floors: 3, w: 6, wall: C.brick, door: C.lali }], [15.8, -18, -0.3, { floors: 2, wall: C.ochre, w: 5 }], [-17.8, 1.6, 0.55, { floors: 3, w: 4.4, d: 4, wall: C.brickLt, door: C.dusk }],
];

type Pad = { x: number; z: number; r: number; fall: number; y: number };
const PADS: Pad[] = [
  { x: AT.centre[0], z: AT.centre[1], r: 15, fall: 20, y: 6.4 },
  { x: AT.view[0], z: AT.view[1], r: 9, fall: 24, y: 10 },
  { x: AT.gate[0], z: AT.gate[1] - 6, r: 17, fall: 20, y: 5 },
  { x: AT.stop[0], z: AT.stop[1], r: 9, fall: 16, y: -1.5 },
  { x: AT.library[0], z: AT.library[1], r: 15, fall: 12, y: -2.2 },
  { x: AT.pipal[0] - 2, z: AT.pipal[1] + 1, r: 10, fall: 12, y: 8.5 }, // level, so that the slide's sum is true
  { x: AT.boudha[0], z: AT.boudha[1], r: 15, fall: 14, y: 1.4 },
  { x: AT.durbar[0], z: AT.durbar[1], r: 11, fall: 8, y: 0.9 },
  { x: AT.hill[0], z: AT.hill[1], r: 8, fall: 26, y: 15 },
  { x: 3, z: -150, r: 62, fall: 16, y: 5 }, // level land under the mountain and its base camp: the model's edge runs into it (peaks.ts)
];

/** The hills before any road is cut into them. */
function hills(x: number, z: number) {
  const r = Math.hypot(x * 0.86, (z + 5) * 1.12);
  const out = smooth(33, 120, r);
  let y = out * (13 + 11 * noise(x * 0.018, z * 0.018) + 5 * noise(x * 0.05, z * 0.05, 3));
  y *= z > 0 ? lerp(1, 0.35, smooth(10, 60, z)) : 1; // the valley opens to the south, so nothing stands in front of the camera
  y -= smooth(36, 90, z) * 9;
  y += smooth(70, 150, Math.abs(x)) * 16;
  // terraces: every slope between the village and the forest is stepped by hand, as on any hill in the Pahad
  const step = 1.5, slope = smooth(1, 5, y) * (1 - smooth(16, 26, y));
  if (slope > 0) { const f = y / step, i = Math.floor(f); y = lerp(y, (i + smooth(0.72, 1, f - i)) * step, 0.85 * slope); }
  for (const p of PADS) y = lerp(p.y, y, smooth(p.r, p.r + p.fall, Math.hypot(x - p.x, z - p.z)));
  return y;
}

const line = (...p: [number, number][]) => new CatmullRomCurve3(p.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');
type Way = [number, number][];
const WEST: Way = [[0, 14], [-9, 14], [-19, 11.5], [-24.5, 2], [-23, -13]], EAST: Way = [[6, -26.5], [23, -26], [32.5, -25.5], [38, -19], [37, -4], [31, 9], [21, 14.5], [10, 14.2], [0, 14]];
/** The bus park south of the stop: a long loop round a garden. A bus that has to go back the way it came turns here, instead of driving round the valley. */
const PARK_OUT: Way = [[9, 14.1], [0, 14], [-5, 14.2], [-11, 16.7], [-13.5, 22.7], [-11, 28.7], [-5, 31.2], [3, 31], [11.5, 28.4], [18.4, 22.6], [24.6, 15.8], [31, 8.4]];
const PARK_IN: Way = [[-24.5, 2], [-20.8, 10], [-15.8, 16.6], [-11, 23.6], [-5, 29], [2, 31.1], [9, 31.2], [15, 28.7], [17.5, 22.7], [15, 16.7], [9, 14.2], [0, 14], [-9, 14]];
/** The way back from the north: round behind the office and down the west side. */
const WEST_IN: Way = [[-17.4, -40.2], [-12, -40.2], [-5.8, -37.6], [-3.2, -31.4], [-5.7, -25.2], [-11.8, -22.4], [-18.6, -18.6], [-22.8, -11.6], [-24.6, -5], ...PARK_IN];
/**
 * The bus's roads: a ring round the village, roads to the school, the mountain and the viewpoint, and the bus park where
 * a bus can turn. Every trip is the shortest one a bus can really drive (drive.check.ts): west through the city gate to the school
 * and the mountain, east past the great stupa to the viewpoint, and back the same side. A road that ends somewhere comes
 * back to the network in a loop, so the bus never turns on the spot. `arrive` is the road down from the pass, where every
 * student first comes in.
 */
const PATHS = {
  ring: line(...WEST, [-12, -24.5], ...EAST),
  training: line([9, 14.1], [0, 14], [-9, 14], [-19, 11.5], [-25, 3], [-28, -9], [-31, -21], [-29, -29], [-23, -36]),
  trek: line([9, 14.1], [0, 14], [-9, 14], [-19, 11.5], [-24.5, 2], [-23, -13], [-14, -24], [-5, -32], [-4, -41], [-9, -50], [-14.5, -56]),
  board: line(...PARK_OUT, [37, -4], [38, -19], [43.5, -27.5], [51.5, -32.5], [55, -39.5], [51.5, -46.6], [44.5, -51.5]),
  trainingBack: line([-25, 3], [-28, -9], [-31, -21], [-29, -29], [-23.6, -36.4], ...WEST_IN),
  trekBack: line([-14, -24], [-5, -32], [-4, -41], [-9, -50], [-14.5, -56], [-19.4, -59.6], [-25, -57.6], [-27.4, -52], [-25.6, -46.2], [-21.8, -41.8], ...WEST_IN),
  boardBack: line([38, -19], [43.5, -27.5], [51.5, -32.5], [55, -39.5], [51.5, -46.6], [44.5, -51.8], [38, -53.2], [32.4, -50.4], [30.4, -44.4], [32, -37], [36, -28.5], [38, -19], [37, -4], [31, 9], [21, 14.5], [10, 14.2], [0, 14], [-9, 14]),
  arrive: line([94, 75], [84, 71], [73, 65], [62, 58], [50, 48], [40, 38], [31, 27], [22, 17.5], [10, 14.2], [0, 14]),
};
/** The river that comes down from the eastern hills, under the bridge the bus crosses, and away along the south. */
const RIVER = line([98, 2], [84, 15], [66, 22], [50, 24.5], [36, 32.5], [24, 42], [4, 47], [-24, 45], [-52, 52], [-90, 50]);
/** Footpaths: from the bus to the gate and over the meadow to the first step of the trail, up to the school, and from the road in to the library. */
const WALKS = [line([-7, -49], [0, -54], [3, -60], [3, -70], [-4, -79], [-13, -88], [-18.5, -95.5]), line([-27, -33], [-31, -36], [-36, -37]), line([55.5, 53], [51, 58], [43, 66], [33, 76], [22, 85], [13, 87], [8.4, 84.5], [8, 81.5])];
export type RoadId = keyof typeof PATHS;

/** A road as points a third of a metre or so apart, each at its own smoothed height, with how far along it is. */
export type Road = { p: Vector3[]; len: number; /** the points where it is a road of its own, not one already laid */ own: boolean[] };
function survey(c: CatmullRomCurve3, laid: Road[] = []): Road {
  const len = c.getLength(), n = Math.round(len / 0.7), p = c.getSpacedPoints(n);
  const y = p.map((q) => hills(q.x, q.z));
  // where it runs along a road that is already there it is that road; between those stretches it takes one even slope
  const held = p.map((q, i) => { let d = 1.4, on = i === 0 && laid.length > 0; for (const o of laid) for (const r of o.p) { const e = Math.hypot(r.x - q.x, r.z - q.z); if (e < d) { d = e; y[i] = r.y; on = true; } } return on; });
  for (let k = 0; k < 420; k++) for (let i = 1; i < n; i++) if (!held[i]) y[i] = (y[i - 1]! + y[i]! * 2 + y[i + 1]!) / 4;
  p.forEach((q, i) => { q.y = y[i]!; });
  return { p, len, own: p.map((q) => !laid.some((o) => o.p.some((r) => Math.hypot(r.x - q.x, r.z - q.z) < 0.55))) };
}
/** The spot `s` metres along a road. The ring has no ends; the others go on straight past theirs. */
export function along(r: Road, s: number, o: Vector3) {
  const n = r.p.length - 1, x = (r === ROADS.ring ? ((s % r.len) + r.len) % r.len : s) / r.len * n, i = Math.min(n - 1, Math.max(0, Math.floor(x)));
  return o.lerpVectors(r.p[i]!, r.p[i + 1]!, x - i);
}
/** How far along a road the point nearest to (x, z) is, in metres. */
export function reach(r: Road, x: number, z: number) {
  let best = 0, d = Infinity;
  r.p.forEach((p, i) => { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; best = i; } });
  return (best / (r.p.length - 1)) * r.len;
}
export const ROADS = (() => { const laid: Road[] = []; return Object.fromEntries(Object.entries(PATHS).map(([k, c]) => { const r = survey(c, laid); laid.push(r); return [k, r]; })) as Record<RoadId, Road>; })();

export const LANES = WALKS.map((w) => survey(w));
const WATER = survey(RIVER);
export const toWater = (x: number, z: number) => { let d = 99; for (const p of WATER.p) { const e = Math.abs(p.x - x) > 9 ? 99 : Math.hypot(p.x - x, p.z - z); if (e < d) d = e; } return d; };
/** Where the road crosses the river. */
export const BRIDGE = (() => { let at = 0, d = Infinity; ROADS.arrive.p.forEach((p, i) => { const e = toWater(p.x, p.z); if (e < d) { d = e; at = i; } }); return (at / (ROADS.arrive.p.length - 1)) * ROADS.arrive.len; })();
const GATE_AT = along(ROADS.ring, reach(ROADS.ring, -22.2, 7), new Vector3());
/** The great things on the way, for the camera to look at. */
export const SIGHTS: Record<'boudha' | 'square' | 'gate', [number, number, number]> = { boudha: [AT.boudha[0], 9, AT.boudha[1]], square: [AT.durbar[0] + 4, 7, AT.durbar[1] - 1], gate: [GATE_AT.x, GATE_AT.y + 4, GATE_AT.z] };
const every = [...Object.values(ROADS), ...LANES].flatMap((r) => r.p.filter((_, i) => i % 2 === 0));
// roads in a coarse grid, so the ground asks only the road pieces near it
const cells = new Map<string, Vector3[]>();
for (const p of every) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
  const k = `${Math.floor(p.x / 8) + i}|${Math.floor(p.z / 8) + j}`;
  cells.set(k, [...(cells.get(k) ?? []), p]);
}
function nearRoad(x: number, z: number) {
  let d = 99, y = 0;
  for (const p of cells.get(`${Math.floor(x / 8)}|${Math.floor(z / 8)}`) ?? []) { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; y = p.y; } }
  return { d, y };
}

/** The height of the ground, anywhere. */
export function ground(x: number, z: number) {
  const y = hills(x, z), r = nearRoad(x, z), bed = 2.1 * (1 - smooth(1.7, 5, toWater(x, z)));
  return (r.d < 10 ? lerp(r.y - 0.28, y, smooth(4.4, 10, r.d)) : y) - bed;
}

const tone = new Color(), other = new Color();
/** The colour of the ground: rice and mustard on the terraces, grass by the village, forest floor higher up. */
function turf(x: number, z: number, y: number, steep: number) {
  const f = noise(x * 0.06, z * 0.06, 9), field = noise(Math.floor(x / 9) * 1.7, Math.round(y / 1.5) * 3.1, 5);
  tone.set(C.grass).lerp(other.set(C.grassLt), clamp(0.5 + f * 0.7));
  const farm = smooth(1.5, 4, Math.abs(y)) * (1 - smooth(15, 22, y));
  if (field > 0.25) tone.lerp(other.set(C.rice), 0.75 * farm); else if (field < -0.45) tone.lerp(other.set(C.grassDk), 0.6 * farm);
  tone.lerp(other.set(C.leafDk), smooth(15, 26, y) * 0.8);
  if (steep > 0.35) tone.lerp(other.set(C.soil), Math.min(0.75, (steep - 0.35) * 1.9)); // the faces of the terraces are bare earth
  return tone;
}

/** The ground itself: small faces where the camera goes, large ones far away. `height` is that of the faces as drawn, for feet and wheels. */
function terrain(n: number) {
  const R = 215, at = (i: number) => { const u = (i / n) * 2 - 1; return Math.sign(u) * R * (0.3 * Math.abs(u) + 0.7 * Math.abs(u) ** 2.4); };
  const xs = Array.from({ length: n + 1 }, (_, i) => at(i)), zs = xs.map((z) => z - 14);
  const y = xs.map((x) => zs.map((z) => ground(x, z)));
  const pos = new Float32Array(n * n * 18), col = new Float32Array(n * n * 18);
  let k = 0;
  const tri = (a: number[], b: number[], c: number[]) => {
    const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const t = turf((a[0]! + b[0]! + c[0]!) / 3, (a[2]! + b[2]! + c[2]!) / 3, (a[1]! + b[1]! + c[1]!) / 3, 1 - Math.abs(ny) / Math.hypot(nx, ny, nz));
    for (const p of [a, b, c]) { pos.set(p, k); col.set([t.r, t.g, t.b], k); k += 3; }
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = [xs[i]!, y[i]![j]!, zs[j]!], b = [xs[i]!, y[i]![j + 1]!, zs[j + 1]!], c = [xs[i + 1]!, y[i + 1]![j + 1]!, zs[j + 1]!], d = [xs[i + 1]!, y[i + 1]![j]!, zs[j]!];
    if ((i + j) % 2) { tri(a, b, d); tri(b, c, d); } else { tri(a, b, c); tri(a, c, d); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new Mesh(g, M.flat); m.receiveShadow = true;
  const find = (l: number[], v: number) => { let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (l[c]! <= v) a = c; else b = c; } return a; };
  const height = (x: number, z: number) => {
    const i = find(xs, x), j = find(zs, z), u = (x - xs[i]!) / (xs[i + 1]! - xs[i]!), v = (z - zs[j]!) / (zs[j + 1]! - zs[j]!), a = y[i]![j]!, b = y[i]![j + 1]!, c = y[i + 1]![j + 1]!, d = y[i + 1]![j]!;
    if ((i + j) % 2) return u + v < 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
    return v > u ? a + (b - a) * v + (c - b) * u : a + (d - a) * u + (c - d) * v;
  };
  return { m, height };
}

/** A strip laid along a road, following it over the hills. */
function strip(r: Road, half: number, lift: number, color: string, dash = 0) { // where two roads run as one, only the first is painted
  const pos: number[] = [], col: number[] = [], c = new Color(color), t = new Vector3();
  const edge = (i: number, s: number) => {
    t.subVectors(r.p[Math.min(r.p.length - 1, i + 1)]!, r.p[Math.max(0, i - 1)]!).setY(0).normalize();
    const p = r.p[i]!; return [p.x - t.z * half * s, p.y + lift, p.z + t.x * half * s];
  };
  for (let i = 0; i < r.p.length - 1; i++) {
    if ((dash && i % (dash * 2) >= dash) || !(dash ? r.own[i] && r.own[Math.max(0, i - 4)] && r.own[Math.min(r.p.length - 1, i + 4)] : [-3, 0, 3].some((k) => r.own[Math.min(r.p.length - 1, Math.max(0, i + k))]))) continue;
    const a = edge(i, -1), b = edge(i, 1), d = edge(i + 1, -1), e = edge(i + 1, 1);
    pos.push(...a, ...b, ...e, ...a, ...e, ...d);
    const k = 1 + noise(i * 0.4, half) * 0.05; for (let j = 0; j < 6; j++) col.push(c.r * k, c.g * k, c.b * k);
  }
  return { pos, col };
}
function roads() {
  const pos: number[] = [], col: number[] = [];
  Object.values(ROADS).forEach((r, k) => {
    // each road a hair above the last, so where they share the ring they never flicker
    for (const [w, l, c, d] of [[2.75, 0.02, C.path, 0], [2.3, 0.05, C.road, 0], [0.07, 0.08, C.snow, 3]] as const) {
      const s = strip(r, w, l + k * 0.004, c, d); pos.push(...s.pos); col.push(...s.col);
    }
  });
  for (const r of LANES) { const s = strip(r, 0.95, 0.03, C.path); pos.push(...s.pos); col.push(...s.col); }
  const wet: { pos: number[]; col: number[] } = { pos: [], col: [] };
  for (const [w, l, c] of [[3.4, -1.2, '#6FA9DE'], [1.5, -1.16, '#8CC0EC'], [0.4, -1.13, '#C3E0F7']] as const) { const s = strip(WATER, w, l, c); wet.pos.push(...s.pos); wet.col.push(...s.col); }
  return [[pos, col, M.thin], [wet.pos, wet.col, stream]].map(([p, c, mat]) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p as number[]), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c as number[]), 3)); g.computeVertexNormals();
    const m = new Mesh(g, mat as Material); m.receiveShadow = true; return m;
  });
}

/** One low-poly peak, lit side and shaded side made by the sun, snow by height and slope. Used for the far range and the leaderboard's three. */
export function peak(m: Mold, x: number, z: number, y: number, r: number, h: number, s: number, rock: string, snow = 0.52) {
  const rings = 9, seg = 14, at = (i: number, j: number): [number, number, number] => {
    const t = i / rings, a = (j / seg) * Math.PI * 2, rib = 1 + 0.26 * noise(Math.cos(a) * 2.1 + s, Math.sin(a) * 2.1 + s) * (1 - t * 0.4) + 0.12 * noise(j * 1.3, i * 0.9, s);
    const w = i === rings ? 0 : r * (1 - t) ** 1.08 * rib;
    return [Math.cos(a) * w, h * (t + (i && i < rings ? 0.035 * noise(j, i, s + 4) : 0)), Math.sin(a) * w];
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = at(i, j), b = at(i, (j + 1) % seg), c = at(i + 1, (j + 1) % seg), d = at(i + 1, j);
    const cold = (i + 0.5) / rings + 0.1 * noise(j * 0.9, i, s + 8) > snow ? C.snow : i / rings + 0.12 * noise(j, i, s) > snow - 0.2 ? C.slate : rock;
    face(m, a, d, c, cold, x, y, z); if (i < rings - 1) face(m, a, c, b, cold, x, y, z);
  }
}
/** One triangle of a mountain, into a Mold. */
export function face(m: Mold, a: number[], b: number[], c: number[], color: string, x = 0, y = 0, z = 0) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([...a, ...b, ...c]), 3)); g.computeVertexNormals();
  m.add(g, color, x, y, z);
}

/** The Himalaya all round the north, and the hills in front of it. */
function range() {
  const m = new Mold(0.03);
  for (let i = 0; i < 15; i++) {
    const a = lerp(-1.42, 1.42, i / 14), d = 345 + 45 * noise(i * 3.3, 1);
    peak(m, Math.sin(a) * d, -Math.cos(a) * d + 10, -8, 74 + 26 * noise(i, 5), 98 + 44 * noise(i * 1.9, 2) + (i % 3 === 0 ? 24 : 0), i * 3.7, '#8E97BE', 0.42);
  }
  for (let i = 0; i < 22; i++) {
    const a = lerp(-1.75, 1.75, i / 21), d = 208 + 22 * noise(i * 2.3, 6);
    if (Math.abs(a) < 0.34) continue; // the subject's own mountain stands here
    peak(m, Math.sin(a) * d, -Math.cos(a) * d, -10, 56, 40 + 16 * noise(i * 1.7, 3), i * 5.1 + 40, '#7C9A86', 2);
  }
  const g = m.mesh(); g.castShadow = g.receiveShadow = false;
  return g;
}

/** Many of one thing (pines, trees, rocks, tufts), in one draw. */
export function many(shape: BufferGeometry, spots: { x: number; y: number; z: number; s: number; r: number; c?: string }[], shadow = true, look: Material = M.flat) {
  const mesh = new InstancedMesh(shape, look, spots.length), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), c = new Color();
  spots.forEach((p, i) => {
    mesh.setMatrixAt(i, m.compose(new Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.r), new Vector3(p.s, p.s, p.s)));
    mesh.setColorAt(i, c.set(p.c ?? '#ffffff'));
  });
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}
export const pineShape = () => {
  const m = new Mold(0.06);
  m.post(0.16, 0.1, 1, C.woodDk, 0, -0.2, 0, 5);
  for (const [r, h, y] of [[1.15, 1.7, 0.6], [0.92, 1.5, 1.5], [0.62, 1.4, 2.35]] as const) m.add(coneShape(r, h, 7), C.pine, 0, y + h / 2, 0, 1, 1, 1, 0, y);
  return m.geometry(0);
};
export const treeShape = () => {
  const m = new Mold(0.09), b = new IcosahedronGeometry(1, 1);
  m.post(0.17, 0.12, 1.5, C.wood, 0, -0.2, 0, 6);
  for (const [x, y, z, r] of [[0, 2.2, 0, 1.05], [0.65, 1.8, 0.2, 0.72], [-0.6, 1.9, -0.15, 0.76], [0.1, 1.8, -0.6, 0.66]] as const) m.add(b, C.leaf, x, y, z, r, r * 0.86, r);
  return m.geometry(0.4);
};

/** Is this spot free: off the roads and clear of everything built? */
const BUILT: [number, number, number][] = [[0, -2, 31], [-38, -46, 21], [41, -47, 14], [3, -64, 14], [43, 49, 20], [8, 68, 17], [-27, -86, 12], [3, -52, 9], [-28, -28, 11], [57, 3, 20], [17, -38, 16], [-18, -47, 10], [-30, 9, 9], [-68, -26, 14], [-26, -12, 9], [3, -150, 64]];
const free = (x: number, z: number, room = 0) => nearRoad(x, z).d > 4 + room && toWater(x, z) > 4.5 && BUILT.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + room);

function woods(many_: number, clear: (x: number, y: number, z: number, s: number) => boolean) {
  reseed(4242);
  const pines = [], trees = [], rocks = [];
  for (let i = 0; i < many_ * 9 && pines.length < many_; i++) {
    const a = rnd() * Math.PI * 2, d = 30 + rnd() ** 0.7 * 125, x = Math.cos(a) * d, z = Math.sin(a) * d - 25, y = ground(x, z);
    if (!free(x, z) || z > 62 || (z > 24 && Math.abs(x) < 30)) continue;
    const thick = noise(x * 0.035, z * 0.035, 11) + (y > 11 ? 0.45 : 0);
    if (thick < 0.12) continue;
    const s = 1.1 + rnd() * 1.15;
    if (clear(x, y, z, s)) pines.push({ x, y, z, s, r: rnd() * 6, c: rnd() < 0.3 ? '#d6e2c8' : '#ffffff' });
  }
  for (let i = 0; i < 700 && trees.length < many_ / 4; i++) {
    const a = rnd() * Math.PI * 2, d = 27 + rnd() * 62, x = Math.cos(a) * d, z = Math.sin(a) * d - 8, y = ground(x, z);
    if (!free(x, z) || (z > 26 && Math.abs(x) < 26)) continue;
    // laligurans, the national flower, among the green
    const s = 1.05 + rnd() * 0.8;
    if (clear(x, y, z, s)) trees.push({ x, y, z, s, r: rnd() * 6, c: y > 5 && rnd() < 0.34 ? '#ff7d78' : rnd() < 0.4 ? '#e2f0c4' : '#ffffff' });
  }
  for (let i = 0; i < 400 && rocks.length < 60; i++) {
    const x = (rnd() - 0.5) * 170, z = rnd() * -110 + 40;
    if (free(x, z, -1)) rocks.push({ x, y: ground(x, z) - 0.1, z, s: 0.35 + rnd() * 0.9, r: rnd() * 6 });
  }
  const rock = new Mold(0.05).ball(1, C.stone, 0, 0.25, 0, 0.6, 0.8).geometry();
  const all = [many(pineShape(), pines, true, leafy), many(treeShape(), trees, true, leafy), many(rock, rocks)];
  all.forEach((m, i) => { m.userData.trunk = [0.3, 0.3, 0.8][i]; }); // how wide each is where someone would walk into it
  return all;
}

/** A few slow clouds, below the peaks. */
function clouds() {
  const g = new Group();
  for (let i = 0; i < 7; i++) {
    const m = new Mold(0.01);
    for (let k = 0; k < 5; k++) m.ball(5 + 3.5 * noise(i, k, 2), '#ffffff', (k - 2) * 6.4, 1.6 * noise(k, i), 3 * noise(i, k), 0.5, 0.75);
    const c = m.mesh(M.soft); c.castShadow = c.receiveShadow = false;
    c.position.set(lerp(-210, 210, i / 6), 56 + 14 * noise(i, 9), -175 - 50 * Math.abs(noise(i, 3)));
    g.add(c);
  }
  return g;
}

/** `clear` says whether a tree may stand somewhere: none grow where the camera flies. */
export function buildLand(rich: boolean, clear: (x: number, y: number, z: number, s: number) => boolean) {
  const land = new Group(), sky = clouds(), { m, height } = terrain(rich ? 124 : 92);
  land.add(m, ...roads(), range(), ...woods(rich ? 420 : 240, clear), sky);
  return { land, clouds: sky, height };
}
