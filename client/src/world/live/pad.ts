import type { Way } from './places';

/** Between the walking student's screen and the world: what the thumbs do, and what stands close enough to use. No three.js in here, and nothing that changes on every frame makes React draw. */
export const pad = { /** the stick: to the right and away from the camera, no longer than 1 */ x: 0, y: 0, run: false, /** how far the view was dragged since it was last read, in pixels */ dx: 0, dy: 0 };
export type Near = Way['id'] | 'sit' | 'stand' | 'chiya' | 'bell' | 'wheels';
type State = { ready: boolean; near: Near | null };
let state: State = { ready: false, near: null }; const subs = new Set<() => void>();
export const walking = {
  get: () => state,
  set(p: Partial<State>) { if ((p.ready ?? state.ready) === state.ready && (p.near === undefined || p.near === state.near)) return; state = { ...state, ...p }; subs.forEach((f) => f()); },
  on(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** Uses what is near. Set by the world while someone walks. */ act: null as (() => void) | null,
  /** The student went into the place they are in on foot: they come out on foot too, without a bus. */ came: false,
  /** It could not start on this device. */ failed: null as (() => void) | null,
};
