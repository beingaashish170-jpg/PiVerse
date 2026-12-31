import { CanvasTexture, CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { board, C, drop, lerp, M, Mold, reseed, rnd } from './kit.ts';
import type { Scene, Shot } from './stage';

/**
 * Inside the Training Centre: a classroom, and a hall with three doorways, a cinema, a library and a workshop behind
 * them. One floor, open at the front like a doll's house, so the camera really walks from place to place. It stands far
 * under the valley (`DEEP`), and the valley is not drawn while someone is in here.
 */
export const DEEP = -200;
/** The middle of each doorway, and of the room behind it: videos, concepts, techniques. */
export const ROOMS = [-7, 0, 7] as const;
const CLASS = -24, WALL = 5.6;
export type RoomMark = 'done' | 'open' | 'shut' | 'soon';

const IN: Partial<Record<Shot, number>> = { class: -2, map: -2, hall: -1, videos: 0, concepts: 1, techniques: 2 };
export const inside = (s: Shot) => s in IN;
export const roomOf = (s: Shot) => { const n = IN[s] ?? -1; return n < 0 ? null : n; };

/** The way the camera walks between two places in here: out through a doorway, along the hall, in through the next. */
export function walkway(a: Shot, b: Shot, from: Vector3, to: Vector3) {
  if (a === b) return null;
  const p = [from.clone()], ra = roomOf(a), rb = roomOf(b), y = DEEP + 2.2;
  if (ra !== null) p.push(new Vector3(ROOMS[ra], y, 2));
  if (IN[a] === -2 && IN[b] !== -2) p.push(new Vector3(-12, y + 0.6, 9.5)); else if (IN[b] === -2 && IN[a] !== -2) p.push(new Vector3(-12, y + 0.6, 9.5));
  if (rb !== null) p.push(new Vector3(ROOMS[rb], y, 2));
  p.push(to.clone());
  return p.length > 2 ? new CatmullRomCurve3(p, false, 'centripetal') : null;
}

const SPINES = ['#B3222A', '#2F5BB7', '#E9D2A8', '#2B7A4B', '#E2A02E', '#6B3F7D', '#17706F', '#F1E8DA', '#8A4B12'];
/** A bookcase with its books, standing against the wall behind it. */
function shelves(m: Mold, x: number, z: number, w: number, rows: number, ry = 0) {
  m.at(x, 0, z, ry, () => {
    const h = rows * 0.78 + 0.35; m.box(w, h, 0.12, '#4F3322', 0, 0, -0.26);
    for (const s of [-1, 1]) m.box(0.12, h, 0.62, C.wood, (s * w) / 2, 0, 0);
    m.box(w + 0.3, 0.16, 0.74, C.woodDk, 0, h, 0);
    for (let r = 0; r < rows; r++) {
      const y = 0.18 + r * 0.78; m.box(w, 0.08, 0.6, C.woodLt, 0, y, 0);
      let at = -w / 2 + 0.16;
      while (at < w / 2 - 0.2) { const t = 0.09 + rnd() * 0.08, k = 0.44 + rnd() * 0.2; if (rnd() > 0.1) m.box(t, k, 0.4, SPINES[Math.floor(rnd() * SPINES.length)]!, at, y + 0.08, 0.04, 0, 0, rnd() > 0.93 ? 0.18 : 0); else at += 0.12; at += t + 0.015; }
    }
  });
}
/** A carved window with the afternoon in it. */
function window_(m: Mold, lit: Mold, x: number, y: number, z: number, w: number, h: number) {
  m.box(w + 0.5, h + 0.45, 0.14, C.woodDk, x, y - 0.2, z); lit.box(w, h, 0.05, '#FFE9BE', x, y, z + 0.07);
  for (let i = 1; i < 4; i++) m.box(0.07, h, 0.1, C.wood, x - w / 2 + (i * w) / 4, y, z + 0.12);
  for (let i = 1; i < 3; i++) m.box(w, 0.07, 0.1, C.wood, x, y + (i * h) / 3, z + 0.12);
  m.box(w + 0.9, 0.14, 0.4, C.woodLt, x, y - 0.3, z + 0.14); m.box(w + 0.8, 0.18, 0.3, C.wood, x, y + h + 0.2, z + 0.1);
}
/** A lamp on its cord. */
function lamp(m: Mold, lit: Mold, x: number, z: number, y = 3.5, c: string = C.lali) { m.post(0.02, 0.02, WALL - y - 0.4, C.woodDk, x, y + 0.4, z, 4); m.post(0.12, 0.42, 0.36, c, x, y + 0.06, z, 10); lit.orb(0.16, '#FFE7B0', x, y + 0.03, z); }
/** A low school bench with its desk. */
function desk(m: Mold, x: number, z: number, w = 2.2) {
  m.box(w, 0.08, 0.6, C.woodLt, x, 0.78, z); m.box(w, 0.07, 0.36, C.wood, x, 0.44, z + 0.72); for (const s of [-1, 1]) { m.box(0.08, 0.8, 0.5, C.woodDk, x + s * (w / 2 - 0.16), 0, z); m.box(0.08, 0.44, 0.3, C.woodDk, x + s * (w / 2 - 0.16), 0, z + 0.72); }
  m.box(0.46, 0.05, 0.34, SPINES[Math.floor(rnd() * 5)]!, x - w * 0.22, 0.86, z, 0.2); m.box(0.4, 0.02, 0.3, C.white, x + w * 0.2, 0.86, z, -0.1);
}
/** What is chalked on a board, drawn once. */
function chalk(w: number, h: number, draw: (g: CanvasRenderingContext2D, px: number) => void) {
  const px = 96, cv = document.createElement('canvas'); cv.width = w * px; cv.height = h * px; const g = cv.getContext('2d')!;
  g.fillStyle = '#2B5748'; g.fillRect(0, 0, cv.width, cv.height); g.strokeStyle = g.fillStyle = '#F3EFE2'; g.lineWidth = px * 0.035; g.lineCap = g.lineJoin = 'round'; draw(g, px);
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, color: '#D9D9D2' }));
}

function classroom(m: Mold, lit: Mold, add: (o: Mesh, x: number, y: number, z: number) => void) {
  const x = CLASS;
  m.box(22.5, 0.2, 13, '#A9764F', x, -0.2, 4.5); for (let i = 0; i < 15; i++) m.box(22.5, 0.012, 0.04, C.wood, x, 0, -1.6 + i * 0.85);
  m.box(22.5, WALL, 0.3, '#F2E3C4', x, 0, -2.15); m.box(22.5, 1.15, 0.36, '#C98A55', x, 0, -2.12); m.box(22.5, 0.1, 0.44, C.woodDk, x, 1.15, -2.1);
  m.box(0.3, WALL, 9, '#EAD6B0', x - 11.2, 0, 2.3); for (let i = 0; i < 6; i++) m.box(0.3, 0.34, 11, C.woodDk, x - 10 + i * 4, WALL - 0.2, 3);
  // the board where the class is written, the teacher's desk, the clock
  m.box(6, 2.9, 0.16, C.woodDk, x - 0.4, 1.5, -1.95); m.box(5, 0.09, 0.3, C.woodLt, x - 0.4, 1.46, -1.75); for (let i = 0; i < 3; i++) m.box(0.22, 0.06, 0.07, [C.white, C.glow, C.peach][i]!, x - 1.4 + i * 0.4, 1.55, -1.7);
  m.post(0.42, 0.42, 0.1, C.woodDk, x + 3.6, 4.1, -1.95, 16, Math.PI / 2); m.post(0.35, 0.35, 0.12, C.white, x + 3.6, 4.1, -1.93, 16, Math.PI / 2); m.box(0.04, 0.24, 0.02, C.night, x + 3.6, 4.15, -1.84); m.box(0.18, 0.04, 0.02, C.night, x + 3.69, 4.13, -1.84);
  m.box(2.6, 0.12, 1.1, C.woodLt, x + 0.4, 0.95, 0.2); for (const s of [-1, 1]) m.box(0.14, 0.95, 0.9, C.wood, x + 0.4 + s * 1.1, 0, 0.2);
  m.orb(0.3, '#4C78C9', x + 1.2, 1.5, 0.2); m.ball(0.2, C.grass, x + 1.32, 1.56, 0.36); m.post(0.18, 0.06, 0.16, C.gold, x + 1.2, 1.07, 0.2); for (let i = 0; i < 4; i++) m.box(0.7 - i * 0.04, 0.09, 0.46, SPINES[i]!, x - 0.35, 1.07 + i * 0.09, 0.2, i * 0.12);
  shelves(m, x + 6.6, -1.6, 4.4, 5); shelves(m, x + 10.1, -1.6, 2.1, 5); window_(m, lit, x - 9.7, 1.9, -1.98, 1.5, 2);
  // the map of the trail, pinned up where everyone can see it
  m.box(4.1, 3, 0.12, C.wood, x - 6.1, 1.4, -1.94); m.box(3.8, 2.7, 0.05, '#D7AE74', x - 6.1, 1.55, -1.86); m.box(3.3, 2.25, 0.03, '#F8EFD9', x - 6.1, 1.8, -1.82, 0, 0, 0.02);
  for (const [dx, y] of [[-1.55, 3.92], [1.55, 3.98], [-1.55, 1.9], [1.55, 1.95]] as const) m.orb(0.06, C.lali, x - 6.1 + dx, y, -1.78);
  const hill = (a: number, y: number, s: number, c: string) => m.add(coneFlat, c, x - 6.1 + a, y, -1.795, s, s * 0.95, 0.01);
  hill(0.75, 2.95, 0.85, '#8FA3D8'); hill(0.2, 2.8, 0.6, '#A9BBE6'); hill(0.75, 3.32, 0.26, '#FFFFFF');
  for (let i = 0; i < 17; i++) { const t = i / 16; m.box(0.09, 0.05, 0.02, C.lali, x - 7.4 + t * 2.1, 2.08 + t * 0.95 + Math.sin(t * 9) * 0.13, -1.78, 0, 0, 0.4); }
  for (const [a, b, c] of [[-4.6, 3.2, 2.2], [-1.7, 3.2, 2.2], [-4.6, 5.2, 2.2], [-1.7, 5.2, 2.2], [-7.6, 3.2, 2.2], [5.6, 3.4, 2.2]] as const) desk(m, x + a, b, c);
  for (let i = 0; i < 20; i++) { const t = i / 19, c = ['#3F6FC4', C.white, C.lali, '#2F9A5B', C.glow][i % 5]!; m.box(0.36, 0.42, 0.02, c, x - 9.6 + t * 19.2, 5.05 - Math.sin(t * Math.PI * 3) ** 2 * 0.3, -1.6, 0, 0, Math.sin(i) * 0.08); }
  lamp(m, lit, x - 4, 2.6, 4); lamp(m, lit, x + 3, 2.6, 4);
  void add;
}

function hall(m: Mold, lit: Mold, add: (o: Mesh, x: number, y: number, z: number) => void) {
  for (let i = 0; i < 16; i++) for (let k = 0; k < 8; k++) m.box(1.52, 0.2, 1.52, (i + k) % 2 ? '#C27A58' : '#B2674A', -11.6 + i * 1.55, -0.2, 0.8 + k * 1.55);
  const wall = '#EBD3A6', post = (x: number, w: number) => { m.box(w, WALL, 0.36, wall, x, 0, 0); m.box(w, 1.1, 0.44, '#A8573F', x, 0, 0); m.box(w, 0.1, 0.52, C.woodDk, x, 1.1, 0); };
  post(-10.4, 3.5); post(-3.5, 3.7); post(3.5, 3.7); post(10.4, 3.5); m.box(24.3, WALL - 3.3, 0.36, wall, 0, 3.3, 0); m.box(24.3, 0.34, 0.6, C.woodDk, 0, 4.98, 0.1);
  for (let i = 0; i < 25; i++) m.box(0.2, 0.26, 0.5, i % 2 ? C.woodLt : C.wood, -12 + i, 4.72, 0.25);
  for (let i = 0; i < 7; i++) m.box(0.3, 0.32, 12, C.woodDk, -10.5 + i * 3.5, WALL - 0.1, 6);
  m.box(0.3, WALL, 11, '#DFC290', 12.2, 0, 5.4); m.box(0.4, 1.1, 11, '#A8573F', 12.18, 0, 5.4);
  ROOMS.forEach((x, i) => {
    for (const s of [-1, 1]) { m.box(0.36, 3.5, 0.62, C.woodDk, x + s * 1.68, 0, 0.08); m.box(0.16, 3.2, 0.16, C.woodLt, x + s * 1.68, 0.1, 0.42); m.box(0.56, 0.3, 0.74, C.stone, x + s * 1.68, 0, 0.1); m.box(0.5, 0.3, 0.72, C.wood, x + s * 1.68, 3.3, 0.1); }
    m.box(4.3, 0.34, 0.66, C.woodDk, x, 3.42, 0.1); m.box(3.9, 0.1, 0.74, C.gold, x, 3.74, 0.1); m.box(2.9, 0.1, 1, C.stoneLt, x, 0, 0.5);
    // the half-round carving over the door, with the room's own sign in it
    m.post(1.12, 1.12, 0.2, C.wood, x, 3.72, 0.22, 20, Math.PI / 2); m.post(0.92, 0.92, 0.22, ['#2A2A66', '#2B7A4B', '#C0702C'][i]!, x, 3.71, 0.26, 20, Math.PI / 2);
    for (let k = 0; k < 9; k++) { const a = (k / 8) * Math.PI; m.orb(0.1, C.gold, x + Math.cos(a) * 1.12, 3.86 + Math.sin(a) * 1.08, 0.36); }
    const y = 4.28, z = 0.42;
    if (i === 0) { m.post(0.42, 0.42, 0.06, C.white, x, y, z, 18, Math.PI / 2); for (let k = 0; k < 5; k++) m.post(0.1, 0.1, 0.08, '#2A2A66', x + Math.cos(k * 1.257) * 0.24, y + Math.sin(k * 1.257) * 0.24, z + 0.02, 10, Math.PI / 2); m.post(0.05, 0.05, 0.08, '#2A2A66', x, y, z + 0.02, 8, Math.PI / 2); }
    else if (i === 1) { for (const s of [-1, 1]) m.box(0.42, 0.52, 0.05, C.white, x + s * 0.22, y - 0.26, z, s * -0.25); m.box(0.05, 0.56, 0.08, C.gold, x, y - 0.28, z + 0.05); }
    else { m.bar([x, y + 0.42, z + 0.03], [x - 0.3, y - 0.36, z + 0.03], 0.045, C.white); m.bar([x, y + 0.42, z + 0.03], [x + 0.3, y - 0.36, z + 0.03], 0.045, C.white); m.orb(0.08, C.gold, x, y + 0.42, z + 0.03); m.box(0.36, 0.05, 0.05, C.white, x, y - 0.06, z + 0.03); }
  });
  for (const x of [-3.5, 3.5]) { m.box(1.7, 0.1, 0.5, C.woodLt, x, 0.5, 0.75); for (const s of [-1, 1]) m.box(0.1, 0.5, 0.4, C.woodDk, x + s * 0.7, 0, 0.75); m.box(1.5, 1.1, 0.06, C.woodDk, x, 1.9, 0.22); add(chalk(1.36, 0.96, (g, px) => { g.font = `700 ${px * 0.3}px Mukta`; g.textAlign = 'center'; g.fillText(x < 0 ? 'हेर्नुहोस्' : 'गर्नुहोस्', px * 0.68, px * 0.42); g.font = `600 ${px * 0.17}px 'Space Grotesk Variable'`; g.fillText(x < 0 ? 'then read' : 'then try', px * 0.68, px * 0.72); }), x, 2.45, 0.27); }
  for (const x of [-10.6, 10.6]) { m.post(0.34, 0.46, 0.55, '#B4623F', x, 0, 1.1, 9); m.ball(0.62, C.leafDk, x, 1, 1.1, 0.9); for (let i = 0; i < 9; i++) m.ball(0.11, i % 3 ? C.glow : '#F07B2E', x + Math.cos(i * 2.4) * 0.5, 1.1 + (i % 3) * 0.16, 1.1 + Math.sin(i * 2.4) * 0.5); }
  lamp(m, lit, -3.5, 3.4, 4.1, C.gold); lamp(m, lit, 3.5, 3.4, 4.1, C.gold);
}

/** The three rooms: each 6.7 wide, 8 deep, its own colours, its own work going on in it. */
function rooms(m: Mold, lit: Mold, add: (o: Mesh, x: number, y: number, z: number) => void) {
  const shell = (x: number, floor: string, back: string, side: string, skirt: string) => {
    m.box(7, 0.2, 8.2, floor, x, -0.2, -4.2); m.box(7, WALL, 0.3, back, x, 0, -8.2); m.box(7, 0.9, 0.36, skirt, x, 0, -8.18);
    for (const s of [-1, 1]) { m.box(0.16, WALL, 8, side, x + s * 3.42, 0, -4.2); m.box(0.2, 0.9, 8, skirt, x + s * 3.4, 0, -4.2); }
    m.box(7, 0.3, 0.3, C.woodDk, x, WALL - 0.3, -7.9);
  };
  // the little cinema
  let x: number = ROOMS[0]; shell(x, '#3A2430', '#251E46', '#2E2553', '#1B1636');
  lit.box(4.9, 2.76, 0.05, '#2C3768', x, 1.34, -7.86); m.box(5.2, 3.06, 0.08, '#0D0F1A', x, 1.19, -7.94);
  for (const [a, h, w, c] of [[-1.3, 1.1, 2, '#3D4A86'], [0.7, 1.5, 2.4, '#34407A'], [1.9, 0.9, 1.6, '#465494']] as const) lit.add(coneFlat, c, x + a * 0.8, 1.38 + h / 2, -7.82, w * 0.62, h, 0.01);
  lit.orb(0.3, '#8A6A3A', x - 0.9, 3.3, -7.8, 1, 0.1);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.post(0.14, 0.17, 4, i % 2 ? '#A41E28' : '#C22B33', x + s * (2.66 + i * 0.13), 0.75, -7.6 + (i % 2) * 0.1, 7);
  for (let i = 0; i < 19; i++) m.post(0.19, 0.12, 0.62 + (i % 2) * 0.1, i % 2 ? '#A41E28' : '#C22B33', x - 3.2 + i * 0.355, 4.1 - (i % 2) * 0.1, -7.55, 7); m.box(6.8, 0.16, 0.3, C.gold, x, 4.7, -7.6);
  m.box(6.6, 0.5, 1.1, '#4A2C22', x, 0, -7.3); for (let i = 0; i < 9; i++) lit.orb(0.07, '#FFD98A', x - 2.8 + i * 0.7, 0.42, -6.72);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const a = x - 2.25 + i * 1.5, z = -5.3 + r * 1.6; m.box(1.1, 0.16, 0.7, '#C22B33', a, 0.42, z); m.box(1.1, 0.75, 0.14, '#A41E28', a, 0.5, z + 0.36); m.box(1.24, 0.42, 0.6, '#2A1A1A', a, 0, z); }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { m.box(0.05, 1.5, 1.05, C.gold, x + s * 3.32, 1.7, -5.6 + i * 2.2); m.box(0.06, 1.36, 0.92, [C.peach, '#8DB9F0', '#7FB069', C.glow][(s + 1) + i]!, x + s * 3.3, 1.77, -5.6 + i * 2.2); lit.orb(0.12, '#FFD98A', x + s * 3.2, 3.5, -5.6 + i * 2.2); }
  // the library
  x = ROOMS[1]; shell(x, '#9A6A45', '#F0DDB6', '#E6CC9C', '#8A5A3C');
  shelves(m, x - 2.25, -7.7, 2.1, 5); shelves(m, x + 2.25, -7.7, 2.1, 5); window_(m, lit, x, 1.7, -8, 1.7, 2.2);
  shelves(m, x - 2.95, -4.9, 4, 5, Math.PI / 2); shelves(m, x + 2.95, -4.9, 4, 5, -Math.PI / 2);
  m.box(3.6, 0.03, 3, '#A92730', x, 0, -4.9); m.box(3.2, 0.035, 2.6, '#E2C07A', x, 0, -4.9); m.box(2.9, 0.04, 2.3, '#A92730', x, 0, -4.9);
  m.box(2.5, 0.1, 1.1, C.woodLt, x, 0.86, -5); for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) m.box(0.11, 0.86, 0.11, C.woodDk, x + s * 1.1, 0, -5 + z);
  for (const s of [-1, 1]) m.box(0.44, 0.03, 0.56, C.white, x + s * 0.22, 0.97, -4.95, 0, 0, s * 0.12); for (let i = 0; i < 3; i++) m.box(0.5, 0.1, 0.36, SPINES[i + 1]!, x - 0.85, 0.96 + i * 0.1, -5.1, i * 0.2);
  m.post(0.16, 0.16, 0.05, C.gold, x + 0.85, 0.96, -5.2); m.post(0.025, 0.025, 0.55, C.gold, x + 0.85, 0.96, -5.2, 5); m.post(0.13, 0.26, 0.24, '#2B7A4B', x + 0.85, 1.42, -5.2, 10); lit.orb(0.1, '#FFE7B0', x + 0.85, 1.42, -5.2);
  for (const s of [-0.22, 0.22]) m.bar([x + 1.75 + s, 0, -6.3], [x + 1.75 + s, 4, -7.3], 0.05, C.woodLt); for (let i = 1; i < 8; i++) m.bar([x + 1.53, i * 0.5, -6.3 - i * 0.125], [x + 1.97, i * 0.5, -6.3 - i * 0.125], 0.035, C.woodLt);
  lamp(m, lit, x, -4.2, 3.7, '#2B7A4B');
  // the workshop
  x = ROOMS[2]; shell(x, '#8F8A92', '#DCC79C', '#D2B985', '#6E7D5E');
  m.box(4.6, 2.7, 0.1, C.woodDk, x, 1.45, -7.98); add(chalk(4.3, 2.4, (g, px) => {
    const line = (...p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]! * px, p[i + 1]! * px); g.stroke(); };
    line(0.4, 2, 1.9, 2, 1.9, 0.6, 0.4, 2); line(1.72, 2, 1.72, 1.82, 1.9, 1.82); g.font = `600 ${px * 0.24}px 'Space Grotesk Variable'`; g.fillText('a', 1.05 * px, 2.27 * px); g.fillText('b', 2 * px, 1.4 * px); g.fillText('c', 0.92 * px, 1.25 * px);
    g.fillText('a² + b² = c²', 2.4 * px, 0.85 * px); g.strokeStyle = '#FFB534'; line(2.4, 1.02, 3.82, 1.02); g.strokeStyle = '#F3EFE2'; for (let i = 0; i < 3; i++) { g.strokeRect(2.42 * px, (1.27 + i * 0.32) * px, 0.18 * px, 0.18 * px); line(2.76, 1.37 + i * 0.32, 3.7 - i * 0.2, 1.37 + i * 0.32); } g.strokeStyle = '#8FE0B0'; line(2.45, 1.36, 2.5, 1.42, 2.62, 1.24);
  }), x, 2.8, -7.91);
  for (const s of [-1, 1]) { m.box(0.05, 2, 3.4, '#B98B58', x + s * 3.32, 1.7, -5.4); for (let i = 0; i < 4; i++) { const z = -6.7 + i * 0.85; m.box(0.05, 1.3, 0.14, [C.glow, C.white, '#C22B33', C.woodDk][i]!, x + s * 3.27, 2, z); m.box(0.06, 0.24, 0.4, [C.slate, C.gold, C.slate, C.gold][i]!, x + s * 3.26, 3.1 - (i % 2) * 0.9, z); } }
  m.box(5, 0.16, 1.2, C.woodLt, x, 0.95, -6); for (const s of [-1, 1]) { m.box(0.3, 0.95, 1, C.wood, x + s * 2.2, 0, -6); } m.box(4.4, 0.08, 0.9, C.wood, x, 0.3, -6);
  m.box(0.55, 0.55, 0.55, '#4C78C9', x - 1.7, 1.11, -6, 0.5); m.cone(0.4, 0.75, C.lali, x - 0.75, 1.11, -6.1, 4, 0.4); m.orb(0.3, C.glow, x + 0.05, 1.41, -5.9); m.post(0.24, 0.24, 0.62, '#2B7A4B', x + 0.85, 1.11, -6.1, 14);
  m.box(1, 0.05, 0.7, C.white, x + 1.8, 1.11, -5.9, 0.2); m.box(0.9, 0.04, 0.09, C.glow, x + 1.75, 1.17, -5.75, 0.5); m.bar([x + 2, 1.18, -6.1], [x + 1.6, 1.18, -5.9], 0.025, C.lali);
  m.box(1.5, 0.1, 0.08, C.wood, x - 1.7, 0.42, -5.2); for (const a of [-1.8, 0, 1.8]) { m.post(0.3, 0.3, 0.1, C.woodLt, x + a, 0.62, -4.6, 10); for (let k = 0; k < 3; k++) m.bar([x + a, 0.62, -4.6], [x + a + Math.cos(k * 2.1) * 0.3, 0, -4.6 + Math.sin(k * 2.1) * 0.3], 0.04, C.woodDk); }
  lamp(m, lit, x - 1.5, -5.6, 3.9, '#C0702C'); lamp(m, lit, x + 1.5, -5.6, 3.9, '#C0702C');
}

const coneFlat = (() => { const t = new Mold(0); t.add(new PlaneGeometry(1, 1), '#fff', 0, 0, 0); const g = t.geometry(), p = g.attributes.position!; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, 0); return g; })(); // a flat triangle, for hills on paper and on the screen

/** One leaf of a door in here, hinged at its left edge. */
function leaf() {
  const m = new Mold(0.03); m.box(1.48, 3.24, 0.1, C.wood, 0.74, 0, 0);
  for (const [y, h] of [[0.2, 0.9], [1.25, 0.42], [1.82, 1.2]] as const) { m.box(1.12, h, 0.05, C.woodLt, 0.74, y, 0.05); m.box(0.86, h - 0.2, 0.05, C.wood, 0.74, y + 0.1, 0.07); }
  m.orb(0.08, C.gold, 1.32, 1.5, 0.12); return m.mesh();
}

export function buildSchool() {
  const group = new Group(), m = new Mold(0.04), lit = new Mold(0); group.position.y = DEEP;
  const add = (o: Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); group.add(o); };
  reseed(31);
  classroom(m, lit, add); hall(m, lit, add); rooms(m, lit, add);
  const solid = m.mesh(), glow = lit.mesh(M.lit); group.add(solid, glow);
  // the boards of the ceiling let the light through, so the rooms are never dark
  const roof = new Mold(0.03); roof.box(49, 0.12, 21, '#7A5238', -11.5, WALL + 0.1, 2); const top = roof.mesh(); top.castShadow = false; group.add(top);
  const doors = ROOMS.map((x) => { const two = [-1, 1].map((s) => { const g = new Group(), l = leaf(); if (s === 1) l.scale.x = -1; g.add(l); g.position.set(x + s * 1.5, 0, 0.02); group.add(g); return g; }); return { two, at: 0 }; });

  let written = '', shown = '', plate: Mesh | null = null, marks: Mesh[] = [], state: RoomMark[] = ['open', 'open', 'open'];
  /** What the page says: the class on the board, which rooms are open, finished or locked. */
  function set(s: Scene) {
    const level = String(s.level ?? '');
    if (level && level !== written) {
      if (plate) { drop(plate); plate.removeFromParent(); }
      plate = board([{ t: `कक्षा ${[...level].map((d) => '०१२३४५६७८९'[Number(d)] ?? d).join('')}`, size: 1.05, ne: true }, { t: `Grade ${level}`, size: 0.5, c: '#FFD36B' }], { w: 5.7, h: 2.6, bg: '#2B5748', fg: '#F3EFE2', px: 80 }); plate.position.set(CLASS - 0.4, 2.95, -1.85); group.add(plate); written = level;
    }
    const k = s.rooms?.join() ?? '';
    if (!k || k === shown) return level !== '';
    shown = k; state = s.rooms!; marks.forEach((o) => { drop(o); o.removeFromParent(); });
    const solid_ = new Mold(0.03), lamps = new Mold(0);
    state.forEach((r, i) => {
      const x = ROOMS[i]!;
      for (const e of [-1, 1]) { solid_.box(0.3, 0.44, 0.3, C.woodDk, x + e * 2.2, 2.3, 0.42); (r === 'shut' || r === 'soon' ? solid_ : lamps).box(0.2, 0.3, 0.34, r === 'done' ? '#A9F0C0' : r === 'open' ? '#FFE09A' : '#6B5B4C', x + e * 2.2, 2.37, 0.42); }
      if (r === 'shut') { solid_.box(0.5, 0.42, 0.16, C.gold, x, 1.35, 0.24); solid_.add(ringShape, C.stoneDk, x, 1.82, 0.24, 1); }
      if (r === 'soon') for (const [y, a] of [[1.1, 0.16], [2.1, -0.13]] as const) solid_.box(3.1, 0.24, 0.08, C.woodLt, x, y, 0.24, 0, 0, a);
      if (r === 'done') for (let j = 0; j < 23; j++) { const t = j / 22; solid_.ball(0.115, j % 3 ? '#F59A1C' : '#FFCB2E', x - 1.7 + t * 3.4, 3.3 - Math.sin(t * Math.PI) * 0.62, 0.56); }
      // brass lamps let into the floor, from this door to the next: lit as far as the student has come
      if (i < 2) for (let j = 1; j < 8; j++) (r === 'done' ? lamps : solid_).post(0.12, 0.12, 0.03, r === 'done' ? '#FFD36B' : '#8E5540', x + j * 0.875, 0.01, 2.3 + Math.sin((j / 8) * Math.PI) * 0.7, 10);
    });
    marks = [solid_.mesh(), lamps.mesh(M.lit)]; marks.forEach((o) => group.add(o)); return true;
  }
  /** Opens and closes the doors a little more on every frame. True while one is moving. */
  function tick(dt: number, s: Scene, still: boolean) {
    let busy = false; const here = roomOf(s.shot);
    doors.forEach((d, i) => {
      const locked = state[i] === 'shut' || state[i] === 'soon', goal = here === i ? 1.9 : locked ? 0 : s.room === i ? 1.5 : 0.62;
      if (Math.abs(goal - d.at) > 0.004) { d.at = still ? goal : lerp(d.at, goal, 1 - Math.exp(-dt * 5.5)); busy = true; }
      d.two[0]!.rotation.y = d.at; d.two[1]!.rotation.y = -d.at;
    });
    return busy;
  }
  return { group, set, tick, thaw: () => doors.forEach((d) => d.two.forEach((g) => g.traverse((o) => { o.matrixAutoUpdate = true; }))) };
}
const ringShape = (() => { const t = new Mold(0); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI; t.bar([Math.cos(a) * 0.16, Math.sin(a) * 0.2, 0], [Math.cos(b) * 0.16, Math.sin(b) * 0.2, 0], 0.045, '#fff'); } return t.geometry(); })();

/** Where people stand in here. */
export function standing(s: Scene, tall: boolean): [number, number] {
  const r = roomOf(s.shot);
  if (r !== null) return [ROOMS[r] - 2.55, -6.5];
  if (s.shot === 'map') return tall ? [CLASS - 4.6, 0.6] : [CLASS - 3.4, 0.6];
  if (s.shot === 'class') return tall ? [CLASS - 1.4, 1.2] : [CLASS - 3, 1.2];
  return [ROOMS[s.room ?? 1] + (tall ? 1.5 : 2.35), 1.7];
}
