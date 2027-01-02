import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import Destinations from '../../components/bus/Destinations';
import { prefersReduced } from '../../components/landingpage/motion';
import { helperOf } from '../../components/illustrations/studentIds';
import { GuideHead } from '../../components/learning/Trail';
import PlaceSign from '../../components/town/PlaceSign';
import WalkPad from '../../components/town/WalkPad';
import { useAuth } from '../../features/auth';
import { lastPlace, useProgress } from '../../features/learning/progress';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import { useVoice } from '../../features/sound/sound';
import { walking, type Near } from '../../world/live/pad';
import { anchor, useScene, useTravelling, useWorldStatus } from '../../world/stage';
import { DESTINATIONS, GATE, PLACES, placeOf, type Destination, type PlaceId } from './placeList';

const ROADS_TO: Record<Destination | 'board', string> = { trek: '/piverse/trek', training: '/piverse/training', board: '/piverse/leaderboard' };
/** The world's name for the spot each place's sign hangs at. */
const PIN: Record<PlaceId, string> = { tickets: 'bus', board: 'board', tea: 'tea', medals: 'medals', office: 'office' };
/** Where each door leads, for someone who walks up to it. */
const ON_FOOT: Partial<Record<Near, string>> = { tea: '/piverse/chiya-pasal', medals: '/piverse/medals', office: '/piverse/office', training: '/piverse/training', gate: '/piverse/trek', board: '/piverse/leaderboard' };
const NEWS_MS = 2100; // long enough to read what the uncle says
const tourKey = (id: string) => `piverse:tour-done:${id}`;
const has = (k: string) => { try { return Boolean(localStorage.getItem(k)); } catch { return false; } };
const keep = (k: string) => { try { localStorage.setItem(k, '1'); } catch { /* private mode: it is told again next time */ } };

/**
 * The village: PiVerse's home in the 3D valley. Every place carries a signpost, an ordinary link pinned to its building.
 * The driver takes the student to the fork in the road, where one way goes to the Training Centre and the other to the mountain, and the uncle with the newspaper sends you up to the
 * viewpoint. The page only opens the next address: the bus ride there is components/app/Journey.tsx.
 */
export default function VillagePage() {
  const { user, logout } = useAuth();
  const nav = useNavigate(), loc = useLocation();
  const live = useWorldStatus() === 'on';
  const travelling = useTravelling();
  const [tour, setTour] = useState<number | null>(null);
  const [point, setPoint] = useState<PlaceId | 'gate' | null>(null);
  const [counter, setCounter] = useState(false);
  const [picked, setPicked] = useState<Destination | null>(null);
  const [look, setLook] = useState<Destination | null>(null);
  const [news, setNews] = useState(false);
  const [exit, setExit] = useState<'ask' | 'going' | null>(null);
  const [loud, setLoud] = useState(true); // the guide's bubble, until it is closed
  const [walk, setWalk] = useState(() => walking.came), onFoot = walk && live && !counter;
  const [noWalk, setNoWalk] = useState(false);
  const progress = useProgress().data;
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const talk = useRef<HTMLDivElement>(null); // what is said to the student; a sign's name, read out under the pointer, stays silent
  useVoice(talk, !travelling && (tour !== null || news || exit !== null || counter));
  const guide = user?.profile.guide;
  const way = picked ?? look;
  useScene(guide ? { shot: counter ? 'fork' : onFoot && !travelling ? 'walk' : 'home', pick: counter && way ? (way === 'trek' ? 1 : 0) : undefined, guide, subject: user.profile.subjects[0] } : null);
  useEffect(() => { if (loc.state) nav(loc.pathname, { replace: true, state: null }); }, [loc, nav]); // a reload doesn't arrive again

  const endTour = useCallback(() => { setTour(null); if (user) keep(tourKey(user.id)); }, [user]);
  useEffect(() => { // the first visit starts the guide's tour
    if (!user || travelling || !live || walk || has(tourKey(user.id))) return;
    const t = window.setTimeout(() => setTour(0), 500);
    return () => window.clearTimeout(t);
  }, [user, travelling, live, walk]);

  const ride = (to: keyof typeof ROADS_TO) => nav(ROADS_TO[to], { state: { arrive: true } });
  const busy = news || counter || exit === 'going';

  const enter = (e: MouseEvent, id: PlaceId) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // let new-tab clicks through
    if (busy) { e.preventDefault(); return; }
    if (id === 'tickets') { e.preventDefault(); setTour(null); setExit(null); setCounter(true); }
    if (id === 'board') {
      e.preventDefault(); setTour(null); setExit(null); setNews(true);
      timer.current = window.setTimeout(() => ride('board'), prefersReduced() ? 1500 : NEWS_MS);
    }
  };
  const pick = (d: Destination) => {
    setPicked(d); // the camera leans down that road, then the bus sets off along it
    timer.current = window.setTimeout(() => { ride(d); }, prefersReduced() ? 0 : 900);
  };
  const backToSeat = () => { setCounter(false); setLook(null); document.querySelector<HTMLElement>('[data-place=tickets]')?.focus({ preventScroll: true }); };

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (travelling) return; // that one skips the ride
      if (news) { window.clearTimeout(timer.current); setNews(false); }
      else if (counter && !picked) backToSeat();
      else if (tour !== null) endTour();
      else if (exit === 'ask') setExit(null);
      else if (walk) setWalk(false);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [travelling, news, counter, picked, tour, exit, endTour, walk]);

  if (!user) return null;
  const name = user.name.split(' ')[0];
  const days = user.profile.examDate ? daysUntil(user.profile.examDate) : null, exam = boardExam(user.profile.grade) ?? 'your final exam';
  const stop = tour !== null && tour > 0 ? PLACES[tour - 1]! : null, shown = stop?.id ?? (tour === null ? point : null);
  const last = lastPlace(progress);
  const go = (to: Near) => { const page = ON_FOOT[to]; if (page) nav(page, { state: { walked: true } }); else if (to === 'tickets') { setWalk(false); setCounter(true); } };
  const getOff = async () => { setExit('going'); await logout(); nav('/'); };

  let say: ReactNode, key = 'hello';
  if (news) { key = 'news'; say = <p><b>This paper? Yesterday’s news, {name}!</b> Today’s names are up at the Hall of Achievers. Hold tight, we’re going.</p>; }
  else if (exit) {
    key = 'exit';
    say = (
      <>
        <p><b>Getting off already?</b> Going through the gate logs you out of PiVerse.</p>
        <div className="say-acts"><button type="button" className="say-skip" onClick={() => setExit(null)} disabled={exit === 'going'}>Stay on</button><button type="button" className="btn btn-night sm" onClick={() => void getOff()} disabled={exit === 'going'}>Get off</button></div>
      </>
    );
  } else if (tour !== null) {
    key = `t${tour}`;
    say = (
      <>
        {stop ? <p><b>{stop.en}.</b> {stop.says}</p> : <p><b><span lang="ne">नमस्ते</span>, {name}!</b> This is your village. Have a look round: every place here is yours to use.</p>}
        <div className="say-acts">
          <button type="button" className="say-skip" onClick={endTour}>Skip</button>
          <span className="say-dots" aria-hidden="true">{PLACES.map((q, i) => <i key={q.id} className={i < tour ? 'on' : ''} />)}</span>
          <button type="button" className="btn btn-night sm" onClick={() => (tour < PLACES.length ? setTour(tour + 1) : endTour())}>{tour < PLACES.length ? 'Next' : 'Let’s go'}</button>
        </div>
      </>
    );
  } else if (shown) { key = shown; const p = shown === 'gate' ? GATE : placeOf(shown); say = <p><b>{p.en}.</b> {p.says}</p>; }
  else {
    say = (
      <>
        <p><b><span lang="ne">नमस्ते</span>, {name}!</b> {days !== null && days >= 0 ? <>{days === 0 ? `${exam} is today.` : `${days} days to ${exam}.`} </> : null}{last ? '' : 'The bus driver takes you to a mountain, or to the Training Centre first.'}</p>
        {noWalk && <p>Walking around doesn’t work on this device. The signs take you everywhere.</p>}
        {last && <Link className="btn btn-night sm vl-on" to={last.to}><span>Carry on: {last.title}</span><Icon name="arrow" size={16} className="arrow" /></Link>}
      </>
    );
  }
  const heads = (id: PlaceId | 'gate') => ({ onPointerEnter: () => setPoint(id), onPointerLeave: () => setPoint(null), onFocus: () => setPoint(id), onBlur: () => setPoint(null) });

  return (
    <AppShell fill chips={!counter}>
      <div className={`vl${counter ? ' is-counter' : ''}${onFoot ? ' is-walk' : ''}${live ? '' : ' is-list'}`}>
        <h1 className="sr-only">PiVerse village</h1>
        <nav className="vl-signs" aria-label="Places in the village" inert={busy || onFoot}>
          {PLACES.map((p) => (
            <span key={p.id} className="pin" data-keep="" ref={anchor(PIN[p.id])}>
              <Link className={`pin-a${shown === p.id ? ' is-told' : ''}`} data-place={p.id} to={p.to} onClick={(e) => enter(e, p.id)} {...heads(p.id)}><PlaceSign id={p.id} en={p.en} ne={p.ne} /></Link>
            </span>
          ))}
          <span className="pin" data-keep="" ref={anchor('exit')}><button type="button" className="pin-a is-exit" data-place="gate" onClick={() => { setTour(null); setExit('ask'); setLoud(true); }} {...heads('gate')}><PlaceSign id="gate" en="Log out" ne={GATE.ne} /></button></span>
        </nav>

        {onFoot && !travelling && <WalkPad onGo={go} onLeave={() => setWalk(false)} onFail={() => { setWalk(false); setNoWalk(true); setLoud(true); }} />}
        {live && !walk && !counter && !noWalk && !travelling && <button type="button" className="btn btn-night vl-walk" disabled={busy} onClick={() => { if (tour !== null) endTour(); setExit(null); setWalk(true); }}><Icon name="learn" size={18} /><span>Walk around</span></button>}
        {!counter && !onFoot && (
          <div className="vl-talk">
            <button type="button" className="vl-face" aria-label="Show me round the village" onClick={() => { setExit(null); setLoud(true); setTour(tour === null ? 0 : null); }}><GuideHead id={helperOf(user.profile.guide).id} /></button>
            {(loud || tour !== null || exit || shown || news) && <div ref={talk} className="pv-say" role="status" aria-live="polite" key={key}>
              {key === 'hello' && <button type="button" className="mt-say-x" aria-label="Close" onClick={() => setLoud(false)}>×</button>}
              {say}
            </div>}
          </div>
        )}
        {counter && (
          <div className="counter is-fork" role="dialog" aria-label="The driver: where would you like to go today?">
            <Destinations live={live} picked={picked} onPick={pick} onLook={setLook} />
            <div ref={talk} className="fk-talk">
              <GuideHead id={helperOf(user.profile.guide).id} />
              <p className="counter-say" role="status">{picked ? <><b>{DESTINATIONS[picked].en} it is!</b> {picked === 'trek' ? 'Hop on, the road gets steep.' : 'Good thinking. Hop on, we’ll be there soon.'}</> : look ? DESTINATIONS[look].ask : <><b>Where would you like to go today?</b> Left to learn first, right to start climbing.</>}</p>
            </div>
            {!picked && <button type="button" className="counter-back" onClick={backToSeat}>Back to the village</button>}
          </div>
        )}
      </div>
    </AppShell>
  );
}
