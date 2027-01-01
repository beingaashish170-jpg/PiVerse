import { useEffect, useRef, useState } from 'react';
import { BOSS_PASS_MARK, LEVEL_STEPS } from '../../../../data/grade11Maths';
import { Student } from '../../../illustrations/Students';
import { Star } from '../../ui';
import { prefersReduced } from '../../motion';
import Words from '../Words';
import { useWorld } from '../../../../world/stage';

/*
 * The mountain is drawn in a 600×420 box. The trail is cut into legs that end at each camp,
 * so the hiker can walk a leg, stop at its camp, and walk the next. The last leg ends at the boss flag.
 */
const LEGS = [
  'M60 404 C110 392 150 360 186 338',
  'M186 338 C236 310 300 306 330 276',
  'M330 276 C300 248 232 246 222 214',
  'M222 214 C226 182 292 170 316 144',
  'M316 144 C328 118 326 96 334 70',
];
const CAMPS = [
  { x: 186, y: 338, stars: 3 },
  { x: 330, y: 276, stars: 2 },
  { x: 222, y: 214, stars: 3 },
  { x: 316, y: 144, stars: 1 },
];
const WAIT = 900; // ms for the mountain and trail to draw before the first step
const WALK = 1100; // ms per leg
const REST = 850; // ms at each camp: the five steps tick by
const TOP = 2200; // ms at the summit before the trek starts again
// one trek (WAIT + 5 walks + 4 rests ≈ 9.8 s) fits inside the stop's auto-advance hold, so the summit is always seen

/** Stop 3, noon. A chapter is a mountain: each camp is a level, the summit is the boss test. */
export default function Climb({ active }: { active: boolean }) {
  const world = useWorld(); // there the mountain itself is the picture
  const legs = useRef<(SVGPathElement | null)[]>([]);
  const hiker = useRef<HTMLDivElement>(null);
  const [camp, setCamp] = useState(0); // camps reached so far (5 = summit)
  const [step, setStep] = useState(-1); // which of the five steps is ticking at the current camp

  useEffect(() => {
    const el = hiker.current;
    if (!el) return;
    const place = (x: number, y: number, flip: boolean) => {
      el.style.left = `${(x / 600) * 100}%`;
      el.style.top = `${(y / 420) * 100}%`;
      el.style.setProperty('--flip', flip ? '-1' : '1');
    };
    if (!active || prefersReduced()) {
      // still frame: the hiker at camp 4 (reduced motion shows the first camps cleared, see `shown` below)
      const c = CAMPS[3]!;
      place(c.x, c.y, false);
      return;
    }
    let raf = 0, t0 = 0, last = 0, leg = 0, phase: 'wait' | 'walk' | 'rest' = 'wait';
    const lens = legs.current.map((p) => p?.getTotalLength() ?? 0);
    place(60, 404, false);
    const tick = (now: number) => {
      if (!t0) { t0 = now; setCamp(0); setStep(-1); }
      if (last && now - last > 250) t0 += now - last; // the tab was hidden: carry on where we were instead of jumping
      last = now;
      const t = now - t0;
      if (phase === 'wait' && t > WAIT) { phase = 'walk'; t0 = now; }
      else if (phase === 'walk') {
        const p = legs.current[leg];
        const k = Math.min(1, t / WALK);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        if (p) {
          const len = lens[leg]!;
          const a = p.getPointAtLength(e * len), b = p.getPointAtLength(Math.min(len, e * len + 2));
          place(a.x, a.y, b.x < a.x - 0.01);
        }
        if (k >= 1) { phase = 'rest'; t0 = now; setCamp(leg + 1); }
      } else if (phase === 'rest') {
        const atTop = leg === LEGS.length - 1;
        if (!atTop) setStep(Math.min(LEVEL_STEPS.length - 1, Math.floor(t / (REST / LEVEL_STEPS.length))));
        if (t > (atTop ? TOP : REST)) {
          setStep(-1);
          if (atTop) { leg = 0; setCamp(0); place(60, 404, false); }
          else leg += 1;
          phase = 'walk'; t0 = now;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); setCamp(0); setStep(-1); };
  }, [active]);

  const shown = prefersReduced() ? 4 : camp;

  return (
    <div className={`dk-pane climb${active ? ' on' : ''}`}>
      <div className="climb-copy">
        <h2 className="dk-h"><Words text="Every chapter" /> <span><Words text="is a mountain." start={260} /></span></h2>
        <p className="dk-ne dk-in" lang="ne" style={{ '--d': '520ms' } as React.CSSProperties}>हरेक पाठ, एउटा हिमाल।</p>
        <p className="dk-lead dk-in" style={{ '--d': '640ms' } as React.CSSProperties}>
          Each camp is a level with five steps. Clear the camps, pass the boss test at the summit, and the next chapter opens. Know it already? Go straight for the boss.
        </p>
        <ol className="climb-kit dk-in" style={{ '--d': '780ms' } as React.CSSProperties} aria-label="Five steps in every level">
          {LEVEL_STEPS.map((s, i) => <li key={s} className={i <= step ? 'is-done' : ''}><b aria-hidden="true">{i + 1}</b>{s}</li>)}
        </ol>
        <p className="climb-legend dk-in" style={{ '--d': '900ms' } as React.CSSProperties}>
          <span><Star size={14} /> 60%</span>
          <span><Star size={14} /><Star size={14} /> 80%</span>
          <span><Star size={14} /><Star size={14} /><Star size={14} /> 100%</span>
          <span className="climb-pass">Boss test: {BOSS_PASS_MARK}% to pass</span>
        </p>
      </div>

      {!world && <figure className="climb-mtn dk-in" style={{ '--d': '200ms' } as React.CSSProperties}>
        <svg viewBox="0 0 600 420" role="img" aria-label="Example chapter: a trail up a mountain past four level camps, with the boss test at the summit">
          <path className="mtn-back" d="M0 420 L90 300 L140 322 L200 250 L250 270 L300 180 L330 56 L380 150 L420 130 L480 220 L540 200 L600 270 L600 420Z" />
          <path className="mtn-lit" d="M330 56 L380 150 L420 130 L480 220 L540 200 L600 270 L600 420 L380 420 L360 250Z" />
          <path className="mtn-snow" d="M330 56 L300 120 L314 112 L326 128 L340 110 L356 124 L380 150 L358 106Z" />
          <path className="mtn-front" d="M0 420 L0 380 L70 350 L130 372 L220 330 L290 360 L380 318 L470 350 L540 324 L600 340 L600 420Z" />
          {LEGS.map((d, i) => <path key={i} className="mtn-trail" d={d} pathLength={1} style={{ '--d': `${450 + i * 300}ms` } as React.CSSProperties} />)}
          {LEGS.map((d, i) => <path key={`l${i}`} ref={(el) => { legs.current[i] = el; }} d={d} fill="none" stroke="none" />)}
          {CAMPS.map((c, i) => (
            <g key={i} className={`mtn-camp${shown > i ? ' is-reached' : ''}`} transform={`translate(${c.x} ${c.y})`} style={{ '--d': `${900 + i * 170}ms` } as React.CSSProperties}>
              <path className="tent" d="M-16 0 L0 -24 L16 0Z" />
              <path className="door" d="M-4 0 L0 -9 L4 0Z" />
              <text y="18">Level {i + 1}</text>
              <g className="stars" transform="translate(0 -58)">
                {[0, 1, 2].map((s) => (
                  <g key={s} transform={`translate(${(s - 1) * 15} 0)`}>
                    <path className={s < c.stars ? 'on' : ''} style={{ '--s': s } as React.CSSProperties}
                      d="M0 -6.5 L1.9 -2 L6.6 -1.8 L3 1.2 L4.2 5.8 L0 3.2 L-4.2 5.8 L-3 1.2 L-6.6 -1.8 L-1.9 -2Z" />
                  </g>
                ))}
              </g>
            </g>
          ))}
          <g className={`mtn-boss${shown >= 5 ? ' is-reached' : ''}`} transform="translate(334 60)">
            <path className="pole" d="M0 6 V-42" />
            <path className="flag" d="M0 -42 h40 l-9 10 9 10 H0z" />
            <text x="46" y="-26">Boss test</text>
          </g>
        </svg>
        <div ref={hiker} className="climb-hiker" aria-hidden="true"><Student id="gurung" /></div>
        <figcaption className="climb-eg">Example chapter route</figcaption>
      </figure>}
    </div>
  );
}
