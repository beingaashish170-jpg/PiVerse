import { Vector3 } from 'three';
import { curve } from './film.ts';
import { clamp } from './kit.ts';
import { along, ROADS } from './land.ts';
import { BOOK, STAND } from './places.ts';

/**
 * The landing as one take: the opening story on the road, and then one camera path through all six stops, with no cut
 * between them. Nothing here draws: it only says where the camera is, so it can be checked on its own (take.check.ts).
 */
export type Hour = 'dark' | 'gloom' | 'dawn' | 'library' | 'alpine' | 'golden' | 'night';
type At = [number, number, number];
type Key = { p: number; eye: At; at: At; fov: number; shift?: [number, number]; tall?: { eye?: At; at?: At; fov?: number; shift?: [number, number] } };

/* ---------- the tree of stop 4: the sum is measured, not drawn ---------- */
const T = STAND.pipal;
/** The eye is 1.5 m up, 6 m from the trunk; the highest leaf (11.8923 m, made so in Blender) is 6 x tan 60 above it. */
export const LAB = { eye: new Vector3(T.x - 6, T.y + 1.5, T.z), foot: new Vector3(T.x, T.y + 1.5, T.z), top: new Vector3(T.x, T.y + 11.8923, T.z), far: 6 };

/** The highest point of the mountain, in the valley (measured from the model; take.check.ts holds it to it). */
export const PEAK = { x: 7.3, y: 74.4, z: -170.9 };

const B = BOOK, L = STAND.library;
/** Whole numbers are the stops; what is between them is the flight. */
export const DECK: Key[] = [
  { p: 0, eye: [34, 15, 84], at: [10, 19, -60], fov: 40, shift: [0.12, 0.1], tall: { at: [14, 12, -60], fov: 56, shift: [0, -0.14] } },
  { p: 0.3, eye: [24, 9, 98], at: [9, 3, 66], fov: 42 },
  { p: 0.52, eye: [9.5, 3.4, 97], at: [L.x, 1.4, 68], fov: 42 },
  { p: 0.72, eye: [L.x, 0.75, 82], at: [B.x, 0.9, B.z], fov: 44 },
  { p: 0.86, eye: [L.x, 1.3, 76.6], at: [B.x, 0.95, B.z], fov: 42 },
  { p: 1, eye: [B.x, 2.75, B.z + 6.3], at: [B.x, 0.95, B.z], fov: 40, shift: [0.2, -0.01], tall: { eye: [B.x + 0.98, 2.75, B.z + 6.4], at: [B.x + 0.98, 0.95, B.z], fov: 44, shift: [0, -0.17] } },
  { p: 1.2, eye: [B.x, 2.72, B.z + 0.8], at: [L.x, 3, 40], fov: 46 },
  { p: 1.34, eye: [L.x, 2, 57], at: [6, 9, 0], fov: 46 },
  { p: 1.5, eye: [5, 9, 44], at: [3, 24, -80], fov: 42 },
  { p: 1.75, eye: [-8, 30, 8], at: [3, 34, -136], fov: 38 },
  { p: 2, eye: [-16, 42.4, -18], at: [3, 36, -138], fov: 36, shift: [0.17, 0.02], tall: { eye: [-6, 42, 4], fov: 50, shift: [0, -0.12] } },
  { p: 2.4, eye: [-22, 35, -28], at: [-18, 20, -100], fov: 38 },
  { p: 2.75, eye: [-30, 21, -42], at: [-31, 13, -80], fov: 40 },
  { p: 3, eye: [T.x - 3.4, T.y + 4.6, T.z + 22.5], at: [T.x - 3.4, T.y + 4.8, T.z], fov: 46, shift: [0.2, 0], tall: { eye: [T.x - 3, T.y + 4.6, T.z + 22.5], fov: 60, shift: [0, 0.03] } },
  { p: 3.35, eye: [-32, 16, -54], at: [-27, 40, -96], fov: 46 },
  { p: 4, eye: [-28, 21, -52], at: [-20, 88, -124], fov: 50, tall: { fov: 68 } },
  { p: 4.55, eye: [4, 42, -62], at: [8, 72, -166], fov: 46 },
  { p: 5, eye: [30, 48, -92], at: [PEAK.x, 66, PEAK.z], fov: 42, shift: [0.2, 0], tall: { at: [PEAK.x, 80, PEAK.z], fov: 56, shift: [0, 0] } },
];
/** The light of each stretch, and the part of the valley that casts shadows then. */
const HOURS: [number, Hour, [number, number, number, number]][] = [
  [0.62, 'dawn', [14, 0, 14, 46]], [1.33, 'library', [L.x, 0, L.z, 20]], [2.62, 'alpine', [3, 25, -128, 52]], [3.3, 'golden', [T.x, T.y + 3, T.z + 4, 24]], [4.55, 'night', [T.x, T.y + 3, T.z + 4, 24]], [9, 'dawn', [3, 45, -140, 50]],
];
const track = (tall: boolean) => {
  const keys = DECK.map((k) => ({ ...k, ...(tall ? k.tall : {}) })), p = keys.map((k) => k.p), c = (f: (k: Key) => number) => curve(p, keys.map(f));
  return { eye: [0, 1, 2].map((i) => c((k) => k.eye[i]!)), at: [0, 1, 2].map((i) => c((k) => k.at[i]!)), fov: c((k) => k.fov), shift: [0, 1].map((i) => c((k) => k.shift?.[i] ?? 0)) };
};
const wide = track(false), narrow = track(true);
/** The camera at a place between the stops. */
export function deckAt(p: number, tall: boolean) {
  const t = tall ? narrow : wide, x = clamp(p, 0, 5), h = HOURS.find(([to]) => x < to)!, v = (c: ((x: number) => number)[]) => new Vector3(c[0]!(x), c[1]!(x), c[2]!(x));
  return { eye: v(t.eye), at: v(t.at), fov: t.fov(x), shift: [t.shift[0]!(x), t.shift[1]!(x)] as [number, number], mood: h[1], lit: h[2] };
}
/* ---------- the story ---------- */
const R = ROADS.arrive, STOP = 57.2;
/** When things happen, in seconds. */
export const BEAT = { wake: 2.4, rise: [34.4, 41] as [number, number], halt: 10.6, say: [[11.8, 18.4], [20.6, 26.2]] as [number, number][], beam: 26.6, see: 28.2, go: 31, over: 51 };
/** How far along the road the student is. */
export const stroll = curve([0, 7.5, 10.6, 31, 33.2, 36, 40, 43.5, 47], [51.2, 56.1, STOP, STOP, 60.2, 68.4, 81, 92, 100]);
/** Where the light comes down. */
export const SHAFT = 70;
const a = new Vector3(), b = new Vector3();
/** A point off the road: `s` along it, to its left, up. */
export const beside = (s: number, left: number, up: number, o = new Vector3()) => { along(R, s - 1.5, a); along(R, s + 1.5, b).sub(a).setY(0).normalize(); along(R, s, o); return o.set(o.x + b.z * left, o.y + up, o.z - b.x * left); };
const by = (f: number, left: number, up: number) => beside(STOP + f, left, up), G = STAND.gate, sign = new Vector3(G.x, G.y + 5, G.z);
const end = (tall: boolean) => deckAt(0, tall);
type Shot = { t: number; eye: Vector3; at: Vector3; fov: number; tall?: number };
const STORY: Shot[] = [
  { t: 0, eye: by(18, -2.4, 4.6), at: by(-10, 0.6, 0.9), fov: 40, tall: 54 },
  { t: 5.5, eye: by(8.6, -2.6, 2.4), at: by(-3.4, 0.2, 1.1), fov: 36, tall: 50 },
  { t: 10.4, eye: by(3.5, -1.7, 1.5), at: by(0, 0, 1.12), fov: 32, tall: 46 },
  { t: 17, eye: by(2.9, -1.2, 1.42), at: by(0, 0, 1.18), fov: 31, tall: 45 },
  { t: 20.4, eye: by(1.9, -2.3, 1.72), at: by(0.1, -0.1, 1.02), fov: 31, tall: 46 },
  { t: 25.6, eye: by(2, -2.7, 1.5), at: by(0, 0, 1.15), fov: 32, tall: 47 },
  { t: 27.1, eye: by(-0.7, -3.3, 1.6), at: by(1.6, 0, 1.4), fov: 36, tall: 52 },
  { t: 28.9, eye: by(-3.5, -1.9, 1.95), at: by(7, 0, 2.9), fov: 42, tall: 58 },
  { t: 30.8, eye: by(-4, -1.5, 2.1), at: by(13, 0, 4.2), fov: 44, tall: 60 },
  { t: 33, eye: by(-3.4, -1.2, 2.3), at: by(18, 0, 4.6), fov: 44, tall: 60 },
  { t: 36.4, eye: beside(63.6, -1, 2.3), at: sign.clone().setY(sign.y - 0.7), fov: 42, tall: 58 },
  { t: 40, eye: beside(72.4, -0.5, 2.5), at: sign, fov: 40, tall: 56 },
  { t: 43, eye: beside(75.4, 0, 3), at: sign, fov: 40, tall: 56 },
  { t: 46.4, eye: new Vector3(39, 11, 52), at: new Vector3(22, 9, 0), fov: 41, tall: 56 },
  { t: BEAT.over, eye: new Vector3(), at: new Vector3(), fov: 40 },
];
const reel = (tall: boolean) => {
  const last = end(tall), keys = STORY.map((k, i) => (i === STORY.length - 1 ? { ...k, eye: last.eye, at: last.at, fov: last.fov } : { ...k, fov: (tall && k.tall) || k.fov })), t = keys.map((k) => k.t), c = (f: (k: Shot) => number) => curve(t, keys.map(f));
  const x = [(k: Shot) => k.eye.x, (k: Shot) => k.eye.y, (k: Shot) => k.eye.z, (k: Shot) => k.at.x, (k: Shot) => k.at.y, (k: Shot) => k.at.z].map(c), slide = [0, 1].map((i) => curve([0, 46.4, BEAT.over], [0, 0, last.shift[i]!]));
  return { x, fov: c((k) => k.fov), slide };
};
const reels = [reel(false), reel(true)] as const;
/** The camera of the story at t; at the end it is exactly where the first stop is. */
export function storyAt(t: number, tall: boolean, eye: Vector3, at: Vector3) {
  const r = reels[tall ? 1 : 0], v = r.x.map((f) => f(t)); eye.set(v[0]!, v[1]!, v[2]!); at.set(v[3]!, v[4]!, v[5]!);
  return { fov: r.fov(t), shift: [r.slide[0]!(t), r.slide[1]!(t)] as [number, number] };
}
/** Where the camera goes in the whole take: nothing grows there (film.ts, airspace). */
export function takePaths() {
  const out: Vector3[] = [], e = new Vector3(), l = new Vector3();
  for (const tall of [false, true]) { for (let p = 0; p <= 5; p += 0.01) { const d = deckAt(p, tall); out.push(d.eye, d.at.clone().lerp(d.eye, 0.8), d.at.clone().lerp(d.eye, 0.6)); } for (let t = 0; t < BEAT.over; t += 0.1) { storyAt(t, tall, e, l); out.push(e.clone(), l.clone().lerp(e, 0.6)); } }
  for (let x = T.x - 17; x < T.x + 7; x += 2) for (let z = T.z - 3; z < T.z + 22; z += 2) out.push(new Vector3(x, T.y - 2, z)); // the meadow before the pipal is open: the sum has to be seen
  return out;
}
