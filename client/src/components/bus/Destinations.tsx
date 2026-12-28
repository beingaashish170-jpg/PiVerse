import { useEffect, useRef } from 'react';
import { Flags, Pagoda } from '../illustrations/Landmarks';
import { Crown } from '../town/Trees';
import { DESTINATIONS, type Destination } from '../../pages/piverse/placeList';
import { ROOF, ROOF_DK, ROOF_LT, WOOD, WOOD_DK, WOOD_LT } from '../town/palette';

/**
 * The two route boards hanging by the driver, like the ones on every bus in Nepal: a cold blue enamel plate for the
 * mountain, a carved wooden one under a tiled roof for the Training Centre. The driver flips the one you name to face
 * the road (CSS, .db.is-picked) and then the bus sets off.
 */
export default function Destinations({ picked, onPick }: { picked: Destination | null; onPick: (d: Destination) => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className={`dbs${picked ? ' has-pick' : ''}`}>
      {(Object.keys(DESTINATIONS) as Destination[]).map((d) => {
        const { en, ne, ask, does } = DESTINATIONS[d];
        return (
          <button key={d} ref={d === 'trek' ? first : undefined} type="button" className={`db is-${d}${picked === d ? ' is-picked' : ''}`} disabled={!!picked} onClick={() => onPick(d)}>
            <span className="db-ropes" aria-hidden="true" />
            <span className="db-plate">
              {d === 'trek' ? <TrekArt /> : <CentreArt />}
              <span className="db-text">
                <b className="db-name">{en} <span lang="ne">{ne}</span></b>
                <span className="db-ask">{ask}</span>
                <span className="db-does">{does}</span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function TrekArt() {
  return (
    <svg className="db-art" viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <path d="M0 0h360v150H0z" fill="#8DB9F0" /><circle cx="292" cy="34" r="17" fill="#FFF1D2" />
      <path d="M0 120L70 58l40 30 74-78 66 70 34-26 76 62v34H0z" fill="#4C5FB0" /><path d="M184 10l-34 36 18-5 12 12 14-12 24 4z" fill="#fff" /><path d="M70 58L50 76l12-3 9 7 9-9zM284 54l-17 15 12-3 8 7 10-9z" fill="#fff" />
      <path d="M0 150v-26q90-26 180-10t180-10v46z" fill="#EEF3FB" />
      {/* the trail, camp by camp, to the top */}
      <path d="M58 146q80-10 96-30t-10-34 32-30 8-34" fill="none" stroke="#FFB534" strokeWidth="4" strokeDasharray="1 9" strokeLinecap="round" />
      {[[152, 118], [146, 84], [176, 52]].map(([x, y]) => <path key={y} d={`M${x! - 10} ${y! + 6}l10-15 10 15z`} fill="#E0703E" />)}
      <path d="M184 14V-6" stroke="#5A5A66" strokeWidth="2.5" /><path d="M185 2h15l-5 5 5 5h-15z" fill="#D32F37" />
      <Flags d="M-10 30Q90 74 176 16" />
    </svg>
  );
}

function CentreArt() {
  return (
    <svg className="db-art" viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <path d="M0 0h360v150H0z" fill="#F6E3BC" /><path d="M0 92q90-34 180-16t180-14v88H0z" fill="#B4C082" /><path d="M0 112q90-20 180-8t180-10v56H0z" fill="#93A95F" />
      <Pagoda x={312} base={124} scale={0.36} />
      <path d="M34 124l4-34h8l4 34z" fill={WOOD_DK} /><Crown x={42} y={70} r={26} />
      {/* the school: lit classrooms, and students' books on the step */}
      <path d="M96 66h168v62H96z" fill="#E9D2A8" /><path d="M96 116h168v12H96z" fill="#B9A584" />
      <path d="M84 40h192l22 28H62z" fill={ROOF} /><path d="M62 66h236v5H62z" fill={ROOF_DK} /><path d="M76 50h208M69 59h222" stroke={ROOF_LT} strokeWidth="2" />
      {[108, 218].map((x) => <g key={x}><path d={`M${x} 80h34v28h-34z`} fill={WOOD_DK} /><path d={`M${x + 4} 84h26v20h-26z`} fill="#FFD36B" /><path d={`M${x + 17} 84v20M${x + 4} 94h26`} stroke={WOOD} strokeWidth="2.5" /></g>)}
      <path d="M160 78h40v50h-40z" fill={WOOD_DK} /><path d="M165 83h30v45h-30z" fill="#FFD36B" /><path d="M165 83l-13 5v44l13-4zM195 83l13 5v44l-13-4z" fill={WOOD_LT} />
      <path d="M0 128h360v22H0z" fill="#D5C4A2" /><path d="M0 128h360v3H0z" fill="#B9A584" />
      <path d="M118 134h26v5h-26z" fill="#D3283A" /><path d="M121 129h26v5h-26z" fill="#2F5BB7" /><path d="M224 140q12-7 24-1 12-6 24 1v-12q-12-6-24 1-12-7-24-1z" fill="#fff" stroke="#CDB083" />
    </svg>
  );
}
