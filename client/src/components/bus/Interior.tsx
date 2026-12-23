import { B, type Camera, FRONT, NEAR, P, poly } from './camera';

/** Window posts along each wall, nearest first; the panes between them are cut out of the wall so the scenery shows through. */
const POSTS = [NEAR, 0.95, 0.7, 0.52, 0.45, 0.33, 0.28] as const;
/** The middle door in the left wall (wide screens), between two posts so it reads at a usable size from the back. */
const DOOR = { near: 0.448, far: 0.332 } as const;

/** Shared fills: the patterned seat upholstery, the aisle mat, light on the ceiling. */
export function BusDefs() {
  return (
    <defs>
      {[0.7, 0.48, 0.36, 0.29, 0.245].map((k, i) => (
        // woven seat cloth: a blue ground with a small diamond motif, the kind sold by the metre in Asan
        <pattern key={k} id={`bus-uph-${i}`} width="60" height="60" patternUnits="userSpaceOnUse" patternTransform={`scale(${k * 1.3})`}>
          <rect width="60" height="60" fill="#3F78B5" />
          <path d="M30 4l14 26-14 26-14-26z" fill="#356AA3" />
          <path d="M30 16l7 14-7 14-7-14z" fill="#6FA2D6" />
          <circle cx="30" cy="30" r="3" fill="#F2C14E" />
          <path d="M0 0l8 8M60 0l-8 8M0 60l8-8M60 60l-8-8" stroke="#2C5A8E" strokeWidth="5" />
          <path d="M0 30h6M54 30h6" stroke="#8DB6E0" strokeWidth="3" />
        </pattern>
      ))}
      <linearGradient id="bus-seat-shade" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stopColor="#0B2240" stopOpacity="0" /><stop offset="1" stopColor="#0B2240" stopOpacity=".42" /></linearGradient>
      <linearGradient id="bus-seat-round" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0B2240" stopOpacity=".38" /><stop offset=".18" stopColor="#0B2240" stopOpacity="0" /><stop offset=".45" stopColor="#fff" stopOpacity=".08" /><stop offset=".82" stopColor="#0B2240" stopOpacity="0" /><stop offset="1" stopColor="#0B2240" stopOpacity=".42" /></linearGradient>
      <linearGradient id="bus-cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FBF8EF" /><stop offset=".7" stopColor="#EFE9DA" /><stop offset="1" stopColor="#E2DAC6" /></linearGradient>
      <linearGradient id="bus-ceiling" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E4E2DA" /><stop offset="1" stopColor="#F6F3EA" /></linearGradient>
      <linearGradient id="bus-wall-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#CFC8B8" /><stop offset="1" stopColor="#E9E4D8" /></linearGradient>
      <linearGradient id="bus-wall-r" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#CFC8B8" /><stop offset="1" stopColor="#E9E4D8" /></linearGradient>
      <linearGradient id="bus-floor" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#3E3A40" /><stop offset="1" stopColor="#5A5660" /></linearGradient>
      <radialGradient id="bus-lamp"><stop offset="0" stopColor="#FFF6D8" stopOpacity=".9" /><stop offset="1" stopColor="#FFF6D8" stopOpacity="0" /></radialGradient>
    </defs>
  );
}

/** One side wall (dir -1 left, +1 right): the wall with its panes cut out, posts, the sill, the overhead rack, curtains tied in knots. */
function Wall({ cam, dir, door }: { cam: Camera; dir: -1 | 1; door: boolean }) {
  const x = B.wall * dir;
  const outer = poly(cam, [[x, B.ceil, NEAR], [x, B.ceil, FRONT], [x, B.floor, FRONT], [x, B.floor, NEAR]]);
  // the pane between posts 4 and 5 of the left wall is the door
  const panes = POSTS.slice(0, -1).filter((s1) => !(door && s1 === POSTS[4])).map((s1) => {
    const i = POSTS.indexOf(s1);
    const s2 = POSTS[i + 1], a = s1 - (s1 - s2) * 0.06, b = s2 + (s1 - s2) * 0.06;
    return [[x, B.winTop, a], [x, B.winTop, b], [x, B.winSill, b], [x, B.winSill, a]] as [number, number, number][];
  });
  const toD = (pts: [number, number, number][]) => 'M' + pts.map(([px, py, s]) => P(cam, px, py, s).join(' ')).join('L') + 'z';
  const d = 'M' + outer.replace(/ /g, 'L') + 'z' + panes.map(toD).join('');
  return (
    <g>
      <path d={d} fill={`url(#bus-wall-${dir < 0 ? 'l' : 'r'})`} fillRule="evenodd" />
      {/* the sill and the panel under the windows */}
      <polygon points={poly(cam, [[x, B.winSill, NEAR], [x, B.winSill, FRONT], [x - 40 * dir, B.winSill + 20, FRONT], [x - 40 * dir, B.winSill + 20, NEAR]])} fill="#BDB5A3" />
      <polygon points={poly(cam, [[x, B.winSill + 60, NEAR], [x, B.winSill + 60, FRONT], [x, B.floor, FRONT], [x, B.floor, NEAR]])} fill="#2F7E8C" opacity=".28" />
      {/* the overhead rack: its underside and its lip */}
      <polygon points={poly(cam, [[x, B.winTop - 30, NEAR], [x, B.winTop - 30, FRONT], [x - 150 * dir, B.winTop - 50, FRONT], [x - 150 * dir, B.winTop - 50, NEAR]])} fill="#F3EFE5" />
      <polygon points={poly(cam, [[x - 150 * dir, B.winTop - 50, NEAR], [x - 150 * dir, B.winTop - 50, FRONT], [x - 150 * dir, B.winTop - 90, FRONT], [x - 150 * dir, B.winTop - 90, NEAR]])} fill="#D8D2C4" />
      {/* posts, and a curtain tied in a knot at each */}
      {POSTS.slice(1).map((s) => {
        const [tx, ty] = P(cam, x, B.winTop, s), [, by] = P(cam, x, B.winSill, s);
        return (
          <g key={s}>
            <path d={`M${tx} ${ty}V${by}`} stroke="#A89E8A" strokeWidth={30 * s} />
            <path d={`M${tx - 26 * s * dir} ${ty}q${10 * s * dir} ${60 * s} ${2 * s * dir} ${110 * s}l${30 * s * dir} ${6 * s}q${-8 * s * dir} ${-60 * s} ${6 * s * dir} ${-116 * s}z`} fill="#5F8FC6" />
            <circle cx={tx - 8 * s * dir} cy={ty + 112 * s} r={16 * s} fill="#4F7DB4" />
            <path d={`M${tx - 8 * s * dir} ${ty + 120 * s}l${-6 * s * dir} ${40 * s}l${12 * s * dir} 0z`} fill="#5F8FC6" />
          </g>
        );
      })}
    </g>
  );
}

/**
 * The door, and the way out, as on a local bus: a steel door frame with an "EXIT" plate over it, two bi-fold glazed
 * leaves folded back against the frame, chrome grab poles either side and a hand rail across, daylight from outside,
 * and steps with yellow edges going down below the floor. On wide screens it is the middle door in the left wall; on a
 * phone, where that wall is out of frame, it is the front door, seen square-on at the left of the windshield.
 */
export function Door({ cam, open, side }: { cam: Camera; open: boolean; side: boolean }) {
  type W = [number, number, number];
  // the doorway's near and far edge (side door) or left and right edge (front door), as world x/depth pairs
  const A: [number, number] = side ? [-B.wall, DOOR.near] : [-880, FRONT], Z: [number, number] = side ? [-B.wall, DOOR.far] : [-590, FRONT];
  const at = (u: number, y: number): W => [A[0] + (Z[0] - A[0]) * u, y, A[1] + (Z[1] - A[1]) * u];
  const quad = (u0: number, u1: number, y0: number, y1: number) => poly(cam, [at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1)]);
  const line = (a: W, b: W) => `M${P(cam, ...a).join(' ')}L${P(cam, ...b).join(' ')}`;
  const k = (A[1] + Z[1]) / 2;
  const top = -430, sill = B.floor;
  return (
    <g className={`bus-door${open ? ' is-open' : ''}`}>
      {/* daylight through the doorway, and the stairwell going down below the floor */}
      <polygon points={quad(0, 1, top, sill + 150)} fill="#BFE0F5" />
      <polygon points={quad(0, 1, 120, sill + 150)} fill="#9FBF84" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <polygon points={quad(0.04, 0.96, sill + i * 50, sill + i * 50 + 46)} fill={i ? '#5A5660' : '#6B6670'} />
          <path d={line(at(0.04, sill + i * 50), at(0.96, sill + i * 50))} stroke="#F2C14E" strokeWidth={14 * k} />
        </g>
      ))}
      {/* the bi-fold leaves, folded back against the near edge (they swing further open on the way out) */}
      <g className="bus-door-leaves">
        {[[0.02, 0.17], [0.17, 0.3]].map(([u0, u1], i) => (
          <g key={i}>
            <polygon points={quad(u0, u1, top + 20, sill - 20)} fill={i ? '#D9A33E' : '#E7B04A'} />
            <polygon points={quad(u0 + 0.02, u1 - 0.02, top + 50, 140)} fill="#A9D2EE" opacity=".85" />
            <path d={line(at(u0 + 0.03, top + 60), at(u0 + 0.06, 90))} stroke="#fff" strokeWidth={6 * k} opacity=".55" />
            <polygon points={quad(u0 + 0.02, u1 - 0.02, 200, sill - 60)} fill="rgba(0,0,0,.12)" />
          </g>
        ))}
      </g>
      {/* the steel frame round the doorway */}
      <path d={`M${P(cam, ...at(0, sill)).join(' ')}L${P(cam, ...at(0, top)).join(' ')}L${P(cam, ...at(1, top)).join(' ')}L${P(cam, ...at(1, sill)).join(' ')}`} stroke="#8E939E" strokeWidth={34 * k} fill="none" strokeLinejoin="round" />
      <path d={`M${P(cam, ...at(0, sill)).join(' ')}L${P(cam, ...at(0, top)).join(' ')}L${P(cam, ...at(1, top)).join(' ')}`} stroke="#C3C7D0" strokeWidth={10 * k} fill="none" strokeLinejoin="round" />
      {/* grab poles either side and a rail across, chrome */}
      {[0.08, 0.92].map((u) => (
        <g key={u}>
          <path d={line(at(u, top + 30, ), at(u, sill + 100))} stroke="#B8BCC6" strokeWidth={22 * k} strokeLinecap="round" />
          <path d={line(at(u, top + 30), at(u, sill + 100))} stroke="#EEF0F4" strokeWidth={7 * k} strokeLinecap="round" />
        </g>
      ))}
      <path d={line(at(0.08, -60), at(0.92, -60))} stroke="#B8BCC6" strokeWidth={16 * k} strokeLinecap="round" />
      {/* the EXIT plate over the door */}
      <polygon points={quad(0.2, 0.8, top - 120, top - 30)} fill="#B3222A" />
      <path d={line(at(0.24, top - 75), at(0.76, top - 75))} stroke="#FFE29A" strokeWidth={22 * k} strokeDasharray={`${10 * k} ${8 * k}`} opacity=".9" />
    </g>
  );
}

/**
 * The bus around you, behind the seats: ceiling with grab rods and lights, both walls with their windows, the floor
 * and the aisle mat, and the front: windshield, the red jhalar fringe and a marigold garland across its top, the
 * mirror, the dashboard with a "शुभ यात्रा" sticker, and a little brass bell.
 */
export default function Interior({ cam, side }: { cam: Camera; side: boolean }) {
  const [fl, ft] = P(cam, -B.wall, B.ceil, FRONT), [fr, fb] = P(cam, B.wall, B.floor, FRONT);
  const fw = fr - fl, sF = FRONT;
  const ws = { x1: side ? -760 : -560, x2: 760, y1: -400, y2: 110 }; // windshield; on a phone the door takes its left end
  const [wl, wt] = P(cam, ws.x1, ws.y1, sF), [wr, wb] = P(cam, ws.x2, ws.y2, sF);
  return (
    <g>
      {/* ceiling: panels between the posts, a light at each, two grab rods running to the front */}
      <polygon points={poly(cam, [[-B.wall, B.ceil, NEAR], [-B.wall, B.ceil, FRONT], [B.wall, B.ceil, FRONT], [B.wall, B.ceil, NEAR]])} fill="url(#bus-ceiling)" />
      {POSTS.slice(1).map((s) => { const [a, y] = P(cam, -B.wall, B.ceil, s), [b] = P(cam, B.wall, B.ceil, s); return <path key={s} d={`M${a} ${y}H${b}`} stroke="#CFCBBE" strokeWidth={8 * s} />; })}
      {[0.6, 0.38, 0.27].map((s) => { const [cx, cy] = P(cam, 0, B.ceil + 10, s); return <g key={s}><ellipse cx={cx} cy={cy + 30 * s} rx={180 * s} ry={70 * s} fill="url(#bus-lamp)" /><rect x={cx - 50 * s} y={cy} width={100 * s} height={22 * s} rx={6 * s} fill="#FDFBF3" stroke="#D9D4C6" strokeWidth={3 * s} /></g>; })}
      {[-340, 340].map((rx) => (
        <g key={rx}>
          <polyline points={poly(cam, [[rx, B.ceil + 70, 0.75], [rx, B.ceil + 70, FRONT + 0.03]])} stroke="#B9BAC4" strokeWidth="6" fill="none" strokeLinecap="round" />
          {POSTS.slice(2).map((s) => { const [x1, y1] = P(cam, rx, B.ceil, s), [, y2] = P(cam, rx, B.ceil + 70, s); return <path key={s} d={`M${x1} ${y1}V${y2}`} stroke="#A8A9B3" strokeWidth={10 * s} />; })}
        </g>
      ))}
      {/* speakers in the front corners of the ceiling */}
      {[-1, 1].map((d) => { const [sx, sy] = P(cam, d * 700, B.ceil + 10, 0.24); return <g key={d}><rect x={sx - 34 * (d < 0 ? 0 : 1)} y={sy} width="34" height="40" rx="3" fill="#2A2830" /><circle cx={sx - 17 * (d < 0 ? -1 : 1)} cy={sy + 22} r="11" fill="#45424E" /></g>; })}

      {/* floor and the checked rubber mat down the aisle */}
      <polygon points={poly(cam, [[-B.wall, B.floor, NEAR], [-B.wall, B.floor, FRONT], [B.wall, B.floor, FRONT], [B.wall, B.floor, NEAR]])} fill="url(#bus-floor)" />
      <polygon points={poly(cam, [[-B.aisle, B.floor, NEAR], [-B.aisle, B.floor, FRONT], [B.aisle, B.floor, FRONT], [B.aisle, B.floor, NEAR]])} fill="#6E6A72" />
      {[1.2, 0.9, 0.7, 0.56, 0.46, 0.39, 0.33, 0.29, 0.26, 0.235, 0.215].map((s) => { const [a, y] = P(cam, -B.aisle, B.floor, s), [b] = P(cam, B.aisle, B.floor, s); return <path key={s} d={`M${a} ${y}H${b}`} stroke="#57535C" strokeWidth={6 * s} />; })}

      <Wall cam={cam} dir={-1} door={side} /><Wall cam={cam} dir={1} door={false} />

      {/* the front: wall with the windshield cut out, then what hangs across it */}
      <path d={`M${fl} ${ft}H${fr}V${fb}H${fl}z M${wl} ${wt}H${wr}V${wb}H${wl}z`} fill="#E9E4D8" fillRule="evenodd" />
      <rect x={wl} y={wt} width={wr - wl} height={wb - wt} fill="none" stroke="#2C2A33" strokeWidth={fw * 0.012} />
      <path d={`M${(wl + wr) / 2} ${wt}V${wb}`} stroke="#2C2A33" strokeWidth={fw * 0.008} />
      {/* jhalar: a red fringe with gold edging and tassels, and a marigold garland swagged under it */}
      <rect x={wl} y={wt} width={wr - wl} height={(wb - wt) * 0.16} fill="#D3283A" />
      <path d={`M${wl} ${wt + (wb - wt) * 0.16}h${wr - wl}`} stroke="#FFC94A" strokeWidth={fw * 0.008} />
      <g fill="#D3283A">{Array.from({ length: 22 }, (_, i) => <path key={i} d={`M${wl + (i + 0.5) * (wr - wl) / 22 - 4} ${wt + (wb - wt) * 0.16}l4 ${(wb - wt) * 0.08} 4 ${-(wb - wt) * 0.08}z`} />)}</g>
      <g>{Array.from({ length: 30 }, (_, i) => { const t = i / 29, gx = wl + 6 + t * (wr - wl - 12), gy = wt + (wb - wt) * (0.22 + Math.sin(t * Math.PI * 2) ** 2 * 0.1); return <circle key={i} cx={gx} cy={gy} r={fw * 0.008} fill={i % 2 ? '#F59A1C' : '#FFCB2E'} />; })}</g>
      <rect x={(wl + wr) / 2 - fw * 0.06} y={wt + (wb - wt) * 0.18} width={fw * 0.12} height={(wb - wt) * 0.12} rx="3" fill="#3A3744" stroke="#C9C9D2" strokeWidth="2" />
      <path d={`M${(wl + wr) / 2} ${wt + (wb - wt) * 0.3}v${(wb - wt) * 0.18}`} stroke="#B3222A" strokeWidth="1.5" /><circle cx={(wl + wr) / 2} cy={wt + (wb - wt) * 0.5} r={fw * 0.01} fill="#FFB534" />
      <text x={wl + (wr - wl) * 0.16} y={wb - (wb - wt) * 0.08} textAnchor="middle" className="bus-t" fontSize={fw * 0.035} fill="#D3283A" opacity=".85">शुभ यात्रा</text>
      {/* dashboard across the front, a little brass bell over the driver */}
      <rect x={fl} y={wb} width={fw} height={(fb - wb) * 0.3} fill="#3A3744" />
      <rect x={fl} y={wb} width={fw} height={(fb - wb) * 0.05} fill="#55515E" />
      <path d={`M${wr - fw * 0.12} ${wt + (wb - wt) * 0.3}v${(wb - wt) * 0.12}`} stroke="#8A6A3A" strokeWidth="1.5" />
      <path d={`M${wr - fw * 0.135} ${wt + (wb - wt) * 0.42}h${fw * 0.03}l-${fw * 0.004} -${(wb - wt) * 0.06}h-${fw * 0.022}z`} fill="#E0A82E" />
    </g>
  );
}
