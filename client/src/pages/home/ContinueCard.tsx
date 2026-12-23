import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Student } from '../../components/illustrations/Students';
import Icon from '../../components/app/Icon';
import { MicrobusShape } from '../../components/landingpage/ui';
import { BOSS_PASS_MARK, LEVEL_STEPS } from '../../data/grade11Maths';
import type { GuideId } from '../../features/auth';
import type { ContinuePoint } from '../../features/learning';

/**
 * The biggest thing on Home: the one next action. A new student sees "Start Chapter 1.1";
 * a returning one sees the level and step they stopped at, with the microbus parked on that step.
 */
export default function ContinueCard({ c, guide }: { c: ContinuePoint; guide: GuideId }) {
  const pos = c.isNew ? 0 : c.step / (LEVEL_STEPS.length - 1);
  return (
    <section className="continue" aria-labelledby="cont-h" data-tour="continue">
      <div className="cc-board"><span className="cc-no" aria-hidden="true">११</span><span>Next stop</span><span lang="ne" className="cc-ne">अर्को स्टप</span></div>
      <div className="cc-body">
        <div className="cc-text">
          <h2 id="cont-h" className="cc-h">{c.isNew ? <>Start Chapter {c.chapterCode}: {c.chapterTitle}</> : <>{c.chapterCode} {c.chapterTitle}</>}</h2>
          <p className="cc-p">
            {c.isNew ? 'Level 1 opens with the theory, then a video, a worked example and practice.' : <>Level {c.level} of {c.levels} · <b>{LEVEL_STEPS[c.step]}</b> is next</>}
          </p>
        </div>
        <span className="cc-char" aria-hidden="true"><Student id={guide} /></span>
      </div>
      <div className="cc-track" style={{ '--pos': pos } as CSSProperties} aria-label={`Level ${c.level} steps`}>
        <span className="cct-line" aria-hidden="true"><i /></span>
        <svg className="cct-bus" viewBox="0 0 32 34" aria-hidden="true"><MicrobusShape /></svg>
        <ol>
          {LEVEL_STEPS.map((s, i) => {
            const st = c.isNew ? (i === 0 ? 'cur' : '') : i < c.step ? 'past' : i === c.step ? 'cur' : '';
            return <li key={s} className={st}><span className="cct-dot" aria-hidden="true" /><span className="cct-l">{s}</span>{st === 'past' && <span className="sr-only"> (done)</span>}{st === 'cur' && <span className="sr-only"> (next)</span>}</li>;
          })}
        </ol>
      </div>
      <div className="cc-foot">
        <Link className="btn btn-night" to={`/levels/${c.levelId}`}>{c.isNew ? 'Start Chapter ' + c.chapterCode : 'Continue'} <Icon name="arrow" size={18} /></Link>
        <Link className="cc-link" to={`/chapters/${c.chapterId}`}>Chapter map</Link>
        <span className="cc-meta">Boss test after level {c.levels} · {BOSS_PASS_MARK}% to pass</span>
      </div>
    </section>
  );
}
