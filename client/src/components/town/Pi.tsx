import { GLOW, NIGHT } from './palette';

/** The PIVERSE mark on a round plaque with a rim, centred at x, y: every building in the town carries one. */
export function Pi({ x, y, r = 12 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + r / 7} cy={r / 10} fill="rgba(40, 20, 10, .25)" />
      <circle r={r} fill="#FDFBF5" stroke={NIGHT} strokeWidth={r / 7} />
      <g transform={`scale(${(r * 1.4) / 120}) translate(-60 -52)`}>
        <path d="M14 46 44 9l14 18 10-12 38 31z" fill={GLOW} />
        <path d="M6 52h108a54 54 0 0 1-108 0z" fill={NIGHT} />
        <rect x="38" y="52" width="14" height="36" rx="7" fill="#fff" />
        <path d="M68 52h14v22a8 8 0 0 0 8 8h2v8h-6a18 18 0 0 1-18-18z" fill="#fff" />
      </g>
    </g>
  );
}
