import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import CentreWorld from '../../components/training/CentreWorld';
import Guide from '../../components/training/Guide';
import House from '../../components/training/House';
import Room from '../../components/training/Room';
import { useAuth } from '../../features/auth';
import { CLOSED, SESSION, SESSIONS, training, type Chapter, type SessionState } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { anchor, useWorld } from '../../world/stage';
import { markOf, TRAINING_PLACE } from './place';

/** The session to go to next: the one opened last if it isn't finished, else the first unfinished one that is open. */
function nextUp(c: Chapter) {
  const open = c.sessions.filter((s) => s.ready && !s.completedAt && !s.after);
  return open.find((s) => s.session === c.lastSession) ?? open[0];
}
const PLACE_OF = { videos: 'the projector room', concepts: 'the library', techniques: 'the workshop' } as const;

/** One chapter: a hall with three doorways, Videos, Concepts and Techniques, and how far the student has prepared. */
export default function ChapterPage() {
  const { chapterId = '' } = useParams();
  const { user } = useAuth();
  const world = useWorld();
  const [look, setLook] = useState<number | null>(null);
  const fresh = Boolean((useLocation().state as { finished?: boolean } | null)?.finished);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [chapterId]);
  const { status, data: c, error, reload } = useLoad(chapterId, training.chapter, 'The chapter didn’t open. Please try again.');
  if (!user) return null;
  const next = c && nextUp(c), first = user.name.split(' ')[0], ready = c?.sessions.filter((s) => s.ready).length ?? 0;
  const prepared = Boolean(c?.preparedAt), seen = look === null ? undefined : c?.sessions[look];
  const doors = c && (
    <ol className={world ? 'rm-row is-hall' : 'rm-row'}>
      {c.sessions.map((s, i) => (
        <li key={s.session} className={world ? 'pin' : undefined} ref={world ? anchor(`room:${i}`) : undefined} onPointerEnter={() => setLook(i)} onPointerLeave={() => setLook(null)} onFocus={() => setLook(i)} onBlur={() => setLook(null)}>
          <RoomDoor s={s} chapterId={c.id} next={next?.session === s.session} last={c.lastSession === s.session} drawn={!world} />
        </li>
      ))}
    </ol>
  );
  return (
    <AppShell place={TRAINING_PLACE}>
      <div className="sc is-hall">
        <CentreWorld shot="hall" grade={c?.grade.level} rooms={c?.sessions.map(markOf)} room={look ?? (next ? SESSIONS.indexOf(next.session) : undefined)} />
        <Link className="sc-back" to={c ? `/piverse/training/subjects/${c.subject.id}` : '/piverse/training'}><Icon name="chevron" size={18} className="flip" />{c ? `${c.subject.name} map` : 'Training Centre'}</Link>
        {status === 'loading' && !c && <p className="lp-wait" role="status">Opening the chapter…</p>}
        {status === 'error' && <p className="lp-err" role="alert">{error} <button type="button" className="btn btn-line sm" onClick={reload}>Try again</button></p>}
        {c && (
          <>
            <header className="beam">
              <h1>{c.code} {c.title}{c.titleNe && <> <span lang="ne">{c.titleNe}</span></>}</h1>
              {c.description && <p title={c.description}>{c.description}</p>}
              <div className="beam-way"><progress max={100} value={c.percent} aria-label="Prepared" /><b>{prepared ? 'Prepared' : `${c.percent}% prepared`}</b></div>
            </header>
            {world ? doors : <House garland={prepared} className={`rm-house${fresh && prepared ? ' is-fresh' : ''}`}>{doors}</House>}
            <Guide id={user.profile.guide} mood={prepared ? 'cheer' : 'wave'} say={seen && !(fresh && prepared) ? <><b>{SESSION[seen.session].name}, in {PLACE_OF[seen.session]}.</b> {CLOSED.includes(seen.session) ? 'This room is closed for now.' : !seen.ready ? 'We’re still setting this room up.' : seen.after ? `It opens when you finish ${SESSION[seen.after].name}.` : seen.completedAt ? 'You’ve finished here. Go back in whenever you like.' : SESSION[seen.session].does}</>
              : prepared ? <><b>{fresh ? `You’re prepared, ${first}!` : 'You’re prepared.'}</b> {c.mountain ? 'The mountain is there whenever you want to test yourself.' : 'Come back to any room whenever you like.'}</>
              : c.status === 'new' ? (ready > 1 ? <><b>{ready === 3 ? 'Three rooms' : 'Two rooms'}, one chapter.</b> Start in {PLACE_OF[next?.session ?? 'videos']}, then work along the hall.</> : 'Everything for this chapter is in one room today.')
              : <><b>{c.percent ? `${c.percent}% prepared.` : 'Welcome back.'}</b> {next ? `${SESSION[next.session].name} is next.` : ready ? 'Everything open today is done.' : ''}</>}>
              {prepared && c.mountain && <Link className="btn btn-glow sm" to={`/piverse/climb/${c.mountain}/camp/${c.id}`}>Go to this chapter’s camp<Icon name="arrow" size={16} className="arrow" /></Link>}
              {prepared && !c.mountain && c.next && <Link className="btn btn-glow sm" to={`/piverse/training/chapters/${c.next.id}`}>Next: {c.next.code} {c.next.title}<Icon name="arrow" size={16} className="arrow" /></Link>}
              <small>{ready < 3 ? 'Rooms that are closed or still being set up don’t count. ' : ''}{c.anyOrder ? 'Go in any order you like.' : 'Each room opens when you finish the one before it.'}</small>
            </Guide>
          </>
        )}
      </div>
    </AppShell>
  );
}

function RoomDoor({ s, chapterId, next, last, drawn }: { s: SessionState; chapterId: string; next: boolean; last: boolean; /** without 3D the room itself is drawn */ drawn: boolean }) {
  const { name, ne, does } = SESSION[s.session];
  const amount = s.session === 'videos' ? `${s.count} ${s.count === 1 ? 'video' : 'videos'}${s.watched && !s.completedAt ? `, ${s.watched} watched` : ''}` : s.session === 'techniques' ? `${s.count} ${s.count === 1 ? 'technique' : 'techniques'}` : 'One chapter to read';
  const shut = CLOSED.includes(s.session), state = shut ? 'Closed for now' : !s.ready ? 'Being set up' : s.after ? `Finish ${SESSION[s.after].name} first` : s.completedAt ? 'Finished' : next ? (last ? 'Carry on' : 'Start here') : 'Open';
  const inside = (
    <>
      {drawn && <Room session={s.session} />}
      <span className="rm-text">
        <b>{name} <span lang="ne">{ne}</span></b>
        {drawn && <span>{does}</span>}
        {s.ready && <small>{amount}</small>}
        <span className={`rm-state${s.completedAt ? ' is-done' : next ? ' is-next' : ''}`}>{s.completedAt ? <Icon name="check" size={16} /> : (s.after || !s.ready) && <Icon name={s.ready || shut ? 'lock' : 'clock'} size={16} />}{state}{next && <Icon name="arrow" size={16} className="arrow" />}</span>
      </span>
    </>
  );
  return s.ready && !s.after ? <Link className={`rm is-${s.session}${next ? ' is-next' : ''}`} to={`/piverse/training/chapters/${chapterId}/${s.session}`}>{inside}</Link> : <div className={`rm is-${s.session} is-shut`}>{inside}</div>;
}
