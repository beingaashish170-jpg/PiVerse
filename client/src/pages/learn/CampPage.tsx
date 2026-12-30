import type { CSSProperties } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import { guideOf } from '../../components/illustrations/studentIds';
import AssessmentFacts from '../../components/learning/AssessmentFacts';
import Arrive from '../../components/learning/Arrive';
import { GuideFigure, GuideHead } from '../../components/learning/Trail';
import World from '../../components/learning/World';
import { SUBJECTS, type SubjectId } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import type { CourseLevel } from '../../features/learning/content';
import { useCourse } from '../../features/learning/useCourse';
import { useScene, type CampMark } from '../../world/stage';

const WORD = { done: 'Done', current: 'Open', locked: 'Locked', soon: 'Coming soon' } as const;

function Stars({ n }: { n: number }) {
  return (
    <span className="cp-stars" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => <span key={i} className={i < n ? 'on' : ''}><Icon name="star" size={16} /></span>)}
    </span>
  );
}

/** A camp (one chapter): its levels in order, one per topic, then the final level that opens the next camp. */
export default function CampPage() {
  const { subject = '', chapterId = '' } = useParams();
  const { user } = useAuth();
  const course = useCourse(subject);
  const all = course.data?.units.flatMap((u) => u.chapters), camp = all?.find((c) => c.id === chapterId);
  useScene(user && all && camp ? { shot: 'camp', guide: user.profile.guide, subject, camps: all.map((c): CampMark => c.status), camp: all.indexOf(camp) } : null);
  if (!user) return null;
  if (!user.profile.subjects.includes(subject as SubjectId)) return <Navigate to="/piverse" replace />;
  const sub = SUBJECTS[subject as SubjectId];
  const mountain = `/piverse/climb/${subject}`;
  const unit = course.data?.units.find((u) => u.chapters.some((c) => c.id === chapterId));
  const done = camp?.levels.filter((l) => l.status === 'done').length ?? 0;
  const open = (l: CourseLevel) => l.status === 'done' || l.status === 'current';
  const g = guideOf(user.profile.guide), first = user.name.split(' ')[0];
  const next = camp?.levels.find((l) => l.status === 'current');
  const levelUrl = (l: CourseLevel) => `/piverse/climb/${subject}/level/${l.id}`;
  // how far up this camp's trail the student is: the gold part of the trail
  const ahead = camp ? camp.levels.findIndex((l) => l.status !== 'done') : 0;
  const reached = camp ? (ahead < 0 ? camp.levels.length - 1 : ahead) : 0; // a finished camp is gold all the way

  return (
    <AppShell xp={course.data?.xp}>
      <div className="lp cp">
        <Link className="lp-back" to={mountain}><Icon name="chevron" size={18} className="flip" />{sub.en} mountain</Link>
        {course.status === 'loading' && <p className="lp-wait" role="status">Loading the camp…</p>}
        {course.status === 'error' && <p className="lp-err" role="alert">{course.error} <button type="button" className="btn btn-line sm" onClick={course.reload}>Try again</button></p>}
        {course.status === 'ready' && !camp && <p className="lp-err">This camp isn’t on your mountain any more. <Link to={mountain}>Back to the mountain</Link></p>}
        {camp && unit && (
          <>
            {/* the camp on its stretch of the mountain, and the guide pointing to what's next */}
            <World place="camp" />
            <Arrive id={`camp:${camp.id}`} place="camp" guide={user.profile.guide} kicker={`Camp ${camp.code}`} title={camp.title}
              line={camp.levels.length > 1 ? `${camp.levels.length - 1} ${camp.levels.length === 2 ? 'level' : 'levels'} and a final level` : 'One final level'} />
            <header className="ls cp-scene">
              <div className="ls-text">
                <p className="ls-code"><span>Camp {camp.code}</span></p>
                <h1 className="ls-h1">{camp.title}</h1>
                {camp.titleNe && <p className="lp-ne" lang="ne">{camp.titleNe}</p>}
                <p className="ls-sub">{unit.title} · {camp.levels.length - 1} {camp.levels.length === 2 ? 'level' : 'levels'} and a final level · {done} of {camp.levels.filter((l) => l.ready).length} done</p>
              </div>
              <div className="ls-guide">
                <div className="ls-say cp-say">
                  <p>{camp.status === 'locked' ? <>This camp opens when you pass the final level of the camp below, {first}.</>
                    : camp.status === 'done' ? <><b>Camp passed!</b> The next camp up the road is open.</>
                    : next ? <><b>Next up, {first}:</b> {next.code} {next.title}.</>
                    : <>Levels here are still being written. They’ll appear on this trail soon.</>}</p>
                  {next && camp.status !== 'locked' && <Link className="btn btn-night sm cp-go" to={levelUrl(next)} viewTransition>Take me there<Icon name="arrow" size={16} className="arrow" /></Link>}
                </div>
                <span className="ls-me is-still"><GuideFigure id={user.profile.guide} mood="wave" /><span className="ls-me-tag">{g.title}</span></span>
              </div>
            </header>
            <ol className="cp-levels cp-trail" style={{ '--reached': reached / Math.max(1, camp.levels.length - 1) } as CSSProperties}>
              {camp.levels.map((l) => {
                const row = (
                  <>
                    {l.status === 'current' ? <GuideHead id={user.profile.guide} className="cp-dot is-me" /> : (
                      <span className={`cp-dot is-${l.status}`} aria-hidden="true">
                        <Icon name={l.status === 'done' ? 'check' : l.status === 'locked' ? 'lock' : l.status === 'soon' ? 'clock' : l.final ? 'boss' : 'play'} size={18} />
                      </span>
                    )}
                    <span className="cp-main">
                      <span className="cp-code">{l.code}</span>
                      <b className="cp-title">{l.title}</b>
                      {l.final && <span className="cp-what">The chapter’s final assessment. {l.assessment?.passPercent ? `Score ${l.assessment.passPercent}% to open the next camp.` : 'Finish it to open the next camp.'}</span>}
                      {l.assessment && <AssessmentFacts a={l.assessment} />}
                    </span>
                    {l.status === 'done' ? <span className="cp-done"><Stars n={l.stars} />{l.best !== null && <small>Best {l.best}%</small>}</span> : <span className="cp-state">{WORD[l.status]}</span>}
                  </>
                );
                return (
                  <li key={`${l.id}-${l.final}`} className={`cp-level is-${l.status}${l.final ? ' is-final' : ''}`}>
                    {open(l) ? <Link className="cp-row" to={levelUrl(l)} viewTransition>{row}</Link> : <div className="cp-row" aria-disabled="true">{row}</div>}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </AppShell>
  );
}
