import { BLUE, Fit, LALI, PLASTER, ROOF, ROOF_DK, ROOF_LT, SKYBLUE, WOOD, WOOD_DK, WOOD_LT } from './palette';
import { Folk } from './Characters';
import TownDefs from './Defs';
import { Pi } from './Pi';
import { Cast, Courses, Grain, Recess, Shadow } from './Shapes';
import { KettleBucket } from './StreetElements';

/**
 * Chiya pasal (चिया पसल): a timber tea stall seen from a little above and to the left. A thick plank roof slopes down
 * to a fascia with rafter ends showing, and its right edge runs back along the stall's right wall, which goes into
 * shade. The front is a deep opening: teal walls inside, shelves of glasses and jars, snack packets on a string, a
 * cupboard and water jars, all darker toward the floor. A counter with a worn top, regulars on the bench, a plastered
 * side room with a barred window and a hand pump, and the bucket and kettle steaming outside.
 */
export default function ChiyaPasal() {
  const packets = ['#E53A6B', '#F2C14E', '#F08A2B', '#9BD36A', '#E53A6B', '#F2C14E', '#5AA7E0', '#F08A2B', '#E53A6B', '#9BD36A', '#F2C14E', '#E53A6B'];
  const S = { l: 96, r: 282, top: 96, bot: 226 }; // the stall's front
  const D = { dx: 38, dy: 22 }; // how far the stall goes back
  const R = { y: 102, t: 9, rise: 28, over: 22 }; // roof: eave height, thickness, rise to the back, overhang
  const inside = { l: S.l + 12, r: S.r - 12, top: S.top + 32, bot: 200 };
  return (
    <svg viewBox="0 0 360 244" {...Fit}>
      <TownDefs />
      <Shadow cx={190} cy={230} rx={178} ry={8} />
      <path d={`M${S.r} ${S.bot}l${D.dx} ${-D.dy}h26l-30 ${D.dy + 6}z`} fill="rgba(70,35,15,.2)" />

      {/* side room on the left: plaster over a stone plinth, its own thick plank roof, a barred window in a deep frame */}
      <rect x="10" y="112" width={S.l - 10} height={S.bot - 112} fill={PLASTER} />
      <rect x="10" y="112" width={S.l - 10} height={S.bot - 112} fill="url(#tw-sunwash)" />
      <Courses x={10} y={112} w={S.l - 10} h={S.bot - 112} gap={10} c="rgba(120,80,40,.12)" joints={26} />
      <rect x="10" y="208" width={S.l - 10} height="18" fill="#BBA787" /><path d="M10 208h86M38 208v18M70 208v18" stroke="#9E8A6B" strokeWidth="1.3" />
      <path d="M2 116l102-24v10L2 126z" fill={ROOF} /><path d="M2 116l102-24-4-9L-1 106z" fill={ROOF_LT} />
      <path d="M2 126l102-24v4L2 130z" fill={ROOF_DK} />
      <Cast x={10} y={126} w={S.l - 10} h={12} />
      <rect x="26" y="140" width="38" height="42" fill={WOOD_DK} /><rect x="30" y="144" width="30" height="34" fill="#2A1C16" />
      <Recess x={30} y={144} w={30} h={34} d={4} />
      <path d="M40 144v34M50 144v34" stroke={WOOD} strokeWidth="2.4" /><path d="M30 161h30" stroke={WOOD} strokeWidth="2" />
      <path d="M22 136h46l-4-6H26z" fill={WOOD_DK} /><rect x="24" y="182" width="42" height="4" fill="#E6DCCB" />
      <g>
        <rect x="72" y="184" width="6" height="42" fill="#4C6C8C" /><rect x="72" y="184" width="2" height="42" fill="#6F8FAF" />
        <path d="M66 186h20" stroke="#4C6C8C" strokeWidth="5" strokeLinecap="round" /><path d="M78 196h8v7" stroke="#4C6C8C" strokeWidth="4" fill="none" />
        <rect x="68" y="218" width="16" height="8" fill="#5C5C68" />
      </g>

      {/* the stall's right wall going back into shade, planked, with its far post */}
      <path d={`M${S.r} ${S.top}l${D.dx} ${-D.dy}V${S.bot - D.dy}L${S.r} ${S.bot}z`} fill="#B08A5E" />
      <path d={`M${S.r} ${S.top}l${D.dx} ${-D.dy}V${S.bot - D.dy}L${S.r} ${S.bot}z`} fill="url(#tw-side-r)" />
      <g stroke="rgba(60,30,10,.22)" strokeWidth="1">{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${S.r} ${S.top + 12 + i * 12}l${D.dx} ${-D.dy}`} />)}</g>
      <path d={`M${S.r + D.dx - 6} ${S.top - D.dy}h6V${S.bot - D.dy}h-6z`} fill={WOOD_DK} />

      {/* the front frame and the deep opening: inner side walls, floor, back wall in teal, all shaded toward the floor */}
      <rect x={S.l} y={S.top} width={S.r - S.l} height={S.bot - S.top} fill="#D9B98C" />
      <Grain x={S.l} y={S.top} w={S.r - S.l} h={S.bot - S.top} n={9} />
      <rect x={inside.l} y={inside.top} width={inside.r - inside.l} height={inside.bot - inside.top} fill="#4E9C8A" />
      <rect x={inside.l + 10} y={inside.top + 8} width={inside.r - inside.l - 20} height={inside.bot - inside.top - 8} fill="#5FB3A0" />
      <path d={`M${inside.l} ${inside.top}l10 8v${inside.bot - inside.top - 8}l-10 0z`} fill="#3F8676" />
      <path d={`M${inside.r} ${inside.top}l-10 8v${inside.bot - inside.top - 8}h10z`} fill="#468F7F" />
      <path d={`M${inside.l} ${inside.top}h${inside.r - inside.l}l-10 8H${inside.l + 10}z`} fill="#2F6F62" />
      {/* shelves on the back wall: glasses and jars */}
      {[150, 172].map((y, r) => (
        <g key={y}>
          <rect x={inside.l + 104} y={y} width={inside.r - inside.l - 114} height="3.5" fill={WOOD} /><rect x={inside.l + 104} y={y + 3.5} width={inside.r - inside.l - 114} height="2" fill="rgba(0,0,0,.2)" />
          {Array.from({ length: 5 }, (_, k) => r
            ? <rect key={k} x={inside.l + 108 + k * 9} y={y - 8} width="6" height="8" rx="1" fill="#F2E7D5" opacity=".9" />
            : <g key={k}><rect x={inside.l + 108 + k * 9} y={y - 11} width="7" height="11" rx="2" fill={['#E8B04A', '#C2E0D6', '#E07A4A'][k % 3]} /><rect x={inside.l + 108 + k * 9} y={y - 12} width="7" height="2.5" fill="#8A5A3C" /></g>)}
        </g>
      ))}
      {/* packets on a string, water jars, a cupboard */}
      <path d={`M${inside.l + 4} 136q${(inside.r - inside.l) / 2 - 4} 9 ${inside.r - inside.l - 8} 0`} stroke="#6B4A33" strokeWidth="1.2" fill="none" />
      {packets.map((c, i) => <g key={i}><path d={`M${inside.l + 8 + i * 13} ${137 + Math.sin((i / 11) * Math.PI) * 5}h10l-1 ${13 + (i % 3) * 5}h-8z`} fill={c} /><rect x={inside.l + 8 + i * 13} y={137 + Math.sin((i / 11) * Math.PI) * 5} width="10" height="3" fill="rgba(255,255,255,.45)" /></g>)}
      {[[inside.l + 12, 166], [inside.l + 38, 170]].map(([x, y], i) => (
        <g key={i}><rect x={x} y={y} width="21" height={inside.bot - y} rx="6" fill={SKYBLUE} /><rect x={x + 3} y={y + 4} width="4" height={inside.bot - y - 8} rx="2" fill="#9ACDF0" /><rect x={x + 6} y={y - 6} width="9" height="7" fill={BLUE} /></g>
      ))}
      <rect x={inside.l + 66} y="160" width="34" height="40" fill="#8A5A3C" /><path d={`M${inside.l + 83} 160v40`} stroke={WOOD_DK} strokeWidth="1.6" /><path d={`M${inside.l + 66} 160h34`} stroke={WOOD_LT} strokeWidth="2" />
      <circle cx={inside.l + 80} cy="180" r="1.6" fill="#E6C27A" /><circle cx={inside.l + 86} cy="180" r="1.6" fill="#E6C27A" />
      <rect x={inside.l} y={inside.top} width={inside.r - inside.l} height={inside.bot - inside.top} fill="url(#tw-inside)" />

      {/* the counter: a worn top you can see, a planked front */}
      <path d={`M${S.l} ${inside.bot}h${S.r - S.l}l-6 -6H${S.l + 6}z`} fill="#E2C49A" />
      <rect x={S.l} y={inside.bot} width={S.r - S.l} height={S.bot - inside.bot} fill="#C79F6E" />
      <Courses x={S.l} y={inside.bot} w={S.r - S.l} h={S.bot - inside.bot} gap={8} c="rgba(90,50,20,.24)" joints={46} />
      <path d={`M${S.l} ${inside.bot}h${S.r - S.l}`} stroke={WOOD_DK} strokeWidth="2.5" />
      {[S.l + 120, S.l + 134].map((x) => <g key={x}><path d={`M${x} 189h7l-1 6h-5z`} fill="#F2E7D5" /><path d={`M${x + 0.6} 191h5.8`} stroke="#C98A4B" strokeWidth="1.8" /></g>)}

      {/* posts, grained, and the shadow the roof throws on the front */}
      {[S.l, S.r - 10].map((x) => <g key={x}><rect x={x} y={S.top} width="10" height={S.bot - S.top} fill={WOOD} /><rect x={x} y={S.top} width="3" height={S.bot - S.top} fill={WOOD_LT} opacity=".5" /><Grain x={x} y={S.top} w={10} h={S.bot - S.top} vertical n={2} /></g>)}
      <Cast x={S.l} y={R.y + R.t} w={S.r - S.l} h={22} />

      {/* the roof: top planks rising to the back, a thick fascia with rafter ends, its right edge running back */}
      <path d={`M${S.l - R.over} ${R.y}H${S.r + R.over}l${D.dx} ${-D.dy - R.rise}H${S.l - R.over + D.dx}z`} fill={ROOF} />
      <g stroke={ROOF_DK} strokeWidth="1.5" opacity=".5">{Array.from({ length: 15 }, (_, i) => { const x = S.l - R.over + (i / 14) * (S.r - S.l + 2 * R.over); return <path key={i} d={`M${x} ${R.y}l${D.dx} ${-D.dy - R.rise}`} />; })}</g>
      <g fill={ROOF_LT} opacity=".35">{[[0.2, 0.3], [0.55, 0.6], [0.8, 0.25]].map(([u, v], i) => <path key={i} d={`M${S.l - R.over + u * (S.r - S.l + 2 * R.over) + v * D.dx} ${R.y - v * (D.dy + R.rise)}h22l4 -5h-22z`} />)}</g>
      <path d={`M${S.l - R.over + D.dx} ${R.y - D.dy - R.rise}H${S.r + R.over + D.dx}`} stroke={ROOF_LT} strokeWidth="3" />
      <path d={`M${S.r + R.over} ${R.y}l${D.dx} ${-D.dy - R.rise}v${R.t}l${-D.dx} ${D.dy + R.rise}z`} fill="#3A271E" />
      <rect x={S.l - R.over} y={R.y} width={S.r - S.l + 2 * R.over} height={R.t} fill={WOOD_DK} />
      <rect x={S.l - R.over} y={R.y} width={S.r - S.l + 2 * R.over} height="2" fill="#7A5A44" />
      <g fill="#3A271E">{Array.from({ length: 12 }, (_, i) => <rect key={i} x={S.l - R.over + 6 + i * ((S.r - S.l + 2 * R.over - 12) / 11) - 2.5} y={R.y + R.t} width="5" height="4" />)}</g>

      {/* the sign, mounted on the fascia, with the π mark at each end */}
      <rect x={S.l + 28} y={R.y + R.t + 2} width={S.r - S.l - 56} height="25" rx="2" fill={LALI} />
      <rect x={S.l + 28} y={R.y + R.t + 23} width={S.r - S.l - 56} height="4" fill="#A9232A" />
      <rect x={S.l + 31} y={R.y + R.t + 4} width={S.r - S.l - 62} height="2" fill="rgba(255,255,255,.25)" />
      <text x={(S.l + S.r) / 2} y={R.y + R.t + 20} textAnchor="middle" className="sc-t sc-md" fill="#fff">चिया पसल</text>
      <Pi x={S.l + 15} y={R.y + R.t + 14} r={12} /><Pi x={S.r - 15} y={R.y + R.t + 14} r={12} />

      {/* the bench in front, its seat seen from above, and the regulars */}
      <path d={`M${S.l + 4} 216h170l4 -4H${S.l + 8}z`} fill="#D9A56A" />
      <rect x={S.l + 4} y="216" width="170" height="6" fill="#B88550" />
      <rect x={S.l + 12} y="222" width="6" height="15" fill="#8A4A2E" /><rect x={S.l + 160} y="222" width="6" height="15" fill="#8A4A2E" />
      <ellipse cx={S.l + 90} cy="238" rx="90" ry="3" fill="rgba(70,35,15,.2)" />
      <Folk x={S.l + 32} y={214} c={BLUE} top="#2B2B33" sit cup />
      <Folk x={S.l + 80} y={214} c="#E0A23B" skin="#B9784C" top="#7A2B2B" sit cup />
      <Folk x={S.l + 140} y={240} c="#7A4A8E" skin="#D09A6C" flip />
      <KettleBucket x={S.r + 44} y={240} />
    </svg>
  );
}
