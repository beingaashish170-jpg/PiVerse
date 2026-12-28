import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GuideId } from '../../features/auth/types';
import { prefersReduced } from '../landingpage/motion';
import { GuideFigure } from './Trail';
import type { Place } from '../../features/learning/levelParts';
import { Layers } from './World';

const KEY = 'pv-arrived';
const HOLD = 2500; // ms before the scene opens onto the page
const OUT = 520;

function seen(id: string) {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]).includes(id); } catch { return false; }
}
function remember(id: string) {
  try {
    const all = (JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]).filter((x) => x !== id);
    localStorage.setItem(KEY, JSON.stringify([...all, id].slice(-300))); // shortcut: keeps the last 300 places, enough for a whole course
  } catch { /* private mode: the arrival plays again next time, which is harmless */ }
}

/**
 * Arriving somewhere for the first time: night lifts into morning while the camera pushes through the ridges to this
 * place, its name writes itself in, and the guide walks on. Then the scene opens onto the page, which stands in the same
 * world. Plays once per level or camp; Skip, Escape or a tap skips it; reduced motion never plays it.
 */
export default function Arrive({ id, place, kicker, title, line, guide }: {
  id: string; place: Place; kicker: string; title: string; line: string; guide: GuideId;
}) {
  const [on, setOn] = useState(() => !prefersReduced() && !seen(id) && typeof HTMLDialogElement === 'function' && 'showModal' in HTMLDialogElement.prototype);
  const [out, setOut] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const timers = useRef<number[]>([]);

  const leave = (fast: boolean) => {
    if (out) return;
    timers.current.forEach(clearTimeout);
    setOut(true);
    timers.current = [window.setTimeout(() => setOn(false), fast ? 260 : OUT)];
  };

  useEffect(() => {
    if (!on) return;
    remember(id);
    if (box.current && !box.current.open) box.current.showModal(); // the page behind can't be scrolled or tabbed to while the scene plays
    timers.current = [window.setTimeout(() => leave(false), HOLD)];
    return () => timers.current.forEach(clearTimeout);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once when the scene opens

  if (!on) return null;
  const words = title.split(/\s+/).filter(Boolean);
  return (
    <dialog ref={box} className={`li is-${place}${out ? ' is-out' : ''}`} aria-label={`${kicker}: ${title}`}
      onCancel={(e) => { e.preventDefault(); leave(true); }} onClose={() => setOn(false)} onPointerDown={() => leave(true)}>
      <div className="li-stage" aria-hidden="true">
        <Layers place={place} />
        <div className="li-dark" />
        {place === 'summit' && <div className="li-snow">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
        <div className="li-guide"><GuideFigure id={guide} mood="walk" /></div>
      </div>
      <div className="li-text">
        <p className="li-kicker"><span>{kicker}</span></p>
        <h2 className="li-h">
          {words.map((w, i) => <Fragment key={i}><span className="li-w"><span style={{ animationDelay: `${420 + Math.min(i, 7) * 70}ms` }}>{w}</span></span>{' '}</Fragment>)}
        </h2>
        <p className="li-line">{line}</p>
      </div>
      <button type="button" className="li-skip" onClick={() => leave(true)}>Skip</button>
    </dialog>
  );
}
