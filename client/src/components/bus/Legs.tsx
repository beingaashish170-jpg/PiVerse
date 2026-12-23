import { B, type Camera, P } from './camera';

/**
 * You, from the last seat: the front edge of the back bench you sit on, your thighs in jeans going away from you to
 * the knees, and your hands resting on your knees with the cuffs of your sleeves. Seen from your own eyes the shins
 * and feet are hidden under the knees. Placed with the same camera as the bus: hips just behind the screen edge,
 * knees a little in front of you. On the raised phone camera the knees are pulled in a little so they stay in frame.
 * One knee jiggles now and then.
 */
export default function Legs({ cam }: { cam: Camera }) {
  const tall = cam.kind === 'portrait';
  const k = tall ? 0.84 : 1; // depth of the knees
  const at = (x: number, y: number, s: number) => P(cam, x, y, s);
  const [, benchY] = at(0, 400, 1.32);
  const [bl] = at(-B.wall, 400, 1.32), [br] = at(B.wall, 400, 1.32);
  const leg = (side: -1 | 1) => {
    // the thigh: wide at the hip (off the bottom of the screen), narrowing to a rounded knee
    const [h1x, h1y] = at(side * 20, 470, 1.75), [h2x] = at(side * 330, 470, 1.75);
    const [k1x, k1y] = at(side * 60, 350, k), [k2x] = at(side * 205, 350, k);
    const [kcx, kcy] = at(side * 132, 336, k);
    const kw = (k2x - k1x) / 2;
    const inner = Math.min(h1x, h2x) === h1x ? [h1x, h2x] : [h2x, h1x];
    const [kl, kr] = k1x < k2x ? [k1x, k2x] : [k2x, k1x];
    const thigh = `M${inner[0]} ${h1y}C${inner[0]} ${(h1y + k1y) / 2} ${kl - 6 * k} ${k1y + 40 * k} ${kl} ${k1y}`
      + `Q${kcx} ${kcy - 64 * k} ${kr} ${k1y}C${kr + 6 * k} ${k1y + 40 * k} ${inner[1]} ${(h1y + k1y) / 2} ${inner[1]} ${h1y}z`;
    // the hand on the knee, coming in from the outside: sleeve, cuff, back of the hand, four fingers over the kneecap
    const [ex, ey] = at(side * 330, 500, 1.5), [wx, wy] = at(side * 190, 352, k * 1.12);
    // along the forearm (u, elbow to wrist) and across it (n), for its width
    const len = Math.hypot(wx - ex, wy - ey), ux = (wx - ex) / len, uy = (wy - ey) / len, nx = -uy, ny = ux;
    return (
      <g key={side} className={side > 0 ? 'my-leg jiggle' : 'my-leg'}>
        <path d={thigh} fill="#3E5F93" />
        {/* light on the top of the thigh, the outside seam, and a crease across the knee */}
        <path d={`M${(inner[0] * 0.6 + inner[1] * 0.4)} ${h1y}Q${kcx - kw * 0.3} ${(h1y + k1y) / 2} ${kcx - kw * 0.25} ${k1y - 18 * k}L${kcx + kw * 0.35} ${k1y - 20 * k}Q${kcx + kw * 0.2} ${(h1y + k1y) / 2} ${inner[0] * 0.25 + inner[1] * 0.75} ${h1y}z`} fill="#5D80B6" opacity=".55" />
        <path d={`M${side > 0 ? inner[1] - 18 : inner[0] + 18} ${h1y}C${side > 0 ? inner[1] - 18 : inner[0] + 18} ${(h1y + k1y) / 2} ${side > 0 ? kr - 6 * k : kl + 6 * k} ${k1y + 40 * k} ${side > 0 ? kr - 8 * k : kl + 8 * k} ${k1y + 4 * k}`} stroke="#C9A24A" strokeWidth={3.5 * k} strokeDasharray={`${9 * k} ${7 * k}`} fill="none" />
        <path d={`M${kcx - kw * 0.55} ${k1y + 22 * k}q${kw * 0.55} ${-14 * k} ${kw * 1.1} 0`} stroke="#2E4A76" strokeWidth={5 * k} fill="none" strokeLinecap="round" opacity=".7" />
        {/* forearm in a maroon kurta sleeve, from just below the screen edge to the wrist, with its cuff */}
        <path d={`M${ex + nx * 74} ${ey + ny * 74}L${wx + nx * 36 * k} ${wy + ny * 36 * k}L${wx - nx * 36 * k} ${wy - ny * 36 * k}L${ex - nx * 74} ${ey - ny * 74}z`} fill="#8E2F3C" />
        <path d={`M${ex + nx * 74} ${ey + ny * 74}L${wx + nx * 36 * k} ${wy + ny * 36 * k}L${wx + nx * 12 * k} ${wy + ny * 12 * k}L${ex + nx * 20} ${ey + ny * 20}z`} fill="#B04452" />
        <path d={`M${wx + nx * 38 * k - ux * 10} ${wy + ny * 38 * k - uy * 10}L${wx - nx * 38 * k - ux * 10} ${wy - ny * 38 * k - uy * 10}`} stroke="#6E2230" strokeWidth={16 * k} strokeLinecap="round" />
        {/* the hand: the back of it along the forearm, a thumb on the inside, four fingers curled over the knee */}
        <g transform={`translate(${wx + ux * 34 * k} ${wy + uy * 34 * k}) rotate(${(Math.atan2(uy, ux) * 180) / Math.PI})`}>
          <path d={`M${-6 * k} ${side * -30 * k}q${-30 * k} ${side * 12 * k} ${-16 * k} ${side * 46 * k}`} stroke="#A86A44" strokeWidth={18 * k} strokeLinecap="round" fill="none" />
          <ellipse rx={48 * k} ry={36 * k} fill="#B8784F" />
          {[-24, -8, 8, 24].map((o) => <path key={o} d={`M${28 * k} ${o * k}q${16 * k} ${o * 0.1 * k} ${20 * k} ${o * 0.15 * k + 12 * k}`} stroke="#B8784F" strokeWidth={17 * k} strokeLinecap="round" fill="none" />)}
          {[-16, 0, 16].map((o) => <path key={o} d={`M${30 * k} ${o * k}h${10 * k}`} stroke="#9C6140" strokeWidth={2 * k} opacity=".55" />)}
          <ellipse cx={-10 * k} cy={-10 * k} rx={22 * k} ry={10 * k} fill="#CC8D62" opacity=".6" />
        </g>
      </g>
    );
  };
  return (
    <g className="my-legs" aria-hidden="true">
      {/* the front of the back bench you sit on, its blue cloth and a piped edge */}
      <path d={`M${bl} ${benchY}H${br}V${benchY + 400}H${bl}z`} fill="#2D5B90" />
      <path d={`M${bl} ${benchY}H${br}`} stroke="#6FA2D6" strokeWidth="8" />
      {leg(-1)}{leg(1)}
    </g>
  );
}
