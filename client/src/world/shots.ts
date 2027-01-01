import { Vector3 } from 'three';
import type { Scene, Shot } from './stage';
import { clamp, lerp } from './kit';
import { AT, ground } from './land';
import { DOORS } from './town';
import type { Mountain } from './peaks';
import { DEEP, ROOMS, roomOf } from './school';
import { SUMMIT } from './summit';

/** Where the camera stands on each page, and the light there. */
export type Mood = 'day' | 'dawn' | 'golden' | 'alpine' | 'indoors' | 'cinema';
export type View = {
  /** what it looks at, from which side (degrees: 0 from the south, 90 from the east), how high and how far */
  at: Vector3; yaw: number; pitch: number; far: number;
  /** metres that must fit across the screen: on a narrow one the camera steps back until they do */
  wide: number;
  fov: number;
  /** moves the scene off the middle of the screen, in parts of its width and height, to leave room for the page's text */
  shift: [number, number];
  mood: Mood;
  /** middle and reach of the part of the valley that casts shadows */
  lit: [number, number, number, number];
};

type Spec = Omit<View, 'at' | 'lit'> & { at: [number, number, number]; tall?: Partial<Omit<View, 'at' | 'lit'>> & { at?: [number, number, number] }; lit?: [number, number, number, number] };
const VILLAGE: [number, number, number, number] = [1, 0, -2, 36];
const near = (k: keyof typeof AT, dx: number, dy: number, dz: number): [number, number, number] => [AT[k][0] + dx, ground(AT[k][0], AT[k][1]) + dy, AT[k][1] + dz];

const HOME: Spec = { at: [0.6, 7.6, 2], yaw: 2, pitch: 9.5, far: 41, wide: 42, fov: 42, shift: [0, 0], mood: 'day', tall: { at: [0.2, 3.5, 4], fov: 46, wide: 30, pitch: 19, shift: [0, 0.02] } };
/** The landing's six stops. */
const DECK: Spec[] = [
  { at: [4, 16, -40], yaw: 6, pitch: 9, far: 74, wide: 40, fov: 38, shift: [0, 0.1], mood: 'dawn', lit: VILLAGE, tall: { fov: 54, shift: [0, 0.16], wide: 30 } },
  { ...HOME, yaw: -14, pitch: 13, far: 34, shift: [0.16, 0.05], tall: { ...HOME.tall, yaw: -10, shift: [0, 0.18], wide: 26 } },
  { at: [3, 36, -138], yaw: -9, pitch: 3, far: 122, wide: 60, fov: 36, shift: [0.17, 0.02], mood: 'alpine', lit: [3, 25, -128, 52], tall: { shift: [0, 0.16], fov: 50, wide: 62 } },
  { at: near('centre', 0, 3.4, 3), yaw: 26, pitch: 9, far: 30, wide: 26, fov: 36, shift: [0.18, 0.05], mood: 'golden', lit: [-38, 8, -44, 24], tall: { shift: [0, 0.2], fov: 50, wide: 22 } },
  { at: near('gate', 0, 6, 0), yaw: -12, pitch: 5, far: 27, wide: 20, fov: 38, shift: [0.17, 0.05], mood: 'alpine', lit: [3, 6, -64, 26], tall: { shift: [0, 0.2], fov: 52, wide: 19 } },
  { at: [66, 36, -130], yaw: -22, pitch: 3, far: 96, wide: 70, fov: 40, shift: [0, 0.1], mood: 'dawn', lit: [41, 14, -47, 24], tall: { shift: [0, 0.12], fov: 56, wide: 66 } },
];
const SHOTS: Record<Exclude<Shot, 'deck' | 'camp' | 'level' | 'hall' | 'videos' | 'concepts' | 'techniques'>, Spec> = {
  home: HOME,
  walk: HOME, // until the student's own view takes over (live/explore.ts)
  stop: { at: near('stop', 3.6, 2.4, -3.6), yaw: 24, pitch: 8, far: 21, wide: 15, fov: 36, shift: [-0.24, 0.05], mood: 'golden', lit: [38, 0, 40, 26], tall: { shift: [0, -0.33], fov: 50, wide: 15, pitch: 10 } },
  // where the roads part: the school on its hill to the left, the mountain at the end of the right-hand road
  fork: { at: near('fork', 0.6, 4.6, 0), yaw: 0, pitch: 3, far: 18.5, wide: 17, fov: 44, shift: [0, -0.02], mood: 'day', lit: [-27, 0, -14, 30], tall: { at: near('fork', 0.6, 4.2, 0), fov: 66, wide: 7.6, far: 12.5, shift: [0, 0.02] } },
  gate: { at: near('gate', 0, 5.4, 0), yaw: 0, pitch: 6, far: 26, wide: 17, fov: 38, shift: [0, -0.06], mood: 'alpine', lit: [3, 6, -64, 26], tall: { fov: 52, wide: 13, shift: [0, -0.16] } },
  mountain: { at: [1, 33.5, -140], yaw: -4, pitch: 5, far: 140, wide: 116, fov: 35, shift: [0.03, 0], mood: 'alpine', lit: [3, 30, -140, 66], tall: { at: [0.5, 29, -140], yaw: 0, fov: 50, wide: 100, shift: [0, 0.03] } },
  centre: { at: near('centre', 1, 3, 3), yaw: 18, pitch: 6, far: 27, wide: 26, fov: 38, shift: [0, 0.03], mood: 'golden', lit: [-38, 8, -44, 24], tall: { fov: 54, wide: 20, pitch: 9, shift: [0, -0.03] } },
  class: { at: [-23.2, DEEP + 2.6, -1.6], yaw: 5, pitch: 4, far: 12, wide: 15, fov: 42, shift: [0, -0.15], mood: 'indoors', lit: [-24, DEEP + 2, 2, 15], tall: { at: [-24, DEEP + 2.7, -1.6], fov: 58, wide: 6.6, far: 9, shift: [0, -0.14] } },
  map: { at: [-29.4, DEEP + 2.7, -1.8], yaw: 7, pitch: 3, far: 8.2, wide: 9, fov: 42, shift: [0, -0.24], mood: 'indoors', lit: [-24, DEEP + 2, 2, 15], tall: { fov: 56, wide: 5.2, far: 7, shift: [0, -0.3] } },
  board: { at: [SUMMIT.x, SUMMIT.y + 3.1, SUMMIT.z], yaw: SUMMIT.yaw, pitch: 3.5, far: 20, wide: 15, fov: 40, shift: [0.13, -0.03], mood: 'dawn', lit: [SUMMIT.x, SUMMIT.y, SUMMIT.z, 15], tall: { fov: 52, wide: 9.6, shift: [0, -0.13] } },
  tea: { at: near('tea', 0.4, 2, 1.6), yaw: 16, pitch: 7, far: 14.5, wide: 9, fov: 36, shift: [0, -0.15], mood: 'golden', lit: VILLAGE, tall: { fov: 50, wide: 8.6, shift: [0, -0.3] } },
  medals: { at: near('medals', -0.3, 2.5, 0), yaw: -16, pitch: 3, far: 17.5, wide: 8.6, fov: 36, shift: [0, -0.13], mood: 'golden', lit: VILLAGE, tall: { fov: 50, wide: 7.6, shift: [0, -0.17] } },
  office: { at: near('office', 0.6, 2.7, 3), yaw: 25, pitch: 5, far: 15.5, wide: 11, fov: 36, shift: [0, -0.18], mood: 'day', lit: VILLAGE, tall: { fov: 50, wide: 9, shift: [0, -0.22] } },
  rest: { at: near('chautari', 0, 3, 0), yaw: 10, pitch: 9, far: 19, wide: 13, fov: 36, shift: [0, -0.18], mood: 'golden', lit: VILLAGE, tall: { fov: 50, wide: 11, shift: [0, -0.28] } },
};

const build = (s: Spec, tall: boolean): View => {
  const v = tall && s.tall ? { ...s, ...s.tall } : s;
  return { at: new Vector3(...(v.at ?? s.at)), yaw: v.yaw, pitch: v.pitch, far: v.far, wide: v.wide, fov: v.fov, shift: v.shift, mood: v.mood, lit: s.lit ?? VILLAGE };
};
const mix = (a: View, b: View, t: number): View => ({
  at: a.at.clone().lerp(b.at, t), yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t) + Math.sin(t * Math.PI) * 6, far: lerp(a.far, b.far, t), wide: lerp(a.wide, b.wide, t), fov: lerp(a.fov, b.fov, t),
  shift: [lerp(a.shift[0], b.shift[0], t), lerp(a.shift[1], b.shift[1], t)], mood: t < 0.5 ? a.mood : b.mood, lit: t < 0.5 ? a.lit : b.lit,
});

/** Inside one of the three rooms, looking at its far wall. */
const room = (r: number, tall: boolean): View => ({ at: new Vector3(ROOMS[r]!, DEEP + (r ? 2.5 : 2.72), -7.8), yaw: 0, pitch: r ? 3 : 0.5, far: 5.9, wide: tall ? 3.4 : 6, fov: tall ? 56 : 44, shift: tall ? [0, -0.27] : r ? [0, -0.2] : [0, 0], mood: r ? 'indoors' : 'cinema', lit: [ROOMS[r]!, DEEP + 2, -4, 8] });

/** The view for a page. Camps come from the mountain that stands there now. */
export function viewOf(s: Scene, tall: boolean, m: Mountain | null): View {
  if (s.shot === 'deck') {
    const p = clamp(s.at ?? 0, 0, DECK.length - 1), i = Math.min(DECK.length - 2, Math.floor(p));
    return mix(build(DECK[i]!, tall), build(DECK[i + 1]!, tall), p - i);
  }
  if (s.shot === 'camp' || s.shot === 'level') {
    const i = s.camp ?? 0, here = m?.camps[Math.min(i, m.camps.length - 1)]?.clone() ?? new Vector3(3, 20, -110), side = here.x > 3 ? -1 : 1, camp = s.shot === 'camp';
    here.y += camp ? 1.9 : 1.5;
    return { at: here, yaw: side * (camp ? 14 : 24), pitch: camp ? 5 : 8, far: camp ? 14 : 14.5, wide: camp ? 7.5 : 7, fov: tall ? 50 : 38, shift: tall ? [0, camp ? -0.3 : -0.36] : camp ? [0.2, -0.05] : [0, -0.21], mood: 'alpine', lit: [here.x, here.y, here.z, 22] };
  }
  const lit: View['lit'] = [0, DEEP + 2, 1, 14];
  if (s.shot === 'hall') { // a phone stands at one door at a time; a wide screen sees all three
    const x = ROOMS[s.room ?? 1];
    return tall ? { at: new Vector3(x, DEEP + 2.5, 0), yaw: 0, pitch: 2, far: 8, wide: 5.6, fov: 56, shift: [0, -0.2], mood: 'indoors', lit } : { at: new Vector3(x * 0.1, DEEP + 2.75, 0), yaw: s.room === undefined ? 0 : (s.room - 1) * -3, pitch: 2.5, far: 13, wide: 21, fov: 42, shift: [0, 0.03], mood: 'indoors', lit };
  }
  if (s.shot === 'videos' || s.shot === 'concepts' || s.shot === 'techniques') return room(roomOf(s.shot)!, tall);
  const v = build(SHOTS[s.shot], tall);
  if (s.shot === 'fork' && s.pick !== undefined) { const d = s.pick ? 1 : -1; v.yaw = -d * 7; v.far *= 0.8; v.wide *= 0.86; v.at.x += d * 1.8; v.at.y += 0.5; } // it leans toward the road the student is looking down
  return v;
}

/** Just outside a classroom door, close enough for its light to fill the screen: where the way in and out is. */
export function doorstep(pick: number): View {
  const door = DOORS[clamp(pick, 0, 2)]!, c = Math.cos(0.32), n = Math.sin(0.32), [x, , z] = near('centre', 0, 0, 0);
  return { at: new Vector3(x + door * c + 1.9 * n, ground(x, z) + 1.7, z - door * n + 1.9 * c), yaw: 18, pitch: 2, far: 2.6, wide: 1, fov: 46, shift: [0, 0], mood: 'golden', lit: [-38, 8, -44, 24] };
}

/** Pages where the valley keeps breathing (flags, people, clouds). Elsewhere it is drawn once and rests, to leave the student and the battery in peace. */
export const ALIVE = new Set<Shot>(['deck', 'stop', 'home', 'walk', 'fork', 'gate', 'mountain', 'centre', 'class', 'map', 'hall', 'board', 'tea', 'medals', 'office', 'rest', 'camp']);
