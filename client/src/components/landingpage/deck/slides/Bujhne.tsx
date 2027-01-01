import { useEffect, useId, useRef, useState } from 'react';
import { Student } from '../../../illustrations/Students';
import { prefersReduced } from '../../motion';
import Words from '../Words';
import { anchor, stage as valley, useWorld } from '../../../../world/stage';

/*
 * Grade 10 Compulsory Mathematics, trigonometry: height and distance.
 * The summit is 2 km away horizontally and 2√3 km high, so the angle of elevation is exactly 60°.
 * In the valley (take.ts, LAB) the same sum is a pipal tree: 6 m away, its highest leaf 6√3 ≈ 10.39 m above the eye.
 * Drawn to scale in a 600×380 box: eye at (70, 340), the point under the summit 180 units away, summit 180·√3 ≈ 312 units up.
 */
const EYE = { x: 70, y: 340 };
const SUMMIT = { x: 250, y: 28 };
const ANSWER = 60;
const RAY = 430;
const STAGES = ['Try it', 'See it', 'Get it'];

/** Stop 4, golden hour. Try first, see the picture, then the formula falls out of it. */
export default function Bujhne({ active }: { active: boolean }) {
  const id = useId();
  const world = useWorld();
  const [angle, setAngle] = useState(20);
  const [solved, setSolved] = useState(false);
  const [got, setGot] = useState(false); // the working is showing
  const stage = !solved ? 0 : got ? 2 : 1; // 0 try, 1 see, 2 get
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // see the picture first; the working follows a beat later
  useEffect(() => {
    if (!solved) return;
    const t = window.setTimeout(() => setGot(true), prefersReduced() ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [solved]);

  useEffect(() => { const s = valley.get().scene; if (world && s?.shot === 'deck') valley.set({ scene: { ...s, angle, solved } }); }, [world, angle, solved]);

  const set = (a: number) => {
    if (solved) return;
    if (Math.abs(a - ANSWER) <= 1) { setAngle(ANSWER); setSolved(true); return; }
    setAngle(a);
  };

  /** "Show me": sweep the line up to the answer. */
  const show = () => {
    if (solved) return;
    cancelAnimationFrame(raf.current); // a second press restarts the sweep instead of running two
    if (prefersReduced()) { setAngle(ANSWER); setSolved(true); return; }
    const from = angle, t0 = performance.now(), dur = 900;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setAngle(Math.round(from + (ANSWER - from) * e));
      if (p < 1) raf.current = requestAnimationFrame(step); else setSolved(true);
    };
    raf.current = requestAnimationFrame(step);
  };

  const rad = (angle * Math.PI) / 180;
  const end = { x: EYE.x + RAY * Math.cos(rad), y: EYE.y - RAY * Math.sin(rad) };
  const arc = 46;

  return (
    <div className={`dk-pane bu${active ? ' on' : ''}${solved ? ' is-solved' : ''}`}>
      <div className="bu-copy">
        <h2 className="dk-h"><Words text="Ratne haina," /> <span><Words text="bujhne." start={240} /></span></h2>
        <ul className="bu-ways dk-in" style={{ '--d': '520ms' } as React.CSSProperties}>
          <li className="is-old"><b>Ratne</b><span>Memorise tan θ = h ÷ d. Forget it after the exam.</span></li>
          <li className="is-new"><b>Bujhne</b><span>Find the angle yourself. The formula falls out.</span></li>
        </ul>
        {stage < 2 ? (
          <p className="dk-lead bu-ask dk-in" style={{ '--d': '660ms' } as React.CSSProperties}>
            {world ? 'You stand 6 m from a pipal tree. Raise your line of sight until it touches the highest leaf.' : "You stand 2 km from the spot right below a peak's summit. Raise your line of sight until it touches the golden summit."}
          </p>
        ) : (
          <div className="bu-explain" role="status">
            <p className="bu-click">Click bhayo? <b>Bhayo!</b></p>
            <ol>
              <li>tan θ = height ÷ distance</li>
              <li>tan 60° = h ÷ {world ? '6 m' : '2 km'}</li>
              <li>h = {world ? <>6 × √3 ≈ <b>10.39 m</b></> : <>2 × √3 ≈ <b>3.46 km</b></>}</li>
              {world && <li>Your eye is 1.5 m up, so the tree is {' '}<b>11.89 m</b> tall</li>}
            </ol>
          </div>
        )}
        <p className="bu-tag dk-in" style={{ '--d': '760ms' } as React.CSSProperties}>Grade 10 · Compulsory Mathematics · Height and distance</p>
      </div>

      <div className="bu-lab dk-in" style={{ '--d': '300ms' } as React.CSSProperties}>
        <ol className="bu-rail" aria-label="How a level teaches">
          {STAGES.map((s, i) => <li key={s} className={i <= stage ? 'is-on' : ''} aria-current={i === stage ? 'step' : undefined}><b aria-hidden="true">{i + 1}</b>{s}</li>)}
        </ol>
        {world ? <div role="img" aria-label={solved ? 'The line of sight touches the highest leaf at 60 degrees; it is about 10.39 m above the eye.' : `Line of sight at ${angle} degrees; the highest leaf is higher.`}>
          <span ref={anchor('tree:0')} className="pt bu-pt"><b>{angle}°</b></span>
          <span ref={anchor('tree:1')} className="pt bu-pt is-h"><b>{solved ? 'h ≈ 10.39 m' : 'h = ?'}</b></span>
          <span ref={anchor('tree:2')} className="pt bu-pt is-d"><b>6 m</b></span>
        </div> : <svg viewBox="0 0 600 380" className="bu-art" role="img"
          aria-label={solved ? 'The line of sight touches the summit at 60 degrees; the height is about 3.46 km.' : `Line of sight at ${angle} degrees; the summit is higher.`}>
          <polygon className="bu-peak" points={`150,340 ${SUMMIT.x},${SUMMIT.y} 470,340`} />
          <polygon className="bu-lit" points={`${SUMMIT.x},${SUMMIT.y} 470,340 320,340`} />
          <polygon className="bu-tri" points={`${EYE.x},${EYE.y} ${SUMMIT.x},340 ${SUMMIT.x},${SUMMIT.y}`} />
          <path className="bu-right" d={`M${SUMMIT.x - 16} 340 V324 H${SUMMIT.x}`} />
          <line className="bu-ground" x1="20" y1="340" x2="580" y2="340" />
          <line className="bu-h" x1={SUMMIT.x} y1="340" x2={SUMMIT.x} y2={SUMMIT.y + 12} />
          <text className="bu-lbl bu-hl" x={SUMMIT.x + 12} y="200">{solved ? 'h ≈ 3.46 km' : 'h = ?'}</text>
          <line className="bu-d" x1={EYE.x} y1="356" x2={SUMMIT.x} y2="356" />
          <text className="bu-lbl" x={(EYE.x + SUMMIT.x) / 2 - 18} y="374">2 km</text>
          <path className="bu-arc" d={`M${EYE.x + arc},${EYE.y} A${arc},${arc} 0 0 0 ${EYE.x + arc * Math.cos(rad)},${EYE.y - arc * Math.sin(rad)}`} />
          <text className="bu-lbl bu-theta" x={EYE.x + arc + 8} y={EYE.y - 12}>{angle}°</text>
          <line className="bu-ray" x1={EYE.x} y1={EYE.y} x2={end.x} y2={end.y} />
          <svg className="bu-kid" x={EYE.x - 24} y={EYE.y - 92} width="48" height="92" viewBox="0 0 120 230" overflow="visible"><Student id="newar" /></svg>
          <circle className="bu-summit" cx={SUMMIT.x} cy={SUMMIT.y} r="9" />
          <g className="bu-burst" transform={`translate(${SUMMIT.x} ${SUMMIT.y})`}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => <line key={a} x1="16" x2="30" transform={`rotate(${a})`} style={{ '--k': i } as React.CSSProperties} />)}
          </g>
        </svg>}

        <div className="bu-ctl" data-no-swipe>
          <label htmlFor={id}>Angle of elevation</label>
          <input id={id} type="range" min={0} max={80} step={1} value={angle} aria-readonly={solved || undefined}
            aria-valuetext={`${angle} degrees`} onChange={(e) => set(Number(e.target.value))} />
          <output htmlFor={id}>{angle}°</output>
          {solved
            ? <button type="button" className="bu-again" onClick={() => { setSolved(false); setGot(false); setAngle(20); }}>Try again</button>
            : <button type="button" className="bu-show" onClick={show}>Show me</button>}
        </div>
      </div>
    </div>
  );
}
