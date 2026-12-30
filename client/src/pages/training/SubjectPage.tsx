import { Link, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon, { type IconName } from '../../components/app/Icon';
import CentreWorld from '../../components/training/CentreWorld';
import { SESSION, training, type ChapterSummary, type Session } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { TRAINING_PLACE } from './place';

const ICON: Record<Session, IconName> = { videos: 'watch', concepts: 'read', techniques: 'learn' };
const STATUS = { soon: 'Coming soon', new: 'Not started', started: 'In progress', prepared: 'Prepared' } as const;

/** A subject's chapters in the Training Centre: what each holds, and how far the student has prepared. */
export default function SubjectPage() {
  const { subjectId = '' } = useParams();
  const { status, data, error, reload } = useLoad(subjectId, training.subject, 'The chapters didn’t load. Please try again.');
  const chapters = data?.units.flatMap((u) => u.chapters) ?? [];
  const ready = chapters.filter((c) => c.status !== 'soon');
  return (
    <AppShell place={TRAINING_PLACE}>
      <div className="lp tr">
        <CentreWorld shot="porch" grade={data?.grade.level} />
        <Link className="lp-back" to={`/piverse/training${data ? `?grade=${data.grade.level}` : ''}`}><Icon name="chevron" size={18} className="flip" />All subjects</Link>
        {status === 'loading' && !data && <p className="lp-wait" role="status">Opening the book…</p>}
        {status === 'error' && <p className="lp-err" role="alert">{error} <button type="button" className="btn btn-line sm" onClick={reload}>Try again</button></p>}
        {data && (
          <>
            <header className="tr-head is-page">
              <div>
                <h1 className="tr-h1">{data.subject.name}{data.subject.nameNe && <> <span lang="ne">{data.subject.nameNe}</span></>}</h1>
                <p className="tr-sub">{data.grade.name}{ready.length > 0 && ` · ${ready.filter((c) => c.status === 'prepared').length} of ${ready.length} ${ready.length === 1 ? 'chapter' : 'chapters'} prepared`}</p>
              </div>
            </header>
            {chapters.length === 0 && <p className="lp-wait">This subject has no chapters yet. Check back soon.</p>}
            {data.units.map((u) => (
              <section key={u.id} className="tr-unit" aria-labelledby={`u-${u.id}`}>
                <h2 id={`u-${u.id}`} className="tr-h2">{u.title}{u.titleNe && <> <span lang="ne">{u.titleNe}</span></>}</h2>
                <ol className="ch-list">{u.chapters.map((c) => <li key={c.id}><Row c={c} /></li>)}</ol>
              </section>
            ))}
          </>
        )}
      </div>
    </AppShell>
  );
}

function Row({ c }: { c: ChapterSummary }) {
  const inside = (
    <>
      <span className="ch-n">{c.code}</span>
      <span className="ch-main">
        <b>{c.title}</b>
        {c.titleNe && <span className="ch-ne" lang="ne">{c.titleNe}</span>}
        {c.description && <span className="ch-about">{c.description}</span>}
        {c.status !== 'soon' && (
          <span className="ch-has">
            {c.sessions.map((s) => (
              <span key={s.session} className={s.completedAt ? 'is-done' : s.ready ? undefined : 'is-none'}>
                <Icon name={s.completedAt ? 'check' : ICON[s.session]} size={16} />
                {!s.ready ? `No ${SESSION[s.session].name.toLowerCase()} yet` : s.session === 'videos' ? `${s.count} ${s.count === 1 ? 'video' : 'videos'}` : SESSION[s.session].name}
                {s.completedAt && <span className="sr-only">, finished</span>}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="ch-side">
        <span className={`ch-state is-${c.status}`}>{c.status === 'started' ? `${c.percent}% prepared` : STATUS[c.status]}</span>
        {c.status !== 'soon' && <span className="ch-bar" aria-hidden="true"><i style={{ transform: `scaleX(${c.percent / 100})` }} /></span>}
      </span>
    </>
  );
  return c.status === 'soon' ? <div className="ch-row is-soon">{inside}</div> : <Link className="ch-row" to={`/piverse/training/chapters/${c.id}`}>{inside}</Link>;
}
