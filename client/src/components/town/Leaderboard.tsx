import { BLUE, Fit, GLOW, LALI, NIGHT } from './palette';
import { Pi } from './Pi';

/**
 * The holding board (अंक बोर्ड): a white billboard framed red and blue, with the top three as coloured
 * dots and bars, raised high on a teal stand of two posts with cross braces and stone feet. Kept flat, like a sign.
 */
export default function Leaderboard() {
  const rows: [string, number][] = [[GLOW, 132], ['#C9CBD8', 104], ['#D69A6A', 82]];
  return (
    <svg viewBox="0 -4 250 244" {...Fit}>
      <ellipse cx="125" cy="236" rx="90" ry="5" fill="rgba(70,35,15,.2)" />
      {[60, 180].map((x) => (
        <g key={x}>
          <rect x={x} y="118" width="11" height="114" fill="#3E7E7A" /><rect x={x + 7} y="118" width="4" height="114" fill="#2F6662" />
          <path d={`M${x - 8} 240v-10q0-4 4-4h19q4 0 4 4v10z`} fill="#B9A78C" /><path d={`M${x - 8} 232h27`} stroke="#9E8A6B" strokeWidth="1.5" />
        </g>
      ))}
      <path d="M66 148l120 44M186 148L66 192" stroke="#356D69" strokeWidth="4.5" /><rect x="60" y="140" width="131" height="6" fill="#356D69" />
      <rect x="10" y="14" width="236" height="114" rx="3" fill="rgba(40,20,10,.25)" />
      <rect x="4" y="8" width="236" height="114" rx="3" fill="#FDFBF5" stroke="#C9C3B5" strokeWidth="1.5" />
      <path d="M4 8h118v9H4z" fill={LALI} /><path d="M122 8h118v9H122z" fill={BLUE} />
      <path d="M4 113h118v9H4z" fill={BLUE} /><path d="M122 113h118v9H122z" fill={LALI} />
      <path d="M8 20h228" stroke="rgba(0,0,0,.05)" strokeWidth="5" />
      <Pi x={38} y={48} r={21} />
      <text x="146" y="56" textAnchor="middle" className="sc-t sc-big" fill={BLUE}>अंक बोर्ड</text>
      {rows.map(([c, w], i) => (
        <g key={i} transform={`translate(0 ${76 + i * 13})`}>
          <circle cx="70" cy="0" r="5" fill={c} />
          <rect x="82" y="-3.5" width={w} height="7" rx="3.5" fill={NIGHT} opacity={0.82 - i * 0.16} />
          <rect x="198" y="-3.5" width="26" height="7" rx="2" fill="#E3E8F6" />
        </g>
      ))}
    </svg>
  );
}
