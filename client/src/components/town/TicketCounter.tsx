import { BLUE, Fit, LALI, PLASTER, ROOF, ROOF_DK, ROOF_LT, WOOD, WOOD_DK } from './palette';
import { Folk } from './Characters';
import { Pi } from './Pi';
import { Courses, Shadow, SideWall } from './Shapes';

/**
 * Ticket counter (टिकट काउन्टर): a timber booth like a bus park's ticket window, its painted sign across the top
 * in two panels with the π mark between, its left wall going back in shadow, a plank roof behind the sign, and a
 * plastered side room with a door on the right. Shelves of coloured tickets behind two windows; two people queue.
 */
export default function TicketCounter() {
  const B = { l: 44, r: 254, top: 98, bot: 226 }; // the booth's front
  const shelf = (x: number, cols: string[]) => (
    <g>
      <rect x={x} y="118" width="88" height="62" fill="#2E2420" /><rect x={x} y="118" width="88" height="5" fill="rgba(0,0,0,.4)" />
      {[0, 1, 2].map((r) => [0, 1, 2, 3].map((k) => <rect key={`${r}${k}`} x={x + 6 + k * 20.5} y={125 + r * 18} width="15" height="13" fill={cols[(r + k) % 4]} />))}
      <path d={`M${x + 44} 118v62`} stroke={WOOD} strokeWidth="3" /><rect x={x - 3} y="115" width="94" height="68" fill="none" stroke={WOOD} strokeWidth="4" />
    </g>
  );
  return (
    <svg viewBox="0 0 352 240" {...Fit}>
      <Shadow cx={180} cy={229} rx={170} ry={7} />
      {/* side room on the right: plaster, its own roof, a wooden door and a small window */}
      <rect x={B.r} y="114" width="88" height="112" fill={PLASTER} /><Courses x={B.r} y={114} w={88} h={112} gap={10} c="rgba(120,80,40,.13)" joints={26} />
      <path d={`M${B.r - 6} 96l100 22v12L${B.r - 6} 108z`} fill={ROOF} /><path d={`M${B.r - 6} 96l100 22 4-8L${B.r} 88z`} fill={ROOF_LT} />
      <rect x={B.r + 44} y="150" width="30" height="76" fill="#5C3A2A" stroke={WOOD_DK} strokeWidth="3" /><circle cx={B.r + 68} cy="190" r="2" fill="#E6C27A" />
      <rect x={B.r + 12} y="140" width="22" height="24" fill="#3A2A22" stroke={WOOD} strokeWidth="3" /><path d={`M${B.r + 23} 140v24`} stroke={WOOD} strokeWidth="2" />
      {/* the booth: left wall going back, the roof behind the sign, the front */}
      <SideWall x={B.l} top={B.top} bottom={B.bot} dx={-28} dy={20} fill="#B08A5E" />
      <Courses x={B.l - 28} y={B.top - 14} w={28} h={B.bot - B.top} gap={12} c="rgba(60,30,10,.2)" />
      <path d={`M${B.l - 30} 92L${B.r + 10} 92L${B.r - 14} 62L${B.l - 50} 70z`} fill={ROOF} />
      <g stroke={ROOF_DK} strokeWidth="1.6" opacity=".5">{Array.from({ length: 12 }, (_, i) => { const t = i / 11; return <path key={i} d={`M${B.l - 30 + t * (B.r - B.l + 40)} 92L${B.l - 50 + t * (B.r - B.l + 36)} ${70 - t * 8}`} />; })}</g>
      <rect x={B.l} y={B.top} width={B.r - B.l} height={B.bot - B.top} fill="#D9B98C" /><Courses x={B.l} y={B.top} w={B.r - B.l} h={B.bot - B.top} gap={12} c="rgba(120,80,40,.15)" />
      {shelf(B.l + 16, ['#F2C14E', '#E53A6B', '#9BD36A', '#5AA7E0'])}{shelf(B.l + 112, ['#5AA7E0', '#F08A2B', '#E53A6B', '#F2C14E'])}
      <rect x={B.l + 6} y="182" width={B.r - B.l - 12} height="10" fill={WOOD_DK} /><rect x={B.l + 6} y="182" width={B.r - B.l - 12} height="3" fill="#8A6A55" />
      <g transform="rotate(-10 104 180)"><rect x="92" y="168" width="30" height="15" rx="1.5" fill="#FBF7EE" /><rect x="92" y="168" width="7" height="15" fill={LALI} /><path d="M103 173h14M103 177h10" stroke="#C9BFA8" strokeWidth="1.5" /></g>
      <rect x={B.l} y="192" width={B.r - B.l} height="34" fill="#C79F6E" /><Courses x={B.l} y={192} w={B.r - B.l} h={34} gap={9} c="rgba(90,50,20,.2)" />
      <path d={`M${B.l + 70} 200h60M${B.l + 70} 206h42`} stroke={LALI} strokeWidth="3" opacity=".6" />
      <rect x={B.l} y={B.top} width="8" height={B.bot - B.top} fill={WOOD} /><rect x={B.r - 8} y={B.top} width="8" height={B.bot - B.top} fill={WOOD} />
      {/* the sign: two panels framed in blue, the π mark between them, on short posts */}
      {[B.l + 8, (B.l + B.r) / 2 - 3, B.r - 14].map((x) => <rect key={x} x={x} y="80" width="6" height="20" fill={WOOD} />)}
      <rect x={B.l - 22} y="20" width={B.r - B.l + 40} height="64" rx="3" fill="rgba(40,20,10,.22)" transform="translate(4 4)" />
      <rect x={B.l - 22} y="20" width={B.r - B.l + 40} height="64" rx="3" fill="#EAF3FB" stroke={BLUE} strokeWidth="5" />
      <path d={`M${(B.l + B.r) / 2 - 2} 20v64`} stroke={BLUE} strokeWidth="4" />
      <text x={B.l + 42} y="54" textAnchor="middle" className="sc-t sc-big" fill={LALI}>टिकट</text>
      <text x={B.r - 34} y="54" textAnchor="middle" className="sc-t sc-big" fill={LALI}>काउन्टर</text>
      {[[B.l - 6, 80], [(B.l + B.r) / 2 + 20, 80]].map(([x, w], i) => <g key={i}><rect x={x} y="63" width={w} height="4" rx="2" fill={BLUE} opacity=".8" /><rect x={x} y="71" width={w - 20} height="4" rx="2" fill={LALI} opacity=".75" /></g>)}
      <Pi x={(B.l + B.r) / 2 + 1} y={52} r={19} />
      <Folk x={B.r - 46} y={238} c="#3E8E6A" skin="#B9784C" top="#2B2B33" />
      <Folk x={B.r - 12} y={238} c="#C0504D" skin="#D09A6C" />
    </svg>
  );
}
