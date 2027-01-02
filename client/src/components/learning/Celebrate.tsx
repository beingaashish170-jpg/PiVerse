import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import type { Completed } from '../../features/learning/content';
import Icon from '../app/Icon';
import { Flags } from '../illustrations/Landmarks';
import { CountUp } from '../landingpage/ui';
import { GuideFigure } from './Trail';
import { sound } from '../../features/sound/sound';

/**
 * Reaching the top of a level: prayer flags swing across, the stars land one by one, the guide jumps, and the gate to
 * the next level (or camp) opens. Shown only for a result the server marked as passed, with the server's own numbers.
 */
export default function Celebrate({ guide, done, final, camp, next, actions, onClose }: {
  guide: GuideId; done: Completed; final: boolean; camp: string;
  next: { code: string; title: string } | null;
  /** the same choices as the result card: next level, back to the camp */
  actions: ReactNode;
  onClose: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  // a camp passed, or two or three stars, gets the whole celebration; a low score still opens the next level, said plainly
  const big = final || done.stars >= 2;
  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (!d.open) sound.play(big ? 'win' : 'done', 0.7);
    if (d.open) return; // StrictMode runs this twice; closing on cleanup would fire onClose and end the celebration
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); // very old browsers: shown in place
    // the first choice (usually the next level) gets focus, not the close button
    requestAnimationFrame(() => d.querySelector<HTMLElement>('.cb-acts .btn')?.focus());
  }, [big]);
  return (
    <dialog ref={box} className={`cb${big ? ' is-big' : ''}`} aria-labelledby="cb-h" onCancel={(e) => { e.preventDefault(); onClose(); }} onClose={onClose}>
      {big && (
        <svg className="cb-garland" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <Flags d="M-20 10Q600 150 1220 10" />
        </svg>
      )}
      <div className="cb-card">
        {big && <span className="cb-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>}
        <div className="cb-me"><GuideFigure id={guide} mood={big ? 'cheer' : 'wave'} /></div>
        <h2 id="cb-h" className="cb-h">{final ? `Camp ${camp} passed!` : big ? 'Level done!' : 'Level finished'} {big && <span lang="ne">बधाई छ</span>}</h2>
        <p className="cb-score">
          {done.possible > 0 ? <><b><CountUp to={done.percent} suffix="%" duration={900} /></b> · {done.earned} of {done.possible} marks</> : <b>You finished it.</b>}
        </p>
        <p className="cb-stars" aria-label={`${done.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => <span key={i} className={i < done.stars ? 'on' : ''} style={{ '--i': i } as CSSProperties}><Icon name="star" size={38} /></span>)}
        </p>
        {done.xpAwarded > 0 && <p className="qz-xp"><Icon name="xp" size={20} />+{done.xpAwarded} XP</p>}
        {!big && <p className="cb-hint">Try the questions again any time for more stars.</p>}
        {next && (
          <p className="cb-gate">
            <span className="cb-lock" aria-hidden="true"><Icon name="lock" size={22} /></span>
            <span><small>{final ? 'Next camp open' : 'Next level open'}</small><b>{next.code} {next.title}</b></span>
          </p>
        )}
        <div className="cb-acts lx-next">
          {actions}
          <button type="button" className="lv-linkbtn" onClick={onClose}>{done.possible > 0 ? 'See my answers' : 'Close'}</button>
        </div>
      </div>
    </dialog>
  );
}
