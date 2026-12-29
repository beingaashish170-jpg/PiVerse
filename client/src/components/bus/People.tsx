/**
 * The people on the bus, drawn at full size (a head is about 136 units across) with their origin at the top centre
 * of the seat back in front of them, so a row's seat backs, drawn after them, hide everything below the backrest.
 *
 * Feature passengers have turned round in their seats to face you: shoulders and folded arms on the backrest, eyes
 * that blink, a prop that says what they are for. Ordinary passengers face the front, so you see the backs of their
 * heads. The driver sits in his cab, one hand on the wheel, looking back over his shoulder.
 */
import type { ReactNode } from 'react';

const INK = '#2B1E18';

type Hair = 'short' | 'side' | 'bun' | 'pony' | 'topi' | 'cap' | 'long' | 'shawl';

/** A face looking at you: ears, cheeks, eyes that blink, brows, nose and a smile; hair and hat on top. */
export function Face({ skin, hair, hairC = '#1D1714', glasses = false, stubble = false, mustache = false, blink = 0, hat = '#7A2B2B' }: {
  skin: string; hair: Hair; hairC?: string; glasses?: boolean; stubble?: boolean; mustache?: boolean; blink?: number; hat?: string;
}) {
  return (
    <g>
      {hair === 'long' && <path d="M-74 -10q-6 90 10 120h128q16-30 10-120z" fill={hairC} />}
      {hair === 'pony' && <path d="M58 -40q50 10 40 80q-6 30-26 40q16-40-4-90z" fill={hairC} />}
      <ellipse cx="-66" cy="6" rx="12" ry="18" fill={skin} /><ellipse cx="66" cy="6" rx="12" ry="18" fill={skin} />
      <ellipse cx="0" cy="0" rx="64" ry="72" fill={skin} />
      <ellipse cx="0" cy="40" rx="50" ry="26" fill="rgba(120,50,30,.08)" />
      {stubble && <path d="M-46 30q46 50 92 0q-8 40-46 44q-38-4-46-44z" fill="rgba(40,25,20,.22)" />}
      <circle cx="-34" cy="28" r="10" fill="#E88A7A" opacity=".35" /><circle cx="34" cy="28" r="10" fill="#E88A7A" opacity=".35" />
      <g className="bus-eyes" style={{ animationDelay: `${-blink}s` }}>
        <ellipse cx="-24" cy="4" rx="7.5" ry="9" fill={INK} /><ellipse cx="24" cy="4" rx="7.5" ry="9" fill={INK} />
        <circle cx="-21" cy="0" r="2.6" fill="#fff" /><circle cx="27" cy="0" r="2.6" fill="#fff" />
      </g>
      <path d="M-38 -16q14-9 28-2M10 -18q14-7 28 2" stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M-2 10q-6 14 4 18" stroke="rgba(80,40,25,.45)" strokeWidth="4" strokeLinecap="round" fill="none" />
      {mustache ? <path d="M-24 34q12-10 24-2q12-8 24 2q-12 6-24 2q-12 4-24-2z" fill={INK} /> : null}
      <path d="M-18 42q18 16 36 0" stroke="#7A2B2B" strokeWidth="5" strokeLinecap="round" fill="none" />
      {glasses && <g stroke="#3A3440" strokeWidth="4" fill="rgba(220,235,255,.18)"><circle cx="-24" cy="4" r="17" /><circle cx="24" cy="4" r="17" /><path d="M-7 2h14M-41 0l-22 -6M41 0l22 -6" fill="none" /></g>}
      {/* hair and hats */}
      {(hair === 'short' || hair === 'cap') && <path d="M-66 -10q-4-70 66-74q70 4 66 74q-10-30-30-38q-30 14-72 6q-20 12-30 32z" fill={hairC} />}
      {hair === 'side' && <path d="M-66 -4q-6-76 66-78q74 0 68 70q-26-36-82-40q-30 16-52 48z" fill={hairC} />}
      {(hair === 'bun' || hair === 'pony' || hair === 'long') && <path d="M-66 -2q-6-76 66-78q74 2 66 78q-20-44-66-50q-46 6-66 50z" fill={hairC} />}
      {hair === 'bun' && <circle cx="0" cy="-82" r="26" fill={hairC} />}
      {hair === 'topi' && <><path d="M-60 -24q0-30 60-34q60 4 60 34z" fill={hairC} /><path d="M-62 -26l10-52h104l10 52z" fill="#E9DCC4" /><g stroke={hat} strokeWidth="4" opacity=".8"><path d="M-50 -40h100M-46 -56h92M-42 -70h84" strokeDasharray="6 8" /></g></>}
      {hair === 'cap' && <><path d="M-66 -24q2-56 66-58q64 2 66 58z" fill={hat} /><path d="M-70 -22h96q22 2 20 10h-116z" fill={hat} /><path d="M-70 -22h96" stroke="rgba(0,0,0,.2)" strokeWidth="3" /></>}
      {hair === 'shawl' && <path d="M-80 10q-10-96 80-100q90 4 80 100q-6 50-30 70q8-60-50-104q-58 44-50 104q-24-20-30-70z" fill={hat} />}
    </g>
  );
}

/** The back of a head seen from behind, with the shoulders of a passenger facing the front. */
export function BackPassenger({ skin = '#B9784C', hair, hairC = '#1D1714', top, hat = '#C0504D', small = false }: { skin?: string; hair: Hair; hairC?: string; top: string; hat?: string; small?: boolean }) {
  const k = small ? 0.82 : 1;
  return (
    <g transform={`scale(${k})`}>
      <path d="M-98 20q0-60 50-70h96q50 10 50 70v40h-196z" fill={top} />
      <path d="M-30 -50h60v14h-60z" fill={skin} />
      <ellipse cx="-62" cy="-118" rx="11" ry="17" fill={skin} /><ellipse cx="62" cy="-118" rx="11" ry="17" fill={skin} />
      <ellipse cx="0" cy="-124" rx="62" ry="72" fill={hair === 'topi' || hair === 'shawl' ? hairC : skin} />
      {hair !== 'shawl' && <path d="M-64 -112q-6-86 64-86q70 0 64 86q-10 30-20 40h-88q-12-10-20-40z" fill={hairC} />}
      {hair === 'pony' && <><circle cx="0" cy="-160" r="12" fill="#E85A8A" /><path d="M-10 -158q-16 60 10 100q20-40-4-100z" fill={hairC} /></>}
      {hair === 'bun' && <circle cx="0" cy="-150" r="28" fill={hairC} />}
      {hair === 'long' && <path d="M-60 -110q-10 90 10 130h100q20-40 10-130z" fill={hairC} />}
      {hair === 'topi' && <path d="M-62 -150l10-56h104l10 56z" fill="#E9DCC4" />}
      {hair === 'cap' && <path d="M-66 -150q2-60 66-62q64 2 66 62z" fill={hat} />}
      {hair === 'shawl' && <path d="M-78 -100q-8-110 78-112q86 2 78 112q-4 70-30 100h-96q-26-30-30-100z" fill={hat} />}
      <path d="M-98 20q0-60 50-70" stroke="rgba(0,0,0,.12)" strokeWidth="6" fill="none" />
    </g>
  );
}

/** A passenger turned round to face you: shoulders, folded arms resting on the backrest, the face, and a prop. */
export function TurnedPassenger({ skin, top, sleeve = top, face, prop, below }: { skin: string; top: string; sleeve?: string; face: ReactNode; prop?: ReactNode; below?: ReactNode }) {
  return (
    <g>
      <g className="bus-sway">
        {below}
        <path d="M-104 8q0-68 58-80h92q58 12 58 80z" fill={top} /> {/* stops at the backrest: what is below it is never seen, and must not take clicks */}
        <path d="M-22 -72q22 22 44 0v14q-22 20-44 0z" fill={skin} />
        <g transform="translate(0 -170)">{face}</g>
        {prop}
      </g>
      {/* forearms crossed on the backrest */}
      <path d="M-118 -6q30-22 110-10l14 20q-70 6-120 2z" fill={sleeve} /><path d="M118 -6q-30-22-110-10l-14 20q70 6 120 2z" fill={sleeve} />
      <ellipse cx="-8" cy="2" rx="18" ry="12" fill={skin} /><ellipse cx="8" cy="0" rx="18" ry="12" fill={skin} />
    </g>
  );
}

/* ---------- the feature passengers ---------- */

/** Chiya dai: a warm jacket and a muffler, stubble, and a steaming glass of milky chiya held up to you. */
export function ChiyaDai() {
  const skin = '#B9784C';
  return (
    <TurnedPassenger skin={skin} top="#7A4A2E" sleeve="#6B3F27"
      face={<Face skin={skin} hair="side" stubble blink={1.3} />}
      below={<path d="M-60 -76q60 30 120 0l6 22q-66 30-132 0z" fill="#C0504D" />}
      prop={
        <g transform="translate(78 -66)">
          <path d="M-12 -52h44l-6 66h-32z" fill="rgba(255,255,255,.55)" stroke="rgba(255,255,255,.9)" strokeWidth="3" />
          <path d="M-9 -36h38l-5 48h-28z" fill="#C98A4B" /><path d="M-9 -36h38" stroke="#E8C08A" strokeWidth="4" />
          <g className="sc-steam" stroke="rgba(255,255,255,.9)" strokeWidth="5" fill="none" strokeLinecap="round"><path d="M0 -62q-10-14 0-28t0-28" /><path d="M18 -64q-10-14 0-28" /></g>
          <ellipse cx="-10" cy="-8" rx="16" ry="20" fill={skin} />
        </g>
      } />
  );
}

const NEWS_SKIN = '#C68A5A';
/** His face on its own, for the bubble he talks from on a phone. */
export const UncleFace = () => <Face skin={NEWS_SKIN} hair="topi" hairC="#9A9A9A" glasses mustache blink={2.4} />;

/** Uncle in a Dhaka topi and glasses, a newspaper open in both hands: its back page is the results table. He lowers it to talk (CSS, .pv.is-news). */
export function NewsUncle() {
  const skin = NEWS_SKIN;
  return (
    <TurnedPassenger skin={skin} top="#5B6C8C" sleeve="#4C5C7A"
      face={<g className="nu-head"><UncleFace /></g>}
      prop={
        <g className="nu-paper"><g transform="translate(0 -40)">
          <path d="M-150 -60l146 -8v104l-146 6z" fill="#F4EFE2" /><path d="M150 -60l-146 -8v104l146 6z" fill="#EAE3D2" />
          <path d="M-4 -68v104" stroke="#C9BFA8" strokeWidth="3" />
          <text x="-78" y="-36" textAnchor="middle" className="bus-t" fontSize="22" fill="#B3222A">अंक बोर्ड</text>
          {[0, 1, 2, 3].map((i) => <g key={i}><circle cx="-128" cy={-14 + i * 15} r="5" fill={['#FFB534', '#C9CBD8', '#D69A6A', '#8FA0C8'][i]} /><rect x="-118" y={-18 + i * 15} width={96 - i * 14} height="7" rx="3" fill="#2F3A6B" opacity=".75" /></g>)}
          {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="14" y={-52 + i * 16} width={120 - (i % 2) * 30} height="6" rx="3" fill="#8A8070" opacity=".6" />)}
          <ellipse cx="-150" cy="-10" rx="16" ry="20" fill={skin} /><ellipse cx="150" cy="-10" rx="16" ry="20" fill={skin} />
        </g></g>
      } />
  );
}

/** A school student in uniform: white shirt, striped tie, blue sweater, a gold medal on a red ribbon round her neck. */
export function MedalStudent() {
  const skin = '#D09A6C';
  return (
    <TurnedPassenger skin={skin} top="#2F5BB7" sleeve="#284F9E"
      face={<Face skin={skin} hair="pony" blink={0.6} />}
      below={<><path d="M-30 -72l30 40 30 -40z" fill="#fff" /><path d="M-6 -44h12l4 50h-20z" fill="#B3222A" /><path d="M-6 -30h12M-7 -14h14" stroke="#F2C14E" strokeWidth="3" /></>}
      prop={
        <g>
          <path d="M-40 -74l40 70 40 -70" stroke="#D32F37" strokeWidth="12" fill="none" />
          <circle cx="0" cy="14" r="26" fill="#FFB534" stroke="#C98A1B" strokeWidth="4" /><circle cx="0" cy="14" r="15" fill="none" stroke="#FFE29A" strokeWidth="3" />
          <path d="M-6 8h12M0 2v18" stroke="#C98A1B" strokeWidth="3" /><circle cx="-9" cy="5" r="5" fill="#fff" opacity=".6" />
          <path d="M84 -70q30 6 30 70" stroke="#2B2B33" strokeWidth="10" fill="none" />
        </g>
      } />
  );
}

/** Office didi: a kurta and shawl, hair in a bun, glasses, holding up a file with the π mark. */
export function OfficeDidi() {
  const skin = '#C99064';
  return (
    <TurnedPassenger skin={skin} top="#3E8E6A" sleeve="#357A5B"
      face={<Face skin={skin} hair="bun" glasses blink={3.1} />}
      below={<path d="M-104 -10q40-70 104-62q64-8 104 62" stroke="#E9DCC4" strokeWidth="16" fill="none" />}
      prop={
        <g transform="translate(-92 -88) rotate(-8)">
          <rect x="-46" y="-30" width="92" height="118" rx="6" fill="#F2C14E" /><rect x="-46" y="-30" width="92" height="14" rx="4" fill="#D9A93A" />
          <circle cx="0" cy="22" r="22" fill="#FDFBF5" stroke="#17205A" strokeWidth="4" />
          <path d="M-14 16h28M-8 16v18M8 16v12q0 6 6 6" stroke="#17205A" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M-30 58h60M-30 70h44" stroke="#9A7A2A" strokeWidth="4" />
          <ellipse cx="34" cy="72" rx="16" ry="18" fill={skin} />
        </g>
      } />
  );
}

/** The driver in his cab: cap, mustache, checked shirt, one hand on the wheel, turned to look back down the bus with a grin. */
export function Driver() {
  const skin = '#B07448';
  return (
    <g>
      <g className="bus-sway">
        <path d="M-110 120q0-110 60-130h100q60 20 60 130z" fill="#B8863A" />
        <g stroke="rgba(90,50,20,.35)" strokeWidth="6">{[-80, -40, 0, 40, 80].map((x) => <path key={x} d={`M${x} 0v120`} />)}{[30, 70, 110].map((y) => <path key={y} d={`M-110 ${y}h220`} />)}</g>
        <path d="M-24 -14q24 22 48 0v16q-24 20-48 0z" fill={skin} />
        <g transform="translate(-6 -100) rotate(-6)"><Face skin={skin} hair="cap" hat="#2F5BB7" mustache blink={4.2} /></g>
      </g>
      <ellipse cx="-150" cy="96" rx="84" ry="84" fill="none" stroke="#2C2A33" strokeWidth="18" />
      <path d="M-150 96l-60 30M-150 96l60 30M-150 96v-84" stroke="#2C2A33" strokeWidth="10" />
      <circle cx="-150" cy="96" r="18" fill="#3A3744" />
      <ellipse cx="-214" cy="70" rx="20" ry="16" fill={skin} />
    </g>
  );
}
