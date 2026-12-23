import { BRICK, BRICK_DK, BRICK_SIDE, Fit, GLOW, LALI, NIGHT, ROOF, ROOF_DK, ROOF_LT, STONE, STONE_DK, WOOD, WOOD_DK, WOOD_LT } from './palette';
import TownDefs from './Defs';
import { Pi } from './Pi';
import { Cast, Courses, Grain, Recess, Shadow } from './Shapes';

/**
 * Medal pasal (पदक पसल): a small Newari brick shop on the right of the square, so its left wall shows as it goes back.
 * A hipped roof of dark tile with real thickness at the eave, carved struts under it, a signboard on the front slope
 * and the π mark at the top. Inside the open shutter the shop is lit warm: medals hang on ribbons from a rail under a
 * marigold garland, more stand on a stepped display, and a timber counter runs across the front.
 */
export default function MedalShop() {
  const F = { l: 62, r: 244, top: 92, bot: 226 }; // the front wall
  const D = { dx: -40, dy: 18 }; // the left wall goes back toward the middle of the square
  const E = { y: 96, t: 8 }; // eave line and its thickness
  const open = { l: F.l + 18, r: F.r - 18, top: 120, bot: 190 };
  const medal = (x: number, y: number, c: string, rib: string, k: number) => (
    <g key={k}>
      <path d={`M${x - 4} ${y - 16}l4 8 4-8`} stroke={rib} strokeWidth="3" fill="none" />
      <circle cx={x} cy={y} r="8.5" fill={c} stroke="rgba(60,30,0,.35)" /><circle cx={x} cy={y} r="5" fill="none" stroke="rgba(255,255,255,.45)" />
      <circle cx={x - 3} cy={y - 3} r="2.2" fill="#fff" opacity=".7" />
    </g>
  );
  return (
    <svg viewBox="0 -12 270 260" {...Fit}>
      <TownDefs />
      <Shadow cx={150} cy={246} rx={134} ry={6} />
      {/* the stone foundation it stands on: top in light, front face in courses, its left end going back */}
      <path d={`M${F.l - 10} 228h${F.r - F.l + 20}l-3 -4H${F.l - 6}z`} fill="#E6DAC2" />
      <rect x={F.l - 10} y="228" width={F.r - F.l + 20} height="16" fill={STONE} /><path d={`M${F.l - 10} 236h${F.r - F.l + 20}M${F.l + 30} 228v8M${F.l + 90} 228v8M${F.l + 150} 228v8M${F.l + 60} 236v8M${F.l + 120} 236v8`} stroke={STONE_DK} strokeWidth="1.2" />
      <path d={`M${F.l - 10} 228l${D.dx} ${-D.dy}v16l${-D.dx} ${D.dy}z`} fill="#A89274" />
      <rect x={F.l - 10} y="242" width={F.r - F.l + 20} height="3" fill="rgba(60,35,15,.3)" />
      <path d={`M${(F.l + F.r) / 2 - 34} 244h68v-6h-68z`} fill="#E6DAC2" /><path d={`M${(F.l + F.r) / 2 - 34} 238h68`} stroke="#F2E8D4" strokeWidth="1.5" />
      {/* the left wall going back, in shade, with a small window in a deep reveal */}
      <path d={`M${F.l} ${F.top}l${D.dx} ${-D.dy}V${F.bot - D.dy}L${F.l} ${F.bot}z`} fill={BRICK_SIDE} />
      <path d={`M${F.l} ${F.top}l${D.dx} ${-D.dy}V${F.bot - D.dy}L${F.l} ${F.bot}z`} fill="url(#tw-side-l)" />
      <g stroke="rgba(50,20,10,.2)" strokeWidth="1">{Array.from({ length: 18 }, (_, i) => <path key={i} d={`M${F.l} ${F.top + 7 + i * 7}l${D.dx} ${-D.dy}`} />)}</g>
      <path d={`M${F.l - 12} 128l-16 -7v34l16 7z`} fill="#2E1E18" stroke={WOOD} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={`M${F.l - 20} 124.5v34`} stroke={WOOD} strokeWidth="1.6" />

      {/* the front wall: brick with a warm wash from the sun, a stone plinth */}
      <rect x={F.l} y={F.top} width={F.r - F.l} height={F.bot - F.top} fill={BRICK} />
      <Courses x={F.l} y={F.top} w={F.r - F.l} h={F.bot - F.top} joints={18} />
      <rect x={F.l} y={F.top} width={F.r - F.l} height={F.bot - F.top} fill="url(#tw-sunwash)" />
      <path d={`M${F.l - 3} ${F.bot - 10}h${F.r - F.l + 6}v10H${F.l - 3}z`} fill="#BFA98A" /><path d={`M${F.l - 3} ${F.bot - 10}h${F.r - F.l + 6}`} stroke="#E0D2B8" strokeWidth="2" />
      <path d={`M${F.l - 3} ${F.bot}l${D.dx} ${-D.dy}v-10l${-D.dx} ${D.dy}z`} fill="#A89274" />

      {/* the open shutter: a deep, lit interior */}
      <rect x={open.l - 6} y={open.top - 6} width={open.r - open.l + 12} height={open.bot - open.top + 6} fill={WOOD} />
      <Grain x={open.l - 6} y={open.top - 6} w={open.r - open.l + 12} h={6} n={2} />
      <rect x={open.l} y={open.top} width={open.r - open.l} height={open.bot - open.top} fill="#3A2620" />
      <rect x={open.l + 10} y={open.top + 6} width={open.r - open.l - 20} height={open.bot - open.top - 6} fill="#6B3F2E" />
      <path d={`M${open.l} ${open.top}l10 6v${open.bot - open.top - 6}h-10z`} fill="#4A2C22" />
      <path d={`M${open.r} ${open.top}l-10 6v${open.bot - open.top - 6}h10z`} fill="#55342A" />
      <rect x={open.l} y={open.top} width={open.r - open.l} height={open.bot - open.top} fill="url(#tw-inside)" />
      <ellipse cx={(open.l + open.r) / 2} cy={open.top + 10} rx="60" ry="14" fill="#FFD58A" opacity=".18" />
      <Recess x={open.l} y={open.top} w={open.r - open.l} h={open.bot - open.top} d={5} />
      {/* rail, garland, hanging medals */}
      <path d={`M${open.l + 8} ${open.top + 12}h${open.r - open.l - 16}`} stroke="#B48A4A" strokeWidth="2" />
      {Array.from({ length: 17 }, (_, i) => { const t = i / 16; return <circle key={i} cx={open.l + 6 + t * (open.r - open.l - 12)} cy={open.top + 6 + Math.sin(t * Math.PI) * 12} r="4.3" fill={i % 2 ? '#F59A1C' : '#FFCB2E'} />; })}
      {[[0.18, GLOW, LALI], [0.39, '#D7DAE6', '#3D6FD8'], [0.61, '#D69A6A', LALI], [0.82, GLOW, '#3D6FD8']].map(([u, c, rib], i) => medal(open.l + (u as number) * (open.r - open.l), open.top + 36 + (i % 2) * 7, c as string, rib as string, i))}
      {/* a stepped display at the back with more medals and a cup */}
      <path d={`M${open.l + 26} ${open.bot - 14}h${open.r - open.l - 52}v14H${open.l + 26}zM${open.l + 40} ${open.bot - 24}h${open.r - open.l - 80}v10H${open.l + 40}z`} fill="#8A5A3C" />
      <path d={`M${open.l + 26} ${open.bot - 14}h${open.r - open.l - 52}M${open.l + 40} ${open.bot - 24}h${open.r - open.l - 80}`} stroke={WOOD_LT} strokeWidth="1.5" />
      {[0.32, 0.68].map((u, i) => <circle key={i} cx={open.l + u * (open.r - open.l)} cy={open.bot - 20} r="4.5" fill={i ? '#D7DAE6' : GLOW} />)}
      <path d={`M${(open.l + open.r) / 2 - 7} ${open.bot - 40}h14l-2 9h-10zM${(open.l + open.r) / 2 - 2} ${open.bot - 31}h4v5h-4zM${(open.l + open.r) / 2 - 6} ${open.bot - 26}h12v2h-12z`} fill={GLOW} />
      {/* the counter, its top catching the light */}
      <path d={`M${open.l - 8} ${open.bot}h${open.r - open.l + 16}l-5 -5H${open.l - 3}z`} fill="#C79F6E" />
      <rect x={open.l - 8} y={open.bot} width={open.r - open.l + 16} height="12" fill="#8A5A3C" /><Grain x={open.l - 8} y={open.bot} w={open.r - open.l + 16} h={12} n={3} />
      <rect x={F.l} y={open.bot + 12} width={F.r - F.l} height={F.bot - 10 - open.bot - 12} fill={BRICK_DK} /><Courses x={F.l} y={open.bot + 12} w={F.r - F.l} h={F.bot - 10 - open.bot - 12} joints={18} />
      <Cast x={F.l} y={E.y + E.t} w={F.r - F.l} h={20} />

      {/* the hipped roof: left hip going back, the front slope in tile courses, a thick eave, carved struts */}
      <path d={`M${F.l - 18} ${E.y}l${D.dx - 4} ${-D.dy}L${F.l + 26} 30L${F.l + 40} 34z`} fill={ROOF_DK} />
      <g stroke="rgba(0,0,0,.18)" strokeWidth="1.2">{[0.25, 0.5, 0.75].map((t) => <path key={t} d={`M${F.l - 18 + t * (F.l + 40 - F.l + 18)} ${E.y - t * 62}l${(D.dx - 4) * (1 - t)} ${-D.dy * (1 - t)}`} />)}</g>
      <path d={`M${F.l - 18} ${E.y}H${F.r + 18}L${F.r - 24} 34H${F.l + 40}z`} fill={ROOF} />
      <g stroke={ROOF_DK} strokeWidth="1.4" opacity=".55">{Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 8, y = E.y - t * 62; return <path key={i} d={`M${F.l - 18 + t * 58} ${y}H${F.r + 18 - t * 42}`} />; })}</g>
      <g stroke={ROOF_LT} strokeWidth="1" opacity=".35">{Array.from({ length: 22 }, (_, i) => { const x = F.l - 8 + i * ((F.r - F.l + 16) / 21); return <path key={i} d={`M${x} ${E.y - 2}l${(F.l + 150 - x) * 0.06} -8`} />; })}</g>
      <path d={`M${F.l + 40} 34H${F.r - 24}`} stroke={ROOF_LT} strokeWidth="3.5" strokeLinecap="round" />
      <rect x={F.l - 18} y={E.y} width={F.r - F.l + 36} height={E.t} fill={WOOD_DK} /><rect x={F.l - 18} y={E.y} width={F.r - F.l + 36} height="2" fill="#7A5A44" />
      <path d={`M${F.l - 18} ${E.y}l${D.dx - 4} ${-D.dy}v${E.t}l${-D.dx + 4} ${D.dy}z`} fill="#2E1E16" />
      <g stroke={WOOD} strokeWidth="4" strokeLinecap="round">{[F.l + 8, F.l + 62, F.l + 120, F.r - 8].map((x) => <path key={x} d={`M${x} ${E.y + E.t}l-8 14`} />)}</g>
      <g fill={GLOW}>{[F.l - 14, F.r + 14].map((x) => <circle key={x} cx={x} cy={E.y + E.t + 5} r="2.6" />)}</g>
      <rect x={F.l + 40} y="50" width={F.r - F.l - 80} height="26" rx="3" fill={NIGHT} stroke="#2B3A86" strokeWidth="2" />
      <rect x={F.l + 44} y="52" width={F.r - F.l - 88} height="2" fill="rgba(255,255,255,.15)" />
      <text x={(F.l + F.r) / 2 + 2} y="68" textAnchor="middle" className="sc-t" fill={GLOW}>पदक पसल</text>
      <Pi x={(F.l + F.r) / 2 + 2} y={22} r={14} />
    </svg>
  );
}
