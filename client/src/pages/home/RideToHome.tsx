import { useEffect, useRef, useState } from 'react';
import { Flags, Pagoda, Stupa } from '../../components/illustrations/Landmarks';
import { Student } from '../../components/illustrations/Students';
import type { GuideId } from '../../features/auth';

/** Buildings for one stretch of Kathmandu street, drawn once and repeated, with a temple and the stupa between them. */
const HOUSES = [
  { x: 252, w: 90, h: 190, c: 'h2' }, { x: 350, w: 110, h: 150, c: 'h3' }, { x: 468, w: 120, h: 210, c: 'h1' },
  { x: 596, w: 100, h: 140, c: 'h2' }, { x: 704, w: 72, h: 180, c: 'h3' }, { x: 904, w: 96, h: 160, c: 'h1' },
];
function Street() {
  return (
    <svg viewBox="0 0 1000 260" preserveAspectRatio="xMinYMax meet" className="street">
      {HOUSES.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={260 - b.h} width={b.w} height={b.h} className={b.c} />
          {Array.from({ length: Math.floor((b.h - 30) / 44) }, (_, r) => Array.from({ length: Math.floor(b.w / 36) }, (_, k) => (
            <rect key={`${r}-${k}`} x={b.x + 12 + k * 36} y={260 - b.h + 18 + r * 44} width="18" height="24" rx="9" ry="3" className="win" />
          )))}
        </g>
      ))}
      {/* a temple and Boudhanath stupa in the gaps between the houses, prayer flags strung to the roofs */}
      {/* placed left and right of centre, so the parked bus doesn't hide them */}
      <Flags d="M128 129Q64 160 0 180" /><Flags d="M128 129Q190 106 256 86" />
      <Stupa x={128} base={260} scale={0.85} />
      <Pagoda x={840} base={260} scale={1} />
      {[390, 720].map((x) => <rect key={x} x={x} y="40" width="6" height="220" className="pole" />)}
      <path d="M0 70Q195 110 393 76T723 80T1000 72M0 84Q200 128 393 90T723 96T1000 86" className="wires" />
    </svg>
  );
}
function Skyline() {
  return (
    <svg viewBox="0 0 1000 200" preserveAspectRatio="xMinYMax meet" className="skyline">
      <path d="M0 200V120h60v-30h50v50h70V80h40v-20h60v60h80v-50h90v70h60V90h70v30h80V70h60v50h80v-40h100v120z" className="far" />
    </svg>
  );
}

/**
 * After log-in or sign-up: the student's character rides the microbus through Kathmandu to the Home stop,
 * then the bus door opens into the home page. About 3 seconds; Skip, Escape or a click ends it early.
 */
export default function RideToHome({ guide, onDone }: { guide: GuideId; onDone: () => void }) {
  const [phase, setPhase] = useState<'drive' | 'arrive' | 'open'>('drive');
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; onDone(); };

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('arrive'), 2050);
    const t2 = window.setTimeout(() => setPhase('open'), 2450);
    const t3 = window.setTimeout(finish, 3200);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') finish(); };
    window.addEventListener('keydown', esc);
    document.documentElement.classList.add('locked');
    return () => { [t1, t2, t3].forEach(clearTimeout); window.removeEventListener('keydown', esc); document.documentElement.classList.remove('locked'); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`ride ${phase}`} role="dialog" aria-modal="true" aria-label="Riding to PiVerse">
      <p className="sr-only" aria-live="polite">{phase === 'drive' ? 'Riding to PiVerse' : 'Arrived at PiVerse'}</p>
      <div className="ride-sun" aria-hidden="true" />
      <div className="ride-layer ride-far" aria-hidden="true"><Skyline /><Skyline /><Skyline /></div>
      <div className="ride-layer ride-near" aria-hidden="true">
        <Street /><Street /><Street />
        <div className="ride-stop"><span className="rs-board"><b>PIVERSE</b><span lang="ne">पाइभर्स</span></span><i /></div>
      </div>
      <div className="ride-road" aria-hidden="true"><i /></div>

      <div className="ride-bus" aria-hidden="true">
        <div className="rb-shake">
          <svg viewBox="0 0 300 150" className="rb-svg">
            <rect x="14" y="22" width="270" height="98" rx="20" className="van-body" />
            <path d="M14 70h270" className="van-stripe" />
            <rect x="125" y="6" width="160" height="20" rx="5" className="van-board" />
            <text x="205" y="21" textAnchor="middle" className="van-board-t">पाइभर्स · PIVERSE</text>
            <path d="M282 42q-4-16-22-18h-20v42h42z" className="van-glass" />
            <rect x="26" y="34" width="44" height="32" rx="5" className="van-glass" />
            <rect x="80" y="34" width="44" height="32" rx="5" className="van-glass" />
            <rect x="188" y="34" width="44" height="32" rx="5" className="van-glass" />
            <rect x="130" y="30" width="52" height="88" rx="4" className="van-door rb-door" />
            <circle cx="276" cy="92" r="5" className="van-light" />
            <g className="rb-wheel"><circle cx="66" cy="122" r="20" className="van-wheel" /><circle cx="66" cy="122" r="8" className="van-hub" /><path d="M66 114v16M58 122h16" className="spoke" /></g>
            <g className="rb-wheel"><circle cx="232" cy="122" r="20" className="van-wheel" /><circle cx="232" cy="122" r="8" className="van-hub" /><path d="M232 114v16M224 122h16" className="spoke" /></g>
          </svg>
          {/* the rider, seen through the window behind the driver */}
          <span className="rb-window"><Student id={guide} /></span>
        </div>
      </div>

      <p className="ride-caption" aria-hidden="true"><span lang="ne">{phase === 'drive' ? 'अर्को स्टप: पाइभर्स' : 'पाइभर्समा स्वागत छ!'}</span>{phase === 'drive' ? 'Next stop: PiVerse' : 'Welcome to PiVerse'}</p>
      <button className="skip" onClick={finish}>Skip</button>
    </div>
  );
}
