/** How long the camera takes between two places of the deck, and where it is on the way. No three.js in here: the page is there before the valley. */
/** Seconds from each stop to the next (world/take.ts says where they lie). */
const LEGS = [6, 6, 4, 3.4, 4.2];
export function flightTime(a: number, b: number) {
  const lo = Math.min(a, b), hi = Math.max(a, b), t = LEGS.reduce((n, s, i) => n + s * Math.max(0, Math.min(hi, i + 1) - Math.max(lo, i)), 0);
  return Math.min(9, Math.max(0.5, t > 6.5 ? 6.5 + (t - 6.5) * 0.25 : t)); // a longer way is flown faster, never cut
}
/** From a place and a speed to rest at another: starts as it is already moving, and lands softly (minimum jerk). `at` gives place and speed. */
export function flight(from: number, v0: number, to: number) {
  const over = flightTime(from, to), d = to - from, v = Math.max(-2.5 * Math.abs(d) - 0.2, Math.min(2.5 * Math.abs(d) + 0.2, v0 * over));
  return { over, at(t: number): [number, number] {
    if (t >= over) return [to, 0];
    const s = t / over, a = 10 * d - 6 * v, b = 8 * v - 15 * d, c = 6 * d - 3 * v;
    return [from + s * (v + s * s * (a + s * (b + s * c))), (v + s * s * (3 * a + s * (4 * b + s * 5 * c))) / over];
  } };
}
