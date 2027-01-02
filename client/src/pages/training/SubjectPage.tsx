import { Link, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import CentreWorld from '../../components/training/CentreWorld';
import Guide from '../../components/training/Guide';
import Textbook from '../../components/training/Textbook';
import { useAuth } from '../../features/auth';
import { training } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { TRAINING_PLACE } from './place';

/** A subject's textbook, taken down from the classroom's shelf: one chooses a chapter in it and goes on to the Pathshala. */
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
            <Textbook outline={data} next={next} key={data.subject.id} />
            <Guide id={user.profile.guide} mood={ready.length > 0 && !next ? 'cheer' : 'wave'} say={!chapters.length ? 'This book is still empty. Come back soon.'
              : !next ? (ready.length ? <><b>You finished the whole book!</b> Every open chapter is prepared.</> : 'These chapters are still being written. The first one opens soon.')
              : next.status === 'started' ? <><b>We’re at {next.title}.</b> {next.percent ? `You’re ${next.percent}% through it.` : 'You’ve looked inside already.'} Shall we carry on?</>
              : done ? <><b>{done} of {ready.length} prepared.</b> {next.title} comes next, or pick any chapter.</> : <><b>Pick any chapter.</b> {next.title} is a good place to start.</>} />
          </>
        )}
      </div>
    </AppShell>
  );
}
