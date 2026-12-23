import { BLUE, BRICK, BRICK_DK, BRICK_LT, BRICK_SIDE, CREAM, ROOF_DK } from './palette';
import { Pi } from './Pi';
import { Flag, SideWall } from './Shapes';
import { FlowerBed } from './StreetElements';

const G = 236; // ground line

/** A window: cream frame and sill, blue panes with a sky reflection, cross bars. */
function Win({ x, y, w = 18, h = 22 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g>
      <rect x={x - 2.5} y={y - 2.5} width={w + 5} height={h + 5} fill={CREAM} />
      <rect x={x} y={y} width={w} height={h} fill={BLUE} />
      <path d={`M${x} ${y + h * 0.7}L${x + w * 0.7} ${y}H${x + w}L${x} ${y + h}z`} fill="#4F7FD0" opacity=".7" />
      <path d={`M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.45}h${w}`} stroke="#B8D3F2" strokeWidth="1.8" />
      <rect x={x - 4} y={y + h + 2} width={w + 8} height="3.5" fill="#E6DCCB" /><rect x={x - 4} y={y + h + 5.5} width={w + 8} height="2" fill="rgba(60,20,10,.25)" />
    </g>
  );
}

/** A gabled bay rising above the roofline, with the π mark in its pediment. */
function Gable({ cx }: { cx: number }) {
  return (
    <g>
      <path d={`M${cx - 54} 82l54-34 54 34z`} fill={BRICK_LT} /><path d={`M${cx - 58} 84l58-38 58 38`} stroke={CREAM} strokeWidth="5" fill="none" strokeLinejoin="round" />
      <rect x={cx - 50} y="80" width="100" height="10" fill={BRICK} />
      <Pi x={cx} y={70} r={12} />
    </g>
  );
}

/**
 * The government office (कार्यालय), straight on: one long brick block across the whole front of the square with two
 * rows of blue windows and white string courses, gabled bays carrying the π mark, a central tower with a tall
 * window and the flag, a white porch over the door, and a larger entrance block standing forward at the right with
 * its own gable, sign and steps. Marigold beds run along its foot. Drawn 1200 wide and cropped from the middle (slice).
 */
export default function Office() {
  const wing = (a: number, b: number) => {
    const xs = Array.from({ length: Math.floor((b - a - 16) / 31) }, (_, k) => a + 12 + k * 31);
    return (
      <g key={a}>
        <rect x={a} y="90" width={b - a} height={G - 22 - 90} fill="url(#tw-brick)" />
        <path d={`M${a - 4} 84h${b - a + 8}v8H${a - 4}z`} fill={CREAM} /><path d={`M${a - 2} 80h${b - a + 4}l-2 4H${a}z`} fill="#D9CDBA" />
        <rect x={a - 3} y="148" width={b - a + 6} height="6" fill={CREAM} />
        <rect x={a} y={G - 34} width={b - a} height="12" fill={BRICK_DK} />
        {xs.map((x) => <Win key={`u${x}`} x={x} y={106} />)}
        {xs.filter((x) => x + 22 < 548 || x > 652).map((x) => <Win key={`d${x}`} x={x} y={166} />)}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 1200 250" preserveAspectRatio="xMidYMax slice">
      <defs>
        <pattern id="tw-brick" width="26" height="12" patternUnits="userSpaceOnUse">
          <rect width="26" height="12" fill={BRICK} /><path d="M0 .5h26M0 6.5h26M.5 0v6M13.5 6v6" stroke="rgba(110,40,20,.22)" strokeWidth="1" />
          <rect x="2" y="2" width="8" height="3" fill="rgba(255,190,150,.12)" />
        </pattern>
      </defs>
      <rect x="0" y={G - 2} width="1200" height="16" fill="rgba(70,35,15,.2)" />
      {wing(8, 572)}{wing(628, 1036)}
      {[150, 380, 900].map((cx) => <Gable key={cx} cx={cx} />)}
      {/* the central tower */}
      <Flag x={600} y={-2} s={1.15} />
      <path d="M568 58l32-24 32 24z" fill={BRICK_LT} /><path d="M564 60l36-28 36 28" stroke={CREAM} strokeWidth="4" fill="none" />
      <rect x="572" y="58" width="56" height={G - 22 - 58} fill="url(#tw-brick)" /><rect x="572" y="58" width="56" height="6" fill={CREAM} />
      <Win x={584} y={72} w={32} h={44} />
      <Pi x={600} y={142} r={15} />
      {/* the porch over the door */}
      <path d="M542 172h116l-12-16h-92z" fill={CREAM} /><rect x="542" y="172" width="116" height="16" fill="#ECE5DA" /><rect x="542" y="188" width="116" height="3" fill="rgba(60,20,10,.2)" />
      <text x="600" y="185" textAnchor="middle" className="sc-t" fill="#9B3B2E">कार्यालय</text>
      <rect x="550" y="191" width="10" height={G - 22 - 191} fill={CREAM} /><rect x="640" y="191" width="10" height={G - 22 - 191} fill={CREAM} />
      <rect x="580" y="194" width="40" height={G - 22 - 194} fill="#4A2E26" /><path d="M600 194v20" stroke="#2E1C16" strokeWidth="2" />
      <path d={`M568 ${G - 14}h64v-8h-64zM574 ${G - 22}h52v-6h-52z`} fill="#E6DCCB" /><path d={`M562 ${G - 6}h76v-8h-76z`} fill="#D9CDBA" />
      {/* beds along the front */}
      <FlowerBed x={6} y={G} w={548} /><FlowerBed x={646} y={G} w={378} />
      {/* the entrance block standing forward at the right: its left wall shows */}
      <SideWall x={1050} top={70} bottom={G} dx={-22} dy={12} fill={BRICK_SIDE} />
      <rect x="1050" y="70" width="150" height={G - 70} fill="url(#tw-brick)" />
      <path d="M1036 74l89-50 89 50z" fill={BRICK_LT} /><path d="M1030 78l95-56 95 56" stroke={CREAM} strokeWidth="6" fill="none" strokeLinejoin="round" />
      <path d="M1028 76l-14 -6 99-55 12 9z" fill={ROOF_DK} opacity=".55" />
      <circle cx="1125" cy="54" r="10" fill="#F3E9D8" stroke={CREAM} strokeWidth="3" />
      <rect x="1056" y="86" width="140" height="40" rx="2" fill={CREAM} /><rect x="1056" y="122" width="140" height="4" fill="rgba(60,20,10,.2)" />
      <text x="1126" y="114" textAnchor="middle" className="sc-t sc-big" fill="#B3222A">कार्यालय</text>
      <rect x="1080" y="136" width="90" height={G - 136 - 18} fill={CREAM} /><rect x="1090" y="146" width="70" height={G - 146 - 18} fill="#4A2E26" />
      <path d="M1125 146v72" stroke="#2E1C16" strokeWidth="2" /><circle cx="1118" cy="190" r="2.2" fill="#E6C27A" /><circle cx="1132" cy="190" r="2.2" fill="#E6C27A" />
      <path d={`M1070 ${G - 18}h110v-0zM1064 ${G - 10}h122v-8h-122zM1058 ${G}h134v-10h-134z`} fill="#E6DCCB" /><path d={`M1058 ${G}h134`} stroke="#C9BBA3" strokeWidth="2" />
      <FlowerBed x={1028} y={G + 4} w={30} />
    </svg>
  );
}
