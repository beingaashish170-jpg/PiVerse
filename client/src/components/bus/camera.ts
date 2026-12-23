/**
 * The view from the last seat. Everything in the bus is placed in "world" units on a cross-section of the bus
 * (x across, 0 on the aisle, ±900 at the walls; y down from eye level, -470 at the ceiling, +640 at the floor) at a
 * depth given as a scale s: 1 near the eye, about 0.2 at the windshield. A point lands on screen at VP + (x, y + lift) · s.
 *
 * Two cameras share the same bus: a landscape one at sitting height for wide screens, and a raised one for phones,
 * as if from the high back seat (still under the ceiling), so the rows step down the screen instead of stacking on one line.
 */
export type Camera = { kind: 'landscape' | 'portrait'; viewBox: string; vp: [number, number]; lift: number };

export const LANDSCAPE: Camera = { kind: 'landscape', viewBox: '0 0 1600 1000', vp: [800, 430], lift: 0 };
/** The raised camera, framed for the screen's shape: a phone sees just the aisle, a tablet a little more of each side. */
export const portrait = (aspect: number): Camera => {
  const w = Math.round(Math.min(700, Math.max(420, 910 * aspect)));
  return { kind: 'portrait', viewBox: `${800 - w / 2} 300 ${w} 910`, vp: [800, 430], lift: 350 };
};

/** Depth of each row of seats in front of us, nearest first, then the driver's cab and the front wall. */
export const ROWS = [0.7, 0.48, 0.36, 0.29, 0.245] as const;
export const CAB = 0.215, FRONT = 0.2, NEAR = 1.5;

/** The bus's cross-section. */
export const B = { wall: 900, ceil: -470, floor: 640, aisle: 170, seatTop: 80, seatBase: 330, winTop: -330, winSill: -40 } as const;

/** World point to screen. */
export const P = (cam: Camera, x: number, y: number, s: number): [number, number] => [cam.vp[0] + x * s, cam.vp[1] + (y + cam.lift) * s];
/** A polygon's points attribute from world points at depths. */
export const poly = (cam: Camera, pts: [number, number, number][]) => pts.map(([x, y, s]) => P(cam, x, y, s).join(',')).join(' ');
