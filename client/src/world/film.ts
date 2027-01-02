import { Vector3 } from 'three';
import { drive } from './drive.ts';
import type { Kind, Place } from './journey';
import { inside, STAND } from './places.ts';
import { takePaths } from './take.ts';
import { clamp, lerp, smooth } from './kit.ts';
import { along, AT, CENTRE_RY, ground, NEIGHBOURS, reach, RING, ROADS, SIGHTS, type RoadId } from './land.ts';

/**
 * The film of every journey: one take, made of shots that flow into each other.
 *
 * A shot is written from the bus's point of view. `a` metres ahead of it along the road (behind: minus), `b` metres to
 * its left, the door side (right: minus), `h` metres up; it looks at a point `fwd` ahead of the bus and `rise` up. The
 * camera keeps to the *road*, not to a line behind the bus, so it takes the bends as a camera car would. `free` lets go
 * of the road: the camera then hangs `d` metres off on the `az` side of the bus (degrees, 0 south, 90 east), `up` metres
 * high, and no longer turns with it. `hold` keeps it at the bus stop while the bus moves. `see` draws the look away to
 * something worth seeing, by `pull`.
 */
type Rig = { a: number; b: number; h: number; fwd: number; rise: number; fov: number; free: number; az: number; d: number; up: number; hold: number; pull: number; x: number; y: number; z: number; /** a and b as an angle from straight ahead and a distance: between two shots the camera goes round the bus, not through it */ th: number; r: number };
const BASE: Rig = { a: -11, b: 4.4, h: 4.4, fwd: 6, rise: 2, fov: 44, free: 0, az: 20, d: 26, up: 16, hold: 0, pull: 0, x: 0, y: 0, z: 0, th: 0, r: 0 };
const SHOT = {
  /** the travelling shot: three quarters behind, on the open side */
  follow: {},
  /** straight behind, on the road, for narrow places: gates and lanes */
  lane: { a: -11, b: 0, h: 2.7, fwd: 8, rise: 2.3, fov: 46 },
  /** low by the back wheel: speed, and weight */
  low: { a: -7.5, b: 3.3, h: 0.85, fwd: 4, rise: 1.9, fov: 54 },
  /** beside the bus, things passing in between */
  side: { a: 1.5, b: 9, h: 2.1, fwd: 1, rise: 1.9, fov: 42 },
  /** ahead of the bus, looking back at it coming */
  front: { a: 13, b: 2.6, h: 1.7, fwd: 1, rise: 2, fov: 40 },
  /** from the luggage rack, where the best seats are */
  roof: { a: -5.6, b: 0.4, h: 5, fwd: 13, rise: 2.2, fov: 58 },
  /** by the open door, at eye height: someone getting on or off */
  door: { a: 6.4, b: 6.6, h: 1.9, fwd: 2.4, rise: 1.6, fov: 42 },
  /** at the stop, the bus pulling in */
  wait: { a: 11, b: 5, h: 1.8, fwd: 1.5, rise: 1.9, fov: 46, hold: 1 },
  /** up and away from the road */
  crane: { free: 1, h: 9, fov: 44, fwd: 3 },
  /** nearly straight down: the shape of the road */
  above: { free: 1, d: 15, up: 38, h: 12, fov: 42, fwd: 6 },
} satisfies Record<string, Partial<Rig>>;

const sight = (k: 'centre' | 'gate' | 'temple' | 'tea' | 'medals' | 'office', up: number): [number, number, number] => [AT[k][0], ground(AT[k][0], AT[k][1]) + up, AT[k][1]];
const SEE = {
  boudha: () => SIGHTS.boudha, square: () => SIGHTS.square, gateway: () => SIGHTS.gate, himal: () => [20, 60, -240], mountain: () => [3, 34, -140], peaks: () => [AT.summit[0], 35, AT.summit[1]], village: () => [2, 4, 0],
  centre: () => sight('centre', 4), gate: () => sight('gate', 5), temple: () => sight('temple', 8), tea: () => sight('tea', 2), medals: () => sight('medals', 3), office: () => sight('office', 3),
} satisfies Record<string, () => number[]>;

/**
 * One moment of a film: when, which shot, what is different about it.
 * When: -2 to -1 the bus comes to the stop, -1 to 0 boarding, 0 to 1 the road (by distance, so a shot belongs to a place), 1 to 2 the doors.
 */
type Key = [when: number, shot: keyof typeof SHOT, patch?: Partial<Rig> & { see?: keyof typeof SEE }];

/** On the way home from anywhere: the bus comes to the stop, the student gets on. */
const PICKED_UP: Key[] = [[-2, 'wait'], [-1.25, 'wait', { a: 9, b: 6, fwd: 2.4 }], [-0.6, 'door']];
/** The last stretch into the village: past the stupa, down to the square, and up into the view of the whole village. */
const COMING_HOME: Key[] = [[0.91, 'crane', { az: 316, d: 18, up: 8, see: 'village', pull: 0.12 }], [1.1, 'crane', { az: 8, d: 24, up: 11, see: 'village', pull: 0.35 }]];

/** Down the west side from outside the bend, through the city gate, round the bus park, and up into the view of the whole village. */
const DOWN_WEST = (at: number): Key[] => [[at, 'crane', { az: 300, d: 15, up: 7, see: 'village', pull: 0.1 }], [at + (1 - at) * 0.4, 'crane', { az: 318, d: 15, up: 6.5, see: 'gateway', pull: 0.12 }], [0.86, 'crane', { az: 352, d: 17, up: 7, see: 'village', pull: 0.16 }], [1.1, 'crane', { az: 8, d: 24, up: 11, see: 'village', pull: 0.35 }]];
/** From the inside of the bend: the great stupa turns slowly behind the bus. */
const PAST_STUPA = (at: number, to: number): Key[] => [[at, 'crane', { az: 345, d: 16, up: 5.6, see: 'boudha', pull: 0.3 }], [to, 'crane', { az: 328, d: 16, up: 5.4, see: 'boudha', pull: 0.36 }]];

const FILMS: Partial<Record<`${Place}>${Place}`, Key[]>> = {
  // the last stop was a counter; this is the road in: over the bridge, under the PiVerse gate close behind the bus, and up as the village opens
  'stop>home': [[-1, 'door', { a: 9.5, b: 4 }], [0, 'low', { b: 4.4, a: -9, h: 1.2 }], [0.2, 'lane', { a: -11.5, h: 2.5 }], [0.8, 'lane', { a: -11.5, h: 2.5 }], [0.98, 'crane', { az: 350, d: 19, up: 8, see: 'village', pull: 0.25 }], [1.1, 'crane', { az: 368, d: 27, up: 12, see: 'village', pull: 0.4 }]],
  // out to the school: from the roof through the city gate, up the forest road, and round to the courtyard
  'home>training': [[-1, 'door'], [0, 'side', { b: 7.5 }], [0.16, 'low', { a: -9, b: 2, h: 1.6 }], [0.3, 'lane', { h: 3.2 }], [0.5, 'roof'], [0.68, 'roof', { h: 5.6, see: 'centre', pull: 0.12 }], [0.86, 'crane', { az: 60, d: 17, up: 10, see: 'centre', pull: 0.4 }], [1, 'crane', { az: 35, d: 20, up: 9, see: 'centre', pull: 0.7 }]],
  // to the mountain: low and strong, then higher and higher behind the bus until the summit stands over the road
  'home>trek': [[-1, 'door'], [0, 'low'], [0.18, 'lane', { h: 1.9 }], [0.36, 'lane'], [0.5, 'follow', { b: 4.6, h: 3.4 }], [0.64, 'low', { a: -9, b: -3.2, h: 1.8, rise: 3.4, see: 'mountain', pull: 0.12 }], [0.77, 'crane', { az: 14, d: 18, up: 7, see: 'mountain', pull: 0.25 }], [1, 'crane', { az: 25, d: 17, up: 8, see: 'gate', pull: 0.6 }]],
  // to the Hall of Achievers: round the bus park, east under the eyes of the great stupa, and up the ridge into the dawn
  'home>board': [[-1, 'door'], [0.03, 'side', { a: 3, b: 8.5, h: 2.2 }], [0.14, 'crane', { az: 335, d: 16, up: 6 }], [0.36, 'crane', { az: 312, d: 15, up: 5.4 }], [0.51, 'crane', { az: 318, d: 12.5, up: 5 }], ...PAST_STUPA(0.6, 0.68), [0.74, 'crane', { az: 318, d: 17, up: 8, see: 'peaks', pull: 0.12 }], [0.95, 'crane', { az: 338, d: 17, up: 7, see: 'peaks', pull: 0.22 }], [1.4, 'crane', { az: 345, d: 19, up: 9, see: 'peaks', pull: 0.5 }]],
  // round the corner for tea: hardly a drive, so it stays close and warm
  'home>tea': [[-1, 'door'], [0, 'low', { b: 4.2, h: 0.9 }], [0.55, 'side', { a: 3, b: 7, h: 1.6 }], [1, 'crane', { az: 20, d: 13, up: 3.6, see: 'tea', pull: 0.5 }]],
  // the office: through the gate, round behind the lane, and in over the roofs
  'home>office': [[-1, 'door'], [0, 'side', { b: 7 }], [0.33, 'lane', { h: 2.4 }], [0.52, 'lane', { h: 3 }], [0.82, 'crane', { az: 285, d: 16, up: 9 }], [1, 'crane', { az: 300, d: 16, up: 13, see: 'office', pull: 0.3 }], [1.7, 'crane', { az: 335, d: 23, up: 20, see: 'office', pull: 0.8 }]],
  // the medals are next door: one turn of the bus park, the whole bazaar behind it
  'home>medals': [[-1, 'door'], [0.02, 'side', { a: 3, b: 8.5, h: 2.2 }], [0.4, 'crane', { az: 345, d: 16, up: 5, see: 'village', pull: 0.12 }], [0.95, 'crane', { az: 322, d: 15, up: 4.6, see: 'medals', pull: 0.25 }], [1.4, 'crane', { az: 328, d: 13, up: 4, see: 'medals', pull: 0.6 }]],

  'training>home': [[-2, 'wait', { a: 12, b: 2.6 }], [-1.25, 'wait', { a: 10, b: 3, fwd: 2.4 }], [-0.6, 'door', { a: 9, b: 4 }], [0.1, 'front', { a: 12, b: -5, h: 2.6 }], [0.26, 'follow', { b: -5, h: 4 }], ...DOWN_WEST(0.42)],
  'trek>home': [...PICKED_UP, [0.12, 'follow'], [0.36, 'follow', { b: -5, h: 4 }], ...DOWN_WEST(0.5)],
  // down from the viewpoint: the stupa is the whole journey
  'board>home': [...PICKED_UP, [0.12, 'crane', { az: 30, d: 16, up: 7 }], [0.46, 'crane', { az: 335, d: 15, up: 6, see: 'boudha', pull: 0.1 }], [0.64, 'crane', { az: 325, d: 15, up: 5, see: 'boudha', pull: 0.2 }], ...COMING_HOME],
  'tea>home': [[-2, 'crane', { az: 5, d: 13, up: 4 }], [-0.6, 'crane', { az: 350, d: 10.5, up: 2.3, rise: 1.7 }], [0.3, 'crane', { az: 358, d: 15, up: 4.6, see: 'village', pull: 0.1 }], [1.1, 'crane', { az: 8, d: 22, up: 9, see: 'village', pull: 0.35 }]],
  // the bus waits just before the city gate: seen from the office's side, and then followed under the arch
  'office>home': [[-2, 'crane', { az: 62, d: 8.5, up: 2.6, rise: 1.7 }], [-0.6, 'crane', { az: 78, d: 8, up: 2.3, rise: 1.7 }], [0.03, 'lane'], [0.2, 'lane'], ...DOWN_WEST(0.42)],
  'medals>home': [...PICKED_UP, [0.4, 'side', { a: 3, b: 8, h: 2.4 }], [1.1, 'crane', { az: 6, d: 22, up: 9, see: 'village', pull: 0.3 }]],
};
/** The same trip again: no detours. A longer one is seen from the air, always from the south, where a fast bus makes nobody dizzy. */
const QUICK = (far: boolean): Key[] => (far ? [[-2, 'crane', { az: 22, d: 19, up: 8 }], [-0.3, 'crane', { az: 20, d: 20, up: 10 }], [0.35, 'above', { az: 16, d: 22, up: 28 }], [0.7, 'above', { az: 12, d: 24, up: 24 }], [1.1, 'crane', { az: 10, d: 24, up: 12 }]] : [[-2, 'crane', { az: 325, d: 15, up: 5 }], [1.1, 'crane', { az: 10, d: 17, up: 6 }]]);
/** Under the main gate there is one way for a camera too. */
const QUICK_IN: Key[] = [[-2, 'lane', { a: -11.5 }], [0.82, 'lane', { a: -11.5 }], [1.1, 'crane', { az: 10, d: 17, up: 6 }]];
const MEET = (to: Place): Key[] => (to === 'office' ? [[-1, 'crane', { az: 80, d: 22, up: 18 }], [1.1, 'crane', { az: 60, d: 20, up: 14 }]] : to === 'medals' || to === 'trek' ? [[-1, 'crane', { az: 310, d: 24, up: 20 }], [1.1, 'crane', { az: 332, d: 18, up: 8 }]] : [[-1, 'crane', { az: 44, d: 24, up: 20 }], [1.1, 'crane', { az: 18, d: 18, up: 8 }]]);

/* ---------- where the bus stops ---------- */
const R = ROADS, ring = R.ring;
/** How far along `arrive` the shelter is, and how far back the bus waits when a sign-up begins. */
export const SHELTER = reach(R.arrive, 43.5, 41.6);
const OUT: Record<Exclude<Place, 'landing' | 'stop' | 'home'>, [RoadId, number]> = {
  tea: ['ring', reach(ring, -17, RING.s)], office: ['ring', reach(ring, RING.w, -8)], medals: ['board', reach(R.board, 20.5, RING.s)],
  training: ['training', R.training.len - 9], trek: ['trek', R.trek.len - 9], board: ['board', R.board.len - 9],
};
const spot = ([r, s]: [RoadId, number]) => { const p = along(R[r], s, new Vector3()); return [p.x, p.z] as const; };
/** The road home from each place, where the student gets on, and how far off the bus comes from. */
export const HOMEWARD: Record<keyof typeof OUT, { road: RoadId; from: number; call: number }> = {
  tea: { road: 'trainingBack', from: reach(R.trainingBack, -19, RING.s), call: 24 }, office: { road: 'trainingBack', from: reach(R.trainingBack, RING.w, -7), call: 14 }, medals: { road: 'ring', from: reach(ring, 17, RING.s), call: 12 },
  board: { road: 'boardBack', from: reach(R.boardBack, ...spot(OUT.board)), call: 22 }, training: { road: 'trainingBack', from: reach(R.trainingBack, ...spot(OUT.training)), call: 30 }, trek: { road: 'trekBack', from: reach(R.trekBack, ...spot(OUT.trek)), call: 26 },
};
/** Where the bus drives on to after letting a student out. The other three stops are on a road that simply goes on. */
export const ONWARD = (p: keyof typeof OUT) => (p === 'tea' || p === 'office' || p === 'medals' ? { road: OUT[p][0], from: OUT[p][1] } : HOMEWARD[p]);
/** Where the bus stands in the village, along each road that goes through it. */
const HOME_AT = (r: RoadId, coming: boolean) => (r === 'ring' ? (coming ? ring.len : 0) : reach(R[r], 0, 14));

/* ---------- the plan of one trip ---------- */
export type Plan = {
  road: RoadId; start: number; end: number;
  /** when each part ends, in seconds: the bus has come, everyone is on, it has stopped, the camera has landed */
  called: number; aboard: number; there: number; over: number;
  /** how far along the road the bus is, and how fast it goes, at t */
  bus: (t: number) => number; speed: (t: number) => number;
  /** the camera at t */
  rig: (t: number) => Rig;
  /** from when the camera starts to settle into the page's own view */
  land: number;
  /** how long the most delayed shot had to wait for the camera to come round: much of it means too many shots (film.check.ts) */
  late: number;
};

const RAD = Math.PI / 180, SWING = 85;
/** Which way a road runs here, in degrees: 0 south, 90 east. */
const heading = (r: RoadId, s: number) => { along(R[r], s + 2.3, q); along(R[r], s - 2.3, p); return Math.atan2(q.x - p.x, q.z - p.z) / RAD; };

/** Braking to a stop from speed: how the bus comes in when it was already on its way. */
const roll = (k: number) => 1 - (1 - clamp(k)) ** 2.2;

/** Through every point, never past one: the curve a camera operator would draw (Fritsch and Carlson's monotone cubic). */
export function curve(t: number[], v: number[]) {
  const n = t.length, d = t.slice(1).map((x, i) => (v[i + 1]! - v[i]!) / Math.max(1e-4, x - t[i]!));
  const m = t.map((_, i) => { const a = d[i - 1], b = d[i]; return a === undefined || b === undefined || a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return (x: number) => {
    if (x <= t[0]!) return v[0]!; if (x >= t[n - 1]!) return v[n - 1]!;
    let i = 0; while (x > t[i + 1]!) i++;
    const h = t[i + 1]! - t[i]!, k = (x - t[i]!) / h, k2 = k * k, k3 = k2 * k;
    return v[i]! * (2 * k3 - 3 * k2 + 1) + h * m[i]! * (k3 - 2 * k2 + k) + v[i + 1]! * (3 * k2 - 2 * k3) + h * m[i + 1]! * (k3 - k2);
  };
}

/** Where the bus waits when a student chooses between the school and the mountain: just through the city gate, where the roads part. */
export const FORK = reach(ring, RING.w, -4.5);
const FROM_FORK: Partial<Record<Place, Key[]>> = {
  training: [[-1, 'follow', { a: -10, b: 3, h: 3.6 }], [0.05, 'lane', { h: 3 }], [0.4, 'roof', { see: 'centre', pull: 0.05 }], [0.72, 'crane', { az: 60, d: 17, up: 10, see: 'centre', pull: 0.35 }], [1, 'crane', { az: 35, d: 20, up: 9, see: 'centre', pull: 0.7 }]],
  trek: [[-1, 'follow', { a: -10, b: 3, h: 3.6 }], [0.05, 'lane', { h: 2.6 }], [0.3, 'follow', { b: 4.6, h: 3.4 }], [0.4, 'follow', { a: -12, b: 3, h: 3.6, rise: 2.6 }], [0.6, 'follow', { a: -12, b: 3, h: 4.4, rise: 2.6 }], [0.76, 'crane', { az: 335, d: 16, up: 7, see: 'mountain', pull: 0.1 }], [1, 'crane', { az: 25, d: 17, up: 8, see: 'gate', pull: 0.6 }]],
};

export function plan(from: Place, to: Place, kind: Kind, quick: boolean, fork = false): Plan {
  let road: RoadId, start: number, end: number, call = 0;
  if (from === 'stop' && to === 'home') { road = 'arrive'; start = SHELTER; end = R.arrive.len; }
  else if (to === 'home') { const h = HOMEWARD[from as keyof typeof OUT]; road = h.road; start = h.from; end = HOME_AT(road, true); call = h.call; }
  else { [road, end] = OUT[to as keyof typeof OUT]; start = kind === 'meet' ? Math.max(HOME_AT(road, false), end - 46) : fork ? reach(R[road], RING.w, -4.5) : HOME_AT(road, false); }
  const len = end - start, boards = kind !== 'meet';
  const called = call ? (quick ? 1.3 : 2.3) : 0, aboard = called + (boards ? (quick ? 0.7 : 1.5) : 0.15), way = drive(R[road], start, end, quick), time = way.time;
  const there = aboard + time, over = there + (quick ? 0.7 : to === 'board' || to === 'office' ? 2 : 1.5); // to these two the camera has further to go
  const s = (t: number) => (t < called ? start - call * (1 - roll(t / called)) : t < aboard ? start : start + way.done(t - aboard));
  const film = kind === 'meet' ? MEET(to) : (!quick && ((fork && FROM_FORK[to]) || FILMS[`${from}>${to}`])) || (from === 'stop' ? QUICK_IN : QUICK(len > 60));
  const when = (w: number) => (w < -1 ? called * (w + 2) : w < 0 ? lerp(called, aboard, w + 1) : w <= 1 ? aboard + way.when(w) : lerp(there, over, w - 1));
  // when the look isn't drawn anywhere, the point it would go to is the next or the last one, so it never swings past
  const seen = film.map(([, , p]) => (p?.see ? SEE[p.see]() : null)), near = (i: number) => seen[i] ?? seen.slice(i).find(Boolean) ?? seen.slice(0, i).reverse().find(Boolean) ?? [0, 0, 0];
  const rigs = film.map(([, k, p], i): Rig => { const [x, y, z] = near(i) as [number, number, number]; return { ...BASE, ...SHOT[k], ...p, x, y, z }; });
  // a crane has no place along the road, and a road shot no side it hangs on: each borrows its neighbour's. Angles go the short way round
  const near180 = (x: number, to_: number) => x - 360 * Math.round((x - to_) / 360);
  rigs.forEach((r, i) => {
    const prev = rigs[i - 1], ahead = rigs.slice(i).find((q) => (r.free ? !q.free : q.free));
    if (r.free) { const q = prev ?? ahead; if (q) { r.a = q.a; r.b = q.b; } } else { const q = ahead && !prev?.free ? ahead : prev; if (q) { r.az = q.az; r.d = q.d; r.up = q.up; } }
    r.th = Math.atan2(r.b, r.a) / RAD; r.r = Math.hypot(r.a, r.b);
    if (prev) { r.th = near180(r.th, prev.th); r.az = near180(r.az, prev.az); }
  });
  // nobody can follow a camera that swings round faster than this, so after a wide swing the next shot waits its turn
  let late = 0; const times: number[] = [], side_ = (i: number, t: number) => (rigs[i]!.free ? rigs[i]!.az : heading(road, s(t)) + rigs[i]!.th);
  film.forEach(([w], i) => { const t = when(w), before = times.at(-1); const at_ = before === undefined ? t : Math.max(t, before + Math.max(0.45, Math.abs(near180(side_(i, t) - side_(i - 1, before), 0)) / SWING)); late = Math.max(late, at_ - t); times.push(at_); });
  const names = Object.keys(BASE) as (keyof Rig)[], tracks = names.map((n) => curve(times, rigs.map((r) => r[n])));
  return {
    road, start, end, called, aboard, there, over, late, land: aboard + way.when(quick ? 0.55 : len < 30 ? 0.6 : to === 'board' || to === 'office' ? 0.98 : 0.86),
    bus: s, speed: (t) => (t < called ? (call * 2.2 * (1 - clamp(t / called)) ** 1.2) / called : t < aboard ? 0 : way.speed(t - aboard)),
    rig: (t) => Object.fromEntries(names.map((n, i) => [n, tracks[i]!(t)])) as Rig,
  };
}

/* ---------- where the camera is ---------- */
/** What stands close to the roads: middle, reach, top above its ground. The camera rises over these if a shot ever comes too near. */
export const SOLID: [number, number, number, number][] = [
  [...AT.tea, 4.6, 5], [...AT.medals, 5, 7.6], [...AT.office, 5.4, 8.4], [...AT.temple, 4.8, 13], [...AT.chautari, 3.4, 8.4], ...NEIGHBOURS.map(([x, z, , o]): [number, number, number, number] => [x, z, (o.w ?? 5) / 2 + 1.3, o.floors === 3 ? 11 : 8.4]),
  [AT.durbar[0] + 5, AT.durbar[1] - 1.2, 5.6, 15], [AT.durbar[0] - 7.6, AT.durbar[1] + 0.6, 3.5, 10], [AT.durbar[0] - 6, AT.durbar[1] - 9.6, 4.2, 11], [AT.durbar[0] + 3, AT.durbar[1] - 9.6, 4.2, 11], [AT.boudha[0], AT.boudha[1], 9.4, 13], [...AT.fork, 1.4, 6.2], [...AT.hill, 7.5, 12],
  ...[-8, 0, 8].map((x): [number, number, number, number] => [AT.centre[0] + x * Math.cos(CENTRE_RY), AT.centre[1] - x * Math.sin(CENTRE_RY), 5.8, 9]), [43.6, 50.9, 5.2, 6], ...[-1, 1].map((s): [number, number, number, number] => { const g = inside(STAND.gate, s * 4.4, 0, 0); return [g.x, g.z, 1.3, 10]; }), [AT.library[0], AT.library[1] - 5, 8, 12], [AT.library[0], AT.library[1] + 5, 8, 12], [-25.3, 3.6, 2.2, 8.6], [42, -50, 3, 5], [...AT.pipal, 4, 12], [-1, -64, 2.4, 8], [7, -64, 2.4, 8], [AT.summit[0], AT.summit[1], 13, 32],
];
const p = new Vector3(), q = new Vector3(), side = new Vector3(), at0 = new Vector3();
/** Which way is left of a road here, level. */
const leftOf = (r: RoadId, s: number, o: Vector3) => { along(R[r], s + 3.5, o); along(R[r], s - 3.5, q); const x = o.x - q.x, z = o.z - q.z, l = Math.hypot(x, z) || 1; return o.set(z / l, 0, -x / l); };

/** Where a shot puts the camera at time t, as written. `turned`: how far round it was from the road's side to the crane's a moment ago, so it goes on the same way. */
function frame(f: Plan, t: number, tall: boolean, eye: Vector3, look: Vector3, turned: number) {
  const r = f.rig(t), s = f.bus(t), wide = tall ? 1.3 : 1, base = lerp(s, f.start, r.hold), road = R[f.road];
  along(road, s, at0);
  // on the road
  let a = Math.cos(r.th * RAD) * r.r * wide, b = Math.sin(r.th * RAD) * r.r * (tall ? 1.12 : 1); const rel = base + a - s;
  const inside = (1 - smooth(3.9, 5, r.h)) * (1 - r.free), e = Math.hypot(rel / 7.4, b / 3.1); // never through the bus: it goes round
  if (e < 1 && inside > 0) { const k = lerp(1, 1 / Math.max(e, 0.05), inside); a = rel * k + s - base; b = b * k; }
  along(road, base + a, eye).addScaledVector(leftOf(f.road, base + a, side), b).y += r.h;
  // off it, and in between: round the bus, on an arc
  const k = smooth(0, 1, r.free), x = eye.x - at0.x, z = eye.z - at0.z, from = Math.atan2(x, z) / RAD, diff = r.az - from, turn = diff - 360 * Math.round((diff - turned) / 360), az = (from + turn * k) * RAD, d = lerp(Math.hypot(x, z), r.d * wide, k);
  eye.set(at0.x + Math.sin(az) * d, lerp(eye.y, at0.y + r.up * (tall ? 1.15 : 1), k), at0.z + Math.cos(az) * d);
  along(road, lerp(s, base, r.hold * 0.25) + r.fwd, look).y += r.rise; look.lerp(p.set(r.x, r.y, r.z), r.pull);
  return { fov: r.fov + (tall ? 12 : 0), turn: k ? turn : 0 };
}

/** The camera's whole way, laid out before the film starts, 30 marks a second: it rises for a roof before it gets there, and no corner is left in it. */
type Take = { eye: Float32Array; look: Float32Array; fov: Float32Array; n: number };
const FPS = 30, SOFT = 9, bell = Array.from({ length: SOFT * 2 + 1 }, (_, i) => Math.exp(-(((i - SOFT) / (SOFT * 0.5)) ** 2) / 2)), whole = bell.reduce((x, y) => x + y, 0);
const takes = new WeakMap<Plan, { tall?: Take; wide?: Take }>();
const soften = (v: Float32Array, step: number, n: number) => { const o = new Float32Array(v.length); for (let i = 0; i < n; i++) for (let c = 0; c < step; c++) { let sum = 0; for (let j = -SOFT; j <= SOFT; j++) { const k = Math.min(n - 1, Math.max(0, i + j)), over = i + j - k; sum += bell[j + SOFT]! * (v[k * step + c]! + (over ? (v[k * step + c]! - v[(k - Math.sign(over)) * step + c]!) * Math.abs(over) : 0)); } o[i * step + c] = sum / whole; } return o; };
function lay(f: Plan, tall: boolean): Take {
  const n = Math.ceil(f.over * FPS) + 2, eye = new Vector3(), look = new Vector3(), e = new Float32Array(n * 3), l = new Float32Array(n * 3), v = new Float32Array(n); let turned = 0;
  for (let i = 0; i < n; i++) { const m = frame(f, i / FPS, tall, eye, look, turned); turned = m.turn; eye.toArray(e, i * 3); look.toArray(l, i * 3); v[i] = m.fov; }
  const E = soften(soften(e, 3, n), 3, n), L = soften(l, 3, n), low = new Float32Array(n), wait = new Float32Array(n);
  for (let i = 0; i < n; i++) low[i] = floorAt(E[i * 3]!, E[i * 3 + 2]!);
  for (let i = 0; i < n; i++) { let y = -99; for (let j = Math.max(0, i - SOFT); j <= Math.min(n - 1, i + SOFT); j++) y = Math.max(y, low[j]!); wait[i] = y; }
  const F = soften(wait, 1, n); for (let i = 0; i < n; i++) { const y = E[i * 3 + 1]!, g = F[i]!, over = y - g; E[i * 3 + 1] = over > 2 ? y : g + Math.log1p(Math.exp(over * 1.6)) / 1.6; } // eases onto its lowest height, never knocks on it
  return { eye: E, look: L, fov: v, n };
}
const c0 = new Vector3();
/** The camera of a plan at time t. `tall`: a phone held upright sees less to the sides, so everything stands further off. */
export function shoot(f: Plan, t: number, tall: boolean, eye: Vector3, look: Vector3) {
  const both = takes.get(f) ?? {}, key = tall ? 'tall' : 'wide', m = (both[key] ??= lay(f, tall)); takes.set(f, both);
  const x = clamp(t * FPS, 0, m.n - 1.001), i = Math.floor(x), k = x - i;
  eye.fromArray(m.eye, i * 3).lerp(c0.fromArray(m.eye, i * 3 + 3), k); look.fromArray(m.look, i * 3).lerp(c0.fromArray(m.look, i * 3 + 3), k);
  return lerp(m.fov[i]!, m.fov[i + 1]!, k);
}
/** The lowest a camera may be here: over the ground, and over whatever stands on it. */
function floorAt(x: number, z: number) {
  let y = ground(x, z) + 0.75;
  for (const [a, b, r, top] of SOLID) { const d = Math.hypot(x - a, z - b); if (d < r + 1.6) y = Math.max(y, ground(a, b) + (top + 0.8) * (1 - smooth(r + 0.2, r + 1.6, d))); }
  return y;
}
export function clearOf(eye: Vector3) { eye.y = Math.max(eye.y, floorAt(eye.x, eye.z)); }

/** Is there room for a tree of this size here? None grows where the camera flies: near means within its crown. */
export function airspace() {
  const flown = new Map<string, Vector3[]>(), cell = (x: number, z: number) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
  for (const p of [...flightPaths(), ...takePaths()]) { const k = cell(p.x, p.z), l = flown.get(k); if (l) { if (l.at(-1)!.distanceToSquared(p) > 0.8) l.push(p); } else flown.set(k, [p]); }
  return (x: number, y: number, z: number, size: number) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of flown.get(cell(x + i * 6, z + j * 6)) ?? []) if (p.y < y + size * 4.6 && Math.hypot(p.x - x, p.z - z) < size * 1.5 + 1.2) return false; return true; };
}

/** Everywhere the camera goes on any journey, so that no tree is planted there. */
export function flightPaths(): Vector3[] {
  const out: Vector3[] = [], eye = new Vector3(), look = new Vector3(), away = Object.keys(OUT) as (keyof typeof OUT)[];
  const film = (from: Place, to: Place, kind: Kind, quick: boolean, fork = false) => { const f = plan(from, to, kind, quick, fork); for (const tall of [false, true]) for (let t = 0.6; t < f.over; t += 0.11) { shoot(f, t, tall, eye, look); out.push(eye.clone()); out.push(look.clone().lerp(eye, 0.6)); } };
  for (const quick of [false, true]) { film('stop', 'home', 'ride', quick); for (const p of away) { film('home', p, 'ride', quick); film(p, 'home', 'ride', quick); } }
  for (const quick of [false, true]) for (const p of ['training', 'trek'] as const) film('home', p, 'ride', quick, true);
  for (const p of away) film(p === 'tea' ? 'office' : 'tea', p, 'meet', true);
  return out;
}
