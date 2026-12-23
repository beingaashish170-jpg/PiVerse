/*
 * Paper motion for the pamphlet deck. Each stop is a tri-fold pamphlet the size of the screen. A move folds the
 * open sheet in three along its creases (one side panel over the middle, then the other over both), and the next
 * sheet arrives folded the same way and opens: the top panel first, then the one under it.
 *
 * A page of HTML can't bend, so a turn works on paper copies (Deck builds a "rig": the sheet cloned three times,
 * each clipped to one third). The real sheets stay untouched underneath and take over again when the rig is gone.
 * `dir` is +1 forward (the right panel folds in first) and -1 back (the left one does).
 */

/** Folding the old sheet, then opening the new one. */
export const FOLD_MS = 560;
export const UNFOLD_MS = 640;
/** Smooth start and finish, like a hand creasing paper; symmetric, so it plays the same backwards. */
export const FOLD_EASE = 'cubic-bezier(.65, 0, .35, 1)';

export type Panel = 'l' | 'r';
/** Which side folds first (lies under the other) and which folds second (ends on top, the pamphlet's cover). */
export const order = (dir: number): [first: Panel, second: Panel] => (dir >= 0 ? ['r', 'l'] : ['l', 'r']);

/**
 * When each side panel turns, as parts of the whole fold: the first starts at once, the second starts before the
 * first has landed, so the two creases read as one motion.
 */
export const TIMING: Record<'first' | 'second', { delay: number; span: number }> = {
  first: { delay: 0, span: 0.62 },
  second: { delay: 0.3, span: 0.7 },
};

/**
 * A side panel turning over its crease, from open (0°) to face down on the middle panel (±180°).
 * The left panel turns on its right edge and the right panel on its left edge, both toward the viewer.
 */
export const crease = (p: Panel): Keyframe[] => {
  const s = p === 'r' ? -1 : 1;
  return [
    { offset: 0, transform: 'rotateY(0deg)' },
    { offset: 0.5, transform: `rotateY(${90 * s}deg)` },
    { offset: 1, transform: `rotateY(${180 * s}deg)` },
  ];
};

/** The paper's back shows once the panel passes upright (90°, halfway through the turn). */
export const backside: Keyframe[] = [
  { offset: 0, opacity: 0 }, { offset: 0.499, opacity: 0 }, { offset: 0.5, opacity: 1 }, { offset: 1, opacity: 1 },
];

/** Light falls off as the face turns away, and lifts again as the back comes down flat. */
export const shade: Keyframe[] = [
  { offset: 0, opacity: 0 }, { offset: 0.499, opacity: 0.34 }, { offset: 0.5, opacity: 0.22 }, { offset: 1, opacity: 0 },
];

/** The folded pamphlet settles a little smaller as it closes, and the next one grows back to the full page. */
export const PACKED = 'scale(0.95)';
export const packOut = (from: string): Keyframe[] => [
  { offset: 0, transform: from },
  { offset: 0.7, transform: 'scale(0.985)' },
  { offset: 1, transform: PACKED },
];
export const packIn: Keyframe[] = [
  { offset: 0, transform: PACKED },
  { offset: 0.35, transform: 'scale(0.97)' },
  { offset: 1, transform: 'none' },
];

/** The middle third's shadow on the scene behind, which deepens as the side panels come off the page. */
export const drop: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/** Where a sheet rests. */
export const FLAT = 'translate3d(0px, 0px, 0px) rotateZ(0deg) rotateY(0deg) rotateX(0deg)';

/** Dropped without enough of a drag: back to rest with one small rock the other way. */
export const SETTLE_MS = 460;
export const settle = (from: string, dx: number): Keyframe[] => {
  const s = Math.sign(dx) || 1;
  return [
    { offset: 0, transform: from },
    { offset: 0.6, transform: `translate3d(${-0.4 * s}vw, 0px, 0px) rotateZ(${-0.6 * s}deg) rotateY(${-1.4 * s}deg) rotateX(0deg)` },
    { offset: 1, transform: FLAT },
  ];
};

/**
 * Held under the finger: the sheet follows 1:1, tilting as if pinched near its top edge, and lifting toward you
 * the further it goes. `w` is the deck width; `edge` adds resistance at the first and last stop.
 */
export const held = (dx: number, w: number, edge: boolean) => {
  const x = edge ? dx * 0.3 : dx;
  const k = Math.max(-1, Math.min(1, x / w));
  return `translate3d(${x.toFixed(1)}px, ${(-Math.abs(k) * 3).toFixed(2)}vh, ${(Math.abs(k) * 90).toFixed(1)}px) rotateZ(${(k * 9).toFixed(2)}deg) rotateY(${(-k * 16).toFixed(2)}deg) rotateX(${(Math.abs(k) * 4).toFixed(2)}deg)`;
};
