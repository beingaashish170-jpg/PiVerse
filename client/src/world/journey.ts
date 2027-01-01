/**
 * The journeys between places: which ones there are, and the steps each goes through. No three.js and no React in here,
 * so it can be read, and checked (journey.check.ts), on its own. The address has already changed when a journey starts:
 * a journey only shows the way there, so it can be skipped or dropped at any moment and nothing is lost.
 */
export type Place = 'landing' | 'stop' | 'home' | 'trek' | 'training' | 'board' | 'tea' | 'medals' | 'office';

const PATHS: [RegExp, Place][] = [
  [/^\/$/, 'landing'], [/^\/(login|signup|forgot-password)$/, 'stop'], [/^\/piverse$/, 'home'], [/^\/piverse\/(trek|climb)(\/|$)/, 'trek'], [/^\/piverse\/training(\/|$)/, 'training'],
  [/^\/piverse\/leaderboard$/, 'board'], [/^\/piverse\/chiya-pasal$/, 'tea'], [/^\/piverse\/medals$/, 'medals'], [/^\/piverse\/office$/, 'office'],
];
/** The place an address belongs to. Null: a page outside the valley. */
export const placeAt = (path: string): Place | null => PATHS.find(([r]) => r.test(path.length > 1 ? path.replace(/\/+$/, '') : path))?.[1] ?? null;

/** ride: get on, travel, get off. meet: the bus is already on its way and only the last stretch is shown. */
export type Kind = 'ride' | 'meet';
const outside = (p: Place) => p === 'landing' || p === 'stop' || p === 'home';
export function kindOf(from: Place | null, to: Place | null): Kind | null {
  if (!from || !to || from === to) return null;
  if (from === 'landing') return null; // to the ticket counter the camera flies by itself: the bus ride is what the ticket is for
  if (from === 'stop' && to === 'home') return 'ride';
  if (from === 'home' ? !outside(to) : to === 'home' && !outside(from)) return 'ride';
  return (!outside(from) || from === 'stop') && !outside(to) ? 'meet' : null; // logging out, and leaving the login page, are not journeys
}

export type Step = 'idle' | 'calling' | 'boarding' | 'travelling' | 'arriving';
export type RideEvent = 'calling' | 'boarding' | 'moving' | 'stopping' | 'arrived';
const ORDER: Step[] = ['calling', 'boarding', 'travelling', 'arriving'];
const STEP: Record<RideEvent, Step> = { calling: 'calling', boarding: 'boarding', moving: 'travelling', stopping: 'arriving', arrived: 'idle' };
/** The next step. It only ever goes forward, and nothing moves once the journey is over: a late event can't bring it back. */
export const next = (now: Step, e: RideEvent): Step => {
  if (now === 'idle' || e === 'arrived') return 'idle';
  return ORDER.indexOf(STEP[e]) > ORDER.indexOf(now) ? STEP[e] : now;
};

export type Journey = { id: number; from: Place; to: Place; quick: boolean; step: Step };
type Drive = (j: Journey, on: (e: RideEvent) => void) => boolean;
/** Longer than any ride: if the world never says it arrived (a hidden tab, a lost graphics chip), the page opens anyway. */
export const GIVE_UP_MS = 30_000;

/** Holds the one journey there can be. Starting another ends the one before. */
export function journeys(timer: { set: (f: () => void, ms: number) => number; clear: (t: number) => void }) {
  let now: Journey | null = null, id = 0, watch = 0;
  const subs = new Set<() => void>();
  const put = (j: Journey | null) => { now = j; subs.forEach((f) => f()); };
  const end = () => { timer.clear(watch); if (now) put(null); };
  return {
    get: () => now,
    on(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
    end,
    /** `drive` sets the world moving and says whether it could. */
    start(from: Place, to: Place, quick: boolean, drive: Drive) {
      timer.clear(watch);
      const j: Journey = { id: ++id, from, to, quick, step: 'calling' };
      put(j);
      const ok = drive(j, (e) => {
        if (now?.id !== j.id) return; // an event of a journey that was replaced
        const step = next(now.step, e);
        if (step === 'idle') end(); else if (step !== now.step) put({ ...now, step });
      });
      if (!ok) { if (now?.id === j.id) end(); return false; }
      if (now?.id === j.id) watch = timer.set(() => { if (now?.id === j.id) end(); }, GIVE_UP_MS);
      return true;
    },
  };
}
export const journey = journeys({ set: (f, ms) => window.setTimeout(f, ms), clear: (t) => window.clearTimeout(t) });
