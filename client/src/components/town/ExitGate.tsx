import { BRICK, BRICK_SIDE, Fit, GLOW, ROOF, ROOF_DK, ROOF_LT, STONE, STONE_DK, WOOD, WOOD_DK } from './palette';
import TownDefs from './Defs';
import { Pi } from './Pi';
import { Courses, Grain, Shadow } from './Shapes';

/**
 * The exit gate (निकास): a Newari town gate at the edge of the square. Two brick pillars on stone bases carry a
 * carved timber lintel under a small tiled roof with a gold finial; the π mark sits over the opening. The doors stand
 * open on the road leading out, and a lamp hangs under the eave.
 */
export default function ExitGate() {
  return (
    <svg viewBox="0 0 150 210" {...Fit}>
      <TownDefs />
      <Shadow cx={75} cy={205} rx={70} ry={5} />
      {/* the road out, seen through the opening */}
      <path d="M44 204L66 92h18l22 112z" fill="#CDB792" /><path d="M66 92h18l-4 20h-10z" fill="#A9C27A" />
      <path d="M60 120h30M55 146h40M50 174h50" stroke="#B9A07A" strokeWidth="1.5" />
      {/* open doors, swung back against the pillars */}
      <path d="M40 92l12 6v100l-12 6z" fill={WOOD} /><Grain x={40} y={96} w={12} h={104} vertical n={2} />
      <path d="M110 92l-12 6v100l12 6z" fill={WOOD} /><Grain x={98} y={96} w={12} h={104} vertical n={2} />
      <circle cx="49" cy="150" r="2" fill={GLOW} /><circle cx="101" cy="150" r="2" fill={GLOW} />
      {/* pillars: brick, their inner faces in shade, on stone bases */}
      {[10, 112].map((x, i) => (
        <g key={x}>
          <rect x={x} y="84" width="28" height="116" fill={BRICK} /><Courses x={x} y={84} w={28} h={116} joints={14} />
          <rect x={i ? x : x + 22} y="84" width="6" height="116" fill={BRICK_SIDE} opacity=".7" />
          <rect x={x - 4} y="186" width="36" height="18" fill={STONE} /><rect x={x - 4} y="186" width="36" height="3" fill="#EDE2CB" />
          <path d={`M${x - 4} 196h36`} stroke={STONE_DK} strokeWidth="1.2" />
          <rect x={x - 3} y="80" width="34" height="6" fill="#E6DCCB" />
        </g>
      ))}
      {/* carved lintel across the top, with its shadow on the opening */}
      <rect x="4" y="62" width="142" height="20" fill={WOOD} /><rect x="4" y="62" width="142" height="3" fill="#A9764F" />
      <g fill={WOOD_DK}>{Array.from({ length: 13 }, (_, i) => <rect key={i} x={10 + i * 10.5} y="68" width="5" height="10" rx="1" />)}</g>
      <rect x="38" y="82" width="74" height="10" fill="url(#tw-cast)" />
      {/* the tiled roof: front slope in courses, a thick eave, struts and a finial */}
      <path d="M-2 62h154l-22-30H20z" fill={ROOF} />
      <g stroke={ROOF_DK} strokeWidth="1.2" opacity=".55">{[0.25, 0.5, 0.75].map((t) => <path key={t} d={`M${-2 + t * 22} ${62 - t * 30}H${152 - t * 22}`} />)}</g>
      <path d="M20 32h110" stroke={ROOF_LT} strokeWidth="3" strokeLinecap="round" />
      <rect x="-2" y="58" width="154" height="5" fill={WOOD_DK} />
      <path d="M71 32h8l-1-16h-6z" fill={GLOW} /><circle cx="75" cy="12" r="4" fill={GLOW} />
      <g stroke={WOOD} strokeWidth="3" strokeLinecap="round"><path d="M14 82l-8 -12M136 82l8 -12" /></g>
      <Pi x={75} y={46} r={11} />
      {/* a hanging lamp under the lintel */}
      <path d="M75 82v8" stroke="#3C3A44" strokeWidth="1.5" /><path d="M70 90h10l-2 8h-6z" fill="#3C3A44" /><rect x="72" y="91" width="6" height="5" fill="#FFE29A" />
      <circle cx="75" cy="94" r="12" fill="#FFD98A" opacity=".18" />
    </svg>
  );
}
