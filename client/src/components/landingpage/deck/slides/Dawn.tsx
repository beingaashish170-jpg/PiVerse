import { useRef } from 'react';
import { Student } from '../../../illustrations/Students';
import { STUDENTS } from '../../../illustrations/studentIds';
import { BELTS, LABELS, MAP_H, OUTLINE, PINS } from '../nepalMap';
import Words from '../Words';
import { useWorld } from '../../../../world/stage';

/** The belts fill south to north; each pill in the copy lights up with its belt. */
const BELT_AT = { terai: 1700, pahad: 1880, himal: 2060 };

/** Where the emblem sits (centre, % of the pane). The symbols burst out from here when it lands. */
const EMBLEM = { x: 70, y: 22 };
/** Things a student meets on the route. Positions are authored, not random. */
const DRIFT = [
  { g: 'π', x: 56, y: 8, s: 2.2 },
  { g: '√x', x: 95, y: 36, s: 1.4 },
  { g: 'θ', x: 86, y: 6, s: 1.7 },
  { g: 'H₂O', x: 57, y: 38, s: 1.15 },
  { g: 'क', x: 52, y: 22, s: 1.8, ne: true },
  { g: 'Δ', x: 97, y: 18, s: 1.3 },
  { g: 'ABC', x: 83, y: 40, s: 1 },
];

/** Stop 1, dawn. The emblem drops and lands with a click; the word "clicks." lights up on that beat. */
export default function Dawn({ active }: { active: boolean }) {
  const emblem = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const world = useWorld(); // there the gate carries the emblem, and the valley is the map

  // the emblem leans toward the pointer a little (fine pointers only; CSS eases it)
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    cancelAnimationFrame(frame.current);
    const x = (e.clientX / window.innerWidth - 0.5) * 2, y = (e.clientY / window.innerHeight - 0.5) * 2;
    frame.current = requestAnimationFrame(() => {
      if (emblem.current) emblem.current.style.transform = `translate3d(${x * 14}px, ${y * 10}px, 0) rotate(${x * 3}deg)`;
    });
  };

  return (
    <div className={`dk-pane dawn${active ? ' on' : ''}`} onPointerMove={onMove}>
      {!world && <><ul className="dawn-drift" aria-hidden="true">
        {DRIFT.map((d, i) => (
          <li key={d.g} lang={d.ne ? 'ne' : undefined}
            style={{
              left: `${d.x}%`, top: `${d.y}%`, fontSize: `${d.s}rem`,
              '--fx': `${(EMBLEM.x - d.x) * 0.9}vw`, '--fy': `${(EMBLEM.y - d.y) * 0.7}dvh`,
              '--b': `${900 + [0, 60, 110, 150, 185, 215, 240][i]!}ms`, '--loop': `${-i * 2.3}s`,
            } as React.CSSProperties}>{d.g}</li>
        ))}
      </ul>

      <div className="dawn-emblem" aria-hidden="true">
        <span className="dawn-ring" />
        <div ref={emblem} className="dawn-lean"><img src="/images/PiVerseLogo.png" alt="" width="374" height="427" /></div>
      </div></>}

      <div className="dawn-copy">
        <h1 className="dawn-h"><Words text="Where it all" /> <span className="wd"><span className="dawn-click" style={{ '--d': '420ms' } as React.CSSProperties}>clicks.</span></span></h1>
        <p className="dawn-claim dk-in" style={{ '--d': '1000ms' } as React.CSSProperties}>
          <b className="dawn-stamp" style={{ '--d': '1150ms' } as React.CSSProperties}>NEB</b>
          <b className="dawn-stamp" style={{ '--d': '1260ms' } as React.CSSProperties}>CDC</b>
          <span>Nepal's school syllabus, played as a game.</span>
        </p>
        <p className="dawn-all dk-in" style={{ '--d': '1450ms' } as React.CSSProperties}>
          <span>One platform for students all over Nepal{world ? '.' : ':'}</span>
          {!world && LABELS.map((l) => (
            <b key={l.id} className={`dawn-belt is-${l.id}`} style={{ '--d': `${BELT_AT[l.id]}ms` } as React.CSSProperties}>{l.en} <i lang="ne">{l.ne}</i></b>
          ))}
        </p>
        <ul className="dawn-facts dk-in" style={{ '--d': '1500ms' } as React.CSSProperties}>
          <li className="is-open">Grade 10 SEE · open now</li>
          <li>Phone or laptop</li>
        </ul>
      </div>

      {!world && <figure className="dawn-map">
        <svg viewBox={`-8 -110 616 ${MAP_H + 118}`} role="img" aria-label="Map of Nepal in three belts, Himal, Pahad and Terai, with a student standing in each part of the country">
          <path className="map-base" d={OUTLINE} />
          {(['terai', 'pahad', 'himal'] as const).map((b) => (
            <path key={b} className={`map-belt is-${b}`} d={BELTS[b]} style={{ '--d': `${BELT_AT[b]}ms` } as React.CSSProperties} />
          ))}
          <path className="map-edge" d={OUTLINE} pathLength={1} />
          {LABELS.map((l) => (
            <text key={l.id} className={`map-label is-${l.id}`} x={l.x} y={l.y} style={{ '--d': `${BELT_AT[l.id] + 250}ms` } as React.CSSProperties}>
              {l.en} <tspan lang="ne">{l.ne}</tspan>
            </text>
          ))}
          {STUDENTS.map((id, i) => {
            const [x, y] = PINS[id];
            return (
              <g key={id} className="map-kid" style={{ '--d': `${2250 + [0, 110, 190, 250][i]!}ms` } as React.CSSProperties}>
                <ellipse className="map-pin" cx={x} cy={y} rx="11" ry="4" />
                <svg x={x - 30} y={y - 112} width="60" height="115" viewBox="0 0 120 230" overflow="visible"><Student id={id} /></svg>
              </g>
            );
          })}
        </svg>
      </figure>}
    </div>
  );
}
