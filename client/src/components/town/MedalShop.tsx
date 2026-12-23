import { BRICK, BRICK_DK, BRICK_SIDE, Fit, GLOW, LALI, NIGHT, ROOF, ROOF_DK, ROOF_LT, WOOD, WOOD_DK } from './palette';
import { Pi } from './Pi';
import { Courses, Shadow, SideWall } from './Shapes';

/**
 * Medal pasal (पदक पसल): a small brick shop with a hipped roof of dark tile, seen a little from the left so its
 * right wall and the right slope of the roof show. Its shutter is open on medals hung under a marigold garland.
 */
export default function MedalShop() {
  const F = { l: 22, r: 200, top: 84, bot: 224 }, D = { dx: 42, dy: 18 };
  return (
    <svg viewBox="0 -10 270 242" {...Fit}>
      <Shadow cx={140} cy={226} rx={130} ry={6} />
      {/* right wall going back, darker; then the front */}
      <SideWall x={F.r} top={F.top} bottom={F.bot} dx={D.dx} dy={D.dy} fill={BRICK_SIDE} />
      <Courses x={F.r} y={F.top - 10} w={D.dx} h={F.bot - F.top} c="rgba(50,20,10,.18)" />
      <path d={`M${F.r + 12} ${F.top + 24}l16 -7v40l-16 7z`} fill="#3A2420" stroke={WOOD} strokeWidth="2.5" />
      <rect x={F.l} y={F.top} width={F.r - F.l} height={F.bot - F.top} fill={BRICK} />
      <Courses x={F.l} y={F.top} w={F.r - F.l} h={F.bot - F.top} joints={18} />
      {/* hipped roof: front slope, right slope, eave boards and carved struts */}
      <path d={`M${F.r + 16} 92L${F.r + D.dx + 22} ${92 - D.dy}L${F.r + 10} 30L${F.r - 10} 34z`} fill={ROOF_DK} />
      <path d={`M2 92h${F.r + 14}l-26-58H40z`} fill={ROOF} />
      <g stroke={ROOF_LT} strokeWidth="2" opacity=".6">{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${12 + i * 3} ${84 - i * 9}h${F.r - 6 - i * 7}`} />)}</g>
      <path d={`M2 92h${F.r + 14}v7H2z`} fill={WOOD_DK} /><path d={`M${F.r + 16} 92l${D.dx + 6} ${-D.dy}v6l${-D.dx - 6} ${D.dy + 1}z`} fill="#3A271E" />
      <g stroke={WOOD} strokeWidth="4" strokeLinecap="round">{[34, 84, 138, 188].map((x) => <path key={x} d={`M${x} 99l-9 15`} />)}</g>
      <rect x="64" y="46" width="104" height="26" rx="3" fill={NIGHT} stroke="#2B3A86" strokeWidth="2" />
      <text x="116" y="64" textAnchor="middle" className="sc-t" fill={GLOW}>पदक पसल</text>
      <Pi x={116} y={24} r={14} />
      {/* the open shutter */}
      <rect x="40" y="112" width="144" height="74" fill="#2E2420" /><rect x="40" y="112" width="144" height="6" fill="rgba(0,0,0,.35)" />
      <path d="M36 108h152v6H36z" fill={WOOD} />
      {Array.from({ length: 17 }, (_, i) => { const t = i / 16; return <circle key={i} cx={44 + t * 136} cy={118 + Math.sin(t * Math.PI) * 13} r="4.2" fill={i % 2 ? '#F59A1C' : '#FFCB2E'} />; })}
      {([[66, GLOW], [96, '#D7DAE6'], [128, '#D69A6A'], [158, GLOW]] as const).map(([x, c], i) => (
        <g key={i}>
          <path d={`M${x} 130v${6 + (i % 2) * 8}`} stroke="#8A6A55" strokeWidth="1.5" />
          <path d={`M${x - 5} ${136 + (i % 2) * 8}l5 9 5-9z`} fill={i % 2 ? '#3D6FD8' : LALI} />
          <circle cx={x} cy={152 + (i % 2) * 8} r="9" fill={c} stroke="rgba(0,0,0,.2)" /><circle cx={x - 3} cy={149 + (i % 2) * 8} r="2.5" fill="#fff" opacity=".55" />
        </g>
      ))}
      <rect x="34" y="184" width="156" height="10" fill="#8A5A3C" /><rect x="34" y="184" width="156" height="3" fill="#A9764F" />
      <rect x={F.l} y="194" width={F.r - F.l} height={F.bot - 194} fill={BRICK_DK} /><Courses x={F.l} y={194} w={F.r - F.l} h={30} joints={18} />
      <path d={`M${F.l - 4} ${F.bot}h${F.r - F.l + 8}l${D.dx} ${-D.dy}v4l${-D.dx} ${D.dy + 2}H${F.l - 4}z`} fill="#BFA98A" />
    </svg>
  );
}
