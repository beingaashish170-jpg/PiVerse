import type { SVGProps } from 'react';
import { Fit, LEAF, LEAF_DK, LEAF_LT, LEAF_XLT, TRUNK } from './palette';

/** A leafy crown: overlapping clumps, darker underneath, lit gold on the sun side. */
export function Crown({ x, y, r }: { x: number; y: number; r: number }) {
  const clumps: [number, number, number, string][] = [
    [0, 0.1, 1, LEAF_DK], [-0.55, 0.35, 0.62, LEAF], [0.58, 0.38, 0.6, LEAF], [-0.25, -0.35, 0.6, LEAF], [0.3, -0.3, 0.55, LEAF_LT],
    [0, 0.5, 0.6, LEAF_DK], [-0.45, -0.1, 0.4, LEAF_LT], [0.1, -0.62, 0.36, LEAF_XLT],
  ];
  return (
    <g>
      {clumps.map(([dx, dy, k, c], i) => <circle key={i} cx={x + dx * r} cy={y + dy * r} r={k * r} fill={c} />)}
      <path d={`M${x - r * 0.7} ${y - r * 0.35}q${r * 0.5} ${-r * 0.6} ${r * 1.2} ${-r * 0.3}`} stroke="#FFD58A" strokeWidth={r * 0.1} strokeLinecap="round" fill="none" opacity=".35" />
      {[[-0.6, 0.6], [0.4, 0.75], [0.7, 0.1]].map(([dx, dy], i) => <circle key={i} cx={x + dx * r} cy={y + dy * r} r={r * 0.16} fill="rgba(30, 50, 25, .3)" />)}
    </g>
  );
}

/** A round tree on a straight trunk. */
export function Tree(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 120 180" {...Fit} {...p}>
      <ellipse cx="60" cy="177" rx="30" ry="4" fill="rgba(70,35,15,.22)" />
      <path d="M54 178l3-74h6l3 74z" fill={TRUNK} /><path d="M60 130l-14-16M61 118l12-14" stroke={TRUNK} strokeWidth="5" strokeLinecap="round" />
      <Crown x={60} y={70} r={48} />
    </svg>
  );
}

/** A rounded bush with a few marigolds in it, base at x, y. */
export function Bush({ x, y, w = 40, flowers = true }: { x: number; y: number; w?: number; flowers?: boolean }) {
  return (
    <g>
      <ellipse cx={x} cy={y - w * 0.26} rx={w / 2} ry={w * 0.3} fill={LEAF_DK} />
      <ellipse cx={x - w * 0.18} cy={y - w * 0.36} rx={w * 0.27} ry={w * 0.22} fill={LEAF} />
      <ellipse cx={x + w * 0.16} cy={y - w * 0.34} rx={w * 0.22} ry={w * 0.18} fill={LEAF_LT} />
      {flowers && <><circle cx={x - w * 0.18} cy={y - w * 0.3} r={w * 0.075} fill="#F59A1C" /><circle cx={x + w * 0.2} cy={y - w * 0.22} r={w * 0.075} fill="#FFCB2E" /><circle cx={x + w * 0.02} cy={y - w * 0.46} r={w * 0.06} fill="#F59A1C" /></>}
    </g>
  );
}
