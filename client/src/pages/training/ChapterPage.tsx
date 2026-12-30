import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import { guideOf } from '../../components/illustrations/studentIds';
import { GuideFigure } from '../../components/learning/Trail';
import CentreWorld from '../../components/training/CentreWorld';
import House from '../../components/training/House';
import Room from '../../components/training/Room';
import { useAuth } from '../../features/auth';
import { SESSION, training, type Chapter, type SessionState } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { TRAINING_PLACE } from './place';

/** The session to go to next: the one opened last if it isn't finished, else the first unfinished one that is open. */
function nextUp(c: Chapter) {
  const open = c.sessions.filter((s) => s.ready && !s.completedAt && !s.after);
  return open.find((s) => s.session === c.lastSession) ?? open[0];
}

/** One chapter: its three rooms under one roof, Videos, Concepts and Techniques, and how far the student has prepared. */
export default function ChapterPage() {
  const { chapterId = '' } = useParams();
  const { user } = useAuth();
  const fresh = Boolean((useLocation().state as { finished?: boolean } | null)?.finished);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [chapterId]);
  const { status, data: c, error, reload } = useLoad(chapterId, training.chapter, 'The chapter didn’t open. Please try again.');
  if (!user) return null;
  const next = c && nextUp(c), first = user.name.split(' ')[0], ready = c?.sessions.filter((s) => s.ready).length ?? 0;
  const prepared = Boolean(c?.preparedAt);
  return (
    <AppShell place={TRAINING_PLACE}>
      <div className="lp tr">
        <CentreWorld shot="porch" grade={c?.grade.level} />
        <Link className="lp-back" to={c ? `/piverse/training/subjects/${c.subject.id}` : '/piverse/training'}><Icon name="chevron" size={18} className="flip" />{c ? `${c.subject.name}, ${c.grade.name}` : 'Training Centre'}</Link>
        {status === 'loading' && !c && <p className="lp-wait" role="status">Opening the chapter…</p>}
        {status === 'error' && <p className="lp-err" role="alert">{error} <button type="button" className="btn btn-line sm" onClick={reload}>Try again</button></p>}
        {c && (
          <>
            <header className="tr-head">
              <div>
                <h1 className="tr-h1">{c.code} {c.title}{c.titleNe && <> <span lang="ne">{c.titleNe}</span></>}</h1>
                {c.description && <p className="tr-sub">{c.description}</p>}
              </div>
              <div className="tr-guide">
                <div className="gd-bubble">
                  <p>{prepared
                    ? <><b>{fresh ? `You’re prepared, ${first}!` : 'You’re prepared.'}</b> {c.mountain ? 'The mountain is there whenever you want to test yourself.' : 'Come back to any room whenever you like.'}</>
                    : c.status === 'new' ? <><b>{guideOf(user.profile.guide).title}</b> {ready > 1 ? `Start with ${SESSION[next?.session ?? 'videos'].name}, then work through to the last room.` : 'Everything for this chapter is in one room today.'}</>
                    : <><b>{c.percent}% prepared.</b> {next ? `${SESSION[next.session].name} is next.` : ''}</>}</p>
                  {prepared && c.mountain && <Link className="btn btn-glow sm" to={`/piverse/climb/${c.mountain}/camp/${c.id}`}>Go to this chapter’s camp<Icon name="arrow" size={16} className="arrow" /></Link>}
                  {prepared && !c.mountain && c.next && <Link className="btn btn-glow sm" to={`/piverse/training/chapters/${c.next.id}`}>Next: {c.next.code} {c.next.title}<Icon name="arrow" size={16} className="arrow" /></Link>}
                </div>
                <GuideFigure id={user.profile.guide} mood={prepared ? 'cheer' : 'wave'} />
              </div>
            </header>
            <House garland={prepared} className={`rm-house${fresh && prepared ? ' is-fresh' : ''}`}>
              <ol className="rm-row">{c.sessions.map((s) => <li key={s.session}><RoomDoor s={s} chapterId={c.id} next={next?.session === s.session} last={c.lastSession === s.session} /></li>)}</ol>
            </House>
            <p className="tr-foot">{ready < 3 ? 'Rooms that are still being set up don’t count towards your preparation. ' : ''}{c.anyOrder ? 'Go in any order you like, and come back as often as you want.' : 'Each room opens when you finish the one before it.'}</p>
          </>
        )}
      </div>
    </AppShell>
  );
}

function RoomDoor({ s, chapterId, next, last }: { s: SessionState; chapterId: string; next: boolean; last: boolean }) {
  const { name, ne, does } = SESSION[s.session];
  const amount = s.session === 'videos' ? `${s.count} ${s.count === 1 ? 'video' : 'videos'}${s.watched && !s.completedAt ? `, ${s.watched} watched` : ''}` : s.session === 'techniques' ? `${s.count} ${s.count === 1 ? 'technique' : 'techniques'}` : 'One chapter to read';
  const state = !s.ready ? 'Being set up' : s.after ? `Finish ${SESSION[s.after].name} first` : s.completedAt ? 'Finished' : next ? (last ? 'Carry on' : 'Start here') : 'Open';
  const inside = (
    <>
      <Room session={s.session} />
      <span className="rm-text">
        <b>{name} <span lang="ne">{ne}</span></b>
        <span>{does}</span>
        {s.ready && <small>{amount}</small>}
        <span className={`rm-state${s.completedAt ? ' is-done' : next ? ' is-next' : ''}`}>{s.completedAt ? <Icon name="check" size={16} /> : (s.after || !s.ready) && <Icon name={s.ready ? 'lock' : 'clock'} size={16} />}{state}{next && <Icon name="arrow" size={16} className="arrow" />}</span>
      </span>
    </>
  );
  return s.ready && !s.after ? <Link className={`rm${next ? ' is-next' : ''}`} to={`/piverse/training/chapters/${chapterId}/${s.session}`}>{inside}</Link> : <div className="rm is-shut">{inside}</div>;
}
