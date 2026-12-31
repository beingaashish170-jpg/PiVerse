import { useEffect, useRef } from 'react';
import Icon from '../app/Icon';
import { Flags } from '../illustrations/Landmarks';
import { ROOF, ROOF_DK, ROOF_LT, WOOD_DK } from '../town/palette';
import { DESTINATIONS, type Destination } from '../../pages/piverse/placeList';
import { anchor } from '../../world/stage';

const ARMS: { d: Destination; icon: 'courses' | 'peak'; way: string }[] = [{ d: 'trek', icon: 'peak', way: 'way:1' }, { d: 'training', icon: 'courses', way: 'way:0' }];

/**
 * The fork in the road: a signpost with two arms. In the valley (`live`) the arms hang on the real post, the school's hill
 * on the left and the mountain at the end of the right-hand road; without 3D the same fork is drawn on the driver's map.
 * `onLook` says which way the student is looking, so the guide, and the camera, can look there too.
 */
export default function Destinations({ picked, onPick, onLook, live = false }: { picked: Destination | null; onPick: (d: Destination) => void; onLook?: (d: Destination | null) => void; live?: boolean }) {
  const first = useRef<HTMLButtonElement>(null), asked = useRef(false);
  useEffect(() => { // in the valley an arm can't take focus until it has been put in its place; and this first focus isn't the student looking that way
    let raf = 0; const until = performance.now() + 2000;
    const go = () => { first.current?.focus({ preventScroll: true }); if (document.activeElement !== first.current && performance.now() < until) raf = requestAnimationFrame(go); else asked.current = true; };
    go(); return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className={`fk${live ? ' is-live' : ''}${picked ? ' has-pick' : ''}`}>
      {!live && <Fork picked={picked} />}
      {ARMS.map(({ d, icon, way }) => {
        const { en, ne, does } = DESTINATIONS[d];
        return (
          <span key={d} className={`fk-pin is-${d}${live ? ' pin' : ''}`} {...(live ? { ref: anchor(way), 'data-keep': '' } : {})}>
            <button ref={d === 'trek' ? first : undefined} type="button" className={`db is-${d}${picked === d ? ' is-picked' : ''}`} disabled={!!picked} onClick={() => onPick(d)}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') onLook?.(d); }} onPointerLeave={() => onLook?.(null)} onFocus={(e) => { if (asked.current && e.currentTarget.matches(':focus-visible')) onLook?.(d); }} onBlur={() => onLook?.(null)}>
              <span className="db-plate">
                <Icon name={icon} size={30} />
                <span className="db-text">
                  <b className="db-name">{en} <span lang="ne">{ne}</span></b>
                  <span className="db-does">{does}</span>
                </span>
              </span>
            </button>
          </span>
        );
      })}
    </div>
  );
}

/** The driver's map: one road in, two roads out. */
function Fork({ picked }: { picked: Destination | null }) {
  return (
    <svg className={`fk-map${picked ? ` to-${picked}` : ''}`} viewBox="0 0 900 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <path d="M0 0h900v560H0z" fill="#A9CBF2" /><circle cx="470" cy="86" r="34" fill="#FFF1D2" />
      <path d="M430 300L560 150l44 34 96-132 92 118 40-34 68 74v110z" fill="#5A6CB6" /><path d="M700 52l-52 72 26-8 24 20 26-18 34 12zM560 150l-34 40 20-6 16 12 18-12z" fill="#fff" />
      <path d="M0 262q150-70 320-22t580-6v326H0z" fill="#8DB36A" /><path d="M0 330q210-66 420-14t480-30v274H0z" fill="#AFC97C" />
      {/* the school on its hill */}
      <path d="M44 262q130-86 268-6l20 46H30z" fill="#7FA65E" />
      <path d="M100 196h170v56H100z" fill="#F1E8DA" /><path d="M100 236h170v16H100z" fill="#D9A05B" /><path d="M86 168h198l28 32H58z" fill={ROOF} /><path d="M58 198h254v6H58z" fill={ROOF_DK} /><path d="M78 178h214M68 189h234" stroke={ROOF_LT} strokeWidth="2" />
      {[116, 172, 228].map((x) => <g key={x}><path d={`M${x} 208h28v44h-28z`} fill={WOOD_DK} /><path d={`M${x + 4} 212h20v40h-20z`} fill="#FFD36B" /></g>)}
      {/* the trail up the mountain */}
      <path className="fk-trail" d="M640 296q70-24 54-60t28-54-18-64 0-50" fill="none" stroke="#FFB534" strokeWidth="6" strokeDasharray="1 13" strokeLinecap="round" />
      {[[676, 262], [716, 196], [690, 134]].map(([x, y]) => <path key={y} d={`M${x! - 15} ${y! + 8}l15-22 15 22z`} fill="#E0703E" />)}
      <path d="M700 52V22" stroke="#5A5A66" strokeWidth="3" /><path d="M702 24h22l-8 7 8 7h-22z" fill="#D32F37" />
      {/* the roads */}
      <g fill="none" stroke="#D8C3A0" strokeLinecap="round"><path d="M450 580q4-110-6-170-20-80-230-150" strokeWidth="58" /><path d="M446 420q30-70 196-124" strokeWidth="50" /></g>
      <g fill="none" stroke="#8A8794" strokeLinecap="round"><path d="M450 580q4-110-6-170-20-80-230-150" strokeWidth="42" /><path d="M446 420q30-70 196-124" strokeWidth="36" /></g>
      <path className="fk-line is-training" d="M450 560q2-94-8-152-20-76-222-146" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="14 12" /><path className="fk-line is-trek" d="M450 560q2-90-2-142 30-66 194-120" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="14 12" />
      <Flags d="M452 236Q560 300 640 250" />
      <path d="M444 210h12v196h-12z" fill={WOOD_DK} /><circle cx="450" cy="206" r="10" fill="#E9B23C" /><path d="M418 398h64l8 18h-80z" fill="#A9A6B0" />
    </svg>
  );
}
