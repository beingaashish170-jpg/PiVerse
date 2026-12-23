import { BLUE, Fit, LALI, PLASTER, ROOF, ROOF_DK, ROOF_LT, SKYBLUE, WOOD, WOOD_DK, WOOD_LT } from './palette';
import { Folk } from './Characters';
import { Pi } from './Pi';
import { Courses, Shadow, SideWall } from './Shapes';
import { KettleBucket } from './StreetElements';

/**
 * Chiya pasal (चिया पसल): a timber tea stall under a broad plank roof whose top you can see, a plastered side room
 * on its left with a carved window and a hand pump, the right wall going back in shadow. Teal inside, with snack
 * packets on strings, water jars and a cupboard; regulars on the bench; the bucket and kettle steaming outside.
 */
export default function ChiyaPasal() {
  const packets = ['#E53A6B', '#F2C14E', '#F08A2B', '#9BD36A', '#E53A6B', '#F2C14E', '#5AA7E0', '#F08A2B', '#E53A6B', '#9BD36A', '#F2C14E', '#E53A6B'];
  const S = { l: 96, r: 286, top: 92, bot: 226 }; // the stall's front
  return (
    <svg viewBox="0 0 352 240" {...Fit}>
      <Shadow cx={180} cy={228} rx={170} ry={7} />
      {/* side room on the left: plaster wall, its own low plank roof, a window with bars, a hand pump */}
      <rect x="8" y="110" width={S.l - 8} height="116" fill={PLASTER} /><Courses x={8} y={110} w={S.l - 8} h={116} gap={10} c="rgba(120,80,40,.13)" joints={26} />
      <path d="M0 116l100-22v12L0 128z" fill={ROOF} /><path d="M0 116l100-22-6-8L-2 108z" fill={ROOF_LT} />
      <rect x="28" y="136" width="34" height="38" fill="#3A2A22" stroke={WOOD} strokeWidth="4" /><path d="M39 136v38M51 136v38M28 155h34" stroke={WOOD} strokeWidth="2" />
      <path d="M22 132h46l-4-6H26z" fill={WOOD_DK} />
      <g><rect x="70" y="182" width="6" height="44" fill="#4C6C8C" /><path d="M64 184h20" stroke="#4C6C8C" strokeWidth="5" strokeLinecap="round" /><path d="M76 194h8v6" stroke="#4C6C8C" strokeWidth="4" fill="none" /><rect x="66" y="218" width="16" height="8" fill="#5C5C68" /></g>
      {/* the stall: right wall going back, then the front frame */}
      <SideWall x={S.r} top={S.top} bottom={S.bot} dx={30} dy={20} fill="#B08A5E" />
      <Courses x={S.r} y={S.top - 14} w={30} h={S.bot - S.top} gap={12} c="rgba(60,30,10,.2)" />
      <rect x={S.l} y={S.top} width={S.r - S.l} height={S.bot - S.top} fill="#D9B98C" />
      <rect x={S.l + 12} y="128" width={S.r - S.l - 24} height="72" fill="#5FB3A0" /><rect x={S.l + 12} y="128" width={S.r - S.l - 24} height="8" fill="rgba(0,0,0,.18)" />
      {/* the roof from above: planks running down to the eave, fascia board, a side gutter */}
      <path d={`M${S.l - 22} 98L${S.r + 22} 98L${S.r + 52} 70L${S.l + 16} 52z`} fill={ROOF} />
      <g stroke={ROOF_DK} strokeWidth="1.6" opacity=".55">{Array.from({ length: 14 }, (_, i) => { const t = i / 13; return <path key={i} d={`M${S.l - 22 + t * (S.r - S.l + 44)} 98L${S.l + 16 + t * (S.r - S.l + 36)} ${52 + t * 18}`} />; })}</g>
      <path d={`M${S.l + 16} 52L${S.r + 52} 70`} stroke={ROOF_LT} strokeWidth="4" />
      <path d={`M${S.l - 22} 98h${S.r - S.l + 44}v8H${S.l - 22}z`} fill={WOOD_DK} /><path d={`M${S.r + 22} 98l30-28v7l-30 29z`} fill="#3A271E" />
      {/* sign, with the π mark at each end */}
      <rect x={S.l + 26} y="106" width={S.r - S.l - 52} height="26" rx="2" fill={LALI} /><rect x={S.l + 26} y="128" width={S.r - S.l - 52} height="4" fill="#A9232A" />
      <text x={(S.l + S.r) / 2} y="125" textAnchor="middle" className="sc-t sc-md" fill="#fff">चिया पसल</text>
      <Pi x={S.l + 14} y={118} r={13} /><Pi x={S.r - 14} y={118} r={13} />
      {/* inside: packets on a string, water jars, a cupboard */}
      <path d={`M${S.l + 14} 140q${(S.r - S.l) / 2 - 14} 8 ${S.r - S.l - 28} 0`} stroke="#6B4A33" strokeWidth="1.2" fill="none" />
      {packets.map((c, i) => <g key={i}><rect x={S.l + 18 + i * 13.5} y="140" width="10" height={13 + (i % 3) * 5} rx="1.5" fill={c} /><rect x={S.l + 18 + i * 13.5} y="140" width="10" height="3" fill="rgba(255,255,255,.4)" /></g>)}
      {[[S.l + 24, 168], [S.l + 50, 172]].map(([x, y], i) => (
        <g key={i}><rect x={x} y={y} width="21" height={200 - y} rx="6" fill={SKYBLUE} /><rect x={x + 3} y={y + 4} width="4" height={190 - y} rx="2" fill="#9ACDF0" /><rect x={x + 6} y={y - 6} width="9" height="7" fill={BLUE} /></g>
      ))}
      <rect x={S.l + 100} y="166" width="82" height="34" fill="#8A5A3C" /><path d={`M${S.l + 141} 166v34`} stroke={WOOD_DK} strokeWidth="2" /><path d={`M${S.l + 100} 166h82`} stroke={WOOD_LT} strokeWidth="2" />
      {/* counter and posts */}
      <rect x={S.l} y="200" width={S.r - S.l} height="26" fill="#C79F6E" /><path d={`M${S.l} 200h${S.r - S.l}`} stroke={WOOD_DK} strokeWidth="3" />
      <Courses x={S.l} y={200} w={S.r - S.l} h={26} gap={9} c="rgba(90,50,20,.2)" />
      <rect x={S.l} y={S.top + 10} width="9" height={S.bot - S.top - 10} fill={WOOD} /><rect x={S.r - 9} y={S.top + 10} width="9" height={S.bot - S.top - 10} fill={WOOD} />
      <rect x={S.l + 9} y={S.top + 10} width="3" height={S.bot - S.top - 10} fill={WOOD_DK} />
      {/* the bench in front, with regulars */}
      <rect x={S.l + 6} y="214" width="166" height="7" rx="1" fill="#B88550" /><rect x={S.l + 6} y="214" width="166" height="2.5" fill={WOOD_LT} />
      <rect x={S.l + 14} y="221" width="6" height="15" fill="#8A4A2E" /><rect x={S.l + 158} y="221" width="6" height="15" fill="#8A4A2E" />
      <Folk x={S.l + 32} y={214} c={BLUE} top="#2B2B33" sit cup />
      <Folk x={S.l + 80} y={214} c="#E0A23B" skin="#B9784C" top="#7A2B2B" sit cup />
      <Folk x={S.l + 138} y={238} c="#7A4A8E" skin="#D09A6C" flip />
      <KettleBucket x={S.r + 36} y={236} />
    </svg>
  );
}
