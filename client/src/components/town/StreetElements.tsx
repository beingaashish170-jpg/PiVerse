/** The square's furniture: marigolds, flower beds, street lamps, and the chiya pasal's bucket and kettle. */
import { Bush } from './Trees';

/** Marigolds: a row of orange and yellow heads with green between. */
export function Marigolds({ x, y, n, step = 9 }: { x: number; y: number; n: number; step?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => <circle key={`l${i}`} cx={x + i * step + 4} cy={y + 3} r="3.4" fill="#4E7A3E" />)}
      {Array.from({ length: n }, (_, i) => <circle key={i} cx={x + i * step} cy={y + (i % 2) * 2} r="4.2" fill={i % 3 ? '#F59A1C' : '#FFCB2E'} />)}
    </g>
  );
}

/** A bed of bushes and marigolds along a wall, from x to x + w with its front edge at y. */
export function FlowerBed({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <g>
      <rect x={x} y={y - 22} width={w} height="22" rx="3" fill="#5E8F45" />
      {Array.from({ length: Math.floor(w / 46) }, (_, i) => <Bush key={i} x={x + 23 + i * 46} y={y - 4} w={42} />)}
      <Marigolds x={x + 6} y={y - 6} n={Math.floor((w - 12) / 9)} />
      <rect x={x} y={y - 4} width={w} height="5" fill="#B8A88E" />
    </g>
  );
}

/** A black street lamp, lit, foot at x, y. */
export function Lamp({ x, y, h = 120 }: { x: number; y: number; h?: number }) {
  return (
    <g>
      <circle cx={x} cy={y - h + 8} r="26" fill="url(#tw-lamp-glow)" />
      <rect x={x - 7} y={y - 10} width="14" height="10" rx="2" fill="#2C2A33" />
      <rect x={x - 2.6} y={y - h + 16} width="5.2" height={h - 22} fill="#34323C" />
      <path d={`M${x - 10} ${y - h + 4}h20l-4 13h-12z`} fill="#2C2A33" /><rect x={x - 6.5} y={y - h + 6} width="13" height="9" fill="#FFE29A" />
      <path d={`M${x - 8} ${y - h + 4}l8-7 8 7z`} fill="#2C2A33" />
    </g>
  );
}

/** A red bucket with a steaming aluminium kettle on it, foot at x, y. */
export function KettleBucket({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="0" rx="20" ry="4" fill="rgba(70,35,15,.25)" />
      <path d="M-16 -34h32l-4 34h-24z" fill="#D7262B" /><path d="M-16 -34h32v5h-32z" fill="#B51E22" /><path d="M-10 -26v22" stroke="#E85A5A" strokeWidth="3" />
      <path d="M-12 -34q0-20 12-20t12 20z" fill="#C4C8D0" /><path d="M-8 -48q8-6 16 0" stroke="#9EA3AD" strokeWidth="2.5" fill="none" />
      <path d="M11 -44l10-7" stroke="#C4C8D0" strokeWidth="3.6" strokeLinecap="round" /><path d="M-6 -44h4" stroke="#fff" strokeWidth="2" opacity=".6" />
      <g className="sc-steam" stroke="rgba(255,255,255,.9)" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M18 -56q-4-6 0-12t0-12" /><path d="M24 -54q-4-6 0-12" /></g>
    </g>
  );
}

/** Shared gradients for lamp light; render once per drawing that uses <Lamp>. */
export const LampGlowDef = () => (
  <defs><radialGradient id="tw-lamp-glow"><stop offset="0" stopColor="#FFE29A" stopOpacity=".85" /><stop offset="1" stopColor="#FFB534" stopOpacity="0" /></radialGradient></defs>
);
