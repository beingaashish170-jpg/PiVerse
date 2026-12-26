import { Link, Navigate, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import { SUBJECTS, type SubjectId } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import type { CourseLevel } from '../../features/learning/content';
import { useCourse } from '../../features/learning/useCourse';

const WORD = { done: 'Done', current: 'Start here', locked: 'Locked', soon: 'Coming soon' } as const;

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
  if (!user) return null;
  if (!user.profile.subjects.includes(subject as SubjectId)) return <Navigate to="/piverse" replace />;
  const sub = SUBJECTS[subject as SubjectId];
  const mountain = `/piverse/climb/${subject}`;
  const unit = course.data?.units.find((u) => u.chapters.some((c) => c.id === chapterId));
  const camp = unit?.chapters.find((c) => c.id === chapterId);
  const done = camp?.levels.filter((l) => l.status === 'done').length ?? 0;
  const open = (l: CourseLevel) => l.status === 'done' || l.status === 'current';

  return (
    <AppShell>
      <div className="lp">
        <Link className="lp-back" to={mountain}><Icon name="chevron" size={18} className="flip" />{sub.en} mountain</Link>
        {course.status === 'loading' && <p className="lp-wait" role="status">Loading the camp…</p>}
        {course.status === 'error' && <p className="lp-err" role="alert">{course.error} <button type="button" className="btn btn-line sm" onClick={course.reload}>Try again</button></p>}
        {course.status === 'ready' && !camp && <p className="lp-err">This camp isn’t on your mountain any more. <Link to={mountain}>Back to the mountain</Link></p>}
        {camp && unit && (
          <>
            <header className="lp-head">
              <h1 className="lp-h1"><span className="lp-code">Camp {camp.code}</span> {camp.title}</h1>
              {camp.titleNe && <p className="lp-ne" lang="ne">{camp.titleNe}</p>}
              <p className="lp-sub">{unit.title} · {camp.levels.length - 1} {camp.levels.length === 2 ? 'level' : 'levels'} and a final level · {done} of {camp.levels.filter((l) => l.ready).length} done</p>
            </header>
            {camp.status === 'locked' && <p className="lp-note">This camp opens when you pass the final level of the camp before it.</p>}
            <ol className="cp-levels">
              {camp.levels.map((l) => {
                const row = (
                  <>
                    <span className={`cp-dot is-${l.status}`} aria-hidden="true">
                      <Icon name={l.status === 'done' ? 'check' : l.status === 'locked' ? 'lock' : l.status === 'soon' ? 'clock' : l.final ? 'boss' : 'play'} size={18} />
                    </span>
                    <span className="cp-main">
                      <span className="cp-code">{l.code}</span>
                      <b className="cp-title">{l.title}</b>
                      {l.final && <span className="cp-what">Questions on the whole chapter. Score 70% to open the next camp.</span>}
                    </span>
                    {l.status === 'done' ? <Stars n={l.stars} /> : <span className="cp-state">{WORD[l.status]}</span>}
                  </>
                );
                return (
                  <li key={`${l.id}-${l.final}`} className={`cp-level is-${l.status}${l.final ? ' is-final' : ''}`}>
                    {open(l) ? <Link className="cp-row" to={`/piverse/climb/${subject}/level/${l.id}`}>{row}</Link> : <div className="cp-row" aria-disabled="true">{row}</div>}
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
