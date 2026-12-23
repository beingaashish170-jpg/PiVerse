import { STONE, STONE_DK, TRUNK } from './palette';
import { Crown } from './Trees';
import { Lamp, LampGlowDef, Marigolds } from './StreetElements';

/**
 * Where the guide stands: a square stone platform in front of a big pipal tree, seen a little from above so its top
 * shows, marigold pots at its front corners and a lit street lamp on each side.
 */
export default function GuidePlatform() {
  return (
    <svg className="chautari" viewBox="0 0 320 280" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <LampGlowDef />
      {/* the pipal: a thick trunk splitting into branches, a wide crown */}
      <path d="M150 236q-6-50-2-96M170 236q8-46 2-100M152 170q-34-16-52-44M168 160q32-14 52-40M160 150v-50" stroke={TRUNK} strokeWidth="14" strokeLinecap="round" fill="none" />
      <path d="M140 236q10-20 20-6q10-14 20 6z" fill={TRUNK} />
      <Crown x={92} y={110} r={50} /><Crown x={228} y={112} r={50} /><Crown x={160} y={76} r={62} />
      <ellipse cx="160" cy="250" rx="140" ry="10" fill="rgba(70,35,15,.22)" />
      {/* the platform: top face, front face, a step */}
      <path d="M58 226h204l-18-20H76z" fill="#E6DAC2" />
      <rect x="58" y="226" width="204" height="30" fill={STONE} />
      <g stroke={STONE_DK} strokeWidth="1.5"><path d="M58 241h204M110 226v15M170 226v15M230 226v15M84 241v15M140 241v15M200 241v15" /></g>
      <path d="M46 256h228v12H46z" fill={STONE_DK} /><path d="M46 256h228" stroke="#E6DAC2" strokeWidth="2" />
      {[56, 264].map((x) => <g key={x}><path d={`M${x - 12} 262h24l-3 14h-18z`} fill="#B5643E" /><Marigolds x={x - 10} y={258} n={3} /></g>)}
      <Lamp x={22} y={278} h={160} /><Lamp x={298} y={278} h={160} />
    </svg>
  );
}
