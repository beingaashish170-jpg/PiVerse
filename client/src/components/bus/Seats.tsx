import { B, type Camera, P, poly } from './camera';

/** The backrest's padded part ends here, at the seat pan; under it only a fabric skirt and a shadowed foot show. */
const BACK_BOTTOM = 400, SKIRT = 450;

/**
 * A row of local-bus seats at depth s, two each side of the aisle, seen from behind, as on a Nepali local bus:
 * a tall rounded backrest padded in patterned blue cloth with a stitched centre panel, a white cloth cover pulled
 * over the top and hanging a little lower at the corners, the backrest's thickness showing on the aisle side and on
 * top, a fabric skirt below, and two dark legs with a foot bar in the shadow under it.
 */
export default function SeatRow({ cam, s, row }: { cam: Camera; s: number; row: number }) {
  const seats: [number, number][] = [[-880, -530], [-522, -B.aisle], [B.aisle, 522], [530, 880]];
  const d = s * 0.93; // the backrest's front face, a little further away than its back
  const pt = (x: number, y: number, k = s) => P(cam, x, y, k).join(' ');
  return (
    <g>
      {seats.map(([x0, x1]) => {
        const inner = x1 <= 0 ? x1 : x0; // the aisle-side edge
        const m = (x0 + x1) / 2, w = x1 - x0, top = B.seatTop;
        // the back face: soft shoulders, sides bowing out a touch, the top crowned a little higher in the middle
        const back = `M${pt(x0 + 14, BACK_BOTTOM)}C${pt(x0 - 6, 330)} ${pt(x0 - 8, 200)} ${pt(x0 + 4, top + 80)}Q${pt(x0 + 10, top)} ${pt(x0 + 110, top - 2)}`
          + `Q${pt(m, top - 22)} ${pt(x1 - 110, top - 2)}Q${pt(x1 - 10, top)} ${pt(x1 - 4, top + 80)}C${pt(x1 + 8, 200)} ${pt(x1 + 6, 330)} ${pt(x1 - 14, BACK_BOTTOM)}z`;
        // the white cover: over the top, a little wider than the back, its hem dipping in the middle and hanging at the corners
        const hem = top + 125;
        const cover = `M${pt(x0 - 6, hem + 18)}L${pt(x0 - 4, top + 80)}Q${pt(x0 + 4, top - 8)} ${pt(x0 + 110, top - 10)}Q${pt(m, top - 30)} ${pt(x1 - 110, top - 10)}`
          + `Q${pt(x1 - 4, top - 8)} ${pt(x1 + 4, top + 80)}L${pt(x1 + 6, hem + 18)}Q${pt(x1 - 60, hem - 6)} ${pt(m, hem + 10)}Q${pt(x0 + 60, hem - 6)} ${pt(x0 - 6, hem + 18)}z`;
        // thickness: the aisle-side edge of the backrest, and the top of the cover seen a little from above
        const edge = poly(cam, [[inner, top + 70, s], [inner, top + 70, d], [inner, BACK_BOTTOM, d], [inner, BACK_BOTTOM, s]]);
        const lid = poly(cam, [[x0 + 90, top - 8, s], [x1 - 90, top - 8, s], [x1 - 100, top - 2, d], [x0 + 100, top - 2, d]]);
        // two legs, one under each end of the seat, joined by a foot bar just above the floor
        const legs = [x0 + 48, x1 - 48].map((lx) => [P(cam, lx, SKIRT, s * 0.97), P(cam, lx, B.floor, s * 0.95)] as const);
        const [b0, b1] = [P(cam, x0 + 48, B.floor - 70, s * 0.955), P(cam, x1 - 48, B.floor - 70, s * 0.955)];
        return (
          <g key={x0}>
            {/* shadow on the floor under the seat, and its two legs */}
            <polygon points={poly(cam, [[x0 + 30, B.floor, s * 0.98], [x1 - 30, B.floor, s * 0.98], [x1 - 30, B.floor, s * 0.8], [x0 + 30, B.floor, s * 0.8]])} fill="#1E1B24" opacity=".35" />
            <g stroke="#34323C" strokeLinecap="round">
              {legs.map(([[lx, ly], [, ly2]], i) => <path key={i} d={`M${lx} ${ly}L${lx} ${ly2}`} strokeWidth={22 * s} />)}
              <path d={`M${b0[0]} ${b0[1]}L${b1[0]} ${b1[1]}`} strokeWidth={12 * s} />
            </g>
            {/* the skirt under the backrest */}
            <path d={`M${pt(x0 + 20, BACK_BOTTOM - 10)}L${pt(x1 - 20, BACK_BOTTOM - 10)}L${pt(x1 - 30, SKIRT, s * 0.97)}L${pt(x0 + 30, SKIRT, s * 0.97)}z`} fill="#2B4E7C" />
            <polygon points={edge} fill="#244A78" />
            {/* the padded back: cloth, then light from above and roundness at the sides */}
            <path d={back} fill={`url(#bus-uph-${row})`} />
            <path d={back} fill="url(#bus-seat-shade)" />
            <path d={back} fill="url(#bus-seat-round)" />
            {/* the stitched centre panel that makes the padding */}
            <path d={`M${pt(x0 + 62, hem + 30)}Q${pt(m, hem + 42)} ${pt(x1 - 62, hem + 30)}L${pt(x1 - 70, BACK_BOTTOM - 40)}Q${pt(m, BACK_BOTTOM - 30)} ${pt(x0 + 70, BACK_BOTTOM - 40)}z`}
              fill="rgba(255,255,255,.07)" stroke="rgba(233,242,250,.55)" strokeWidth={3.5 * s} strokeDasharray={`${9 * s} ${7 * s}`} />
            <path d={`M${pt(x0 + 66, BACK_BOTTOM - 34)}Q${pt(m, BACK_BOTTOM - 24)} ${pt(x1 - 66, BACK_BOTTOM - 34)}`} stroke="rgba(10,30,60,.28)" strokeWidth={10 * s} fill="none" strokeLinecap="round" />
            {/* the white cover, its top, its shade, a crease and the stitched hem */}
            <polygon points={lid} fill="#FFFDF7" />
            <path d={cover} fill="url(#bus-cover)" />
            <path d={`M${pt(x0 + 30, top + 30)}Q${pt(m, top + 6)} ${pt(x1 - 30, top + 30)}`} stroke="rgba(255,255,255,.9)" strokeWidth={10 * s} fill="none" strokeLinecap="round" />
            <path d={`M${pt(m - w * 0.12, top + 20)}q${-4 * s} ${60 * s} ${10 * s} ${100 * s}`} stroke="rgba(120,110,90,.18)" strokeWidth={5 * s} fill="none" strokeLinecap="round" />
            <path d={`M${pt(x0 + 4, hem + 4)}Q${pt(x0 + 60, hem - 18)} ${pt(m, hem - 4)}Q${pt(x1 - 60, hem - 18)} ${pt(x1 - 4, hem + 4)}`} stroke="#C9BFA8" strokeWidth={3 * s} strokeDasharray={`${7 * s} ${6 * s}`} fill="none" />
          </g>
        );
      })}
    </g>
  );
}
