import { STONE, STONE_DK, TRUNK } from './palette';
import { Crown } from './Trees';
import { Lamp, LampGlowDef, Marigolds } from './StreetElements';

/**
 * Where the guide stands: a square stone plinth in front of a big pipal tree. It is seen from a little above, so its
 * top face shows in perspective with its paving joints, and both side faces fall into shade. A soft contact shadow
 * marks where the guide's feet meet the stone; marigold pots sit at its front corners; a lit street lamp stands on
 * each side and throws a warm pool of light on the plaza.
 */
export default function GuidePlatform() {
  const T = { l: 76, r: 244, y: 204 }, F = { l: 56, r: 264, y: 226, b: 254 }; // top face's back edge, front face
  return (
    <svg className="chautari" viewBox="0 0 320 284" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <LampGlowDef />
      <defs>
        <radialGradient id="tw-pool"><stop offset="0" stopColor="#FFD98A" stopOpacity=".38" /><stop offset="1" stopColor="#FFD98A" stopOpacity="0" /></radialGradient>
        <linearGradient id="tw-platform" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E2D3B6" /><stop offset="1" stopColor="#C9B694" /></linearGradient>
      </defs>
      {/* the pipal: a thick trunk splitting into branches, a wide crown, its shadow falling behind the plinth */}
      <ellipse cx="160" cy="214" rx="120" ry="12" fill="rgba(60,40,20,.25)" />
      <path d="M150 214q-6-46-2-90M170 214q8-42 2-94M152 160q-34-16-52-44M168 150q32-14 52-40M160 140v-50" stroke={TRUNK} strokeWidth="14" strokeLinecap="round" fill="none" />
      <path d="M150 214q-6-46-2-90" stroke="#7A5240" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".6" />
      <path d="M138 214q12-22 22-6q10-16 24 6z" fill={TRUNK} />
      <Crown x={90} y={104} r={50} /><Crown x={230} y={106} r={50} /><Crown x={160} y={70} r={62} />

      {/* lamp light on the plaza */}
      <ellipse cx="22" cy="276" rx="44" ry="10" fill="url(#tw-pool)" /><ellipse cx="298" cy="276" rx="44" ry="10" fill="url(#tw-pool)" />
      <ellipse cx="160" cy="266" rx="150" ry="12" fill="rgba(70,35,15,.25)" />

      {/* the plinth: top face in perspective with joints, side faces in shade, a front face, a low step */}
      <path d={`M${F.l} ${F.y}H${F.r}L${T.r} ${T.y}H${T.l}z`} fill="url(#tw-platform)" />
      <g stroke="rgba(120,95,60,.3)" strokeWidth="1.2">
        <path d={`M${(F.l + T.l) / 2} ${(F.y + T.y) / 2}H${(F.r + T.r) / 2}`} />
        {[0.25, 0.5, 0.75].map((u) => <path key={u} d={`M${T.l + u * (T.r - T.l)} ${T.y}L${F.l + u * (F.r - F.l)} ${F.y}`} />)}
      </g>
      <path d={`M${T.l} ${T.y}H${T.r}`} stroke="#F2E8D4" strokeWidth="2" />
      <ellipse cx="160" cy="223" rx="26" ry="4.5" fill="rgba(60,30,15,.3)" />
      <rect x={F.l} y={F.y} width={F.r - F.l} height={F.b - F.y} fill={STONE} />
      <rect x={F.l} y={F.y} width={F.r - F.l} height="3" fill="#EDE2CB" />
      <g stroke={STONE_DK} strokeWidth="1.5"><path d={`M${F.l} ${F.y + 14}H${F.r}M108 ${F.y}v14M160 ${F.y}v14M212 ${F.y}v14M82 ${F.y + 14}v14M134 ${F.y + 14}v14M186 ${F.y + 14}v14M238 ${F.y + 14}v14`} /></g>
      <rect x={F.l} y={F.b - 6} width={F.r - F.l} height="6" fill="rgba(70,45,20,.2)" />
      <path d={`M${F.l - 12} ${F.b}h${F.r - F.l + 24}v12H${F.l - 12}z`} fill={STONE_DK} />
      <path d={`M${F.l - 12} ${F.b}h${F.r - F.l + 24}l-6 -4H${F.l - 6}z`} fill="#D3C3A3" />
      <rect x={F.l - 12} y={F.b + 8} width={F.r - F.l + 24} height="4" fill="rgba(70,45,20,.25)" />
      {[F.l - 2, F.r + 2].map((x) => <g key={x}><ellipse cx={x} cy={F.b + 18} rx="15" ry="3" fill="rgba(70,35,15,.25)" /><path d={`M${x - 12} ${F.b + 4}h24l-3 14h-18z`} fill="#B5643E" /><path d={`M${x - 12} ${F.b + 4}h24v3h-24z`} fill="#8E4A2C" /><Marigolds x={x - 10} y={F.b} n={3} /></g>)}
      <Lamp x={22} y={278} h={164} /><Lamp x={298} y={278} h={164} />
    </svg>
  );
}
