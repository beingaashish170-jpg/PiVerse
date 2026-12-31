import { Link, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import { Cover } from '../../components/training/Book';
import CentreWorld from '../../components/training/CentreWorld';
import { coverOf } from '../../components/training/covers';
import Guide from '../../components/training/Guide';
import TrailMap from '../../components/training/TrailMap';
import { useAuth } from '../../features/auth';
import { training } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { TRAINING_PLACE } from './place';

/** A subject's chapters, as the trail map pinned up in its classroom: what each holds, and how far the student has prepared. */
export default function SubjectPage() {
  const { subjectId = '' } = useParams();
  const { user } = useAuth();
  const { status, data, error, reload } = useLoad(subjectId, training.subject, 'The chapters didn’t load. Please try again.');
  const chapters = data?.units.flatMap((u) => u.chapters) ?? [];
  const ready = chapters.filter((c) => c.status !== 'soon'), done = ready.filter((c) => c.status === 'prepared').length;
  const next = ready.find((c) => c.status === 'started') ?? ready.find((c) => c.status === 'new');
  return (
    <AppShell place={TRAINING_PLACE}>
      <div className="sc is-map">
        <CentreWorld shot="map" grade={data?.grade.level} />
        <Link className="sc-back" to={`/piverse/training${data ? `?grade=${data.grade.level}` : ''}`}><Icon name="chevron" size={18} className="flip" />{data ? `${data.grade.name} bookshelf` : 'Bookshelf'}</Link>
        {status === 'loading' && !data && <p className="lp-wait" role="status">Opening the book…</p>}
        {status === 'error' && <p className="lp-err" role="alert">{error} <button type="button" className="btn btn-line sm" onClick={reload}>Try again</button></p>}
        {data && user && (
          <>
            <Guide id={user.profile.guide} mood={ready.length > 0 && !next ? 'cheer' : 'wave'} say={!chapters.length ? 'This map is still empty. Come back soon.'
              : !next ? (ready.length ? <><b>You walked the whole trail!</b> Every open chapter is prepared.</> : 'We are still marking this trail. The first stop opens soon.')
              : next.status === 'started' ? <><b>We’re at {next.title}.</b> {next.percent ? `You’re ${next.percent}% through it.` : 'You’ve looked inside already.'} Shall we carry on?</>
              : done ? <><b>{done} of {ready.length} prepared.</b> {next.title} is our next stop.</> : <><b>This is our trail.</b> We start at {next.title} and follow the path.</>} />
            <div className="map">
              <header className="map-head">
                <span className="map-book" style={{ background: coverOf(data.subject).cloth }}><Cover s={data.subject} /></span>
                <div>
                  <h1 className="tr-h1">{data.subject.name}{data.subject.nameNe && <> <span lang="ne">{data.subject.nameNe}</span></>}</h1>
                  <p className="tr-sub">{data.grade.name}{ready.length > 0 && ` · ${done} of ${ready.length} ${ready.length === 1 ? 'chapter' : 'chapters'} prepared`}</p>
                </div>
              </header>
              {chapters.length === 0 ? <p className="lp-wait">This subject has no chapters yet. Check back soon.</p> : <TrailMap units={data.units} guide={user.profile.guide} next={next?.id} />}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
