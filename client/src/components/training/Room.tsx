import type { Session } from '../../features/learning/training';
import { Grain } from '../town/Shapes';
import { GLOW, NIGHT, WOOD, WOOD_DK, WOOD_LT } from '../town/palette';

/** What's inside each of a chapter's three rooms: a cinema, a library, a workshop. Drawn to one floor line, 190 high. */
export default function Room({ session }: { session: Session }) {
  return (
    <svg className="rm-art" viewBox="0 0 300 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      {session === 'videos' ? <Cinema /> : session === 'concepts' ? <Library /> : <Workshop />}
      <path d="M0 176h300v14H0z" fill={WOOD} /><path d="M0 176h300v3H0z" fill={WOOD_LT} /><Grain x={0} y={179} w={300} h={11} n={2} />
    </svg>
  );
}

function Cinema() {
  return (
    <>
      <path d="M0 0h300v190H0z" fill="#26306E" /><path d="M0 0h300v14H0z" fill={NIGHT} />
      <path d="M150 178L62 34h176z" fill="#FFE9B8" opacity=".12" />
      <path d="M58 26h184v104H58z" fill="#0D0F1A" /><path d="M64 32h172v92H64z" fill="#8DB9F0" />
      <path d="M64 124V96l34-30 22 20 34-40 40 42 18-14 24 20v30z" fill="#4C5FB0" /><path d="M154 46l-14 17 10-3 6 7 6-6 9 2z" fill="#fff" />
      <circle cx="150" cy="80" r="21" fill={GLOW} /><path d="M144 69v22l18-11z" fill={NIGHT} />
      {/* three stools and the projector */}
      {[52, 214, 256].map((x) => <g key={x}><path d={`M${x - 14} 152h28v6h-28z`} fill={WOOD_LT} /><path d={`M${x - 10} 158l-3 18M${x + 10} 158l3 18`} stroke={WOOD_DK} strokeWidth="4" /></g>)}
      <path d="M136 156h28v14h-28z" fill="#5A5A66" /><circle cx="150" cy="160" r="5" fill="#FFE9B8" /><path d="M140 170l-6 6M160 170l6 6" stroke="#5A5A66" strokeWidth="3" />
    </>
  );
}

const SPINES = ['#D3283A', '#2F5BB7', '#E9D2A8', '#2F9A5B', '#FFB534', '#7A4A8E', '#1F8A8A', '#F7F2EA'];
function Library() {
  return (
    <>
      <path d="M0 0h300v190H0z" fill="#F0DDB6" /><path d="M0 0h300v10H0z" fill={WOOD_DK} />
      <path d="M22 26h152v92H22z" fill={WOOD_DK} /><path d="M28 32h140v36H28zM28 74h140v38H28z" fill="#5C3D2A" />
      {[...Array(12).keys()].map((i) => <rect key={i} x={32 + i * 11} y={40 + ((i * 5) % 9)} width="9" height={28 - ((i * 5) % 9)} fill={SPINES[i % 8]} />)}
      {[...Array(9).keys()].map((i) => <rect key={i} x={32 + i * 11} y={81 + ((i * 7) % 8)} width="9" height={31 - ((i * 7) % 8)} fill={SPINES[(i + 3) % 8]} />)}
      <path d="M136 112l20-28 7 5-18 23z" fill="#D3283A" />
      {/* a carved window with the afternoon in it */}
      <path d="M200 24h72v70h-72z" fill={WOOD_DK} /><path d="M208 32h56v54h-56z" fill="#BFDCEB" /><path d="M208 86V70l16-12 12 9 12-14 16 16v17z" fill="#93A95F" /><path d="M236 32v54M208 59h56" stroke={WOOD} strokeWidth="4" />
      {/* the open book on the desk */}
      <path d="M96 142h186v8H96z" fill={WOOD_LT} /><path d="M108 150v26M270 150v26" stroke={WOOD_DK} strokeWidth="7" />
      <path d="M150 141q20-11 40-2 20-9 40 2v-24q-20-9-40 1-20-10-40-1z" fill="#fff" stroke="#CDB083" strokeWidth="1.5" /><path d="M190 118v21" stroke="#CDB083" strokeWidth="1.5" />
      <path d="M158 122q12-4 25 0M158 128q12-4 25 0M158 134q9-3 17-1M198 122q12-4 25 0M198 128q12-4 25 0" stroke="#8A93BD" strokeWidth="2" fill="none" />
      <path d="M254 142v-22M254 120l-14-12" stroke="#5A5A66" strokeWidth="3.5" /><path d="M232 112l12-12 8 10-10 8z" fill={GLOW} />
    </>
  );
}

function Workshop() {
  return (
    <>
      <path d="M0 0h300v190H0z" fill="#DCCBAA" /><path d="M0 0h300v10H0z" fill={WOOD_DK} />
      <path d="M0 118h300v58H0z" fill="#C4AE85" />
      {/* the board: a problem taken apart, step by step */}
      <path d="M28 24h176v100H28z" fill={WOOD_DK} /><path d="M35 31h162v86H35z" fill="#2E5B4C" />
      <g stroke="#F7F2EA" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M52 100l34-52 34 52z" /><path d="M86 48v52" strokeDasharray="4 5" /><path d="M86 92h8v8" />
        <path d="M136 50h46M136 68h34M136 86h40" opacity=".75" />
      </g>
      <path d="M134 98h48" stroke={GLOW} strokeWidth="4" strokeLinecap="round" />
      <path d="M40 117h60v5H40z" fill={WOOD_LT} /><path d="M46 113h14v4H46z" fill="#fff" />
      {/* tools on the wall, and the bench */}
      <path d="M226 30l44 44h-44z" fill="none" stroke={GLOW} strokeWidth="6" /><path d="M240 92l12-26 12 26M247 80h10" stroke="#5A5A66" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M150 138h136v9H150z" fill={WOOD_LT} /><path d="M162 147v29M274 147v29" stroke={WOOD_DK} strokeWidth="7" />
      <path d="M176 132h50v6h-50z" fill="#fff" /><path d="M182 128h50v5h-50z" fill="#8DB9F0" /><path d="M246 138v-18h16v18z" fill="#D3283A" /><path d="M250 120v-13M255 120v-17M259 120v-11" stroke={NIGHT} strokeWidth="2.6" />
    </>
  );
}
