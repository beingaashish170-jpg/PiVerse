import { BLUE, Fit, LALI, PLASTER, ROOF, ROOF_DK, ROOF_LT, WOOD, WOOD_DK, WOOD_LT } from './palette';
import { Folk } from './Characters';
import TownDefs from './Defs';
import { Pi } from './Pi';
import { Cast, Courses, Grain, Recess, Shadow } from './Shapes';

/**
 * Ticket counter (टिकट काउन्टर): a timber booth like a bus park's ticket window, on the right of the square, so its
 * left wall shows as it goes back. A plank roof with a thick eave; on it, a painted signboard with real thickness,
 * held up by posts and braces, in two panels with the π mark between. Two ticket windows set deep in heavy frames,
 * shelves of coloured tickets inside, a counter with a top you can see, and a plastered side room with a door.
 */
export default function TicketCounter() {
  const B = { l: 52, r: 256, top: 104, bot: 226 }; // the booth's front
  const D = { dx: -34, dy: 20 };
  const E = { y: 100, t: 8 };
  const win = (x: number, cols: string[]) => (
    <g>
      <rect x={x - 6} y="120" width="98" height="70" fill={WOOD} /><Grain x={x - 6} y={120} w={98} h={6} n={2} />
      <rect x={x} y="126" width="86" height="58" fill="#2A1E1A" />
      {[0, 1, 2].map((r) => (
        <g key={r}>
          <rect x={x + 4} y={140 + r * 15} width="78" height="2.5" fill="#6B4A33" />
          {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={x + 6 + k * 15.5} y={129 + r * 15} width="11" height="11" rx="1" fill={cols[(r + k) % 4]} opacity=".92" />)}
        </g>
      ))}
      <rect x={x} y="126" width="86" height="58" fill="url(#tw-inside)" />
      <Recess x={x} y={126} w={86} h={58} d={5} />
      <path d={`M${x + 43} 126v58`} stroke={WOOD} strokeWidth="3.5" /><path d={`M${x + 43} 126v58`} stroke={WOOD_LT} strokeWidth="1" />
    </g>
  );
  return (
    <svg viewBox="0 0 360 244" {...Fit}>
      <TownDefs />
      <Shadow cx={180} cy={230} rx={176} ry={8} />

      {/* side room on the right: plaster on a stone plinth, a thick plank roof, a panelled door and a window, both set in */}
      <rect x={B.r} y="118" width="96" height={B.bot - 118} fill={PLASTER} />
      <Courses x={B.r} y={118} w={96} h={B.bot - 118} gap={10} c="rgba(120,80,40,.12)" joints={26} />
      <rect x={B.r} y="208" width="96" height="18" fill="#BBA787" /><path d={`M${B.r} 208h96M${B.r + 30} 208v18M${B.r + 64} 208v18`} stroke="#9E8A6B" strokeWidth="1.3" />
      <path d={`M${B.r - 8} 96l112 24v10L${B.r - 8} 106z`} fill={ROOF} /><path d={`M${B.r - 8} 96l112 24 5-9L${B.r - 2} 87z`} fill={ROOF_LT} />
      <path d={`M${B.r - 8} 106l112 24v4L${B.r - 8} 110z`} fill={ROOF_DK} />
      <Cast x={B.r} y={118} w={96} h={14} />
      <rect x={B.r + 46} y="150" width="36" height="76" fill={WOOD_DK} /><rect x={B.r + 50} y="154" width="28" height="72" fill="#5C3A2A" />
      <Recess x={B.r + 50} y={154} w={28} h={72} d={4} />
      <rect x={B.r + 55} y="160" width="18" height="24" fill="none" stroke="#4A2E22" strokeWidth="1.5" /><rect x={B.r + 55} y="190" width="18" height="28" fill="none" stroke="#4A2E22" strokeWidth="1.5" />
      <circle cx={B.r + 73} cy="190" r="2" fill="#E6C27A" />
      <rect x={B.r + 10} y="142" width="28" height="30" fill={WOOD} /><rect x={B.r + 14} y="146" width="20" height="22" fill="#2A1C16" />
      <Recess x={B.r + 14} y={146} w={20} h={22} d={3} /><path d={`M${B.r + 24} 146v22`} stroke={WOOD} strokeWidth="2" /><rect x={B.r + 8} y="172" width="32" height="3.5" fill="#E6DCCB" />

      {/* the booth's left wall going back into shade, planked */}
      <path d={`M${B.l} ${B.top}l${D.dx} ${-D.dy}V${B.bot - D.dy}L${B.l} ${B.bot}z`} fill="#B08A5E" />
      <path d={`M${B.l} ${B.top}l${D.dx} ${-D.dy}V${B.bot - D.dy}L${B.l} ${B.bot}z`} fill="url(#tw-side-l)" />
      <g stroke="rgba(60,30,10,.22)" strokeWidth="1">{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${B.l} ${B.top + 12 + i * 12}l${D.dx} ${-D.dy}`} />)}</g>

      {/* the roof behind the sign: plank top rising to the back, its left edge running back, a thick eave */}
      <path d={`M${B.l - 20} ${E.y}H${B.r + 12}l${D.dx} ${-D.dy - 24}H${B.l - 20 + D.dx}z`} fill={ROOF} />
      <g stroke={ROOF_DK} strokeWidth="1.5" opacity=".5">{Array.from({ length: 13 }, (_, i) => { const x = B.l - 20 + (i / 12) * (B.r - B.l + 32); return <path key={i} d={`M${x} ${E.y}l${D.dx} ${-D.dy - 24}`} />; })}</g>
      <path d={`M${B.l - 20} ${E.y}l${D.dx} ${-D.dy - 24}v${E.t}l${-D.dx} ${D.dy + 24}z`} fill="#3A271E" />

      {/* the front: planked, grained, with its posts */}
      <rect x={B.l} y={B.top} width={B.r - B.l} height={B.bot - B.top} fill="#D9B98C" />
      <Courses x={B.l} y={B.top} w={B.r - B.l} h={B.bot - B.top} gap={12} c="rgba(120,80,40,.15)" />
      <rect x={B.l} y={B.top} width={B.r - B.l} height={B.bot - B.top} fill="url(#tw-sunwash)" />
      {win(B.l + 18, ['#F2C14E', '#E53A6B', '#9BD36A', '#5AA7E0'])}{win(B.l + 112, ['#5AA7E0', '#F08A2B', '#E53A6B', '#F2C14E'])}
      {/* the counter shelf under the windows, its top in light, a ticket on it */}
      <path d={`M${B.l + 6} 190h${B.r - B.l - 12}l-6 -6H${B.l + 12}z`} fill="#E2C49A" />
      <rect x={B.l + 6} y="190" width={B.r - B.l - 12} height="9" fill={WOOD_DK} /><rect x={B.l + 6} y="190" width={B.r - B.l - 12} height="2" fill="#8A6A55" />
      <g transform="rotate(-10 110 184)"><rect x="98" y="174" width="30" height="14" rx="1.5" fill="#FBF7EE" /><rect x="98" y="174" width="7" height="14" fill={LALI} /><path d="M109 179h14M109 183h10" stroke="#C9BFA8" strokeWidth="1.5" /></g>
      <rect x={B.l} y="199" width={B.r - B.l} height={B.bot - 199} fill="#C79F6E" /><Courses x={B.l} y={199} w={B.r - B.l} h={B.bot - 199} gap={9} c="rgba(90,50,20,.22)" joints={51} />
      <path d={`M${B.l + 72} 208h60M${B.l + 72} 214h42`} stroke={LALI} strokeWidth="3" opacity=".55" />
      {[B.l, B.r - 9].map((x) => <g key={x}><rect x={x} y={B.top} width="9" height={B.bot - B.top} fill={WOOD} /><rect x={x} y={B.top} width="3" height={B.bot - B.top} fill={WOOD_LT} opacity=".5" /><Grain x={x} y={B.top} w={9} h={B.bot - B.top} vertical n={2} /></g>)}
      <rect x={B.l - 20} y={E.y} width={B.r - B.l + 32} height={E.t} fill={WOOD_DK} /><rect x={B.l - 20} y={E.y} width={B.r - B.l + 32} height="2" fill="#7A5A44" />
      <Cast x={B.l} y={E.y + E.t} w={B.r - B.l} h={14} />

      {/* the signboard: posts and braces down to the eave, the board's thickness on its left edge and underside */}
      {[B.l + 4, (B.l + B.r) / 2 - 3, B.r - 10].map((x) => <g key={x}><rect x={x} y="84" width="7" height="18" fill={WOOD} /><rect x={x} y="84" width="2" height="18" fill={WOOD_LT} opacity=".5" /></g>)}
      <path d={`M${B.l + 10} 98l16 -14M${B.r - 10} 98l-16 -14`} stroke={WOOD_DK} strokeWidth="3" />
      <path d={`M${B.l - 26} 26l-6 5v58l6 -5z`} fill="#1E3A80" />
      <path d={`M${B.l - 32} 89l6 -5h${B.r - B.l + 46}l-6 5z`} fill="#1E3A80" />
      <rect x={B.l - 26} y="20" width={B.r - B.l + 46} height="64" rx="3" fill="#EAF3FB" stroke={BLUE} strokeWidth="5" />
      <rect x={B.l - 22} y="25" width={B.r - B.l + 38} height="5" fill="rgba(255,255,255,.6)" />
      <path d={`M${(B.l + B.r) / 2 - 3} 20v64`} stroke={BLUE} strokeWidth="4" />
      <text x={B.l + 40} y="54" textAnchor="middle" className="sc-t sc-big" fill={LALI}>टिकट</text>
      <text x={B.r - 36} y="54" textAnchor="middle" className="sc-t sc-big" fill={LALI}>काउन्टर</text>
      {[[B.l - 10, 80], [(B.l + B.r) / 2 + 20, 80]].map(([x, w], i) => <g key={i}><rect x={x} y="63" width={w} height="4" rx="2" fill={BLUE} opacity=".8" /><rect x={x} y="71" width={w - 20} height="4" rx="2" fill={LALI} opacity=".75" /></g>)}
      {[B.l - 18, B.r + 12].map((x) => <circle key={x} cx={x} cy="28" r="1.8" fill="#8A93A8" />)}
      <Pi x={(B.l + B.r) / 2 - 1} y={52} r={19} />

      <ellipse cx={B.r - 30} cy="239" rx="34" ry="3" fill="rgba(70,35,15,.2)" />
      <Folk x={B.r - 46} y={240} c="#3E8E6A" skin="#B9784C" top="#2B2B33" />
      <Folk x={B.r - 12} y={240} c="#C0504D" skin="#D09A6C" />
    </svg>
  );
}
