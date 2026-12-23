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
      {/* contact shadows where the stand meets the ground */}
      <ellipse cx="125" cy="238" rx="96" ry="4" fill="rgba(70,35,15,.18)" />
      {[66, 186].map((x) => <ellipse key={x} cx={x} cy="238" rx="24" ry="3.5" fill="rgba(60,30,12,.35)" />)}
      {/* two steel posts running up behind the board, braced back to the ground, bolted to concrete footings */}
      {[60, 180].map((x) => (
        <g key={x}>
          <path d={`M${x + 4} 150l-22 84M${x + 8} 150l22 84`} stroke="#2F6662" strokeWidth="3.5" opacity=".75" />
          <rect x={x} y="24" width="12" height="206" fill="#3E7E7A" /><rect x={x} y="24" width="3" height="206" fill="#5E9E98" /><rect x={x + 9} y="24" width="3" height="206" fill="#2F6662" />
          <path d={`M${x - 14} 240v-8q0-3 3-3h32q3 0 3 3v8z`} fill="#B9A78C" /><path d={`M${x - 11} 229h30l3 3h-36z`} fill="#D3C4A8" />
          <rect x={x - 5} y="224" width="22" height="6" rx="1" fill="#2F4F4C" />
          {[x - 2, x + 14].map((b) => <circle key={b} cx={b} cy="227" r="1.6" fill="#A8B4B2" />)}
        </g>
      ))}
      <path d="M66 150l120 44M186 150L66 194" stroke="#356D69" strokeWidth="4.5" /><rect x="60" y="142" width="132" height="6" fill="#356D69" />
      <rect x="60" y="148" width="132" height="2" fill="rgba(0,0,0,.2)" />
      <rect x="10" y="14" width="236" height="114" rx="3" fill="rgba(40,20,10,.25)" />
      <rect x="4" y="8" width="236" height="114" rx="3" fill="#FDFBF5" stroke="#C9C3B5" strokeWidth="1.5" />
      <path d="M4 8h118v9H4z" fill={LALI} /><path d="M122 8h118v9H122z" fill={BLUE} />
      <path d="M4 113h118v9H4z" fill={BLUE} /><path d="M122 113h118v9H122z" fill={LALI} />
      <path d="M8 20h228" stroke="rgba(0,0,0,.05)" strokeWidth="5" />
      {[60, 180].map((x) => <g key={x}>{[11, 114].map((y) => <g key={y}><rect x={x - 3} y={y} width="18" height="7" rx="1" fill="#2F4F4C" /><circle cx={x + 1} cy={y + 3.5} r="1.4" fill="#A8B4B2" /><circle cx={x + 11} cy={y + 3.5} r="1.4" fill="#A8B4B2" /></g>)}</g>)}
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
