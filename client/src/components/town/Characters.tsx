/** The townspeople: small figures who sit at the chiya pasal, queue at the ticket window, stand about and walk the square. */
type Look = { c: string; skin?: string; top?: string; legs?: string };

/** A townsperson, feet (or seat) at x, y: standing, or sitting with knees forward; `cup` puts a glass of chiya in hand. */
export function Folk({ x, y, c, skin = '#C68A5A', top = '#1B1B22', legs = '#2E3550', sit = false, flip = false, cup = false, s = 1 }: Look & { x: number; y: number; sit?: boolean; flip?: boolean; cup?: boolean; s?: number }) {
  const head = sit ? -32 : -52;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      {sit ? (
        <><path d="M-3 0h13v13" stroke={legs} strokeWidth="5.5" fill="none" strokeLinejoin="round" /><path d="M10 13h4" stroke="#2B1E18" strokeWidth="4" strokeLinecap="round" />
          <path d="M-8 -24q0-4 4-4h8q4 0 4 4v25h-16z" fill={c} /></>
      ) : (
        <><path d="M-2.6 -21V-1M2.6 -21V-1" stroke={legs} strokeWidth="4.8" strokeLinecap="round" /><path d="M-5 0h4M2 0h4" stroke="#2B1E18" strokeWidth="3" strokeLinecap="round" />
          <path d="M-7.5 -40q0-5 5-5h5q5 0 5 5v21h-15z" fill={c} /><path d="M-7.5 -38l-2 14M7.5 -38l2 14" stroke={c} strokeWidth="4" strokeLinecap="round" /></>
      )}
      <path d={`M-7 ${sit ? -24 : -40}h14`} stroke="rgba(0,0,0,.12)" strokeWidth="3" />
      <circle cx="0" cy={head} r="7.2" fill={skin} />
      <path d={`M-7.4 ${head - 1}q7.4-12 14.8 0q-3-3-7.4-3t-7.4 3z`} fill={top} />
      <circle cx="2.6" cy={head + 1} r=".9" fill="#2B1E18" />
      {cup && <><path d={`M6 ${sit ? -17 : -35}l5-4`} stroke={skin} strokeWidth="3.6" strokeLinecap="round" /><path d={`M9 ${sit ? -26 : -44}h6l-1 8h-4z`} fill="#F2E7D5" /><path d={`M9.6 ${sit ? -24 : -42}h4.8`} stroke="#C98A4B" strokeWidth="2" /></>}
    </g>
  );
}

/** A townsperson walking across the square; legs swing while the whole figure travels (see .pv-walker in piverse.css). */
export const Walker = ({ lane, c, skin = '#C68A5A', top = '#1B1B22' }: Look & { lane: number }) => (
  <span className={`pv-walker lane-${lane}`} aria-hidden="true">
    <svg viewBox="0 0 30 64">
      <ellipse cx="15" cy="62" rx="9" ry="2.4" fill="rgba(70,35,15,.25)" />
      <g className="leg a"><path d="M13 42v19" stroke="#3B3550" strokeWidth="4.5" strokeLinecap="round" /></g>
      <g className="leg b"><path d="M17 42v19" stroke="#2E2A40" strokeWidth="4.5" strokeLinecap="round" /></g>
      <path d="M8 23q0-5 5-5h4q5 0 5 5v21H8z" fill={c} />
      <circle cx="15" cy="10" r="7" fill={skin} /><path d="M8 9q7-11 14 0q-3-3-7-3t-7 3z" fill={top} />
    </svg>
  </span>
);

/** Someone standing about on the square, drawn on its own so it can be placed anywhere. */
export const Bystander = ({ className, ...look }: Look & { className: string }) => (
  <svg className={`pv-bystander ${className}`} viewBox="-12 -62 24 66" aria-hidden="true">
    <ellipse cx="0" cy="1" rx="10" ry="2.6" fill="rgba(70,35,15,.25)" />
    <Folk x={0} y={0} {...look} />
  </svg>
);
