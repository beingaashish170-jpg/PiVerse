import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon, { type IconName } from '../../components/app/Icon';
import Destinations from '../../components/bus/Destinations';
import { guideOf } from '../../components/illustrations/studentIds';
import { prefersReduced } from '../../components/landingpage/motion';
import { GuideHead } from '../../components/learning/Trail';
import { useAuth } from '../../features/auth';
import { lastPlace, useProgress } from '../../features/learning/progress';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import { anchor, stage, useScene, useWorldStatus } from '../../world/stage';
import { DESTINATIONS, GATE, PLACES, placeOf, type Destination, type PlaceId } from './placeList';

type Stop = Destination | 'board';
const STOPS: Record<Stop, { to: string; en: string; ne: string; says: string }> = {
  trek: { to: '/piverse/trek', en: 'Mountain gateway', ne: 'हिमाल प्रवेशद्वार', says: 'The road climbs from here. Your mountains start at the gate.' },
  training: { to: '/piverse/training', en: 'Training Centre', ne: 'तालिम केन्द्र', says: 'A short ride into the hills. Get your notebook ready.' },
  board: { to: '/piverse/leaderboard', en: 'Hall of Achievers', ne: 'अंक बोर्ड', says: 'Up past the old town to the viewpoint, in time for sunrise.' },
};
/** The world's name for each place's signpost, and its picture. */
const SIGN: Record<PlaceId | 'gate', { pin: string; icon: IconName }> = {
  tickets: { pin: 'bus', icon: 'bus' }, board: { pin: 'board', icon: 'trophy' }, tea: { pin: 'tea', icon: 'tea' }, medals: { pin: 'medals', icon: 'medal' }, office: { pin: 'office', icon: 'settings' }, gate: { pin: 'exit', icon: 'logout' },
};
const NEWS_MS = 2100; // long enough to read what the uncle says
const tourKey = (id: string) => `piverse:tour-done:${id}`;
const rodeKey = (id: string, to: Stop) => `piverse:rode:${id}:${to}`;
const has = (k: string) => { try { return Boolean(localStorage.getItem(k)); } catch { return false; } };
const keep = (k: string) => { try { localStorage.setItem(k, '1'); } catch { /* private mode: it is told again next time */ } };

/**
 * The village: PiVerse's home in the 3D valley. Every place carries a signpost, an ordinary link pinned to its building.
 * The shops and the office are here, so the camera walks over. The mountains, the Training Centre and the viewpoint are
 * down the road, so the bus takes you: the driver asks where to, the uncle with the newspaper sends you to the viewpoint.
 * The first ride to each place is the long one; after that it is quick. After logging in, the bus brings you from its stop.
 */
export default function VillagePage() {
  const { user, logout } = useAuth();
  const nav = useNavigate(), loc = useLocation();
  const [first, setFirst] = useState(loc.state as { ride?: boolean } | null);
  const live = useWorldStatus() === 'on';
  const [coming, setComing] = useState(() => Boolean(first?.ride) && stage.get().world !== null && stage.get().scene?.shot === 'stop' && !prefersReduced());
  const [tour, setTour] = useState<number | null>(null);
  const [point, setPoint] = useState<PlaceId | 'gate' | null>(null);
  const [counter, setCounter] = useState(false);
  const [picked, setPicked] = useState<Destination | null>(null);
  const [news, setNews] = useState(false);
  const [trip, setTrip] = useState<{ to: Stop; quick: boolean; moving: boolean } | null>(null);
  const [exit, setExit] = useState<'ask' | 'going' | null>(null);
  const [loud, setLoud] = useState(true); // the guide's bubble, until it is closed
  const progress = useProgress().data;
  const timer = useRef(0), gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; window.clearTimeout(timer.current); }; }, []);

  const guide = user?.profile.guide;
  useScene(guide ? (coming ? { shot: 'stop', at: 1, guide } : { shot: 'home', guide, subject: user.profile.subjects[0] }) : null);
  useEffect(() => { if (loc.state) nav(loc.pathname, { replace: true, state: null }); }, [loc, nav]); // a reload doesn't arrive again
  useEffect(() => {
    if (!coming) return;
    // the scene above is set first (effects run in order), so the right guide gets on
    stage.get().world?.ride('home', Boolean(user && has(tourKey(user.id))), (e) => { if (e === 'arrived' && !gone.current) { setComing(false); setFirst(null); } });
  }, [coming]); // eslint-disable-line react-hooks/exhaustive-deps -- once, on arriving

  const endTour = useCallback(() => { setTour(null); if (user) keep(tourKey(user.id)); }, [user]);
  useEffect(() => { // the first visit starts the guide's tour
    if (!user || coming || !live || has(tourKey(user.id))) return;
    const t = window.setTimeout(() => setTour(0), first?.ride ? 100 : 500);
    return () => window.clearTimeout(t);
  }, [user, coming, live]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = (to: Stop) => { if (gone.current) return; gone.current = true; nav(STOPS[to].to, { state: { arrive: true } }); };
  const ride = (to: Stop) => {
    const world = stage.get().world, quick = Boolean(user && has(rodeKey(user.id, to)));
    if (!world || prefersReduced()) { leave(to); return; }
    if (user) keep(rodeKey(user.id, to));
    setTrip({ to, quick, moving: false });
    world.ride(to, quick, (e) => { if (e === 'moving') { setNews(false); setTrip({ to, quick, moving: true }); } if (e === 'arrived') leave(to); });
  };
  const busy = Boolean(coming || news || trip || counter || exit === 'going');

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
    setPicked(d); // the driver turns that board to the road (CSS), then the bus sets off
    timer.current = window.setTimeout(() => { setCounter(false); setPicked(null); ride(d); }, prefersReduced() ? 0 : 950);
  };
  const backToSeat = () => { setCounter(false); document.querySelector<HTMLElement>('[data-place=tickets]')?.focus({ preventScroll: true }); };

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (coming) stage.get().world?.skipRide();
      else if (news && !trip) { window.clearTimeout(timer.current); setNews(false); }
      else if (counter && !picked) backToSeat();
      else if (tour !== null) endTour();
      else if (exit === 'ask') setExit(null);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [coming, news, trip, counter, picked, tour, exit, endTour]);

  if (!user) return null;
  const g = guideOf(user.profile.guide), name = user.name.split(' ')[0];
  const days = user.profile.examDate ? daysUntil(user.profile.examDate) : null, exam = boardExam(user.profile.grade) ?? 'your final exam';
  const stop = tour !== null && tour > 0 ? PLACES[tour - 1]! : null, shown = stop?.id ?? (tour === null ? point : null);
  const last = lastPlace(progress);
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
        {stop ? <p><b>{stop.en}.</b> {stop.says}</p> : <p><b><span lang="ne">नमस्ते</span>, {name}!</b> I’m your {g.title}. Let me show you round the village.</p>}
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
        {last && <Link className="btn btn-night sm vl-on" to={last.to}><span>Carry on: {last.title}</span><Icon name="arrow" size={16} className="arrow" /></Link>}
      </>
    );
  }
  const heads = (id: PlaceId | 'gate') => ({ onPointerEnter: () => setPoint(id), onPointerLeave: () => setPoint(null), onFocus: () => setPoint(id), onBlur: () => setPoint(null) });
  const sign = (id: PlaceId | 'gate', en: string, ne: string) => <span className="sign"><Icon name={SIGN[id].icon} size={20} /><span className="sign-t"><b>{en}</b><span lang="ne">{ne}</span></span></span>;

  return (
    <AppShell fill bar={!trip && !coming && !counter}>
      <div className={`vl${trip || coming ? ' is-riding' : ''}${counter ? ' is-counter' : ''}${live ? '' : ' is-list'}`}>
        <h1 className="sr-only">PiVerse village</h1>
        <nav className="vl-signs" aria-label="Places in the village" inert={busy}>
          {PLACES.map((p) => (
            <span key={p.id} className="pin" data-keep="" ref={anchor(SIGN[p.id].pin)}>
              <Link className={`pin-a${shown === p.id ? ' is-told' : ''}`} data-place={p.id} to={p.to} onClick={(e) => enter(e, p.id)} {...heads(p.id)}>{sign(p.id, p.en, p.ne)}</Link>
            </span>
          ))}
          <span className="pin" data-keep="" ref={anchor('exit')}><button type="button" className="pin-a is-exit" data-place="gate" onClick={() => { setTour(null); setExit('ask'); setLoud(true); }} {...heads('gate')}>{sign('gate', 'Log out', GATE.ne)}</button></span>
        </nav>

        {!counter && !trip && !coming && (
          <div className="vl-talk">
            <button type="button" className="vl-face" aria-label={`Talk to ${g.title}`} onClick={() => { setExit(null); setLoud(true); setTour(tour === null ? 0 : null); }}><GuideHead id={user.profile.guide} /></button>
            {(loud || tour !== null || exit || shown || news) && <div className="pv-say" role="status" aria-live="polite" key={key}>
              {key === 'hello' && <button type="button" className="mt-say-x" aria-label="Close" onClick={() => setLoud(false)}>×</button>}
              {say}
            </div>}
          </div>
        )}
        {counter && (
          <div className="counter" role="dialog" aria-label="The driver: where would you like to go today?">
            <p className="counter-say" role="status">{picked ? <><b>{DESTINATIONS[picked].en} it is!</b> {picked === 'trek' ? 'Hop on, the road gets steep.' : 'Good thinking. Hop on, we’ll be there soon.'}</> : <><b><span lang="ne">नमस्ते</span>, {name}!</b> Where would you like to go today?</>}</p>
            <Destinations picked={picked} onPick={pick} />
            {!picked && <button type="button" className="counter-back" onClick={backToSeat}>Back to the village</button>}
          </div>
        )}
        {trip && (
          <div className="route-board" role="status" style={{ ['--ride' as string]: trip.quick ? '2.6s' : '6.5s' }}>
            <span className="rb-row"><span>PiVerse</span><span>{STOPS[trip.to].en}</span></span>
            <span className="rb-to">{STOPS[trip.to].en}<span lang="ne">{STOPS[trip.to].ne}</span></span>
            <span className="rb-line">{trip.moving && <i />}</span>
            {!trip.quick && <span className="rb-says">{STOPS[trip.to].says}</span>}
          </div>
        )}
        {coming && <p className="route-board is-home" role="status"><span className="rb-to">PiVerse<span lang="ne">पाइभर्स गाउँ</span></span></p>}
        {(trip || news) && <button type="button" className="ride-skip" onClick={() => leave(trip?.to ?? 'board')}>Skip the ride</button>}
        {coming && <button type="button" className="ride-skip" onClick={() => stage.get().world?.skipRide()}>Skip the ride</button>}
      </div>
    </AppShell>
  );
}
