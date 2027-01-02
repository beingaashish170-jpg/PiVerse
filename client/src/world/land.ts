import { BufferAttribute, BufferGeometry, CatmullRomCurve3, InstancedMesh, Matrix4, Vector3 } from 'three';
import { C, clamp, lerp, Mold, noise, reseed, rnd, smooth } from './kit.ts';

/**
 * The lie of the land. South is toward the camera (+z), north is the Himalaya (-z). The village stands on a flat in the
 * middle with a ring road round it; the Training Centre is on a terrace to the west, the viewpoint on a ridge to the
 * east, and the stone gate at the foot of the mountain, straight ahead.
 */
export const AT = {
  bus: [0, 14], tea: [-17, 3], medals: [17.5, 3], office: [-16, -11.5], temple: [16, -12.2], chautari: [0.4, -3.5],
  centre: [-54, -54], view: [43.5, -47], gate: [3, -64], stop: [44.84, 52.08], mountain: [3, -158],
  boudha: [57, 3], summit: [45, -76], durbar: [16.4, -39], hill: [-68, -26], fork: [-25.2, -26.4], library: [8, 68], pipal: [-30, -76],
} as const;

/** Which way the school looks, in radians from south. */
export const CENTRE_RY = 0.6;

/** The brick houses round the bazaar: where, which way they face (turn), and how they are built (town.ts). */
export type House = { floors?: number; w?: number; d?: number; wall?: string; band?: string; roof?: string; dk?: string; door?: string };
export const NEIGHBOURS: [x: number, z: number, turn: number, o: House][] = [
  [26.6, -5.6, -1.2, { floors: 3, w: 5 }], [-40, 3.5, 1.35, { floors: 2, wall: C.lime, w: 5, door: C.leafDk }], [26.4, -14.6, -0.75, { floors: 2, w: 4.6, wall: C.brickDk }],
  [-3.6, -15.2, 0.04, { floors: 3, w: 6, wall: C.brick, door: C.lali }], [3.4, -15.3, -0.05, { floors: 2, wall: C.ochre, w: 5 }], [-40.5, -8, 1.5, { floors: 3, w: 4.4, d: 4, wall: C.brickLt, door: C.dusk }],
];

type Pad = { x: number; z: number; r: number; fall: number; y: number };
const PADS: Pad[] = [
  { x: AT.view[0], z: AT.view[1], r: 14, fall: 26, y: 4.6 },
  { x: AT.gate[0], z: AT.gate[1] - 6, r: 17, fall: 20, y: 5 },
  { x: AT.stop[0], z: AT.stop[1], r: 9, fall: 16, y: -1.5 },
  { x: AT.library[0], z: AT.library[1], r: 15, fall: 12, y: -2.2 },
  { x: AT.pipal[0] - 2, z: AT.pipal[1] + 1, r: 10, fall: 12, y: 8.5 }, // level, so that the slide's sum is true
  { x: AT.boudha[0], z: AT.boudha[1], r: 15, fall: 14, y: 1.4 },
  { x: AT.durbar[0], z: AT.durbar[1], r: 11, fall: 8, y: 0.9 },
  { x: AT.hill[0], z: AT.hill[1], r: 8, fall: 26, y: 15 },
  { x: AT.centre[0], z: AT.centre[1], r: 19, fall: 12, y: 3.6 }, // after the hill, which would stand in front of the school
  { x: 3, z: -150, r: 62, fall: 16, y: 5 }, // level land under the mountain and its base camp: the model's edge runs into it (peaks.ts)
];

/** The hills before any road is cut into them. */
function hills(x: number, z: number) {
  const r = Math.hypot(x * 0.86, (z + 5) * 1.12);
  const out = smooth(39, 122, r);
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

type Way = [number, number][];
const line = (...p: Way) => new CatmullRomCurve3(p.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');
const TAU = Math.PI * 2;
/** Part of a circle, from one angle to another (0 south, a quarter east, half north), a mark every two metres. */
const arc = (cx: number, cz: number, r: number, from: number, to: number): Way => { const n = Math.max(2, Math.ceil(Math.abs(to - from) * r / 2)); return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(from, to, i / n); return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; }); };
/** Straight streets with round corners: [x, z, radius of the corner]. */
function street(...p: [x: number, z: number, r?: number][]): Way {
  const o: Way = [];
  p.forEach(([x, z, r = 0], i) => {
    const a = p[i - 1], b = p[i + 1]; if (!a || !b || !r) { o.push([x, z]); return; }
    const la = Math.hypot(a[0] - x, a[1] - z), lb = Math.hypot(b[0] - x, b[1] - z), ux = (a[0] - x) / la, uz = (a[1] - z) / la, vx = (b[0] - x) / lb, vz = (b[1] - z) / lb;
    const half = Math.acos(clamp(ux * vx + uz * vz, -1, 1)) / 2, d = r / Math.tan(half), m = Math.hypot(ux + vx, uz + vz), far = r / Math.sin(half), cx = x + (ux + vx) / m * far, cz = z + (uz + vz) / m * far;
    const from = Math.atan2(x + ux * d - cx, z + uz * d - cz), to = Math.atan2(x + vx * d - cx, z + vz * d - cz); o.push(...arc(cx, cz, r, from, from + Math.atan2(Math.sin(to - from), Math.cos(to - from))));
  });
  return o;
}
/** A road's end: a turning circle round (x, z), come to from `p` and left the same way. `hand` 1 goes round with the door to the inside, -1 with the door to the kerb. `to` is how much of it is driven, for the way out. */
function circle(p: readonly [number, number], [x, z]: readonly [number, number], r: number, hand: 1 | -1, to = 1, soft = 10): Way {
  const l = Math.hypot(x - p[0], z - p[1]), ux = (x - p[0]) / l, uz = (z - p[1]) / l, h = Math.sqrt(r * r + 2 * r * soft);
  const way = (s: number): Way => { // from the road's middle on to the circle, on side s
    const fx = x - ux * h - uz * soft * s, fz = z - uz * h + ux * soft * s, tx = x + (fx - x) * r / (r + soft), tz = z + (fz - z) * r / (r + soft), a = Math.atan2(uz * s, -ux * s), b = Math.atan2(tx - fx, tz - fz);
    return arc(fx, fz, soft, a, a + Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  };
  const on = way(hand), off = way(-hand).reverse(), [ax, az] = on.at(-1)!, [bx, bz] = off[0]!, a = Math.atan2(ax - x, az - z), b = Math.atan2(bx - x, bz - z), turn = ((b - a) * hand % TAU + TAU) % TAU * hand;
  const round = arc(x, z, r, a, a + turn * to).slice(1); return to < 1 ? [...on, ...round] : [...on, ...round.slice(0, -1), ...off, [p[0], p[1]]];
}
/** The round garden south of the bus stop, and the corners of the ring. */
export const PARK = { x: 0, z: 26, r: 12 }, RING = { w: -30, e: 34, n: -22, s: 14 };
const { w, e, n, s } = RING, HALF = Math.PI;
const IN: Way = [...street([w, -14], [w, s, 9], [-PARK.r, s, 8.5], [-PARK.r, PARK.z - 2]), ...arc(PARK.x, PARK.z, PARK.r, -HALF / 2, HALF), [-4.5, s], [-9, s]];
const OUT_EAST: Way = [[9, s], [4.5, s], ...arc(PARK.x, PARK.z, PARK.r, -HALF, HALF / 2), ...street([PARK.r, PARK.z - 2], [PARK.r, s, 8.5], [e, s, 9], [e, 2])], OUT_WEST: [number, number, number?][] = [[9, s], [0, s], [w, s, 10]];
/** Where the three branches turn round: before the school, before the mountain's gate, and round the viewpoint. */
export const ENDS = { training: [w, -40], trek: [-2, -45.2], board: AT.view } as const;
const UP = [-2, n - 8.4] as const, EAST = [e, -2] as const;
const trek = (to: number): Way => circle(UP, ENDS.trek, 8, -1, to, 8), training = (to: number): Way => circle([w, -20], ENDS.training, 8.5, -1, to), board = (to: number): Way => circle(EAST, ENDS.board, 10.5, 1, to);
/**
 * The bus's roads, as a town planner would draw them: one ring round the village, a round garden at the bus stop where a
 * bus can turn, and three branches that each go straight to one place and end in a turning circle. The west road leads on to
 * the school, the north street to the mountain, the east road to the viewpoint. `arrive` is the road down from the pass,
 * where every student first comes in. The ways back are the same roads, driven the other way.
 */
const PATHS = {
  ring: line(...street([0, s], [w, s, 10], [w, n, 10], [e, n, 11], [e, s, 10], [0, s])),
  training: line(...street(...OUT_WEST, [w, -14], [w, -20]), ...training(0.62)),
  trek: line(...street(...OUT_WEST, [w, n, 10], [UP[0], n, 8.2], [UP[0], UP[1] - 0.8]).slice(0, -1), ...trek(0.72)),
  board: line(...OUT_EAST, EAST as unknown as [number, number], ...board(0.6)),
  trainingBack: line([w, -10], [w, -20], ...training(1), ...IN),
  trekBack: line(...street([-14, n], [UP[0], n, 8.2], [UP[0], UP[1] - 0.8]).slice(0, -1), ...trek(1).slice(0, -1), ...street([UP[0], UP[1] - 0.8], [UP[0], n, 8.2], [w, n, 10], [w, -12]), ...IN.slice(1)),
  boardBack: line([e, 3], EAST as unknown as [number, number], ...board(1), ...street([e, 1], [e, s, 10], [-9, s])),
  arrive: line([94, 75], [84, 71], [73, 65], [62, 58], [50, 48], [41, 40.5], [31, 35.6], ...street([22, 33.4], [PARK.r, 31.4, 7], [PARK.r, PARK.z]).slice(1), ...arc(PARK.x, PARK.z, PARK.r, HALF / 2, HALF).slice(1)),
};
/** The river that comes down from the eastern hills, under the bridge the bus crosses, and away along the south. */
const RIVER = line([98, 2], [84, 15], [66, 22], [50, 24.5], [36, 32.5], [24, 42], [4, 47], [-24, 45], [-52, 52], [-90, 50]);
/** Footpaths: from the bus to the gate and over the meadow to the first step of the trail, up to the school, and from the road in to the library. */
const WALKS = [line([0, -53], [2, -56], [3, -60], [3, -70], [-4, -79], [-13, -88], [-18.5, -95.5]), line([-40, -42], [-43.5, -43.4], [-47, -45]), line([55.5, 53], [51, 58], [43, 66], [33, 76], [22, 85], [13, 87], [8.4, 84.5], [8, 81.5])];
export type RoadId = keyof typeof PATHS;

/** A road as points a third of a metre or so apart, each at its own smoothed height, with how far along it is. */
export type Road = { p: Vector3[]; len: number; /** the points where it is a road of its own, not one already laid */ own: boolean[]; /** and where another road comes in: no line is painted there */ meets?: boolean[] };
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
export const ROADS = (() => { const laid: Road[] = []; for (const c of Object.values(PATHS)) laid.push(survey(c, laid));
  for (const r of laid) r.meets = r.p.map((q) => laid.some((o) => { let d = 99; for (const p of o.p) d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z)); return o !== r && d > 0.55 && d < 5; }));
  return Object.fromEntries(Object.keys(PATHS).map((k, i) => [k, laid[i]!])) as Record<RoadId, Road>;
})();

export const LANES = WALKS.map((w) => survey(w));
export const WATER = survey(RIVER);
export const toWater = (x: number, z: number) => { let d = 99; for (const p of WATER.p) { const e = Math.abs(p.x - x) > 9 ? 99 : Math.hypot(p.x - x, p.z - z); if (e < d) d = e; } return d; };
/** Where the road crosses the river. */
export const BRIDGE = (() => { let at = 0, d = Infinity; ROADS.arrive.p.forEach((p, i) => { const e = toWater(p.x, p.z); if (e < d) { d = e; at = i; } }); return (at / (ROADS.arrive.p.length - 1)) * ROADS.arrive.len; })();
/** How far along the ring the corner shop is, and the old city's gate that stands across it. */
export const KIRANA_S = reach(ROADS.ring, RING.e, -11);
export const CITY_S = reach(ROADS.ring, RING.w, 3.5);
const GATE_AT = along(ROADS.ring, CITY_S, new Vector3());
/** The great things on the way, for the camera to look at. */
export const SIGHTS: Record<'boudha' | 'square' | 'gate', [number, number, number]> = { boudha: [AT.boudha[0], 9, AT.boudha[1]], square: [AT.durbar[0] + 4, 7, AT.durbar[1] - 1], gate: [GATE_AT.x, GATE_AT.y + 4, GATE_AT.z] };
const every = [...Object.values(ROADS), ...LANES].flatMap((r) => r.p.filter((_, i) => i % 2 === 0));
// roads in a coarse grid, so the ground asks only the road pieces near it
const cells = new Map<string, Vector3[]>();
for (const p of every) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
  const k = `${Math.floor(p.x / 8) + i}|${Math.floor(p.z / 8) + j}`;
  cells.set(k, [...(cells.get(k) ?? []), p]);
}
export function nearRoad(x: number, z: number) {
  let d = 99, y = 0;
  for (const p of cells.get(`${Math.floor(x / 8)}|${Math.floor(z / 8)}`) ?? []) { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; y = p.y; } }
  return { d, y };
}

/** The height of the ground, anywhere. */
export function ground(x: number, z: number) {
  const y = hills(x, z), r = nearRoad(x, z), bed = 2.1 * (1 - smooth(1.7, 5, toWater(x, z)));
  return (r.d < 10 ? lerp(r.y - 0.28, y, smooth(4.4, 10, r.d)) : y) - bed;
}

/** How finely the ground is drawn on a laptop and on a phone. blender/environment/survey.ts hands the same squares to Blender. */
export const FINE = { rich: 150, lite: 92 } as const;
/** The corners of the ground's squares: small where the camera goes, large far away. */
export function squares(n: number) {
  const R = 215, at = (i: number) => { const u = (i / n) * 2 - 1; return Math.sign(u) * R * (0.3 * Math.abs(u) + 0.7 * Math.abs(u) ** 2.4); };
  const xs = Array.from({ length: n + 1 }, (_, i) => at(i)), zs = xs.map((z) => z - 14);
  return { xs, zs, y: xs.map((x) => zs.map((z) => ground(x, z))) };
}
/** The height of the ground as it is drawn (land.glb has the same faces), for feet and wheels. */
function surface(n: number) {
  const { xs, zs, y } = squares(n), find = (l: number[], v: number) => { let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (l[c]! <= v) a = c; else b = c; } return a; };
  return (x: number, z: number) => {
    const i = find(xs, x), j = find(zs, z), u = (x - xs[i]!) / (xs[i + 1]! - xs[i]!), v = (z - zs[j]!) / (zs[j + 1]! - zs[j]!), a = y[i]![j]!, b = y[i]![j + 1]!, c = y[i + 1]![j + 1]!, d = y[i + 1]![j]!;
    if ((i + j) % 2) return u + v < 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
    return v > u ? a + (b - a) * v + (c - b) * u : a + (d - a) * u + (c - d) * v;
  };
}

/** One triangle of a mountain, into a Mold. */
export function face(m: Mold, a: number[], b: number[], c: number[], color: string, x = 0, y = 0, z = 0) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([...a, ...b, ...c]), 3)); g.computeVertexNormals();
  m.add(g, color, x, y, z);
}

/** Is this spot free: off the roads and clear of everything built? */
const BUILT: [number, number, number][] = [[2, -3, 34], [-54, -54, 20], [43.5, -47, 17], [3, -64, 14], [43, 49, 20], [8, 68, 17], [-27, -86, 12], [3, -52, 9], [-26, -29, 9], [57, 3, 20], [16.4, -40, 16], [-2, -45, 13], [-30, -40, 13], [-40, 3, 15], [-68, -26, 14], [-46, -43, 9], [42.5, -14, 6], [3, -150, 64]];
const offLane = (x: number, z: number, d: number) => LANES.every((l) => l.p.every((p) => Math.abs(p.x - x) > d || Math.hypot(p.x - x, p.z - z) > d));
const free = (x: number, z: number, room = 0) => nearRoad(x, z).d > 4 + room && toWater(x, z) > 4.5 && offLane(x, z, 1.7) && BUILT.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + room);

/** What grows and lies in the valley, each a model in nature.glb. */
export type Kind = 'deodar' | 'fir' | 'pine' | 'oak' | 'maple' | 'rhodo' | 'cherry' | 'bamboo' | 'bush' | 'azalea' | 'fern' | 'rock' | 'slab' | 'crag';
export type Plant = { kind: Kind; x: number; y: number; z: number; /** size, turn, and how light */ s: number; r: number; lit: number };
/** How wide each is where someone would walk into it, at size 1. Ferns are walked through. */
const TRUNK: Partial<Record<Kind, number>> = { deodar: 0.3, fir: 0.3, pine: 0.3, oak: 0.34, maple: 0.3, rhodo: 0.3, cherry: 0.25, bamboo: 0.45, bush: 0.5, azalea: 0.45, rock: 0.8, slab: 0.9, crag: 0.7 };

/** Who grows where: fir high up, deodar below it, chir pine on the dry low slopes, oak and maple round the village, laligurans on the hillsides, bamboo by the water. */
function plants(many: number, clear: (x: number, y: number, z: number, s: number) => boolean) {
  reseed(4242); const out: Plant[] = [], put = (kind: Kind, x: number, z: number, s: number, sink = 0) => { out.push({ kind, x, y: ground(x, z) - sink, z, s, r: rnd() * 6.28, lit: 0.88 + rnd() * 0.24 }); };
  for (let i = 0, n = 0; i < many * 9 && n < many; i++) { // the forests
    const a = rnd() * Math.PI * 2, d = 30 + rnd() ** 0.7 * 125, x = Math.cos(a) * d, z = Math.sin(a) * d - 25, y = ground(x, z);
    if (!free(x, z) || z > 62 || (z > 24 && Math.abs(x) < 30) || noise(x * 0.035, z * 0.035, 11) + (y > 11 ? 0.45 : 0) < 0.12) continue;
    const s = 1.1 + rnd() * 1.15; if (!clear(x, y, z, s)) continue;
    const grove = noise(x * 0.03, z * 0.03, 3) * 7 + (rnd() - 0.5) * 5; put(y + grove > 17 ? 'fir' : y + grove > 6 ? 'deodar' : 'pine', x, z, s); n++;
  }
  for (let i = 0, n = 0; i < 900 && n < many / 3; i++) { // the trees of the fields
    const a = rnd() * Math.PI * 2, d = 27 + rnd() * 66, x = Math.cos(a) * d, z = Math.sin(a) * d - 8, y = ground(x, z), pick = rnd();
    if (!free(x, z) || (z > 26 && Math.abs(x) < 26)) continue;
    const s = 1.05 + rnd() * 0.8; if (!clear(x, y, z, s)) continue;
    put(toWater(x, z) < 15 && pick < 0.55 ? 'bamboo' : y > 4 && pick < 0.42 ? 'rhodo' : pick < 0.14 ? 'cherry' : noise(x * 0.05, z * 0.05, 21) > 0 ? 'oak' : 'maple', x, z, s); n++;
  }
  const trees = out.length;
  for (let i = 0, n = 0; i < 1600 && n < many * 0.7; i++) { // what grows at their feet, and by the way
    const near = rnd() < 0.6 ? out[Math.floor(rnd() * trees)]! : null, a = rnd() * 6.28, d = near ? 1.3 + rnd() * 2.6 : 20 + rnd() * 75, x = (near?.x ?? 0) + Math.cos(a) * d, z = (near?.z ?? -8) + Math.sin(a) * d;
    if (!free(x, z, near ? 0 : -1)) continue;
    const pick = rnd(); put(pick < 0.42 ? 'bush' : pick < 0.66 ? 'azalea' : 'fern', x, z, 0.8 + rnd() * 0.9, 0.04); n++;
  }
  for (let i = 0, n = 0; i < 500 && n < 84; i++) { const x = (rnd() - 0.5) * 190, z = rnd() * -125 + 48, pick = rnd(); if (free(x, z, -1)) { put(pick < 0.5 ? 'rock' : pick < 0.8 ? 'slab' : 'crag', x, z, 0.35 + rnd() * 1.05, 0.12); n++; } }
  return out;
}
/** The plants as no more than their places, for the walk map. */
function trunks(all: Plant[]) {
  const none = new BufferGeometry(), m = new Matrix4();
  return (Object.keys(TRUNK) as Kind[]).map((k) => { const l = all.filter((p) => p.kind === k), mesh = new InstancedMesh(none, undefined, l.length); l.forEach((p, i) => mesh.setMatrixAt(i, m.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y, p.z))); mesh.userData.trunk = TRUNK[k]; return mesh; });
}

/** `clear` says whether a tree may stand somewhere: none grow where the camera flies. What it all looks like is made in Blender and drawn by nature.ts. */
export function buildLand(rich: boolean, clear: (x: number, y: number, z: number, s: number) => boolean) {
  const growing = plants(rich ? 460 : 240, clear);
  return { height: surface(rich ? FINE.rich : FINE.lite), plants: growing, trunks: () => trunks(growing) };
}
