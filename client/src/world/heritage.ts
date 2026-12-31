import { Group, InstancedMesh, Matrix4, Quaternion, BufferAttribute, BufferGeometry, Euler, Vector3 } from 'three';
import { board, C, lerp, M, Mold, reseed, ring, rnd } from './kit';
import { along, AT, BRIDGE, ground, reach, ROADS, SIGHTS, type RoadId } from './land';
import { door, flags, house, stupa, struts, tiles, win } from './town';

/**
 * The old valley round the village: what the bus passes on its way. Modelled after the great stupa of Boudha, the five
 * roofs of Nyatapola, the stone Krishna temple of Patan and the city gates of Bhaktapur: their proportions and parts, at
 * the village's scale, not copies. Sacred places stand clear of the shops, and nothing is ever placed on them.
 */
const SAFFRON = '#E8A13A', SAND = '#C9A58C', SANDDK = '#AF8A72', SANDLT = '#DEC2AC';
const four = (m: Mold, f: (k: number) => void) => { for (let k = 0; k < 4; k++) m.at(0, 0, 0, (k * Math.PI) / 2, () => f(k)); };

/** The great stupa: three mandala terraces with their wheels of prayer, the white dome, the eyes that look all four ways, thirteen steps to the umbrella. About 15 m. */
const TOP = 14.6;
function mahastupa(m: Mold, lit: Mold, soft: Mold) {
  [18.6, 15, 11.8].forEach((w, i) => {
    const y = i * 1.1 - (i ? 0 : 0.5), h = 1.1 + (i ? 0 : 0.5);
    // a square with its corners stepped in: two crossed slabs, one a hair higher so their tops never flicker
    for (const k of [0, 1]) { const a = k ? w - 3.2 : w, b = k ? w : w - 3.2; m.box(a, h + k * 0.012, b, C.white, 0, y, 0); m.box(a + 0.16, 0.15, b + 0.16, SAFFRON, 0, y + h - 0.2 + k * 0.012, 0); }
  });
  four(m, () => {
    for (let i = 0; i < 9; i++) m.box(2.4, 0.38, 0.62, i % 2 ? C.stoneLt : C.lime, 0, i * 0.367 - 0.1, 10.6 - i * 0.62); // the stairs
    for (const s of [-1, 1]) m.box(0.3, 1.1, 3.4, C.lime, s * 1.4, 0.1, 9.4, 0, 0.32);
  });
  for (let k = 0; k < 4; k++) m.at(0, 0, 0, (k * Math.PI) / 2, () => soft.at(0, 0, 0, (k * Math.PI) / 2, () => lit.at(0, 0, 0, (k * Math.PI) / 2, () => {
    for (const s of [-1, 1]) { // prayer wheels in their niches, all the way round
      m.box(5, 0.86, 0.08, '#7A2B2B', s * 4.4, 0, 9.32);
      for (let i = 0; i < 5; i++) { const x = s * (2.3 + i * 1.02); soft.post(0.27, 0.27, 0.6, i % 2 ? C.gold : '#C9762E', x, 0.14, 9.42, 9); m.box(0.12, 0.88, 0.2, C.woodDk, x + s * 0.5, 0, 9.4); }
      m.box(5.2, 0.12, 0.44, C.woodDk, s * 4.4, 0.86, 9.42);
      for (let i = 0; i < 4; i++) lit.cone(0.07, 0.2, C.lit, s * (2.6 + i * 1.1), 2.2, 7.4, 5); // butter lamps on the second terrace
    }
    m.at(7.3, 0, 7.3, Math.PI / 4, () => { m.box(1.7, 0.7, 1.7, C.lime, 0, -0.2, 0); soft.orb(0.72, C.white, 0, 0.62, 0, 0.95); m.box(0.5, 0.42, 0.5, C.gold, 0, 1.2, 0); m.cone(0.3, 0.95, C.gold, 0, 1.6, 0, 6); }); // small chaityas in the corners
  })));
  m.post(5.35, 5.35, 0.42, SAFFRON, 0, 3.28, 0, 22); soft.orb(5.1, C.white, 0, 3.6, 0, 0.84);
  for (const [r, y] of [[4.86, 5], [4.45, 5.7]] as const) soft.add(ring(r, 0.09, 30), SAFFRON, 0, y, 0, 1, 1, 1, Math.PI / 2);
  const H = 7.6;
  m.box(2.9, 0.3, 2.9, SAFFRON, 0, H - 0.12, 0); m.box(2.5, 1.9, 2.5, C.gold, 0, H + 0.1, 0); m.box(2.86, 0.18, 2.86, C.lali, 0, H + 1.95, 0); m.box(3.1, 0.12, 3.1, C.gold, 0, H + 2.13, 0);
  four(m, () => { // the eyes: half closed, brows raised, the curl of the Nepali one between them
    for (const s of [-1, 1]) {
      m.box(0.86, 0.36, 0.05, C.white, s * 0.6, H + 0.88, 1.26); m.box(0.92, 0.13, 0.07, '#2C4A9A', s * 0.6, H + 1.18, 1.265); m.box(0.36, 0.26, 0.07, '#2C4A9A', s * 0.6, H + 0.92, 1.275); m.box(0.18, 0.18, 0.08, C.night, s * 0.6, H + 0.94, 1.285);
      m.box(1, 0.1, 0.07, C.lali, s * 0.62, H + 1.48, 1.265, 0, 0, s * 0.13);
    }
    m.box(0.12, 0.42, 0.06, C.lali, 0, H + 0.34, 1.265); m.box(0.3, 0.1, 0.06, C.lali, 0.09, H + 0.3, 1.265); m.box(0.12, 0.12, 0.06, C.lali, 0, H + 1.46, 1.265);
  });
  for (let i = 0; i < 13; i++) m.box(2.3 - i * 0.145, 0.235, 2.3 - i * 0.145, i % 2 ? '#C9952F' : C.gold, 0, H + 2.25 + i * 0.235, 0);
  m.post(0.95, 0.95, 0.14, C.gold, 0, H + 5.4, 0, 14); m.add(ring(0.95, 0.07, 18), C.lali, 0, H + 5.42, 0, 1, 1, 1, Math.PI / 2); m.post(0.3, 0.2, 0.5, C.gold, 0, H + 5.5, 0, 8); m.orb(0.26, C.gold, 0, H + 6.2, 0, 1.2); m.cone(0.09, 0.7, C.gold, 0, H + 6.4, 0, 6);
}

/** Five roofs on five terraces, a pair of stone guardians on every step. */
function nyatapola(m: Mold, lit: Mold) {
  const B = 5, step = 0.8;
  for (let i = 0; i < B; i++) { const w = 12 - i * 1.45; m.box(w, step + (i ? 0 : 0.6), w, i % 2 ? C.brickLt : C.brick, 0, i * step - (i ? 0 : 0.6), 0); m.box(w + 0.12, 0.13, w + 0.12, C.stoneLt, 0, (i + 1) * step - 0.12, 0); }
  for (let i = 0; i < 11; i++) m.box(2, 0.42, 0.56, C.stoneLt, 0, 3.6 - i * 0.37, 3.4 + i * 0.4);
  for (let i = 0; i < B; i++) for (const s of [-1, 1]) m.at(s * 1.55, 3.98 - i * step, 3.55 + i * 0.73, 0, () => { // wrestlers, elephants, lions, griffins, goddesses
    m.box(0.62, 0.16, 0.7, C.stoneDk); m.box(0.42, 0.5, 0.5, C.stone, 0, 0.16, 0); m.ball(0.21, C.stoneLt, 0, 0.82, 0.12); if (i % 2) for (const e of [-1, 1]) m.box(0.16, 0.22, 0.06, C.stone, e * 0.22, 0.74, 0.06);
  });
  let y = B * step;
  for (const [w, h, r] of [[3.5, 2.3, 6.9], [2.9, 1.05, 5.8], [2.3, 0.95, 4.7], [1.75, 0.85, 3.6], [1.2, 0.75, 2.5]] as const) {
    m.box(w, h, w, C.brick, 0, y, 0);
    if (w === 3.5) four(m, () => { door(m, 0, y, w / 2 + 0.02, 0.9, 1.6, C.lali); for (const x of [-2.1, -0.95, 0.95, 2.1]) m.post(0.12, 0.1, 2.2, C.woodDk, x, y, w / 2 + 0.42, 6); m.box(4.6, 0.16, 0.2, C.woodDk, 0, y + 2.15, w / 2 + 0.42); });
    else for (let k = 0; k < 4; k++) m.at(0, 0, 0, (k * Math.PI) / 2, () => lit.at(0, 0, 0, (k * Math.PI) / 2, () => { if (h > 0.8) win(m, lit, 0, y + 0.3, w / 2 + 0.02, w * 0.34, h * 0.42); }));
    struts(m, w, w, y + h - 0.7, (r - w) / 2 - 0.3, 0.68);
    tiles(m, r, r, 1.05, 3, 0, y + h - 0.05, 0); m.box(r + 0.07, 0.12, r + 0.07, C.gold, 0, y + h - 0.14, 0);
    y += h + 0.86;
  }
  m.post(0.24, 0.36, 0.3, C.gold, 0, y, 0); m.orb(0.32, C.gold, 0, y + 0.48, 0); m.cone(0.15, 1.1, C.gold, 0, y + 0.7, 0, 6);
  return y + 1.7;
}

/** A stone temple in the shikhara manner: open pavilions stacked round a curved tower. */
function krishna(m: Mold) {
  for (let i = 0; i < 3; i++) m.box(7 - i * 0.9, 0.42, 7 - i * 0.9, i % 2 ? SAND : SANDDK, 0, i * 0.4 - 0.2, 0);
  for (let i = 0; i < 4; i++) m.box(1.8, 0.36, 0.45, SANDLT, 0, 0.72 - i * 0.28, 2.6 + i * 0.42);
  const floor = (w: number, y: number, h: number) => {
    m.box(w - 1.5, h, w - 1.5, SANDDK, 0, y, 0);
    four(m, () => { for (let i = 0; i < 4; i++) { const x = lerp(-w / 2 + 0.2, w / 2 - 0.2, i / 3); m.post(0.13, 0.11, h, SANDLT, x, y, w / 2 - 0.2, 6); } m.box(0.8, h * 0.72, 0.1, '#5F463B', 0, y, w / 2 - 0.72); });
    m.box(w + 0.35, 0.18, w + 0.35, SANDLT, 0, y + h, 0); m.box(w + 0.05, 0.16, w + 0.05, SAND, 0, y + h + 0.18, 0);
  };
  floor(4.7, 1, 2); floor(3.7, 3.34, 1.35);
  for (const [w, y] of [[2.05, 3.34], [1.6, 5.03]] as const) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { m.box(0.62, 0.55, 0.62, SAND, sx * w, y, sz * w); m.cone(0.45, 0.7, SANDLT, sx * w, y + 0.55, sz * w, 6); m.orb(0.1, C.gold, sx * w, y + 1.3, sz * w); }
  for (let i = 0; i < 9; i++) { const k = i / 9, w = 2.2 * (1 - k ** 2.1 * 0.78); m.box(w, 0.46, w, i % 2 ? SAND : SANDLT, 0, 5 + i * 0.44, 0); m.box(w * 0.5, 0.46, w * 1.12, i % 2 ? SANDLT : SAND, 0, 5 + i * 0.44, 0); m.box(w * 1.12, 0.46, w * 0.5, i % 2 ? SANDLT : SAND, 0, 5 + i * 0.44, 0); }
  m.post(0.5, 0.42, 0.24, SANDLT, 0, 8.96, 0, 10); m.orb(0.3, C.gold, 0, 9.4, 0); m.cone(0.12, 0.8, C.gold, 0, 9.6, 0, 6);
}

/** The palace along the back of the square, with its golden gate. */
function palace(m: Mold, lit: Mold) {
  house(m, lit, { w: 12, d: 4.6, floors: 3, wall: C.brick, door: C.wood });
  m.box(3, 4.1, 0.5, C.lali, 0, 0.1, 2.5); m.box(1.9, 2.7, 0.2, C.gold, 0, 0.3, 2.75); m.box(0.08, 2.6, 0.24, '#A8741E', 0, 0.3, 2.77);
  m.add(ring(1.15, 0.24, 14, Math.PI), C.gold, 0, 3, 2.78); m.post(0.92, 0.92, 0.12, '#D59A2B', 0, 2.95, 2.78, 14, Math.PI / 2); m.roof(4, 1.6, 0.8, 0.3, C.gold, 0, 4.2, 2.5); m.orb(0.2, C.gold, 0, 5.2, 2.5);
}
/** A king kneeling on his column, looking at the temple he built. */
function column(m: Mold) {
  m.box(1.5, 0.5, 1.5, C.stoneDk, 0, -0.2, 0); m.box(1.05, 0.4, 1.05, C.stone, 0, 0.3, 0); m.post(0.32, 0.26, 4.4, C.stoneLt, 0, 0.7, 0, 10); m.post(0.62, 0.3, 0.45, C.gold, 0, 5.1, 0, 10, Math.PI);
  m.box(0.55, 0.34, 0.6, C.gold, 0, 5.5, 0); m.box(0.36, 0.5, 0.3, C.gold, 0, 5.8, -0.06); m.ball(0.17, C.gold, 0, 6.46, -0.04); m.post(0.03, 0.03, 1.1, C.gold, 0, 5.9, -0.34, 5); m.cone(0.6, 0.26, C.gold, 0, 7, -0.3, 10);
}

/** The gate of the old town, across the road: every bus goes out through it. The passage is 7 m wide and 6 m high. */
function cityGate(m: Mold, lit: Mold, soft: Mold) {
  for (const s of [-1, 1]) {
    m.box(2.5, 6.4, 3.2, C.brick, s * 4.75, -0.4, 0); m.box(2.7, 1.1, 3.4, C.stone, s * 4.75, -0.5, 0); m.box(2.62, 0.22, 3.32, C.white, s * 4.75, 4.6, 0); m.box(2.62, 0.18, 3.32, '#2E2A33', s * 4.75, 4.83, 0);
    for (const f of [-1, 1]) { // lions painted on white, and the eyes above them
      m.box(1.5, 1.9, 0.06, C.lime, s * 4.75, 1.4, f * 1.62); m.box(1.7, 0.14, 0.16, C.woodDk, s * 4.75, 3.32, f * 1.64); m.ball(0.42, SAFFRON, s * 4.75, 2.5, f * 1.68, 1, 0.3); m.box(0.8, 0.7, 0.1, SAFFRON, s * 4.75, 1.55, f * 1.68);
      for (const e of [-0.3, 0.3]) m.box(0.36, 0.13, 0.06, C.white, s * 4.75 + e, 4.1, f * 1.64);
    }
    for (let i = 0; i < 3; i++) { soft.post(0.26, 0.26, 0.62, i % 2 ? C.lali : C.gold, s * 3.3, 0.75, -0.8 + i * 0.8, 9); }
    m.box(0.5, 0.12, 2.6, C.woodDk, s * 3.38, 0.6, 0); m.box(0.5, 0.12, 2.6, C.woodDk, s * 3.38, 1.4, 0);
  }
  m.box(12.4, 0.5, 3.4, C.woodDk, 0, 6, 0); for (let i = 0; i < 14; i++) m.box(0.5, 0.36, 3.5, i % 2 ? C.gold : C.lali, -5.85 + i * 0.9, 6.07, 0);
  m.box(8.4, 1.9, 2.4, C.brick, 0, 6.5, 0);
  for (const f of [0, Math.PI]) m.at(0, 0, 0, f, () => lit.at(0, 0, 0, f, () => { for (const x of [-2.8, 0, 2.8]) win(m, lit, x, 6.95, 1.22, x ? 0.9 : 1.5, 0.95, true); }));
  struts(m, 8.4, 2.4, 7.6, 0.8, 0.8); tiles(m, 10.8, 4.8, 1.6, 4, 0, 8.36, 0); for (const x of [-0.6, 0, 0.6]) m.orb(x ? 0.17 : 0.26, C.gold, x, 10.15, 0, 1.4);
}

/** A corner shop: sacks and baskets out front, packets hanging in strings, everything within reach. */
function kirana(m: Mold, lit: Mold) {
  m.box(5.2, 0.4, 4.2, C.stoneDk, 0, -0.25, 0); m.box(4.6, 2.9, 0.2, C.lime, 0, 0.15, -1.7); for (const s of [-1, 1]) m.box(0.2, 2.9, 3.4, C.ochre, s * 2.25, 0.15, 0);
  m.box(4.3, 2.7, 0.06, '#5E4A3E', 0, 0.2, -1.56); for (let r = 0; r < 4; r++) { m.box(4.2, 0.07, 0.42, C.woodLt, 0, 0.62 + r * 0.6, -1.35); for (let i = 0; i < 10; i++) m.box(0.3, 0.34 + rnd() * 0.12, 0.26, [C.lali, C.glow, C.sky, C.leaf, C.cream, C.dusk][Math.floor(rnd() * 6)]!, -1.9 + i * 0.42, 0.69 + r * 0.6, -1.33); }
  lit.box(1.2, 0.06, 0.2, C.lit, 0, 2.9, -0.4); m.box(4.5, 0.9, 0.7, C.wood, 0, 0.15, 1.1); m.box(4.7, 0.1, 0.9, C.woodLt, 0, 1.05, 1.1);
  for (let i = 0; i < 4; i++) { m.post(0.34, 0.4, 0.5, '#CDB083', -1.7 + i * 1.1, 0, 2.2, 8); m.ball(0.33, [C.gold, '#C8453F', C.leaf, C.cream][i]!, -1.7 + i * 1.1, 0.52, 2.2, 0.45); }
  for (const x of [-1.9, -1.45, 1.45, 1.9]) for (let i = 0; i < 5; i++) m.box(0.22, 0.24, 0.05, i % 2 ? C.lali : C.glow, x, 1.55 + i * 0.27, 1.62);
  m.at(0, 3.05, 0.3, 0, () => { m.box(5.4, 0.1, 4.8, '#8FA3B5', 0, 0, 0); for (let i = 0; i < 11; i++) m.box(0.12, 0.07, 4.8, '#7D92A6', -2.5 + i * 0.5, 0.1, 0); }, 1, 0.1);
  for (let i = 0; i < 8; i++) m.box(0.62, 0.42, 0.06, i % 2 ? C.white : '#2F7D55', -2.17 + i * 0.62, 2.35, 2.62);
}

/** The bridge of dressed stone, with its low walls and a lion at each corner. Its deck is the road itself. */
function bridge(m: Mold) {
  m.box(6.6, 0.5, 12.6, C.stone, 0, -0.62, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) m.box(0.5, 0.75, 1.34, i % 2 ? C.stoneLt : C.stone, s * 3.15, -0.15, -5.4 + i * 1.35);
    m.box(0.66, 0.14, 12.5, C.stoneLt, s * 3.15, 0.6, 0);
    m.add(ring(2.5, 0.42, 18, Math.PI), C.stoneDk, s * 3.05, -2.35, 0, 1, 0.72, 1, 0, Math.PI / 2);
    for (const e of [-1, 1]) { m.box(0.9, 1.1, 0.9, C.stoneDk, s * 3.2, -0.3, e * 6.3); m.box(0.5, 0.5, 0.62, C.stoneLt, s * 3.2, 0.8, e * 6.3); m.ball(0.27, C.stoneLt, s * 3.2, 1.45, e * 6.45); m.box(0.8, 3, 1.6, C.stoneDk, s * 2.9, -3, e * 5.6); }
  }
}

/** A three-wheeled tempo and a cycle rickshaw, parked. */
function tempo(m: Mold) {
  for (const [x, z] of [[-0.6, -1], [0.6, -1], [0, 1.25]] as const) m.post(0.28, 0.28, 0.16, '#2A2A35', x + 0.08, 0, z, 10, 0, Math.PI / 2);
  m.box(1.5, 0.75, 2.2, '#2F9A63', 0, 0.3, -0.5); m.box(1.1, 0.75, 1, '#2F9A63', 0, 0.3, 0.85); m.box(1.54, 0.16, 2.24, C.glow, 0, 0.72, -0.5); m.box(1.4, 0.75, 2.6, C.glass, 0, 1.05, -0.1); m.box(1.62, 0.14, 3, C.white, 0, 1.8, -0.1); for (const x of [-0.72, 0.72]) for (const z of [-1.4, 0, 1.1]) m.box(0.08, 0.78, 0.08, '#2F9A63', x * (z > 1 ? 0.8 : 1), 1.03, z);
}
function rickshaw(m: Mold) {
  for (const [x, z] of [[-0.55, -0.6], [0.55, -0.6], [0, 1.2]] as const) { m.add(ring(0.42, 0.04, 14), '#2A2A35', x, 0.42, z, 1, 1, 1, 0, Math.PI / 2); m.post(0.05, 0.05, 0.12, C.stoneLt, x + 0.06, 0.36, z, 6, 0, Math.PI / 2); }
  m.box(1, 0.16, 0.7, C.lali, 0, 0.75, -0.6); m.box(1, 0.6, 0.14, C.lali, 0, 0.85, -0.95); m.bar([0, 0.5, -0.4], [0, 0.95, 1], 0.05, C.dusk); m.bar([0, 0.42, 1.2], [0, 1.2, 1], 0.05, C.dusk); m.bar([-0.32, 1.2, 0.92], [0.32, 1.2, 0.92], 0.035, C.woodDk); m.box(0.24, 0.1, 0.36, C.woodDk, 0, 0.98, 0.2);
  m.add(ring(0.62, 0.05, 12, Math.PI), C.glow, 0, 1.2, -0.95, 0.85, 0.9, 1); m.at(0, 1.72, -0.55, 0, () => m.box(1.1, 0.06, 0.95, C.dusk), 1, 0.2);
}
/** Someone going about their day, a few parts and no moving ones: near enough from the bus. */
function soul(m: Mold, x: number, z: number, ry: number, top: string, legs: string, o: { sit?: boolean; y?: number; cap?: string; load?: boolean } = {}) {
  const y = o.y ?? ground(x, z);
  m.at(x, o.sit ? y - 0.36 : y, z, ry, () => {
    m.post(0.2, 0.17, 0.86, legs, 0, 0, o.sit ? 0.2 : 0, 6); m.post(0.24, 0.17, 0.62, top, 0, 0.82, 0, 7); m.ball(0.2, C.skin, 0, 1.62, 0.02, 1.12); m.ball(0.205, o.cap ?? C.hair, 0, 1.7, -0.04, 0.95);
    for (const s of [-1, 1]) m.bar([s * 0.22, 1.36, 0], [s * 0.27, 0.92, 0.16], 0.055, top); if (o.load) { m.cone(0.36, 0.7, C.woodLt, 0, 0.95, -0.42, 7); m.ball(0.34, C.leaf, 0, 1.72, -0.42, 0.6); }
  });
}
/** A street lamp, lit. */
const batti = (m: Mold, lit: Mold) => { m.post(0.09, 0.07, 3.4, C.night, 0, -0.2, 0, 6); m.box(0.42, 0.08, 0.42, C.night, 0, 3.7, 0); lit.box(0.26, 0.42, 0.26, C.lit, 0, 3.24, 0); };

/** What stands beside a hill road. Each draws facing the road (+z). */
const chorten = (m: Mold) => { m.box(1.5, 0.5, 1.5, C.stoneLt, 0, -0.15, 0); m.box(1.15, 0.5, 1.15, C.lime, 0, 0.35, 0); m.ball(0.52, C.white, 0, 1.15, 0, 0.9); m.box(0.4, 0.3, 0.4, C.gold, 0, 1.5, 0); m.cone(0.2, 0.75, C.gold, 0, 1.8, 0, 6); };
const mani = (m: Mold) => { m.box(4.6, 1.05, 0.95, C.stoneDk, 0, -0.15, 0); m.box(4.8, 0.14, 1.15, C.stoneLt, 0, 0.9, 0); for (let i = 0; i < 6; i++) { m.box(0.56, 0.66, 0.08, i % 2 ? C.slate : C.stone, -1.9 + i * 0.76, 0.12, 0.49); for (const y of [0.32, 0.5]) m.box(0.36, 0.05, 0.03, C.cream, -1.9 + i * 0.76, y, 0.54); } };
/** Prayer wheels in a row under a little roof. */
const wheels = (m: Mold, _: Mold, soft: Mold) => { m.box(5, 0.5, 0.9, C.stone, 0, -0.15, 0); for (let i = 0; i < 6; i++) { const x = -2.05 + i * 0.82; soft.post(0.28, 0.28, 0.72, i % 2 ? C.gold : C.lali, x, 0.52, 0.05, 11); m.post(0.03, 0.03, 1.05, C.woodDk, x, 0.35, 0.05, 4); } for (const x of [-2.5, 2.5]) m.box(0.14, 1.7, 0.14, C.woodDk, x, 0.1, 0.05); m.gable(5.7, 1.5, 0.5, C.tile, 0, 1.75, 0.05); };
/** A pati: the open resting house every old road has. */
const pati = (m: Mold) => { m.box(5, 0.65, 3.2, C.stoneDk, 0, -0.2, 0); m.box(4.8, 0.1, 3, C.stoneLt, 0, 0.45, 0); m.box(4.4, 1.9, 0.22, C.brick, 0, 0.55, -1.3); for (const x of [-2, -0.67, 0.67, 2]) { m.post(0.12, 0.1, 1.95, C.woodDk, x, 0.5, 1.15, 6); m.bar([x, 2, 1.15], [x, 2.45, 1.6], 0.06, C.woodLt); } m.box(4.6, 0.18, 0.2, C.woodDk, 0, 2.42, 1.15); m.box(4, 0.08, 1.1, C.woodLt, 0, 0.62, -0.6); tiles(m, 6.4, 4.6, 1.25, 4, 0, 2.55, 0); };
/** A yellow road sign: a bend, or children crossing to school. */
const roadSign = (kids: boolean) => (m: Mold) => { m.post(0.05, 0.05, 2.1, C.stoneDk, 0, -0.2, 0, 5); m.box(0.86, 0.86, 0.05, C.night, 0, 1.75, 0, 0, 0, Math.PI / 4); m.box(0.76, 0.76, 0.06, C.glow, 0, 1.81, 0.01, 0, 0, Math.PI / 4); if (kids) for (const [x, h] of [[-0.13, 0.32], [0.13, 0.24]] as const) { m.box(0.09, h, 0.03, C.night, x, 2.0, 0.06); m.ball(0.065, C.night, x, 2.08 + h, 0.06); } else { m.box(0.08, 0.3, 0.03, C.night, -0.05, 1.98, 0.06); m.box(0.08, 0.32, 0.03, C.night, 0.05, 2.2, 0.06, 0, 0, -0.7); } };
const milestone = (m: Mold) => { m.box(0.5, 0.62, 0.3, C.white, 0, -0.1, 0); m.post(0.25, 0.25, 0.3, C.glow, 0, 0.52, 0, 10, Math.PI / 2); m.box(0.3, 0.05, 0.02, C.night, 0, 0.3, 0.16); };
const stack = (m: Mold) => { m.post(0.12, 0.1, 2.7, C.woodDk, 0, -0.2, 0, 5); m.cone(1.15, 2.1, '#D9B65B', 0, 0.35, 0, 9); m.cone(0.6, 0.8, '#C9A34B', 0, 2, 0, 8); }; // rice straw, drying round a pole
const stall = (m: Mold) => { for (const x of [-1.1, 1.1]) for (const z of [-0.6, 0.6]) m.post(0.05, 0.05, 2.2, C.woodDk, x, -0.1, z, 5); m.box(2.5, 0.1, 1.3, C.woodLt, 0, 0.75, 0); m.at(0, 2.05, 0, 0, () => { for (let i = 0; i < 6; i++) m.box(0.5, 0.06, 1.9, i % 2 ? C.white : C.leafDk, -1.25 + i * 0.5, 0, 0); }, 1, 0.16); for (let i = 0; i < 3; i++) { const x = -0.8 + i * 0.8; m.box(0.68, 0.2, 0.95, C.wood, x, 0.85, 0.05); for (let k = 0; k < 7; k++) m.ball(0.14, [C.glow, C.lali, C.leaf][i]!, x - 0.2 + (k % 3) * 0.2, 1.1, -0.25 + Math.floor(k / 3) * 0.27); } };

/** Birds that circle over the stupa: one draw for all of them. */
const FLOCK = 15;
export function buildBirds() {
  const g = new BufferGeometry(); // two wings from one spine
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0.34, 0, 0, -0.3, 0.95, 0.42, -0.12, 0, 0, -0.3, 0, 0, 0.34, -0.95, 0.42, -0.12]), 3)); g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(new Float32Array(18).fill(0.09), 3));
  const mesh = new InstancedMesh(g, M.thin, FLOCK), at = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3();
  mesh.frustumCulled = false; const [x, z] = AT.boudha, y = ground(x, z) + 19;
  const fly = (t: number) => {
    for (let i = 0; i < FLOCK; i++) {
      const a = t * (0.24 + (i % 4) * 0.012) + i * 0.33 + (i % 3), r = 13 + (i % 5) * 2.6 + Math.sin(t * 0.3 + i) * 1.5;
      p.set(x - 6 + Math.cos(a) * r, y + (i % 4) * 1.1 + Math.sin(t * 0.5 + i * 2) * 0.9, z + Math.sin(a) * r);
      mesh.setMatrixAt(i, at.compose(p, q.setFromEuler(e.set(0, -a, 0.3, 'YXZ')), s.set(0.62, 0.62 * Math.sin(t * 8 + i * 1.7), 0.62)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  fly(0);
  return { mesh, fly };
}

/** The spot beside a road, `off` metres to its left (+) or right (-), and the turn that faces the road. */
function beside(road: RoadId, s: number, off: number) {
  const r = ROADS[road], p = along(r, s, new Vector3()), a = along(r, s - 1, new Vector3()), b = along(r, s + 1, new Vector3()), t = b.sub(a).setY(0).normalize();
  return { x: p.x + t.z * off, z: p.z - t.x * off, ry: Math.atan2(-t.z * off, t.x * off), along: Math.atan2(t.x, t.z), y: p.y };
}

export function buildHeritage(clear: (x: number, y: number, z: number, s: number) => boolean) {
  reseed(777);
  const all = new Group();
  /** One part of the valley: its own few meshes, so what is behind the camera costs nothing. */
  const quarter = (f: (put: (x: number, y: number, z: number, ry: number, g: (m: Mold, lit: Mold, soft: Mold) => void, s?: number) => void, m: Mold) => void) => {
    const m = new Mold(), lit = new Mold(0.02), soft = new Mold(0.02);
    f((x, y, z, ry, g, s = 1) => { m.at(x, y, z, ry, () => lit.at(x, y, z, ry, () => soft.at(x, y, z, ry, () => g(m, lit, soft), s), s), s); }, m);
    all.add(m.mesh(M.flat, 0), lit.mesh(M.lit)); if (!soft.empty) all.add(soft.mesh(M.soft));
  };
  const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

  quarter((put, m) => { // Boudha: the stupa in its ring of houses
    const [x, z] = AT.boudha, y = ground(x, z);
    put(x, y, z, 0, mahastupa);
    for (const [a, r, o] of [[-0.75, 19.5, { floors: 3, w: 5.6, wall: C.brickLt }], [-0.2, 20.5, { floors: 3, w: 6.4, wall: C.lime, door: C.leafDk }], [0.35, 20, { floors: 2, w: 5.4 }], [0.9, 20.5, { floors: 3, w: 5, wall: C.ochre }], [-1.35, 20, { floors: 2, w: 5.2, wall: C.lime, door: C.lali }]] as const) {
      const hx = x + Math.cos(a) * r, hz = z + Math.sin(a) * r; put(hx, Math.max(y - 0.2, ground(hx, hz) - 0.4), hz, facing(hx, hz, x, z), (k, lit) => { house(k, lit, o); });
    }
    for (let i = 0; i < 46; i++) { const a = i * 0.4488, r = 12.4 + (i % 3) * 1.55; m.box(1.7, 0.08, 1.45, i % 2 ? '#D9C6A8' : '#CDB795', x + Math.cos(a) * r, y - 0.03, z + Math.sin(a) * r, -a); }
    // people walking the kora, clockwise
    [[2.6, '#8E2A1E', '#8E2A1E'], [2.95, C.dusk, '#D9D5C9'], [3.7, '#3E8E6A', '#23202B'], [1.9, '#8E2A1E', '#8E2A1E'], [4.4, C.glow, '#3A3F55']].forEach(([a, t, l]) => soul(m, x + Math.cos(a as number) * 11.7, z + Math.sin(a as number) * 11.7, -(a as number) + Math.PI, t as string, l as string, { cap: t === '#8E2A1E' ? C.skin : undefined }));
    for (const a of [2.2, 3.35, 4.1]) put(x + Math.cos(a) * 14.6, y, z + Math.sin(a) * 14.6, 0, batti);
  });

  quarter((put, m) => { // the durbar square, north of the ring road
    const [x, z] = AT.durbar, y = ground(x, z);
    put(x + 5, y, z - 1.2, 0, (k, lit) => { nyatapola(k, lit); }); put(x - 7.6, y, z + 0.6, 0.1, krishna); put(x + 3.6, y, z - 10.4, 0, palace); put(x - 2.2, y, z + 1.6, 0, column);
    for (let i = -6; i <= 6; i++) for (let j = -3; j <= 3; j++) if (rnd() < 0.93) m.box(1.9, 0.08, 1.9, rnd() < 0.55 ? C.brickLt : '#D9A17E', x + i * 2 - 1, y - 0.03, z + j * 2 - 0.4);
    for (const [dx, dz, ry, t, l, sit] of [[-3.6, 2.6, 0.4, C.lali, '#23202B', 0], [-4.4, 3, 1.4, C.dusk, '#D9D5C9', 0], [3.6, 5.1, 0, '#8A5F22', '#3A3F55', 1], [6.2, 5.1, -0.2, C.leafDk, '#4B5480', 1], [-8.2, 4.6, 0.2, C.cream, '#7A2B2B', 0]] as const) soul(m, x + dx, z + dz, ry, t, l, sit ? { sit: true, y: y + 0.55 } : { load: dx === -8.2 });
    put(x - 11.6, y, z + 3.4, 1.9, rickshaw); put(x - 4.4, y, z + 5.2, 0, batti); put(x + 12.2, y, z + 4.4, 0, batti);
  });

  quarter((put, m) => { // the old town and its gate, in the west
    const s = reach(ROADS.ring, -22.2, 7), g = beside('ring', s, 0.001);
    put(g.x, g.y - 0.1, g.z, g.along, cityGate);
    for (const [d, off, o] of [[7.2, 21, { floors: 3, w: 5.2, d: 4.4, wall: C.brickLt, door: C.lali }]] as const) { const b = beside('training', s + d, off); put(b.x, ground(b.x, b.z), b.z, b.ry, (k, lit) => { house(k, lit, o); }); }
    const k = beside('ring', reach(ROADS.ring, 33, 5.5), 9.5); put(k.x, ground(k.x, k.z), k.z, k.ry, kirana);
    const t = beside('ring', s - 9, 8.4); put(t.x, ground(t.x, t.z), t.z, t.along + 0.15, tempo);
    for (const [d, off, top, legs, load] of [[-13.4, -5.2, C.dusk, '#D9D5C9', 0], [-7.6, -4.6, C.lali, '#23202B', 1], [-3, 5.4, '#3E8E6A', C.cream, 0]] as const) { const b = beside('ring', s + d, off); soul(m, b.x, b.z, b.ry + (load ? 1.6 : 0.4), top, legs, { load: load === 1 }); }
  });

  // Every road has its own character, so a student knows where they are going by what goes by. `off`: metres from the middle, + is left
  type Thing = (m: Mold, lit: Mold, soft: Mold) => void;
  const along_ = (road: RoadId, things: [at: number, off: number, what: Thing, turn?: number][]) => quarter((put) => {
    for (const [at, off, what, turn = 0] of things) { const b = beside(road, ROADS[road].len * at, off), y = ground(b.x, b.z); if (clear(b.x, y, b.z, 0.7)) put(b.x, y, b.z, b.ry + turn, what); }
  });
  const person = (top: string, legs: string, load = false): Thing => (m) => { m.at(0, 0, 0, 0, () => { m.post(0.2, 0.17, 0.86, legs, 0, 0, 0, 6); m.post(0.24, 0.17, 0.62, top, 0, 0.82, 0, 7); m.ball(0.2, C.skin, 0, 1.62, 0.02, 1.12); m.ball(0.205, C.hair, 0, 1.7, -0.04, 0.95); if (load) { m.cone(0.36, 0.7, C.woodLt, 0, 0.95, -0.42, 7); m.ball(0.34, C.leaf, 0, 1.72, -0.42, 0.6); } }); };
  const lamp: Thing = (m, lit) => batti(m, lit);
  const pupils: Thing = (m) => { for (const [x, c] of [[-0.5, C.sky], [0.15, C.sky], [0.75, C.lali]] as const) m.at(x, 0, 0, 1.4, () => { m.post(0.16, 0.14, 0.62, C.night, 0, 0, 0, 6); m.post(0.2, 0.15, 0.5, c, 0, 0.6, 0, 7); m.ball(0.18, C.skin, 0, 1.24, 0, 1.1); m.ball(0.185, C.hair, 0, 1.31, -0.04); m.box(0.3, 0.36, 0.16, C.glow, 0, 0.66, -0.24); }, 0.92); };
  // to school: children with their bags, a resting house, lamps, a milestone
  along_('training', [[0.42, 5.4, roadSign(true)], [0.5, -5.6, milestone], [0.56, 6.8, pati], [0.62, -5.2, lamp], [0.68, 5.2, pupils], [0.74, -6.4, stack], [0.8, 5.2, lamp], [0.86, -5.6, milestone], [0.9, 5.6, person(C.dusk, '#D9D5C9')]]);
  // to the mountain: carved stones, white chortens, porters with their loads
  along_('trek', [[0.55, 5.8, mani], [0.62, -5.4, chorten], [0.66, 5.2, person('#8A5F22', '#3A3F55', true)], [0.72, 6, chorten], [0.78, -5.8, mani], [0.83, 5.2, person(C.lali, '#23202B', true)], [0.88, -5.4, chorten]]);
  // to the Hall of Achievers: past the stupa's prayer wheels, fruit sellers and terraces of rice
  along_('board', [[0.36, -6, stall], [0.41, -5.2, person('#3E8E6A', C.cream)], [0.47, -6, wheels], [0.53, -5.2, lamp], [0.59, 6, wheels], [0.66, -5.6, roadSign(false)], [0.72, 6.2, stack], [0.75, 8.4, stack], [0.8, -5.6, chorten], [0.87, 5.6, lamp]]);
  along_('ring', [[0.33, 6.6, stall], [0.36, 5.4, person(C.glow, '#3A3F55')], [0.44, -5.4, lamp], [0.55, 5.6, milestone]]);
  along_('arrive', [[0.12, 5.6, chorten], [0.2, -5.6, milestone], [0.5, -5.8, stack], [0.62, 5.4, roadSign(false)], [0.72, -6.4, stall]]);

  quarter((put, m) => { // the garden inside the bus park: somewhere to wait
    const [x, z] = [3.4, 22.4], y = ground(x, z);
    m.post(2.7, 2.7, 0.3, C.stoneLt, x, y - 0.1, z, 14); m.post(2.4, 2.4, 0.2, C.grassDk, x, y + 0.12, z, 14); put(x, y + 0.15, z, 0, chorten);
    for (let i = 0; i < 20; i++) m.ball(0.2, i % 3 ? C.glow : '#F07B2E', x + Math.cos(i * 0.314) * 2, y + 0.4, z + Math.sin(i * 0.314) * 2, 0.8);
    for (const [dx, dz, ry] of [[-5.4, -0.4, 1.35], [5.6, 0.2, -1.35]] as const) put(x + dx, y, z + dz, ry, (k) => { k.box(2.2, 0.12, 0.55, C.woodLt, 0, 0.5, 0); k.box(2.2, 0.45, 0.1, C.woodLt, 0, 0.72, -0.26); for (const s of [-0.85, 0.85]) k.box(0.12, 0.5, 0.45, C.woodDk, s, 0, 0); });
    for (let i = 0; i < 9; i++) m.box(1.1, 0.06, 0.8, i % 2 ? '#D9C6A8' : '#CDB795', x - 4 + i * 1, y - 0.01, z + 3.5 + Math.sin(i * 1.7) * 0.15, i * 0.2);
    soul(m, x - 5.2, z - 0.4, 1.35, C.peach, '#4B5480', { sit: true, y: y + 0.42 }); soul(m, x + 5, z - 2, -2.2, C.leafDk, '#D9D5C9');
  });
  quarter((put) => { // where the two roads part: the signpost the driver stops at
    const [x, z] = AT.fork, y = ground(x, z);
    put(x, y, z, 0, (k) => {
      k.post(1.5, 1.25, 0.45, C.stoneDk, 0, -0.15, 0, 9); k.post(1.1, 0.9, 0.35, C.stoneLt, 0, 0.28, 0, 9); k.post(0.2, 0.15, 5.2, C.woodDk, 0, 0.4, 0, 8); k.orb(0.24, C.gold, 0, 5.75, 0, 1.2);
      k.at(-1.6, 4.15, 0.05, 0.12, () => { k.box(2.9, 0.62, 0.14, C.lali, 0, 0, 0); k.box(0.44, 0.44, 0.13, C.lali, -1.45, 0.09, 0, 0, 0, Math.PI / 4); }); k.at(1.6, 3.2, 0.05, -0.12, () => { k.box(2.9, 0.62, 0.14, C.dusk, 0, 0, 0); k.box(0.44, 0.44, 0.13, C.dusk, 1.45, 0.09, 0, 0, 0, Math.PI / 4); });
      for (let i = 0; i < 9; i++) k.ball(0.13, i % 2 ? C.glow : '#F07B2E', Math.cos(i * 0.7) * 1.05, 0.7, Math.sin(i * 0.7) * 1.05);
    });
    // on the school's side a pile of books and a lantern, on the mountain's side a pack, a rope and a stick
    put(x - 2.6, y, z + 0.9, 0.3, (k, lit) => { k.box(1.5, 0.4, 0.7, C.woodLt, 0, 0, 0); [[C.lali, 0.9], [C.dusk, 0.8], [C.glow, 0.72], [C.leafDk, 0.6]].forEach(([c, w], i) => k.box(w as number, 0.16, 0.5, c as string, -0.15, 0.4 + i * 0.16, 0, i * 0.15)); lit.box(0.2, 0.3, 0.2, C.lit, 0.52, 0.46, 0); k.box(0.28, 0.08, 0.28, C.night, 0.52, 0.78, 0); });
    put(x + 2.6, y, z + 0.9, -0.3, (k, _, soft) => { k.ball(0.55, C.stone, 0.5, 0.1, -0.2, 0.7); soft.orb(0.42, '#E0703E', -0.1, 0.5, 0.1, 1.2); k.box(0.5, 0.2, 0.25, C.night, -0.1, 0.3, 0.42); soft.add(ring(0.3, 0.07, 12), C.cream, 0.75, 0.55, 0.15, 1, 1, 1, 0.4); k.bar([0.95, 0, 0.3], [0.6, 1.7, -0.1], 0.04, C.wood); });
    put(x + 6.4, ground(x + 6.4, z - 5), z - 5, -0.4, chorten); put(x - 7, ground(x - 7, z + 1), z + 1, 0.6, (k, lit) => batti(k, lit)); put(x - 1.2, ground(x - 1.2, z - 6), z - 6, 0, mani);
  });
  quarter((put, m) => { // the hill temple in the west, after Swayambhu: the long stair, the white dome, a shrine each side
    const [x, z] = AT.hill, y = ground(x, z), s = 0.95;
    m.post(8.4, 7.8, 0.7, C.stoneLt, x, y - 0.35, z, 14); put(x, y + 0.3, z, s, (k, _, soft) => stupa(k, soft, 1.45));
    for (const [a, r] of [[2.2, 6.4], [-0.2, 6.6]] as const) put(x + Math.sin(a) * r, y + 0.3, z + Math.cos(a) * r, a, (k) => { k.box(2, 2, 2, C.brick, 0, 0, 0); k.box(0.8, 1.3, 0.1, C.gold, 0, 0.1, 1.01); tiles(k, 3.6, 3.6, 1, 3, 0, 2, 0); k.box(1.1, 0.9, 1.1, C.brick, 0, 2.9, 0); tiles(k, 2.3, 2.3, 0.9, 3, 0, 3.8, 0); k.cone(0.16, 0.7, C.gold, 0, 4.7, 0, 6); });
    for (let i = 0; i < 24; i++) { const d = 7.4 + i * 0.85, px = x + Math.sin(s) * d, pz = z + Math.cos(s) * d; m.box(2.6, 0.5, 0.95, i % 2 ? C.stoneLt : C.stone, px, ground(px, pz) - 0.2, pz, s); if (i % 5 === 2) for (const o of [-1.7, 1.7]) m.ball(0.42, C.stoneDk, px + Math.cos(s) * o, ground(px, pz) + 0.3, pz - Math.sin(s) * o, 1.2); }
  });

  quarter((put, m) => { // the way in: the bridge, and a wayside chaitya where the gate road turns round
    const b = beside('arrive', BRIDGE, 0.001); put(b.x, b.y, b.z, b.along, bridge);
    for (const [d, off] of [[-13, 5.2], [13, -5.4]] as const) { const l = beside('arrive', BRIDGE + d, off); put(l.x, ground(l.x, l.z), l.z, 0, batti); }
    const f = beside('arrive', BRIDGE - 26, 5.2); soul(m, f.x, f.z, f.along, C.leafDk, '#3A3F55', { load: true });
    put(-27, ground(-27, -66), -66, 0.3, (k, _, soft) => stupa(k, soft, 0.42));
  });

  const [bx, bz] = AT.boudha, by = ground(bx, bz), [dx, dz] = AT.durbar, dy = ground(dx, dz);
  const cords: Parameters<typeof flags>[0] = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; cords.push([bx, by + TOP - 1.6, bz, bx + Math.cos(a) * 12.5, by + 2.2, bz + Math.sin(a) * 12.5, 1.5]); }
  cords.push([dx + 5, dy + 15, dz - 1.2, dx - 7.6, dy + 9.4, dz + 0.6, 1.4], [bx - 3, by + TOP - 3, bz, 28, ground(28, 11) + 6.5, 11.5, 3]);
  { const [hx, hz] = AT.hill, hy = ground(hx, hz) + 10; for (const a of [0.4, 2, 3.5, 5]) { const px = hx + Math.cos(a) * 13, pz = hz + Math.sin(a) * 13; cords.push([hx, hy, hz, px, ground(px, pz) + 2.4, pz, 1.4]); } const [fx, fz] = AT.fork, fy = ground(fx, fz); cords.push([fx, fy + 5.6, fz, fx + 6.4, ground(fx + 6.4, fz - 5) + 2.5, fz - 5, 0.7]); }
  const w = beside('arrive', BRIDGE, 3.2), e = beside('arrive', BRIDGE, -3.2); for (const s of [w, e]) { const c = Math.cos(w.along), n = Math.sin(w.along); cords.push([s.x - n * 6.3, s.y + 2.6, s.z - c * 6.3, s.x + n * 6.3, s.y + 2.6, s.z + c * 6.3, 0.35]); }
  all.add(flags(cords));
  const sign = board([{ t: 'नमस्ते', size: 0.62, ne: true }], { w: 3.4, h: 0.95, bg: C.night, fg: C.glow, edge: C.gold }), [gx, , gz] = SIGHTS.gate, gd = beside('ring', reach(ROADS.ring, gx, gz), 0.001);
  sign.position.set(gx - Math.sin(gd.along) * 1.78, SIGHTS.gate[1] + 1.35, gz - Math.cos(gd.along) * 1.78); sign.rotation.y = gd.along + Math.PI; all.add(sign);
  return all;
}
