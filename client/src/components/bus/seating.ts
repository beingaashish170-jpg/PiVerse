import type { PlaceId } from '../../pages/piverse/placeList';
import { B, CAB, type Camera, FRONT, P, ROWS } from './camera';
import type { BackPassenger } from './People';

export type Spot = PlaceId | 'gate';
/** Where someone sits: a row (0 is the seat right in front of you) or the cab, and how far across. */
export type Seat = { row: number | 'cab'; x: number };
type Back = Seat & Parameters<typeof BackPassenger>[0];


/**
 * Seating plans for the two cameras. Feature passengers are spread so that no one is hidden behind anyone nearer,
 * and the door's top half stays clear; ordinary passengers fill the gaps.
 */
export const PLANS: Record<'landscape' | 'portrait', { feature: Record<PlaceId, Seat>; guide: Seat | null; backs: Back[] }> = {
  landscape: {
    feature: { tea: { row: 0, x: -700 }, medals: { row: 1, x: -360 }, board: { row: 1, x: 420 }, office: { row: 2, x: -120 }, tickets: { row: 'cab', x: 520 } },
    guide: { row: 0, x: 690 },
    backs: [
      { row: 2, x: 250, hair: 'short', top: '#7A4A8E', skin: '#C99064' }, { row: 2, x: -560, hair: 'pony', top: '#D94C7A' },
      { row: 3, x: -480, hair: 'topi', hairC: '#3A3A3A', top: '#6B7280' }, { row: 3, x: 560, hair: 'shawl', hat: '#B3222A', top: '#8A3E5C' },
      { row: 4, x: 250, hair: 'bun', top: '#2F5BB7', small: true }, { row: 4, x: -250, hair: 'cap', hat: '#3E8E6A', top: '#C0504D', small: true },
      { row: 4, x: 640, hair: 'long', top: '#E0A23B', small: true },
    ],
  },
  // a phone: the guide talks from the bubble at the bottom, so the rows hold only the places, staggered left and right
  portrait: {
    feature: { tea: { row: 0, x: -170 }, medals: { row: 2, x: 250 }, board: { row: 3, x: -250 }, office: { row: 4, x: 60 }, tickets: { row: 'cab', x: 560 } },
    guide: null,
    backs: [
      { row: 0, x: 200, hair: 'pony', top: '#D94C7A' }, { row: 1, x: -330, hair: 'short', top: '#3E8E6A', small: true },
      { row: 3, x: 330, hair: 'shawl', hat: '#B3222A', top: '#8A3E5C' }, { row: 4, x: -330, hair: 'topi', hairC: '#3A3A3A', top: '#6B7280', small: true },
    ],
  },
};

export const depth = (r: Seat['row']) => (r === 'cab' ? CAB : ROWS[r]);


/** The driver drawn a little larger than his depth, sitting up high in his cab, so his face reads from the back. */
export const DRIVER_SCALE = 1.5, DRIVER_Y = -230;
/** Where the driver is on screen (his origin, in viewBox units), for the camera walking up to him. */
export const driverAt = (cam: Camera) => P(cam, PLANS[cam.kind].feature.tickets.x, DRIVER_Y, CAB);
/**
 * The doorway's two edges, as [x, depth]: the middle door in the left wall between two posts, or, on a phone, where that
 * wall is out of frame, the front door beside the windshield.
 */
export const doorEdges = (side: boolean): [[number, number], [number, number]] => (side ? [[-B.wall, 0.448], [-B.wall, 0.332]] : [[-880, FRONT], [-590, FRONT]]);
/** Where the middle of the doorway is on screen (viewBox units), for the camera walking up to it. */
export const doorAt = (cam: Camera): [number, number] => {
  const [[x0, s0], [x1, s1]] = doorEdges(cam.kind === 'landscape'), a = P(cam, x0, 105, s0), b = P(cam, x1, 105, s1);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
};
/** Depth of each part of the scene, so the camera can move through it: rows, the cab, the shell, your legs. */
export const DEPTH = { rows: ROWS, cab: CAB, shell: 0.2, legs: 1.25, wall: B.wall } as const;
