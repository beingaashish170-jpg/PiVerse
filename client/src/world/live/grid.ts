import { InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import { lerp, smooth } from '../kit.ts';
import { LANES, ROADS, toWater } from '../land.ts';

/**
 * Where one can walk: the valley in squares of half a metre, each with the height of its floor and what it is. It is
 * measured from the models as they are drawn, so a house that is moved or rebuilt needs no second, hand-made shape.
 * The people find their way on it (route), and the physics takes its floor and its walls from it (physics.ts).
 */
export const CELL = 0.5;
const X0 = -84, Z0 = -92, W = 336, H = 308, N = W * H;
/** The highest edge one steps up without climbing, and the head room one needs. */
const STEP = 0.45, HEAD = 1.8;
export const NO = 0, PATH = 1, GRASS = 2, ROAD = 3;
const COST = [0, 1, 1.5, 5]; // a road is crossed, not strolled along

const TALL = 63;

export type P2 = [x: number, z: number];
export type Ring = { x: number; z: number; r: number };
export type Grid = {
  w: number; h: number; x0: number; z0: number;
  floor: Float32Array; /** something stands here, this many tenths of a metre high (TALL: higher than one can look over) */ solid: Uint8Array; /** NO, PATH, GRASS or ROAD for someone's middle */ walk: Uint8Array;
};
const cellOf = (x: number, z: number) => { const i = Math.floor((x - X0) / CELL), j = Math.floor((z - Z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
const midX = (c: number) => X0 + ((c % W) + 0.5) * CELL, midZ = (c: number) => Z0 + (Math.floor(c / W) + 0.5) * CELL;

/** Every point of a mesh's faces, a quarter of a metre apart or closer. */
function samples(mesh: Mesh, f: (x: number, y: number, z: number, up: number) => void) {
  const p = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index, n = idx ? idx.count : p.count, a = new Vector3(), b = new Vector3(), c = new Vector3(), u = new Vector3(), v = new Vector3(), m: Matrix4 = mesh.matrixWorld;
  for (let i = 0; i < n; i += 3) {
    const at = (k: number, o: Vector3) => o.fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k).applyMatrix4(m); at(0, a); at(1, b); at(2, c);
    u.subVectors(b, a); v.subVectors(c, a); const k = Math.max(1, Math.ceil(Math.max(u.length(), v.length(), b.distanceTo(c)) / (CELL / 2)));
    const ny = u.z * v.x - u.x * v.z, up = ny / (Math.hypot(u.y * v.z - u.z * v.y, ny, u.x * v.y - u.y * v.x) || 1);
    for (let s = 0; s <= k; s++) for (let t = 0; t <= k - s; t++) f(a.x + (u.x * s + v.x * t) / k, a.y + (u.y * s + v.y * t) / k, a.z + (u.z * s + v.z * t) / k, up);
  }
}

/** `height`: the land as drawn. `things`: what stands on it. `rest` lets the page breathe between two parts of the work. */
export async function buildGrid(height: (x: number, z: number) => number, things: Object3D[], rest: () => Promise<void> = async () => {}): Promise<Grid> {
  const floor = new Float32Array(N), solid = new Uint8Array(N), walk = new Uint8Array(N).fill(GRASS), road = new Float32Array(N).fill(99);
  for (let c = 0; c < N; c++) floor[c] = height(midX(c), midZ(c));
  /** The squares within `r` of the points of a road or path. */
  const lay = (pts: Vector3[], r: number, f: (c: number, d: number, y: number) => void) => { const k = Math.ceil(r / CELL); for (const p of pts) { const o = cellOf(p.x, p.z); if (o < 0) continue; for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const c = cellOf(midX(o) + i * CELL, midZ(o) + j * CELL); if (c < 0) continue; const d = Math.hypot(midX(c) - p.x, midZ(c) - p.z); if (d <= r) f(c, d, p.y); } } };
  // where two roads run side by side at different heights, one slopes over into the other: no kerb to trip a wheel
  const sum = new Float32Array(N), heavy = new Float32Array(N), one = new Float32Array(N), high = new Float32Array(N), lane = new Uint8Array(N);
  for (const r of Object.values(ROADS)) {
    one.fill(99); lay(r.p, 4.6, (c, d, y) => { if (d < one[c]!) { one[c] = d; high[c] = y; } });
    for (let c = 0; c < N; c++) if (one[c]! < 99) { const d = one[c]!, w = (1 - d / 4.7) ** 2 / (d * d + 0.05); sum[c]! += w * high[c]!; heavy[c]! += w; road[c] = Math.min(road[c]!, d); if (r === ROADS.ring && d < 1.9) lane[c] = 1; }
  }
  for (let c = 0; c < N; c++) if (heavy[c]) floor[c] = lerp(sum[c]! / heavy[c]! + 0.07, floor[c]!, smooth(2.6, 3.7, road[c]!));
  for (const r of LANES) lay(r.p, 1.1, (c, _, y) => { floor[c] = Math.max(floor[c]!, y + 0.03); walk[c] = PATH; });
  await rest();

  const meshes: Mesh[] = [], base = floor.slice();
  for (const t of things) t.traverse((o) => { if (o instanceof Mesh && !o.geometry.hasAttribute('sway')) meshes.push(o); }); // flags hang in the air
  for (const m of meshes) { // low things are stepped onto
    if (m instanceof InstancedMesh) continue;
    samples(m, (x, y, z, up) => { const c = up > 0.7 ? cellOf(x, z) : -1; if (c >= 0 && y > floor[c]! && y < base[c]! + STEP && road[c]! > 2.2) { floor[c] = y; if (y > base[c]! + 0.02) walk[c] = PATH; } });
  }
  await rest();
  const m4 = new Matrix4(), at = new Vector3();
  for (const m of meshes) { // the rest is in the way
    if (m instanceof InstancedMesh) {
      const r = m.userData.trunk as number | undefined; if (!r) continue;
      for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); at.setFromMatrixPosition(m4); const s = m4.getMaxScaleOnAxis() * r; lay([at], Math.max(s, CELL * 0.6), (c) => { solid[c] = TALL; }); }
    } else samples(m, (x, y, z) => { const c = cellOf(x, z); const up = c >= 0 ? y - floor[c]! : 0; if (up > STEP && up < HEAD) solid[c] = Math.max(solid[c]!, up > 1.45 ? TALL : Math.ceil(up * 10)); });
  }
  await rest();
  for (let c = 0; c < N; c++) { if (road[c]! > 2.6 && toWater(midX(c), midZ(c)) < 2.9) solid[c] ||= 8; if (lane[c]) solid[c] = 0; } // the bus's own lane is clear: it fits through the gate with a hand's breadth to spare

  for (let c = 0; c < N; c++) { if (road[c]! < 2.5) walk[c] = ROAD; else if (road[c]! < 4.4) walk[c] = PATH; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { // nobody's middle comes nearer to a wall than their shoulders, or stands on a cliff
    const c = j * W + i; if (i < 2 || j < 2 || i > W - 3 || j > H - 3) { walk[c] = NO; continue; }
    for (const k of [0, 1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]) if (solid[c + k] || Math.abs(floor[c + k]! - floor[c]!) > STEP * (k === 0 || Math.abs(k) === 1 || Math.abs(k) === W ? 1 : 1.4)) { walk[c] = NO; break; }
  }
  // only what can be reached from the square counts: no one is sent to an island, or up onto a roof
  const seen = new Uint8Array(N), queue = [cellOf(0, 9)]; seen[queue[0]!] = 1;
  while (queue.length) { const c = queue.pop()!; for (const k of [1, -1, W, -W]) if (walk[c + k] && !seen[c + k]) { seen[c + k] = 1; queue.push(c + k); } }
  for (let c = 0; c < N; c++) if (!seen[c]) walk[c] = NO;
  return { w: W, h: H, x0: X0, z0: Z0, floor, solid, walk };
}

/** What is under this point: NO where no one can stand. */
export const kindAt = (g: Grid, x: number, z: number) => { const c = cellOf(x, z); return c < 0 ? NO : g.walk[c]!; };
/** The height of the floor, smooth from square to square. */
export function floorAt(g: Grid, x: number, z: number) {
  const u = Math.min(W - 1.001, Math.max(0, (x - X0) / CELL - 0.5)), v = Math.min(H - 1.001, Math.max(0, (z - Z0) / CELL - 0.5)), i = Math.floor(u), j = Math.floor(v), c = j * W + i, f = g.floor;
  return lerp(lerp(f[c]!, f[c + 1]!, u - i), lerp(f[c + W]!, f[c + W + 1]!, u - i), v - j);
}
/** The nearest place to stand, within `r` metres. */
export function nearest(g: Grid, x: number, z: number, r = 3): P2 | null {
  if (kindAt(g, x, z)) return [x, z];
  let best: P2 | null = null, d = r; const k = Math.ceil(r / CELL), o = cellOf(x, z); if (o < 0) return null;
  for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const c = cellOf(midX(o) + i * CELL, midZ(o) + j * CELL); if (c < 0 || !g.walk[c]) continue; const e = Math.hypot(midX(c) - x, midZ(c) - z); if (e < d) { d = e; best = [midX(c), midZ(c)]; } }
  return best;
}
/** What a straight walk costs; Infinity when something is in the way. */
function straight(g: Grid, ax: number, az: number, bx: number, bz: number) {
  const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / (CELL * 0.2))); let sum = 0;
  for (let i = 0; i <= n; i++) { const k = kindAt(g, lerp(ax, bx, i / n), lerp(az, bz, i / n)); if (!k) return Infinity; sum += COST[k]!; }
  return (sum / (n + 1)) * len;
}

const from = new Int32Array(N), cost = new Float32Array(N), mark = new Uint32Array(N); let run = 0;
/** The best way on foot (A*), as the corners to walk to. Null: there is none. `shun`: places to go round if at all possible. */
export function route(g: Grid, a: P2, b: P2, shun: Ring[] = []): P2[] | null {
  const s = nearest(g, ...a), t = nearest(g, ...b); if (!s || !t) return null;
  const start = cellOf(...s), goal = cellOf(...t), gx = goal % W, gz = Math.floor(goal / W); run++;
  const heap: number[] = [], key: number[] = [];
  const push = (c: number, k: number) => { let i = heap.length; heap.push(c); key.push(k); while (i) { const p = (i - 1) >> 1; if (key[p]! <= k) break; heap[i] = heap[p]!; key[i] = key[p]!; i = p; } heap[i] = c; key[i] = k; };
  const pop = () => { const out = heap[0]!, c = heap.pop()!, k = key.pop()!, n = heap.length; if (n) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= n) break; if (j + 1 < n && key[j + 1]! < key[j]!) j++; if (key[j]! >= k) break; heap[i] = heap[j]!; key[i] = key[j]!; i = j; } heap[i] = c; key[i] = k; } return out; };
  const left = (c: number) => { const dx = Math.abs((c % W) - gx), dz = Math.abs(Math.floor(c / W) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const done = new Set<number>(); cost[start] = 0; mark[start] = run; from[start] = -1; push(start, left(start));
  while (heap.length) {
    const c = pop(); if (c === goal) break; if (done.has(c)) continue; done.add(c);
    for (const [k, len] of NEXT) {
      const n = c + k; if (!g.walk[n]) continue;
      if (len > 1 && (!g.walk[c + (n % W) - (c % W)] || !g.walk[n - (n % W) + (c % W)])) continue; // not through the corner of a wall
      let w = COST[g.walk[n]!]! * len; for (const o of shun) if (Math.hypot(midX(n) - o.x, midZ(n) - o.z) < o.r) w += 25;
      const d = cost[c]! + w; if (mark[n] !== run || d < cost[n]! - 1e-4) { mark[n] = run; cost[n] = d; from[n] = c; push(n, d + left(n)); }
    }
  }
  if (mark[goal] !== run) return null;
  const way: number[] = []; for (let c = goal; c >= 0; c = from[c]!) way.push(c); way.reverse();
  // pulled straight: a corner goes when the line past it is as good
  const out: P2[] = [s]; let i = 0;
  while (i < way.length - 1) {
    let j = i + 1, step = 32;
    while (step) { const k = Math.min(way.length - 1, j + step); const p = out.at(-1)!; if (k > j && !shun.length && straight(g, p[0], p[1], midX(way[k]!), midZ(way[k]!)) <= (cost[way[k]!]! - cost[way[i]!]!) * CELL * 1.04 + 0.05) j = k; else step >>= 1; }
    i = j; out.push(i === way.length - 1 ? t : [midX(way[i]!), midZ(way[i]!)]);
  }
  return out;
}
const NEXT: [number, number][] = [[1, 1], [-1, 1], [W, 1], [-W, 1], [W + 1, 1.414], [W - 1, 1.414], [1 - W, 1.414], [-W - 1, 1.414]];

/** The standing things as few big boxes, for the physics: [x, z, half width, half depth, low, high, where it really ends]. */
export function boxes(g: Grid) {
  const used = new Uint8Array(N), out: [number, number, number, number, number, number, number][] = [];
  for (let c = 0; c < N; c++) {
    if (!g.solid[c] || used[c]) continue;
    const i = c % W, j = Math.floor(c / W); let w = 1, h = 1;
    const ok = (k: number) => g.solid[k] && Math.abs(g.solid[k]! - g.solid[c]!) < 5 && !used[k] && Math.abs(g.floor[k]! - g.floor[c]!) < 1.2;
    while (i + w < W && ok(c + w)) w++;
    grow: while (j + h < H) { for (let k = 0; k < w; k++) if (!ok(c + h * W + k)) break grow; h++; }
    let low = Infinity, high = -Infinity, top = 0.7; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const k = c + b * W + a; used[k] = 1; low = Math.min(low, g.floor[k]!); high = Math.max(high, g.floor[k]!); top = Math.max(top, g.solid[k] === TALL ? 3 : g.solid[k]! / 10); }
    out.push([X0 + (i + w / 2) * CELL, Z0 + (j + h / 2) * CELL, (w * CELL) / 2, (h * CELL) / 2, low - 1, high + 3, high + top]);
  }
  return out;
}

/** The measured map as a small file, made by walkmap.ts: a height in centimetres and one byte of what it is, for every square. A phone needn't measure the valley it has just drawn. */
export function pack(g: Grid) { const o = new Uint8Array(N * 3), f = new Int16Array(N); for (let c = 0; c < N; c++) { f[c] = Math.round(g.floor[c]! * 100); o[N * 2 + c] = g.walk[c]! | (g.solid[c]! << 2); } o.set(new Uint8Array(f.buffer)); return o; }
export function unpack(b: ArrayBuffer): Grid {
  if (b.byteLength !== N * 3) throw new Error('walk map of another size');
  const f = new Int16Array(b, 0, N), k = new Uint8Array(b, N * 2); return { w: W, h: H, x0: X0, z0: Z0, floor: Float32Array.from(f, (v) => v / 100), solid: k.map((v) => v >> 2), walk: k.map((v) => v & 3) };
}
