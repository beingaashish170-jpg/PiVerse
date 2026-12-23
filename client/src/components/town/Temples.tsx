import type { SVGProps } from 'react';
import { BRICK, Fit, GLOW, ROOF, ROOF_DK, ROOF_LT, WOOD, WOOD_DK } from './palette';
import { Pi } from './Pi';

/** One tier of a pagoda: brick walls with a carved window, a wide tiled roof on struts, bells at the eave ends. */
function Tier({ cx, y, w, roofW, h }: { cx: number; y: number; w: number; roofW: number; h: number }) {
  return (
    <g>
      <rect x={cx - w / 2} y={y} width={w} height={h} fill={BRICK} />
      <rect x={cx - w / 6} y={y + 4} width={w / 3} height={h - 4} fill="#3A2420" stroke={WOOD} strokeWidth="2" />
      <g stroke={WOOD_DK} strokeWidth="2.4">{[-0.4, -0.15, 0.15, 0.4].map((k) => <path key={k} d={`M${cx + k * w} ${y + 2}l${k * 30} -9`} />)}</g>
      <path d={`M${cx - roofW / 2} ${y}h${roofW}l-${roofW * 0.22} -${h * 0.95}h-${roofW * 0.56}z`} fill={ROOF} />
      <path d={`M${cx - roofW * 0.28} ${y - h * 0.95}h${roofW * 0.56}l${roofW * 0.06} ${h * 0.3}h-${roofW * 0.68}z`} fill={ROOF_LT} opacity=".6" />
      <path d={`M${cx - roofW / 2 - 2} ${y}h${roofW + 4}`} stroke={WOOD_DK} strokeWidth="4" strokeLinecap="round" />
      <path d={`M${cx - roofW / 2 - 2} ${y}q-4 -6 2 -8M${cx + roofW / 2 + 2} ${y}q4 -6 -2 -8`} stroke={ROOF_DK} strokeWidth="3" fill="none" />
      {[-0.45, -0.15, 0.15, 0.45].map((k) => <g key={k}><path d={`M${cx + k * roofW} ${y + 2}v5`} stroke="#8A6A3A" /><circle cx={cx + k * roofW} cy={y + 9} r="2.6" fill={GLOW} /></g>)}
    </g>
  );
}

/** A three-roofed pagoda on a five-step brick plinth with stairs up the front, like Nyatapola in Bhaktapur. */
export function Pagoda(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 240 270" {...Fit} {...p}>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={16 + i * 15} y={252 - i * 15} width={208 - i * 30} height="15" fill={i % 2 ? '#C9684A' : '#B85C40'} />
          <rect x={16 + i * 15} y={252 - i * 15} width={208 - i * 30} height="3" fill="#E08A66" />
        </g>
      ))}
      <path d="M100 270V192h40v78z" fill="#D9C8A8" /><g stroke="#B9A584" strokeWidth="1.5">{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M100 ${198 + i * 6}h40`} />)}</g>
      <Tier cx={120} y={160} w={84} roofW={170} h={32} />
      <Tier cx={120} y={118} w={62} roofW={128} h={26} />
      <Tier cx={120} y={84} w={44} roofW={92} h={22} />
      <path d="M113 62h14l-3-26h-8z" fill={GLOW} /><circle cx="120" cy="32" r="6" fill={GLOW} /><path d="M120 26v-10" stroke={GLOW} strokeWidth="3" />
      <Pi x={120} y={246} r={10} />
    </svg>
  );
}

/** A white shikhara: a stepped base with pillars, a tall curved tower ribbed in courses, small corner towers, a gold finial. */
export function Shikhara(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 160 250" {...Fit} {...p}>
      <rect x="4" y="228" width="152" height="22" fill="#CFC3AE" /><rect x="4" y="228" width="152" height="3" fill="#E6DCCB" />
      <rect x="14" y="214" width="132" height="16" fill="#E2D8C6" />
      <rect x="22" y="174" width="116" height="40" fill="#F2ECDF" />
      <g fill="#C8BBA2">{[30, 50, 70, 90, 110, 126].map((x) => <rect key={x} x={x} y="180" width="5" height="34" />)}</g>
      <path d="M16 174h128l-8-10H24z" fill="#D9CEB9" />
      {[26, 120].map((x) => <g key={x}><rect x={x} y="142" width="14" height="22" fill="#F2ECDF" /><path d={`M${x - 3} 144l10-16 10 16z`} fill="#D9CEB9" /><circle cx={x + 7} cy="126" r="2.5" fill={GLOW} /></g>)}
      <path d="M46 164C46 104 62 68 80 40 98 68 114 104 114 164z" fill="#F6F1E6" />
      <path d="M80 40C90 70 102 104 104 164h10C114 104 98 68 80 40z" fill="#DDD2BE" />
      <g stroke="#CFC3AE" strokeWidth="1.6" fill="none">{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${50 + i * 2.5} ${152 - i * 18}h${60 - i * 5}`} />)}</g>
      <path d="M76 40h8l-2-18h-4z" fill={GLOW} /><circle cx="80" cy="18" r="4" fill={GLOW} />
      <Pi x={80} y={240} r={8} />
    </svg>
  );
}

/** The back of the square: the pagoda between two white shikharas. */
export default function TempleRow() {
  return (
    <svg viewBox="0 0 460 270" {...Fit}>
      <Shikhara x={0} y={100} width={110} height={170} />
      <Pagoda x={110} y={0} width={240} height={270} />
      <Shikhara x={350} y={100} width={110} height={170} />
    </svg>
  );
}
