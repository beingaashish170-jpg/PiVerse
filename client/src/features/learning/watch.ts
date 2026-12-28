/** The parts of a video that have been played, in seconds, so skipping to the end isn't watching it. */
export type Stretch = [from: number, to: number];

/** Players report their place a few times a second (once a second for YouTube, at up to double speed); a bigger step is a jump. */
const STEP = 2.5;

/** Adds the place a playing video has reached. A jump starts a new stretch. */
export function played(list: Stretch[], t: number): Stretch[] {
  const last = list[list.length - 1];
  if (last && t >= last[1] && t - last[1] <= STEP) return [...list.slice(0, -1), [last[0], t]];
  return [...list, [t, t]];
}

/** Whole seconds, as the server keeps them. Stretches too short to count are left out. */
export const whole = (list: Stretch[]) => list.map(([a, b]): Stretch => [Math.floor(a), Math.round(b)]).filter(([a, b]) => a < b);

/** 330 as "5:30", 3725 as "1:02:05". */
export function clock(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
