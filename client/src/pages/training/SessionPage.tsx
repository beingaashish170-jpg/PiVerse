import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import CentreWorld from '../../components/training/CentreWorld';
import { Concepts, Techniques } from '../../components/training/Lessons';
import OpenBook from '../../components/training/OpenBook';
import Switcher from '../../components/training/Switcher';
import VideoRoom from '../../components/training/VideoRoom';
import { useAuth } from '../../features/auth';
import { mediaUrl } from '../../features/auth/client';
import { orderOf } from '../../features/learning/pages';
import { SESSION, SESSIONS, training, type Chapter, type Lesson, type Session } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { useWorld } from '../../world/stage';
import { markOf, SESSION_ICON as ICON, TRAINING_PLACE } from './place';

/** A screen lying on its side is too low for a whole page of a book: there the lesson is one long sheet, as without 3D. */
const high = matchMedia('(min-height: 541px)');
const onHigh = (f: () => void) => { high.addEventListener('change', f); return () => high.removeEventListener('change', f); };

/** A room of a chapter: /piverse/training/chapters/:id/(videos|concepts|techniques). */
export default function SessionPage() {
  const { chapterId = '', session = '' } = useParams();
  const chapter = useLoad(chapterId, training.chapter, 'The chapter didn’t open. Please try again.');
  const [dim, setDim] = useState(false), [near, setNear] = useState(false), [open, setOpen] = useState({ id: '', n: 0 });
  const world = useWorld(), book = useSyncExternalStore(onHigh, () => high.matches) && world && session === 'concepts';
  const [kept, setKept] = useState<Chapter>(); // the chapter before stays in the room until the next one is here, so the book stays out and the lamp stays lit
  if (chapter.data && chapter.data !== kept) setKept(chapter.data);
  const turn = useCallback((n: number) => setOpen({ id: chapterId, n }), [chapterId]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [chapterId, session]); // a new room starts at its top
  const { set } = chapter;
  const refresh = useCallback(() => { training.chapter(chapterId).then(set, () => undefined); }, [chapterId, set]); // the switcher's ticks; a miss is corrected on the next page
  if (!SESSIONS.includes(session as Session)) return <Navigate to={`/piverse/training/chapters/${chapterId}`} replace />;
  const here = session as Session, c = chapter.data ?? (chapter.status === 'loading' ? kept : undefined), spread = c && open.id === c.id ? open.n : 0, state = c?.sessions.find((s) => s.session === here);

  return (
    <AppShell place={TRAINING_PLACE}>
      <div className={`lp lv tr in-${here}${dim && !world ? ' is-dim' : ''}${world && (book || here === 'videos') ? ' is-room' : ''}${world && near && here === 'videos' ? ' is-near' : ''}`}>
        <CentreWorld shot={here} grade={c?.grade.level} rooms={c?.sessions.map(markOf)} near={here === 'videos' ? near : undefined} subject={book ? c?.subject : undefined} page={book && c ? [orderOf(c.code), spread] : undefined} dim={dim && !world} />
        <Link className="lp-back" to={`/piverse/training/chapters/${chapterId}`}><Icon name="chevron" size={18} className="flip" /><span>{c ? `Pathshala: ${c.code} ${c.title}` : 'Back to the Pathshala'}</span></Link>
        {chapter.status === 'loading' && !c && <p className="lp-wait" role="status">Opening the room…</p>}
        {chapter.status === 'error' && !c && <p className="lp-err" role="alert">{chapter.error} <button type="button" className="btn btn-line sm" onClick={chapter.reload}>Try again</button></p>}
        {c && state && (
          <>
            <h1 className="sr-only">{SESSION[here].name}: {c.title}</h1>
            <nav className="lx-trail" aria-label="Rooms in this chapter">
              <div className="lx-tabs" style={{ '--n': 3, '--i': SESSIONS.indexOf(here) } as CSSProperties}>
                <span className="lx-mark" aria-hidden="true" />
                {c.sessions.map((s) => {
                  const inside = <><span className="lx-tab-i"><Icon name={s.after ? 'lock' : ICON[s.session]} size={20} />{s.completedAt && <span className="lx-tick"><Icon name="check" size={11} /><span className="sr-only">Finished: </span></span>}</span><span className="lx-tab-t"><i lang="ne">{SESSION[s.session].ne}</i>{SESSION[s.session].name}<small>{!s.ready ? 'Not ready' : s.after ? 'Locked' : s.completedAt ? 'Finished' : 'Open'}</small></span></>;
                  return s.ready && !s.after ? <Link key={s.session} className={`lx-tab is-${s.session}${s.session === here ? ' is-on' : ''}`} aria-current={s.session === here ? 'page' : undefined} replace to={`/piverse/training/chapters/${chapterId}/${s.session}`}>{inside}</Link>
                    : <span key={s.session} className={`lx-tab is-shut is-${s.session}${s.session === here ? ' is-on' : ''}`}>{inside}</span>;
                })}
              </div>
            </nav>
            {!state.ready ? <p className="lp-wait">This room is still being set up. Check back soon.</p>
              : state.after ? <p className="lp-wait">Finish <Link to={`/piverse/training/chapters/${chapterId}/${state.after}`}>{SESSION[state.after].name}</Link> first, then this room opens.</p>
              : here === 'videos' ? <Videos key={c.id} c={c} onDone={refresh} onPlaying={setDim} onNear={setNear} />
              : <Reading key={`${c.id}${here}`} c={c} session={here} onDone={set} book={book ? { at: spread, onTurn: turn } : undefined} />}
            {book && state.ready && !state.after && <Switcher c={c} session={here} />}
          </>
        )}
      </div>
    </AppShell>
  );
}

/** Where to go once this room is finished: the next one still to do, or back to the chapter. */
function Onward({ c, from }: { c: Chapter; from: Session }) {
  const next = c.sessions.find((s) => s.ready && !s.completedAt && s.session !== from && !s.after);
  return next ? <Link className="btn btn-glow" to={`/piverse/training/chapters/${c.id}/${next.session}`}>Next: {SESSION[next.session].name}<Icon name="arrow" size={18} className="arrow" /></Link>
    : <Link className="btn btn-glow" to={`/piverse/training/chapters/${c.id}`} state={{ finished: true }}>{c.preparedAt ? 'You’re prepared: back to the Pathshala' : 'Back to the Pathshala'}<Icon name="arrow" size={18} className="arrow" /></Link>;
}

function Videos({ c, onDone, onPlaying, onNear }: { c: Chapter; onDone: () => void; onPlaying: (p: boolean) => void; onNear: (near: boolean) => void }) {
  useEffect(() => () => { onNear(false); onPlaying(false); }, [onNear, onPlaying]); // another chapter starts back in the room
  const list = useLoad(c.id, training.videos, 'The videos didn’t load. Please try again.');
  const done = Boolean(c.sessions.find((s) => s.session === 'videos')?.completedAt);
  if (list.status === 'error') return <p className="lp-err" role="alert">{list.error} <button type="button" className="btn btn-line sm" onClick={list.reload}>Try again</button></p>;
  if (!list.data) return <div className="tr-hold is-video" role="status"><span className="sr-only">Loading the videos…</span></div>;
  return <VideoRoom videos={list.data.videos} media={mediaUrl} onWatch={training.watch} onMark={training.markWatched} onDone={onDone} onPlaying={onPlaying} onNear={onNear} head={<Switcher c={c} session="videos" />} next={done && <Onward c={c} from="videos" />} />;
}

/** The two rooms one reads in. Self study: on the pages of the subject's book in the 3D library, or as one long sheet. Techniques: one method at a time, on the board. Finishing answers with the chapter as it is now, so the next room is already unlocked when we get there. */
function Reading({ c, session, onDone, book }: { c: Chapter; session: keyof Lesson; onDone: (c: Chapter) => void; book?: { at: number; onTurn: (n: number) => void } }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lesson = useLoad(`${c.id}/${session}`, () => training.lesson(c.id, session), 'This room didn’t load. Please try again.');
  const guide = user?.profile.guide ?? 'gurung';
  if (lesson.status === 'error') return <p className="lp-err" role="alert">{lesson.error} <button type="button" className="btn btn-line sm" onClick={lesson.reload}>Try again</button></p>;
  if (!lesson.data) return <div className={book ? 'sr-only' : 'tr-hold'} role="status"><span className="sr-only">Loading…</span></div>;
  const finish = () => {
    setBusy(true); setError(null);
    training.finish(c.id, session).then((now) => {
      onDone(now);
      const next = now.sessions.find((s) => s.ready && !s.completedAt && !s.after);
      nav(`/piverse/training/chapters/${c.id}${next ? `/${next.session}` : ''}`, { state: next ? null : { finished: true } });
    }, (e: unknown) => { setError(e instanceof Error && e.message ? e.message : 'That didn’t save. Please try again.'); setBusy(false); });
  };
  const end = (
    <div className="lx-next lx-next-read">
      {lesson.data.completedAt ? <><span className="vr-state is-done"><Icon name="check" size={16} />Finished</span><Onward c={c} from={session} /></>
        : <button type="button" className="btn btn-glow" disabled={busy} onClick={finish}><Icon name="check" size={18} />{busy ? 'Saving…' : 'I’ve finished this room'}</button>}
      {error && <p className="lp-err" role="alert">{error}</p>}
    </div>
  );
  const { doc } = lesson.data;
  if ('techniques' in doc) return <><Switcher c={c} session={session} /><Techniques techniques={doc.techniques} media={mediaUrl} guide={guide} end={end} /></>;
  return book ? <OpenBook title={`${c.code} ${c.title}`} blocks={doc.blocks} media={mediaUrl} guide={guide} end={end} {...book} /> : <><Switcher c={c} session={session} /><Concepts blocks={doc.blocks} media={mediaUrl} guide={guide} end={end} /></>;
}
