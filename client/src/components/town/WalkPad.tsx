import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { pad, walking, type Near } from '../../world/live/pad';
import Icon from '../app/Icon';

const DOES: Record<Near, string> = { tea: 'Go into the Chiya Pasal', medals: 'Go into the Medal Shop', office: 'Go into the office', training: 'Go into the Training Centre', gate: 'Go through to the mountain', board: 'Go up to the Hall of Achievers', tickets: 'Ask the bus driver', sit: 'Sit down', stand: 'Stand up', chiya: 'Have a chiya', bell: 'Ring the bell', wheels: 'Turn the prayer wheels' };
/** What the world does by itself; everything else opens a page. */
const HERE = new Set<Near>(['sit', 'stand', 'chiya', 'bell', 'wheels']);
const REACH = 44;

/** The controls of the student on foot: drag to look round, a stick for the thumb, one button for whatever is close. */
export default function WalkPad({ onGo, onLeave, onFail }: { onGo: (to: Near) => void; onLeave: () => void; onFail: () => void }) {
  const { ready, near } = useSyncExternalStore(walking.on, walking.get, walking.get), [fresh, setFresh] = useState(true);
  const knob = useRef<HTMLSpanElement>(null), from = useRef<{ id: number; x: number; y: number } | null>(null), view = useRef<{ id: number; x: number; y: number } | null>(null);
  const act = () => { if (!near) return; if (HERE.has(near)) walking.act?.(); else onGo(near); }, latest = useRef({ act, onFail });
  useEffect(() => { latest.current = { act, onFail }; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === 'KeyE' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) latest.current.act(); };
    walking.failed = () => latest.current.onFail(); window.addEventListener('keydown', key);
    const t = window.setTimeout(() => setFresh(false), 9000);
    return () => { walking.failed = null; window.removeEventListener('keydown', key); window.clearTimeout(t); pad.x = pad.y = pad.dx = pad.dy = 0; pad.run = false; };
  }, []);

  const stick = (e: PointerEvent, x: number, y: number) => { const n = Math.hypot(x, y), k = n > REACH ? REACH / n : 1; pad.x = (x * k) / REACH; pad.y = (-y * k) / REACH; pad.run = n > REACH * 1.35; if (knob.current) knob.current.style.transform = `translate(${x * k}px, ${y * k}px)`; e.preventDefault(); };
  const letGo = (e: PointerEvent) => { if (from.current?.id !== e.pointerId) return; from.current = null; pad.x = pad.y = 0; pad.run = false; if (knob.current) knob.current.style.transform = ''; };
  const still = (e: PointerEvent) => { if (view.current?.id === e.pointerId) view.current = null; };
  return (
    <div className="wk">
      <div className="wk-view" aria-hidden="true"
        onPointerDown={(e) => { if (view.current) return; view.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const v = view.current; if (v?.id !== e.pointerId) return; pad.dx += e.clientX - v.x; pad.dy += e.clientY - v.y; v.x = e.clientX; v.y = e.clientY; }}
        onPointerUp={still} onPointerCancel={still} onLostPointerCapture={still} />
      <div className="wk-stick" aria-hidden="true"
        onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); from.current = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2 }; e.currentTarget.setPointerCapture(e.pointerId); stick(e, e.clientX - from.current.x, e.clientY - from.current.y); }}
        onPointerMove={(e) => { const f = from.current; if (f?.id === e.pointerId) stick(e, e.clientX - f.x, e.clientY - f.y); }}
        onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo}><span ref={knob} /></div>
      <p className="wk-tip" data-on={!ready || fresh || undefined} role="status">{!ready ? 'Putting your shoes on…' : <><span className="wk-keys">Walk with W A S D or the arrow keys, Shift to run. Drag to look round.</span><span className="wk-thumb">Left thumb walks, push further to run. Drag to look round.</span></>}</p>
      <div className="wk-acts">
        {ready && near && <button type="button" className="btn btn-night wk-do" onClick={act}><span>{DOES[near]}</span><kbd aria-hidden="true">E</kbd></button>}
        <button type="button" className="wk-leave" onClick={onLeave}><Icon name="cross" size={16} />Stop walking</button>
      </div>
    </div>
  );
}
