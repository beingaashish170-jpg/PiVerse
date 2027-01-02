import { useEffect, useSyncExternalStore } from 'react';
import type { GuideId } from '../features/auth/types';
import type { Outfit } from '../features/settings/settle';
import { journey, type Kind, type Place, type RideEvent } from './journey';

/**
 * What the pages and the 3D world say to each other. A page says where it is (`useScene`); the world, one canvas behind
 * the whole app (WorldStage.tsx), takes the camera there. This file has no three.js in it, so pages can import it freely.
 */
export type Shot =
  | 'deck' | 'stop' | 'home' | 'walk' | 'fork' | 'gate' | 'mountain' | 'camp' | 'level'
  | 'centre' | 'class' | 'map' | 'hall' | 'videos' | 'concepts' | 'techniques' | 'board' | 'tea' | 'medals' | 'office' | 'rest';
export type CampMark = 'done' | 'current' | 'open' | 'locked' | 'soon';
export type Scene = {
  shot: Shot;
  guide?: GuideId;
  /** clothes tried on in the office; otherwise the ones they chose */
  outfit?: Outfit;
  /** the subject whose mountain stands at the end of the valley */
  subject?: string;
  /** its camps, in order, with this student's progress */
  camps?: CampMark[];
  /** the camp the camera is at, and how far from the camp below it the student has climbed (0 to 1) */
  camp?: number;
  climbed?: number;
  /** landing: the stop, with a fraction while it is dragged */
  at?: number;
  /** Training Centre: the open classroom door. Medals: the one looked at. */
  pick?: number;
  /** inside the Training Centre: the class written on the board, how its three rooms stand, and the door looked at */
  level?: number;
  rooms?: ('done' | 'open' | 'shut' | 'soon')[];
  room?: number;
  /** medals, in order: unlocked or not */
  wins?: boolean[];
  /** leaderboard: the rank held on each peak, first place first (0: nobody yet) */
  peaks?: number[];
  /** landing: the opening story plays before the first stop */
  tale?: boolean;
  /** landing, the sum at the tree: the line of sight's angle, and whether it has been found */
  angle?: number;
  solved?: boolean;
  /** ticket counter: the characters stand in line to be chosen from, and the one chosen so far ('': none) */
  choose?: GuideId | '';
  /** ticket counter: the ticket the clerk hands over */
  ticket?: Pass;
  /** in the projector room: close to the screen, or back among the seats */
  near?: boolean;
  /** in the library: the subject whose book is out, and where it is open: [the chapter's order, spread] */
  book?: { id: string; name: string; ne: string; cloth: string };
  page?: [number, number];
  /** the lights go down while a video plays */
  dim?: boolean;
};
/** What is printed on a ticket: only what the student's account says. */
export type Pass = { name: string; grade: number };
/** The part of the world journeys can call once it is running. `ride` says whether there will be one. */
export type WorldHandle = {
  ride: (from: Place, to: Place, kind: Kind, quick: boolean, on: (e: RideEvent) => void) => boolean;
  skipRide: () => void;
  /** turns the chosen character round, to be seen from every side */
  spin: (rad: number) => void;
};

/** The opening story: not playing, a line being spoken (-1: none), or told to its end. */
export type Tale = { line: number } | 'over' | null;
type State = { status: 'off' | 'loading' | 'on'; scene: Scene | null; world: WorldHandle | null; tale: Tale };

const PREF = 'piverse:world';
export type WorldPref = 'auto' | '3d' | 'light';
export const worldPref = (): WorldPref => { try { const p = localStorage.getItem(PREF); return p === '3d' || p === 'light' ? p : 'auto'; } catch { return 'auto'; } };

const SLOW = 'piverse:world-slow';
/** The valley was too slow here: for the rest of this visit the drawn pages come straight away. */
export const markSlow = () => { try { sessionStorage.setItem(SLOW, '1'); } catch { /* it is measured again next time */ } };
const wasSlow = () => { try { return sessionStorage.getItem(SLOW) !== null; } catch { return false; } };

/** Can this device draw the valley? A phone or laptop without a working graphics chip, or a student saving data, gets the drawn pages. */
function capable() {
  const pref = worldPref();
  if (location.pathname.startsWith('/preview')) return false; // the admin's preview shows the page alone
  if (pref === 'light' || typeof document === 'undefined') return false;
  const n = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (pref === 'auto' && (n.connection?.saveData || (n.deviceMemory ?? 4) < 2 || wasSlow())) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: pref === 'auto' });
    const drawnBy = gl ? String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (pref === 'auto' && /swiftshader|llvmpipe|softpipe|basic render/i.test(drawnBy)) return false; // no graphics chip: the processor would draw it
    return Boolean(gl);
  } catch { return false; }
}

let state: State = { status: capable() ? 'loading' : 'off', scene: null, world: null, tale: null };
const subs = new Set<() => void>();
export const stage = {
  get: () => state,
  set(patch: Partial<State>) { state = { ...state, ...patch }; subs.forEach((f) => f()); },
  on(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

/** Moments one can hear: what happens in the world, and whether a video has the word. `t`: how far into the opening story it is. */
const ears = new Set<(name: string) => void>(), heard = new Set<() => void>();
export const cues = {
  t: 0, playing: false,
  say(name: string) { ears.forEach((f) => f(name)); },
  hear(f: (name: string) => void) { ears.add(f); return () => { ears.delete(f); }; },
  on(f: () => void) { heard.add(f); return () => { heard.delete(f); }; },
  setPlaying(p: boolean) { if (cues.playing !== p) { cues.playing = p; heard.forEach((f) => f()); } },
};

/** Elements that follow a spot in the world: the world moves them itself, so React never re-renders for the camera. */
export const anchors = new Map<string, Set<HTMLElement>>();
const refs = new Map<string, (el: HTMLElement | null) => (() => void) | undefined>();
export function anchor(id: string) {
  let f = refs.get(id);
  if (!f) {
    f = (el) => {
      if (!el) return;
      const set = anchors.get(id) ?? new Set();
      anchors.set(id, set.add(el));
      return () => { set.delete(el); };
    };
    refs.set(id, f);
  }
  return f;
}

/** Is this page shown in the 3D valley? False: draw the page's own scenery instead. */
export const useWorld = () => useSyncExternalStore(stage.on, () => state.status !== 'off', () => false);
export const useWorldStatus = () => useSyncExternalStore(stage.on, () => state.status, () => 'off' as const);

export const useTale = () => useSyncExternalStore(stage.on, () => state.tale, () => null);

/** Is the bus still on its way here? Then the page is open but not seen yet: what should be watched waits for it. */
export const useTravelling = () => useSyncExternalStore(journey.on, () => journey.get() !== null, () => false);

/** Says where this page is in the valley. Null while the page doesn't know yet: the camera stays where it is. */
export function useScene(scene: Scene | null) {
  const key = scene && JSON.stringify(scene);
  useEffect(() => { if (key) stage.set({ scene: JSON.parse(key) as Scene }); }, [key]);
}

/** Changes how PiVerse is drawn on this device, from the office. The page reloads, so nothing of the other way is left in memory. */
export function setWorldPref(p: WorldPref) {
  try { if (p === 'auto') localStorage.removeItem(PREF); else localStorage.setItem(PREF, p); } catch { /* private mode: only this visit */ }
  location.reload();
}
