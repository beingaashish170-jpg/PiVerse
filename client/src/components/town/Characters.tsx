/** The townspeople in the place drawings: small figures who sit at the chiya pasal and queue at the ticket window. */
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
