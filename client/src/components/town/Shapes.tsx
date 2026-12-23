/** Small drawing helpers shared by the buildings: wall courses, ground shadows, a side wall in perspective, Nepal's flag. */

/** Courses of brick or plank: thin lines across a wall, with staggered joints when `joints` is set. */
export function Courses({ x, y, w, h, gap = 7, c = 'rgba(80, 30, 20, .2)', joints = 0 }: { x: number; y: number; w: number; h: number; gap?: number; c?: string; joints?: number }) {
  const rows = Math.floor(h / gap);
  return (
    <g stroke={c} strokeWidth="1">
      {Array.from({ length: rows }, (_, i) => <path key={i} d={`M${x} ${y + (i + 1) * gap}h${w}`} />)}
      {joints > 0 && Array.from({ length: rows }, (_, i) => Array.from({ length: Math.floor(w / joints) }, (_, k) => {
        const jx = x + k * joints + (i % 2 ? joints / 2 : 0);
        return jx < x + w ? <path key={`${i}-${k}`} d={`M${jx} ${y + i * gap}v${gap}`} /> : null;
      }))}
    </g>
  );
}

/** A soft shadow on the ground under a structure, cast away from the low sun. */
export const Shadow = ({ cx, cy, rx, ry = 7 }: { cx: number; cy: number; rx: number; ry?: number }) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="rgba(70, 35, 15, .22)" />
);

/**
 * A wall seen at an angle, going back from the front edge at x: `dx` sideways and `dy` up into the distance.
 * The front corner runs from top to bottom; the far corner is shifted by (dx, -dy).
 */
export const SideWall = ({ x, top, bottom, dx, dy, fill }: { x: number; top: number; bottom: number; dx: number; dy: number; fill: string }) => (
  <path d={`M${x} ${top}l${dx} ${-dy}V${bottom - dy}L${x} ${bottom}z`} fill={fill} />
);

/** Nepal's flag on a short pole: two stacked pennants, crimson with a blue border, the moon and the sun in white. */
export function Flag({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -2v34" stroke="#5A5A66" strokeWidth="2" /><circle cx="0" cy="-3" r="2" fill="#FFB534" />
      <path d="M1 0l16 10H7l11 12H1z" fill="#C8102E" stroke="#1E3F9B" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M4 7a2.4 2.4 0 0 0 5 0 2.4 1.6 0 0 1-5 0z" fill="#fff" /><circle cx="6" cy="16" r="1.8" fill="#fff" />
    </g>
  );
}
