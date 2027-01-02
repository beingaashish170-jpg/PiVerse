import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, type Matrix4, Mesh, MeshLambertMaterial, Shape, ShapeGeometry, Vector3 } from 'three';
import { board, C, lerp, M, Mold, reseed, ring, rnd, wind } from './kit.ts';
import { AT, CENTRE_RY, ground, NEIGHBOURS, ROADS, type House } from './land.ts';

/** Everything people built in the valley. Each builder draws facing south (+z) round its own middle; `buildTown` puts it in its place. */

/** A carved window: dark frame, lattice, sill and open shutters. Lit from inside when `on`. */
export function win(m: Mold, lit: Mold, x: number, y: number, z: number, w = 1, h = 1.25, on = true) {
  m.box(w + 0.34, h + 0.3, 0.16, C.woodDk, x, y - 0.15, z);
  (on ? lit : m).box(w, h, 0.05, on ? C.lit : C.glass, x, y, z + 0.08);
  for (const k of [-0.25, 0, 0.25]) m.box(0.06, h, 0.07, C.wood, x + k * w, y, z + 0.1);
  for (const k of [0.33, 0.66]) m.box(w, 0.06, 0.07, C.wood, x, y + h * k, z + 0.1);
  m.box(w + 0.6, 0.12, 0.34, C.woodLt, x, y - 0.24, z + 0.08); m.box(w + 0.52, 0.13, 0.24, C.wood, x, y + h + 0.12, z + 0.05);
}
export function door(m: Mold, x: number, y: number, z: number, w = 1.3, h = 2.1, c: string = C.dusk) {
  m.box(w + 0.4, h + 0.22, 0.2, C.woodDk, x, y, z);
  for (const s of [-1, 1]) { m.box(w / 2 - 0.04, h, 0.08, c, x + (s * w) / 4, y, z + 0.1); m.box(w / 2 - 0.26, h * 0.32, 0.05, C.peach, x + (s * w) / 4, y + h * 0.58, z + 0.14); m.box(w / 2 - 0.26, h * 0.32, 0.05, C.sky, x + (s * w) / 4, y + h * 0.14, z + 0.14); }
  m.box(w + 0.9, 0.16, 0.34, C.wood, x, y + h + 0.2, z + 0.05);
  m.box(w + 0.8, 0.16, 0.7, C.stoneLt, x, y - 0.16, z + 0.4);
}
/** A tiled roof, laid in courses from the eaves up, with its ridge. */
export function tiles(m: Mold, w: number, d: number, h: number, rows: number, x: number, y: number, z: number, c: string = C.tile, dk: string = C.tileDk) {
  const leave = 0.16;
  for (let i = 0; i < rows; i++) {
    const a = 1 - (1 - leave) * (i / rows), b = 1 - (1 - leave) * ((i + 1) / rows);
    m.roof(w * a, d * a, h / rows + 0.09, (b / a) * 1.0, i % 2 ? dk : c, x, y + (h * i) / rows - 0.05, z);
  }
  m.box(w * leave + 0.2, 0.2, d * leave + 0.2, dk, x, y + h, z);
}
/** The struts that carry a Newari roof, leaning out from the wall. */
export function struts(m: Mold, w: number, d: number, y: number, out: number, up: number) {
  for (const s of [-1, 1]) {
    for (let i = 0, n = Math.max(2, Math.round(w / 1.7)); i < n; i++) { const x = lerp(-w / 2 + 0.3, w / 2 - 0.3, i / (n - 1)); m.bar([x, y, (s * d) / 2], [x, y + up, s * (d / 2 + out)], 0.075, C.woodLt); }
    for (let i = 0, n = Math.max(2, Math.round(d / 1.7)); i < n; i++) { const z = lerp(-d / 2 + 0.3, d / 2 - 0.3, i / (n - 1)); m.bar([(s * w) / 2, y, z], [s * (w / 2 + out), y + up, z], 0.075, C.woodLt); }
  }
}
/** Where a house stands, and how it is built. */
export type Home = { frame: Matrix4; o: House };
/** Set by the page on a laptop: houses are then noted here, and the Blender ones (places.ts) are drawn in their place. */
export const homes: { list: Home[] | null } = { list: null };
/** A house: plinth, floors with a timber band between them, carved windows on the sides you can see, struts and a deep roof. */
export function house(m: Mold, lit: Mold, o: House = {}) {
  const { w = 5.4, d = 4.6, floors = 2, wall = C.brick, band = C.woodDk, roof = C.tile, dk = C.tileDk } = o, H = 2.7;
  if (homes.list) { homes.list.push({ frame: m.place, o }); return 0.35 + floors * H; }
  m.box(w + 0.7, 0.8, d + 0.7, C.stoneDk, 0, -0.45, 0);
  for (let f = 0; f < floors; f++) {
    const y = 0.35 + f * H, g = 1 + f * 0.018; // upper floors lean out a little, as the old ones do
    m.box(w * g, H, d * g, wall, 0, y, 0);
    if (f) m.box(w * g + 0.22, 0.2, d * g + 0.22, band, 0, y - 0.08, 0);
    const n = Math.max(2, Math.round(w / 2));
    for (let i = 0; i < n; i++) {
      const x = lerp(-w / 2 + 1.05, w / 2 - 1.05, n === 1 ? 0.5 : i / (n - 1));
      if (f === 0 && i === Math.floor((n - 1) / 2)) door(m, x, y, (d * g) / 2, 1.1, 1.95, o.door); else win(m, lit, x, y + 0.75, (d * g) / 2 + 0.03, 0.85, 1.15, rnd() < 0.5);
    }
    for (const s of [-1, 1]) m.at((s * w * g) / 2, 0, 0, (s * Math.PI) / 2, () => { win(m, lit, -0.95, y + 0.75, 0.03, 0.8, 1.1, rnd() < 0.4); win(m, lit, 0.95, y + 0.75, 0.03, 0.8, 1.1, false); });
  }
  const top = 0.35 + floors * H;
  struts(m, w, d, top - 0.95, 0.75, 0.95);
  tiles(m, w + 2.1, d + 2.1, 1.9, 5, 0, top - 0.02, 0, roof, dk);
  return top;
}
/** A mud-and-stone farmhouse of the hills: ochre below, white above, a slate or thatched gable. */
function farm(m: Mold, lit: Mold, thatch: boolean) {
  m.box(6, 0.6, 4.4, C.stoneDk, 0, -0.4, 0);
  m.box(5.4, 1.5, 3.7, C.ochre, 0, 0.2, 0); m.box(5.4, 1.75, 3.7, C.lime, 0, 1.7, 0);
  door(m, 0, 0.2, 1.86, 1, 1.75, C.wood);
  for (const x of [-1.75, 1.75]) { win(m, lit, x, 0.95, 1.86, 0.7, 0.8, false); win(m, lit, x, 2.15, 1.86, 0.65, 0.75, true); }
  win(m, lit, 0, 2.3, 1.86, 0.65, 0.65, false);
  const r = thatch ? '#C9A765' : C.slate, dk = thatch ? '#AE8C4E' : C.slateDk;
  m.gable(7, 6.1, 1.95, r, 0, 3.4, 0); m.box(7.04, 0.14, 6.16, dk, 0, 3.3, 0); m.box(7.1, 0.22, 0.4, dk, 0, 5.25, 0);
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) m.box(7.03, 0.06, 0.1, dk, 0, 3.4 + (1.95 * i) / 4, s * 3.05 * (1 - i / 4));
  for (let i = 0; i < 4; i++) m.post(0.12, 0.12, 0.7, C.woodLt, -2.2 + i * 0.35, -0.1, 2.4 + (i % 2) * 0.2, 5, Math.PI / 2);
  m.box(1.3, 0.9, 0.7, '#D9B65B', 3.4, -0.1, 0.7);
}

/** A white stupa with the watching eyes, its gold spire and umbrella. Radius r at the base. */
export function stupa(m: Mold, soft: Mold, s = 1) {
  m.at(0, 0, 0, 0, () => {
    m.box(7.4, 0.55, 7.4, C.lime, 0, -0.2, 0); m.box(6, 0.55, 6, C.cream, 0, 0.35, 0); m.box(6.06, 0.12, 6.06, C.lali, 0, 0.74, 0);
    soft.at(0, 0, 0, 0, () => soft.orb(2.55, C.white, 0, 0.9, 0, 0.84).add(ring(2.42, 0.08), C.glow, 0, 1.55, 0, 1, 1, 1, Math.PI / 2), s);
    m.box(1.5, 1.15, 1.5, C.gold, 0, 2.95, 0); m.box(1.7, 0.14, 1.7, C.lali, 0, 4.1, 0);
    for (let k = 0; k < 4; k++) m.at(0, 0, 0, (k * Math.PI) / 2, () => {
      for (const x of [-0.34, 0.34]) { m.box(0.46, 0.2, 0.05, C.white, x, 3.45, 0.75); m.box(0.18, 0.18, 0.07, C.night, x + 0.02, 3.46, 0.75); m.box(0.52, 0.07, 0.07, C.lali, x, 3.72, 0.75, 0, 0, x > 0 ? 0.14 : -0.14); }
      m.box(0.09, 0.24, 0.07, C.lali, 0, 3.18, 0.75);
    });
    for (let i = 0; i < 9; i++) m.box(1.35 - i * 0.12, 0.17, 1.35 - i * 0.12, i % 2 ? C.gold : '#C9952F', 0, 4.24 + i * 0.2, 0);
    m.post(0.5, 0.5, 0.1, C.gold, 0, 6.1, 0, 12); m.post(0.05, 0.05, 0.7, C.gold, 0, 6.1, 0); m.orb(0.16, C.gold, 0, 6.85, 0);
  }, s);
}

/** Marigolds in a clay pot. */
function pot(m: Mold, x: number, z: number, y = 0, s = 1) {
  m.at(x, y, z, 0, () => { m.post(0.26, 0.36, 0.45, '#B4623F', 0, 0, 0, 8); m.ball(0.42, C.leafDk, 0, 0.66, 0, 0.7); for (let i = 0; i < 8; i++) m.ball(0.12, i % 3 ? C.glow : '#F07B2E', Math.cos(i * 2.4) * 0.3, 0.8 + (i % 3) * 0.08, Math.sin(i * 2.4) * 0.3); }, s);
}

/** The middle of each medal's niche on the back wall of the medal shop (blender/places/town.py). */
export const NICHES: [number, number][] = [[-1.9, 2.72], [0, 2.72], [1.9, 2.72], [-1.9, 1.24], [0, 1.24], [1.9, 1.24]];

/** The middle of each classroom door of the Training Centre (blender/places/town.py). The leaves are built apart, so they can open. */
export const DOORS = [-6.6, 0, 6.6];
/** One classroom door leaf, hinged at its left edge. */
export function leaf() { const m = new Mold(); m.box(0.99, 2.5, 0.09, C.wood, 0.495, 0, 0); for (const y of [0.2, 1.35]) m.box(0.7, 0.92, 0.04, C.woodLt, 0.5, y, 0.05); m.orb(0.07, C.gold, 0.87, 1.2, 0.09); return m; }

/** The old resting place: a round stone seat under a pipal tree, built for tired walkers. */
function chautari(m: Mold, soft: Mold) {
  m.post(3.5, 3.4, 0.6, C.stoneDk, 0, -0.1, 0, 12); m.post(3.6, 3.6, 0.12, C.stoneLt, 0, 0.5, 0, 12); m.post(2.2, 2.1, 0.6, C.stone, 0, 0.6, 0, 12); m.post(2.3, 2.3, 0.1, C.stoneLt, 0, 1.2, 0, 12);
  m.post(0.62, 0.36, 3.4, C.wood, 0, 1.1, 0, 7); for (const [x, z] of [[1.7, 0.6], [-1.6, 0.9], [0.3, -1.8], [-0.9, -1.2]] as const) m.bar([0, 3.4, 0], [x, 5.1, z], 0.2, C.wood);
  for (const [x, y, z, r] of [[0, 6.4, 0, 2.3], [2.1, 5.6, 0.6, 1.7], [-2, 5.7, 1, 1.75], [0.4, 5.6, -2.1, 1.7], [-1.2, 5.3, -1.5, 1.4], [0.8, 5.2, 1.9, 1.35]] as const) m.ball(r, rnd() < 0.5 ? C.leaf : '#7DAE5F', x, y, z, 0.78);
  m.box(0.5, 0.7, 0.3, C.stoneLt, -1.2, 1.25, 1.2); soft.orb(0.16, C.lali, -1.2, 1.75, 1.36);
  for (let i = 0; i < 9; i++) m.ball(0.13, i % 2 ? C.glow : '#F07B2E', Math.cos(0.7 + i * 0.22) * 2.15, 1.38, Math.sin(0.7 + i * 0.22) * 2.15);
}


/** A shade tree, for the places where there is only one or two. */
function tree(m: Mold, x: number, y: number, z: number, s: number) { m.at(x, y, z, 0, () => { m.post(0.17, 0.12, 1.5, C.wood, 0, -0.2, 0, 6); for (const [a, b, c, r] of [[0, 2.2, 0, 1.05], [0.65, 1.8, 0.2, 0.72], [-0.6, 1.9, -0.15, 0.76], [0.1, 1.8, -0.6, 0.66]] as const) m.ball(r, C.leaf, a, b, c, 0.86); }, s); }

/** Water spouts in a stone wall, as in every old town. */
function tap(m: Mold) {
  m.box(4.4, 1.9, 0.6, C.stone, 0, -0.1, 0); m.box(4.7, 0.2, 0.85, C.stoneLt, 0, 1.8, 0); m.box(4, 0.3, 1.8, C.stoneDk, 0, -0.12, 1.1); m.box(3.5, 0.08, 1.35, '#7FB6E6', 0, 0.16, 1.1);
  for (const x of [-1.2, 0, 1.2]) { m.box(0.24, 0.24, 0.6, C.gold, x, 1.05, 0.5); m.post(0.05, 0.08, 0.95, '#D8ECFA', x, 0.2, 0.82); }
}
/** A pole carrying the village's power lines. */
const pole = (m: Mold, h = 7) => { m.post(0.13, 0.1, h, C.woodDk, 0, -0.3, 0, 6); m.box(1.7, 0.12, 0.12, C.woodDk, 0, h - 0.9, 0); for (const x of [-0.7, 0, 0.7]) m.post(0.06, 0.05, 0.2, C.white, x, h - 0.78, 0, 5); };

/** The village square, laid in brick and stone. */
function square(m: Mold) {
  const slabs: [number, number, number, number][] = [];
  for (let x = -24; x <= 26; x += 2) for (let z = -18; z <= 11; z += 2) {
    const inside = Math.hypot((x - 0.5) / 15, (z + 3) / 12) < 1; // a round square, and a lane from it to every door
    const lane = Math.abs(z - 8) < 1.5 && Math.abs(x) < 20 || Math.abs(Math.abs(x) - 17) < 1.5 && z > 6 && z < 11 || Math.abs(x) < 3.2 && z > 6 && z < 12 || Math.abs(z + 5.5) < 1.5 && Math.abs(x) < 19;
    if (inside || lane) slabs.push([x, z, inside ? 0 : 1, rnd()]);
  }
  for (const [x, z, , r] of slabs) m.box(1.94, 0.12, 1.94, r < 0.16 ? C.brickLt : r < 0.6 ? '#D9C6A8' : '#CDB795', x, -0.05 + r * 0.02, z);
}

const FLAG = ['#4F86D9', C.white, C.lali, '#3F9A63', C.glow];
/** Prayer flags on ropes that sag between two points: all of them in one mesh, moved by one wind. */
export function flags(ropes: [number, number, number, number, number, number, number?][], size = 0.5) {
  const pos: number[] = [], col: number[] = [], sway: number[] = [], c = new Color(), a = new Vector3(), b = new Vector3();
  for (const [x0, y0, z0, x1, y1, z1, sag = 1.6] of ropes) {
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(3, Math.round(len / (size * 1.25)));
    const at = (t: number, o: Vector3) => o.set(lerp(x0, x1, t), lerp(y0, y1, t) - sag * 4 * t * (1 - t), lerp(z0, z1, t));
    for (let i = 0; i < n; i++) {
      at((i + 0.08) / n, a); at((i + 0.92) / n, b);
      const h = size * 0.92, hang = [[a.x, a.y, a.z, 0], [a.x, a.y - h, a.z, 1], [b.x, b.y - h, b.z, 1], [a.x, a.y, a.z, 0], [b.x, b.y - h, b.z, 1], [b.x, b.y, b.z, 0]] as const;
      c.set(FLAG[i % 5]!);
      for (const [x, y, z, s] of hang) { pos.push(x, y, z); sway.push(s); col.push(c.r, c.g, c.b); }
      at(i / n, a); at((i + 1) / n, b); c.set('#6A5A52'); // the rope
      for (const [p, d] of [[a, 0], [a, 0.035], [b, 0.035], [a, 0], [b, 0.035], [b, 0]] as const) { pos.push(p.x, p.y + d, p.z); sway.push(0); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('sway', new BufferAttribute(new Float32Array(sway), 1)); g.computeVertexNormals();
  return new Mesh(g, cloth);
}
/** Cloth: lit from both sides, and its lower edge moves in the wind. */
export const cloth = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
cloth.onBeforeCompile = (s) => {
  s.uniforms.wind = wind;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway;uniform float wind;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat w = wind * 2.2 + position.x * .7 + position.z * .9; transformed += sway * vec3(sin(w) * .1, abs(cos(w * .7)) * .07, cos(w * 1.1) * .16);');
};

/** The flag of Nepal, two pennants with the moon and the sun. */
export function nepal(h = 1.5) {
  const pennants = (s: number, o = 0) => { const p = new Shape(); p.moveTo(o, o * 0.6); p.lineTo(s * 0.76, o * 0.6); p.lineTo(o + 0.27 * s, s * 0.5); p.lineTo(s * 0.76, s * 0.5 + o * 0.2); p.lineTo(o, s * 1.02 - o * 1.6); return new ShapeGeometry(p); };
  const g = new Group(), m = new Mold(0);
  m.add(pennants(1), '#1C3C9A', 0, 0, 0, h, h, 1); m.add(pennants(1, 0.035), '#D21034', 0, 0, 0.012, h, h, 1); m.add(pennants(1, 0.035), '#D21034', 0, 0, -0.012, h, h, 1);
  for (const z of [0.024, -0.024]) { m.post(0.085 * h, 0.085 * h, 0.004, C.white, 0.2 * h, 0.2 * h, z, 12, Math.PI / 2); m.post(0.07 * h, 0.07 * h, 0.004, C.white, 0.18 * h, 0.62 * h, z, 12, Math.PI / 2); }
  g.add(m.mesh(M.thin));
  return g;
}

/** The water spouts, by the lane to the medal shop. */
export const TAP = [25.4, 6.4] as const;
export function buildTown() {
  reseed(99);
  const g = new Group(), m = new Mold(), lit = new Mold(0.02), soft = new Mold(0.02), far = new Mold(), farLit = new Mold(0.02), farSoft = new Mold(0.02);
  const put = (k: keyof typeof AT, ry: number, f: () => void) => { const [x, z] = AT[k]; within([m, lit, soft], x, ground(x, z), z, ry, f); };
  square(m);
  // the temple's court, after Taleju's: a brick wall with a stone cap, open toward the square, and an oil lamp on each side of the way in
  put('temple', -0.1, () => {
    for (const [w, x, z, ry] of [[10.4, 0, -5.3, 0], [10.4, -5.3, 0, Math.PI / 2], [10.4, 5.3, 0, Math.PI / 2], [3.1, -3.8, 5.3, 0], [3.1, 3.8, 5.3, 0]] as const) m.at(x, 0, z, ry, () => { m.box(w, 1, 0.42, C.brick, 0, -0.2, 0); m.box(w + 0.1, 0.16, 0.62, C.stoneLt, 0, 0.8, 0); });
    for (const x of [-2.2, 2.2]) { m.post(0.3, 0.22, 1.5, C.stone, x, -0.1, 5.3, 8); m.post(0.36, 0.36, 0.12, C.stoneLt, x, 1.4, 5.3, 8); lit.cone(0.13, 0.36, C.lit, x, 1.5, 5.3, 6); }
  });
  put('chautari', 0, () => chautari(m, soft));
  // the neighbours: brick houses inside the ring, farmhouses out on the terraces
  for (const [x, z, ry, o] of NEIGHBOURS) within([m, lit], x, ground(x, z), z, ry, () => house(m, lit, o));
  for (const [x, z, ry, t] of [[-52, 13, 0.7, 0], [-33, 30, 0.4, 0], [-52, -22, 0.5, 1], [57, 36, -0.6, 0], [78, 52, -0.4, 1], [-58, -2, 0.8, 1], [60, -30, -0.8, 1]] as const)
    within([m, lit], x, ground(x, z) + 0.1, z, ry, () => farm(m, lit, t === 1));
  within([m], TAP[0], ground(...TAP), TAP[1], -0.3, () => tap(m));
  for (const [x, z] of [[-4.6, 8.9], [4.7, 8.9], [-11.6, 7]] as const) pot(m, x, z, ground(x, z), 1.1);
  // stone walls along the ring road, and a wood stack
  const east = ROADS.ring.p.filter((p, i) => i % 2 === 0 && p.x > 33 && p.z > -10 && p.z < 4);
  for (let i = 0; i < east.length; i++) { const p = east[i]; if (p) m.box(1.5, 0.75, 0.6, i % 2 ? C.stone : C.stoneDk, p.x + 3.9, p.y - 0.15, p.z, 0.3 + i * 0.1); }
  const poles: [number, number][] = [[-23.6, 9.4], [-26.4, -1], [-24.6, -16.6], [-9, -17.8], [8, -18]]; // behind the shops, never across their signs
  for (const [x, z] of poles) m.at(x, ground(x, z), z, 0, () => pole(m));
  for (let i = 0; i < poles.length - 1; i++) for (const o of [-0.7, 0.7]) {
    const [a, b] = [poles[i]!, poles[i + 1]!];
    for (let k = 0; k < 6; k++) { const f = (t: number): [number, number, number] => [lerp(a[0], b[0], t) + o, 6.3 + lerp(ground(...a), ground(...b), t) - 1.1 * 4 * t * (1 - t) * 0.6, lerp(a[1], b[1], t)]; m.bar(f(k / 6), f((k + 1) / 6), 0.022, C.night, 3); }
  }
  // up on the hills
  const w = (k: keyof typeof AT, ry: number, f: () => void) => { const [x, z] = AT[k]; within([far, farLit, farSoft], x, ground(x, z), z, ry, f); };
  w('view', 0, () => { far.at(-4.4, 0, -3.2, 0.5, () => farSoft.at(-4.4, 0, -3.2, 0.5, () => stupa(far, farSoft, 0.8))); });
  viewpoint(far);
  const [cx, cz] = AT.centre, cy = ground(cx, cz);
  far.at(cx, cy, cz, CENTRE_RY, () => {
    for (const [x, z] of [[-8.4, 10.5], [8.6, 10.2]] as const) { far.post(1.5, 1.5, 0.5, C.stone, x, -0.1, z, 10); tree(far, x, 0.35, z, 1.75); }
    far.post(0.08, 0.06, 7.5, C.stoneLt, 11.4, 0, 7.5, 6); far.box(1.3, 0.35, 1.3, C.stoneDk, 11.4, -0.1, 7.5);
    for (const x of [-2.6, 2.6]) pot(far, x, 5.2, 0, 1.1);
    for (let x = -10; x <= 10; x += 2) for (let z = 6.6; z <= 12; z += 2) if (rnd() < 0.92) far.box(1.9, 0.1, 1.9, rnd() < 0.5 ? '#D9C6A8' : '#CDB795', x, -0.06, z);
  });
  g.add(m.mesh(M.flat, 0), lit.mesh(M.lit), soft.mesh(M.soft), far.mesh(), farLit.mesh(M.lit), farSoft.mesh(M.soft));
  // the flag by the school
  const n = nepal(1.7); n.position.set(cx + Math.cos(CENTRE_RY) * 11.4 + Math.sin(CENTRE_RY) * 7.5 + 0.08, cy + 5.6, cz - Math.sin(CENTRE_RY) * 11.4 + Math.cos(CENTRE_RY) * 7.5); g.add(n);
  g.add(signs());
  const top = (k: keyof typeof AT, dx: number, dy: number, dz: number): [number, number, number] => [AT[k][0] + dx, ground(...(AT[k] as unknown as [number, number])) + dy, AT[k][1] + dz];
  const T = top('temple', 0, 13.2, 0), V = top('view', -4.4, 5.3, -3.2), G = top('gate', 0, 0, 0);
  const cloths = flags([
    [...T, ...top('chautari', 0, 7.6, 0), 1.8], [...T, 26.6, 10.6, -5.6, 1.6], [...top('chautari', 0, 7.6, 0), ...top('office', 3, 8, 1), 1.6],
    [...V, V[0] + 13.5, V[1] - 2.7, V[2] + 1, 1.3], [...V, V[0] - 9, V[1] - 5, V[2] + 6, 1.2], [...V, V[0] + 4, V[1] - 5, V[2] + 9.5, 1.1],
    [G[0] - 5.6, G[1] + 6, G[2] + 0.6, G[0] - 17, G[1] + 1.4, G[2] + 9, 1.4], [G[0] + 5.6, G[1] + 6, G[2] + 0.6, G[0] + 17, G[1] + 1.4, G[2] + 9, 1.4], [G[0] - 5.4, G[1] + 5.4, G[2] + 0.9, G[0] + 5.4, G[1] + 5.4, G[2] + 0.9, 0.8],
  ]);
  g.add(cloths);
  return g;
}
/** The edge of the viewpoint: a low wall to lean on, a cairn, and the pole its flags are tied to. */
function viewpoint(m: Mold) {
  const [x, z] = AT.view, y = ground(x, z);
  m.at(x, y, z, 0, () => {
    for (let i = 0; i < 17; i++) { const a = -1.95 + i * 0.17; m.box(1.5, 0.62, 0.55, i % 2 ? C.stone : C.stoneLt, Math.cos(a) * 9, -0.12, Math.sin(a) * 9, -a + Math.PI / 2); }
    m.post(0.09, 0.07, 3.4, C.woodDk, 9.1, -0.3, -2.2, 6);
    for (let i = 0; i < 5; i++) m.ball(0.55 - i * 0.09, i % 2 ? C.stoneLt : C.stone, 6.4, 0.2 + i * 0.36, -5.2, 0.55);
    for (let a = 0; a < 40; a++) { const r = 1 + 7 * Math.sqrt(rnd()), t = rnd() * 6.3; m.box(1.3, 0.08, 1.3, rnd() < 0.5 ? '#CFC4C9' : '#BDB2BC', Math.cos(t) * r + 1, -0.05, Math.sin(t) * r, rnd()); }
  });
}
/** Runs f with every mold standing at the same place. */
function within(ms: Mold[], x: number, y: number, z: number, ry: number, f: () => void): void {
  const [m, ...rest] = ms;
  if (!m) { f(); return; }
  m.at(x, y, z, ry, () => within(rest, x, y, z, ry, f));
}

/** The painted boards over the shops. They need the app's fonts, so they are made once those are ready. */
function signs() {
  const g = new Group();
  const hang = (k: keyof typeof AT, ry: number, dx: number, dy: number, dz: number, b: ReturnType<typeof board>, rx = 0) => {
    const [x, z] = AT[k], c = Math.cos(ry), s = Math.sin(ry);
    b.position.set(x + dx * c + dz * s, ground(x, z) + dy, z - dx * s + dz * c); b.rotation.set(rx, ry, 0, 'YXZ'); g.add(b);
  };
  const two = (ne: string, en: string, w: number, bg: string, fg: string, edge: string = C.gold) => board([{ t: ne, size: 0.5, ne: true }, { t: en, size: 0.26 }], { w, h: 1.05, bg, fg, edge });
  hang('tea', 0.28, 0, 3.72, 4.16, two('चिया पसल', 'CHIYA PASAL', 3.6, C.night, C.snow), -0.04);
  hang('medals', -0.28, 0, 4.3, 3.78, two('पदक पसल', 'MEDAL PASAL', 3.6, C.lali, C.snow));
  hang('office', 0.12, 0, 3.5, 4.14, two('कार्यालय', 'OFFICE', 3, C.dusk, C.snow));
  hang('gate', 0, 0, 5.52, 0.76, board([{ t: 'हिमाल प्रवेशद्वार', size: 0.42, ne: true }], { w: 4.6, h: 0.6, bg: C.night, fg: C.glow }));
  hang('centre', CENTRE_RY, 0, 4.25, 6.62, board([{ t: 'तालिम केन्द्र  Training Centre', size: 0.42, ne: true }], { w: 7, h: 0.62, bg: C.woodDk, fg: C.cream }));
  return g;
}
