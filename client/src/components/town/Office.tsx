import { BRICK, BRICK_LT, BRICK_SIDE, CREAM } from './palette';
import TownDefs from './Defs';
import { Pi } from './Pi';
import { Flag, Recess } from './Shapes';
import { FlowerBed } from './StreetElements';

const G = 236; // ground line
const CORNICE = 84, STRING = 150, PLINTH = G - 30; // the horizontal lines every part of the building shares

/** A window set into the brick: a soldier-course lintel, a cream frame, a deep reveal, panes of glass, a sill that casts a shadow. */
function Win({ x, y, w = 18, h = 24 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g>
      <rect x={x - 5} y={y - 9} width={w + 10} height="6" fill="#B9583A" />
      <g stroke="rgba(80,25,10,.35)" strokeWidth=".8">{Array.from({ length: Math.floor((w + 10) / 4) }, (_, i) => <path key={i} d={`M${x - 5 + i * 4 + 2} ${y - 9}v6`} />)}</g>
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} fill={CREAM} />
      <rect x={x} y={y} width={w} height={h} fill="url(#tw-glass)" />
      <path d={`M${x} ${y + h * 0.75}L${x + w * 0.75} ${y}h${w * 0.18}L${x} ${y + h * 0.95}z`} fill="#fff" opacity=".16" />
      <path d={`M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.42}h${w}`} stroke="#E9F0F8" strokeWidth="1.8" />
      <Recess x={x} y={y} w={w} h={h} d={3} />
      <rect x={x - 5} y={y + h + 3} width={w + 10} height="4" fill="#EFE7D8" /><rect x={x - 5} y={y + h + 7} width={w + 10} height="5" fill="url(#tw-cast)" />
    </g>
  );
}

/** A gabled bay rising above the cornice: a pediment with a moulded cream edge and the π mark in it. */
function Gable({ cx, w = 108 }: { cx: number; w?: number }) {
  const h = w * 0.32;
  return (
    <g>
      <path d={`M${cx - w / 2} ${CORNICE}l${w / 2} ${-h} ${w / 2} ${h}z`} fill="url(#tw-brick)" />
      <path d={`M${cx - w / 2} ${CORNICE}l${w / 2} ${-h} ${w / 2} ${h}z`} fill="url(#tw-sunwash)" />
      <path d={`M${cx - w / 2 - 6} ${CORNICE + 2}l${w / 2 + 6} ${-h - 5} ${w / 2 + 6} ${h + 5}`} stroke={CREAM} strokeWidth="6" fill="none" strokeLinejoin="round" />
      <path d={`M${cx - w / 2 - 2} ${CORNICE + 6}l${w / 2 + 2} ${-h - 3} ${w / 2 + 2} ${h + 3}`} stroke="rgba(60,20,10,.25)" strokeWidth="2" fill="none" />
      <Pi x={cx} y={CORNICE - h * 0.42} r={11.5} />
    </g>
  );
}

/** The cornice along the top of a wall: its top in light, a moulded face, and the shadow it throws on the brick. */
const Cornice = ({ a, b }: { a: number; b: number }) => (
  <g>
    <path d={`M${a - 6} ${CORNICE - 4}h${b - a + 12}l-4 -4H${a - 2}z`} fill="#FBF6EC" />
    <rect x={a - 6} y={CORNICE - 4} width={b - a + 12} height="9" fill={CREAM} /><rect x={a - 6} y={CORNICE + 3} width={b - a + 12} height="2" fill="#D9CDBA" />
    <rect x={a} y={CORNICE + 5} width={b - a} height="9" fill="url(#tw-cast)" />
  </g>
);

/**
 * The government office (कार्यालय), straight on: one long brick building across the whole front of the square.
 * A cornice, a string course and a stone plinth run along it at the same heights everywhere, including across the
 * entrance block at the right, which steps forward from the same wall (its left return shows) and rises into a larger
 * gable. Two rows of recessed windows, gabled bays with the π mark, a central tower with a tall window and the flag,
 * a porch over the middle door, marigold beds along the foot. Drawn 1200 wide with the wings running on past both edges, sized by height (see .at-office), so it reaches the bottom edge and never loses its roof.
 */
export default function Office() {
  const wing = (a: number, b: number) => {
    const xs = Array.from({ length: Math.floor((b - a - 16) / 31) }, (_, k) => a + 12 + k * 31);
    return (
      <g key={a}>
        <rect x={a} y={CORNICE} width={b - a} height={G - CORNICE} fill="url(#tw-brick)" />
        <rect x={a} y={CORNICE} width={b - a} height={G - CORNICE} fill="url(#tw-sunwash)" />
        <Cornice a={a} b={b} />
        <rect x={a - 3} y={STRING} width={b - a + 6} height="6" fill={CREAM} /><rect x={a} y={STRING + 6} width={b - a} height="5" fill="url(#tw-cast)" />
        <rect x={a - 3} y={PLINTH} width={b - a + 6} height={G - PLINTH} fill="#BFA98A" /><path d={`M${a - 3} ${PLINTH}h${b - a + 6}`} stroke="#E0D2B8" strokeWidth="2" />
        {xs.map((x) => <Win key={`u${x}`} x={x} y={104} />)}
        {xs.filter((x) => x + 22 < 548 || x > 652).map((x) => <Win key={`d${x}`} x={x} y={168} />)}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 1200 240">
      <TownDefs />
      <defs>
        {/* brick in two tones, the courses offset, a few darker and lighter bricks so the wall is not uniform */}
        <pattern id="tw-brick" width="52" height="24" patternUnits="userSpaceOnUse">
          <rect width="52" height="24" fill={BRICK} />
          <rect x="1" y="1" width="24" height="5" fill="#C9673F" /><rect x="27" y="7" width="24" height="5" fill="#DA7D55" />
          <rect x="14" y="13" width="24" height="5" fill="#C46340" /><rect x="40" y="19" width="12" height="5" fill="#DB8158" />
          <path d="M0 .5h52M0 6.5h52M0 12.5h52M0 18.5h52M.5 0v6M26.5 0v6M13.5 6v6M39.5 6v6M.5 12v6M26.5 12v6M13.5 18v6M39.5 18v6" stroke="rgba(110,40,20,.28)" strokeWidth="1" />
        </pattern>
      </defs>
      
      {wing(-1700, 572)}{wing(628, 1060)}{wing(1200, 2900)}
      {[-1320, -930, -540, -150, 150, 380, 860, 1460, 1850, 2240, 2630].map((cx) => <Gable key={cx} cx={cx} />)}

      {/* the central tower: brick, its own cornice, a hipped cap, a tall window, the π mark, the flag */}
      <Flag x={600} y={-4} s={1.15} />
      <path d="M566 58l34-24 34 24z" fill={BRICK_LT} /><path d="M600 34l34 24h-8z" fill="rgba(0,0,0,.12)" />
      <path d="M562 60l38-28 38 28" stroke={CREAM} strokeWidth="4" fill="none" strokeLinejoin="round" />
      <rect x="570" y="58" width="60" height={G - 58} fill="url(#tw-brick)" />
      <rect x="626" y="58" width="4" height={G - 58} fill="rgba(0,0,0,.12)" />
      <rect x="566" y="58" width="68" height="7" fill={CREAM} /><rect x="570" y="65" width="60" height="7" fill="url(#tw-cast)" />
      <Win x={584} y={76} w={32} h={44} />
      <Pi x={600} y={142} r={15} />

      {/* the porch: a flat roof with its top in light, columns, the door set back */}
      <path d="M540 170h120l-6 -8H546z" fill="#FBF6EC" /><rect x="540" y="170" width="120" height="17" fill="#ECE5DA" /><rect x="540" y="187" width="120" height="6" fill="url(#tw-cast)" />
      <text x="600" y="183" textAnchor="middle" className="sc-t" fill="#9B3B2E">कार्यालय</text>
      {[548, 640].map((x) => <g key={x}><rect x={x} y="187" width="12" height={PLINTH - 187} fill={CREAM} /><rect x={x + 8} y="187" width="4" height={PLINTH - 187} fill="rgba(0,0,0,.1)" /></g>)}
      <rect x="576" y="192" width="48" height={PLINTH - 192} fill="#3E261F" /><rect x="580" y="196" width="40" height={PLINTH - 196} fill="#4A2E26" />
      <Recess x={580} y={196} w={40} h={PLINTH - 196} d={5} /><path d="M600 196v14" stroke="#2E1C16" strokeWidth="2" />
      <path d={`M566 ${G - 16}h68v-8h-68zM572 ${G - 24}h56v-6h-56z`} fill="#E6DCCB" /><path d={`M558 ${G - 8}h84v-8h-84z`} fill="#D9CDBA" />

      {/* beds along the front */}
      <FlowerBed x={-1700} y={G} w={2254} /><FlowerBed x={646} y={G} w={398} /><FlowerBed x={1206} y={G} w={1694} />

      {/* the entrance block: steps forward from the same wall; its left return shows, the cornice, string course and plinth carry on across it */}
      <path d={`M1060 ${CORNICE - 10}l-18 10V${G}h18z`} fill={BRICK_SIDE} />
      <path d={`M1060 ${STRING - 6}l-18 6v6l18 -6zM1060 ${PLINTH - 4}l-18 4v${G - PLINTH}h18z`} fill="#CFC2AD" opacity=".9" />
      <rect x="1060" y={CORNICE - 10} width="140" height={G - CORNICE + 10} fill="url(#tw-brick)" />
      <rect x="1060" y={CORNICE - 10} width="140" height={G - CORNICE + 10} fill="url(#tw-sunwash)" />
      <path d={`M1060 ${CORNICE - 10}l70 -46 70 46z`} fill="url(#tw-brick)" />
      <path d={`M1052 ${CORNICE - 8}l78 -52 78 52`} stroke={CREAM} strokeWidth="7" fill="none" strokeLinejoin="round" />
      <path d={`M1056 ${CORNICE - 3}l74 -49 74 49`} stroke="rgba(60,20,10,.25)" strokeWidth="2" fill="none" />
      <path d={`M1052 ${CORNICE - 8}l-16 9 76 -50 16 -9z`} fill="#8A4A32" opacity=".5" />
      <circle cx="1130" cy={CORNICE - 32} r="10" fill="#F3E9D8" stroke={CREAM} strokeWidth="3" /><circle cx="1130" cy={CORNICE - 32} r="5" fill="none" stroke="#D9CDBA" strokeWidth="1.5" />
      <rect x="1054" y={CORNICE - 10} width="152" height="8" fill={CREAM} /><rect x="1060" y={CORNICE - 2} width="140" height="8" fill="url(#tw-cast)" />
      <rect x="1068" y={CORNICE + 6} width="124" height="40" rx="2" fill={CREAM} /><rect x="1068" y={CORNICE + 42} width="124" height="4" fill="rgba(60,20,10,.2)" />
      <text x="1130" y={CORNICE + 34} textAnchor="middle" className="sc-t sc-big" fill="#B3222A">कार्यालय</text>
      <rect x="1057" y={STRING} width="146" height="6" fill={CREAM} />
      {/* its doorway: a deep arch-topped frame, double doors set back */}
      <rect x="1084" y="140" width="92" height={PLINTH - 140} fill={CREAM} /><rect x="1084" y="140" width="92" height="6" fill="#FBF6EC" />
      <rect x="1094" y="150" width="72" height={PLINTH - 150} fill="#3E261F" /><rect x="1098" y="154" width="64" height={PLINTH - 154} fill="#5A3828" />
      <Recess x={1094} y={150} w={72} h={PLINTH - 150} d={6} />
      <path d="M1130 154v52" stroke="#2E1C16" strokeWidth="2" /><rect x="1104" y="162" width="20" height="18" fill="none" stroke="#3E261F" strokeWidth="1.5" /><rect x="1136" y="162" width="20" height="18" fill="none" stroke="#3E261F" strokeWidth="1.5" />
      <circle cx="1124" cy="190" r="2.2" fill="#E6C27A" /><circle cx="1136" cy="190" r="2.2" fill="#E6C27A" />
      <rect x="1054" y={PLINTH} width="152" height={G - PLINTH} fill="#BFA98A" /><path d={`M1054 ${PLINTH}h152`} stroke="#E0D2B8" strokeWidth="2" />
      <path d={`M1076 ${G - 14}h108v-8h-108zM1070 ${G - 6}h120v-8h-120zM1064 ${G + 2}h132v-8h-132z`} fill="#E6DCCB" />
      <path d={`M1076 ${G - 14}h108M1070 ${G - 6}h120M1064 ${G + 2}h132`} stroke="#C9BBA3" strokeWidth="1.5" />
    </svg>
  );
}
