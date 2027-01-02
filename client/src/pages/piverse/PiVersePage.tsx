import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import BusScene from '../../components/bus/BusScene';
import { LANDSCAPE, portrait as portraitCam } from '../../components/bus/camera';
import { helperOf } from '../../components/illustrations/studentIds';
import { prefersReduced } from '../../components/landingpage/motion';
import { Student } from '../../components/illustrations/Students';
import { useVoice } from '../../features/sound/sound';
import { useAuth } from '../../features/auth';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import RideToHome from '../home/RideToHome';
import { GuideHead } from '../../components/learning/Trail';
import { DESTINATIONS, GATE, PLACES, type Destination, type PlaceId, placeOf } from './placeList';
import { stepOut, walkToDoor, walkToDriver } from '../../components/bus/dolly';
import { UncleFace } from '../../components/bus/People';
import Summit from '../../components/leaderboard/Summit';
import Scenery, { type Landscape } from '../../components/bus/Scenery';
import Destinations from '../../components/bus/Destinations';
import { SUBJECTS, type SubjectId } from '../../data/curriculum';

const tourKey = (id: string) => `piverse:tour-done:${id}`;
/** Tall screens get the raised camera from the high back seat. */
const aspect = () => Math.round((window.innerWidth / window.innerHeight) * 20) / 20; // in steps of .05, so a resize re-renders rarely
/** How much to enlarge text drawn in the scene so it stays at least 14px: the landscape scene fills the screen (slice), so a unit is the larger of its two scales. */
const textScale = () => Math.round(Math.min(1.5, Math.max(1, 14 / (19 * Math.max(window.innerWidth / 1600, window.innerHeight / 1000)))) * 10) / 10;
const onResize = (cb: () => void) => { window.addEventListener('resize', cb); return () => window.removeEventListener('resize', cb); };
const ZOOM = 2.6;
const ZOOM_MS = 520;
/** Where the bus can take you: the driver's two routes, and the one the uncle with the newspaper asks for. */
type Stop = Destination | 'board';
/**
 * The journeys, in ms: speeding up (`fast` long), each new landscape and when it comes, slowing down, and getting off.
 * The mountain is a longer road, up past the trees; the Training Centre is in the hills below them; the leaderboard is
 * the early bus, through the old town before dawn to the viewpoint at sunrise.
 */
const TRIPS: Record<Stop, { fast: number; lands: [number, Landscape][]; slow: number; out: number; end: number }> = {
  trek: { fast: 1200, lands: [[1300, 'forest'], [3300, 'high']], slow: 4700, out: 6000, end: 6700 },
  training: { fast: 900, lands: [[900, 'forest']], slow: 2400, out: 3500, end: 4200 },
  board: { fast: 1200, lands: [[500, 'town'], [2700, 'view']], slow: 3000, out: 4900, end: 8200 },
};
const HOME: Landscape[] = ['valley', 'forest', 'high'];
const NEWS_MS = 2100; // long enough to read what the uncle says
const STOPS: Record<Stop, { to: string; en: string; ne: string; says: string }> = {
  trek: { to: '/piverse/trek', en: 'Mountain gateway', ne: 'हिमाल प्रवेशद्वार', says: 'Hold on, the road climbs from here. Your mountains start at the gate.' },
  training: { to: '/piverse/training', en: 'Training Centre', ne: 'तालिम केन्द्र', says: 'It’s a short ride into the hills. Get your notebook ready.' },
  board: { to: '/piverse/leaderboard', en: 'Hall of Achievers', ne: 'अंक बोर्ड', says: 'Through the old town and up to the viewpoint. We’ll be there for sunrise.' },
};
/** Where the camera brings the driver when it walks up to him, in viewBox units. */
const AT_DRIVER: Record<'landscape' | 'portrait', [number, number]> = { landscape: [1060, 330], portrait: [880, 560] };

/** Every scenery strip's animation, and the road's, so the bus can speed up and slow down without the strips jumping. */
const strips = (root: HTMLElement | null) => (root ? [...root.querySelectorAll('.sc-strip i, .sc-road i')].flatMap((el) => el.getAnimations()) : []);
/** Ease the scenery's speed to `to` over ms. `run` counts the changes, so a newer one takes over from one still easing. */
function speed(root: HTMLElement | null, to: number, ms: number, run: { current: number }) {
  const mine = ++run.current;
  const anims = strips(root), from = anims[0]?.playbackRate ?? 1, t0 = performance.now();
  const tick = (now: number) => {
    if (run.current !== mine) return;
    const t = Math.min(1, Math.max(0, now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    for (const a of strips(root)) a.playbackRate = from + (to - from) * e;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * PiVerse: the inside of a moving Nepali bus, seen from the last seat; one screen, no scroll. Passengers stand for the
 * places; the guide talks from the seat in front (a greeting and the exam countdown, a line about whoever is pointed
 * at, or a tour). Most passengers are links that zoom into their page. The driver is different: the camera walks up
 * the aisle to him, he asks where to, and one of his two route boards starts the journey: back to the last seat, the
 * bus speeds up through forest and, for a Direct Trek, on to the high Himalaya; it slows, and the camera leaves
 * through the windshield for the mountain gateway (/piverse/trek) or the Training Centre (/piverse/training). The uncle
 * with the newspaper takes you to the leaderboard: he lowers his paper and says so, the bus goes through the old town
 * before dawn and stops at the viewpoint, and you walk to the door and step out into the page. Coming back from a mountain
 * (location.state.from) plays the road down to the valley. Arriving from log-in (location.state.ride) plays the ride first.
 */
export default function PiVersePage() {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const st = loc.state as { ride?: boolean; back?: PlaceId; from?: SubjectId } | null;
  const [ride, setRide] = useState(() => Boolean(st?.ride) && !prefersReduced());
  const [tour, setTour] = useState<number | null>(null);
  const [point, setPoint] = useState<PlaceId | 'gate' | null>(null);
  const world = useRef<HTMLDivElement>(null); // the whole square, sky and all: it zooms as one
  const [exit, setExit] = useState<'ask' | 'going' | null>(null);
  const ratio = useSyncExternalStore(onResize, aspect, () => 1.6);
  const portrait = ratio <= 1;
  const tk = useSyncExternalStore(onResize, textScale, () => 1); // landscape only: on a phone held sideways the scene is small
  const leaving = useRef(false);
  // talking to the driver, and the journey it starts
  const [look, setLook] = useState<Destination | null>(null);
  const [counter, setCounter] = useState<'walking' | 'open' | 'back' | null>(null);
  const [picked, setPicked] = useState<Destination | null>(null);
  const [news, setNews] = useState<'says' | 'here' | null>(null); // the uncle is talking: before the ride, or at the stop
  const [halt, setHalt] = useState<'stopped' | 'off' | null>(null); // the leaderboard's stop: standing still, then getting off
  const outside = useRef<HTMLDivElement>(null); // what is outside the door there
  const [trip, setTrip] = useState<{ to: Stop } | { from: SubjectId } | null>(() => (st?.from && !prefersReduced() ? { from: st.from } : null));
  const [land, setLand] = useState<Landscape>(() => (prefersReduced() ? 'valley' : st?.from ? 'high' : st?.back === 'board' ? 'view' : 'valley'));
  const [road, setRoad] = useState<Landscape[]>(() => (land === 'high' ? HOME : land === 'view' ? ['valley', 'view'] : ['valley'])); // the landscapes drawn
  const timers = useRef<number[]>([]);
  const pace = useRef(0);
  const gone = useRef(false); // the page is being left: nothing still running may navigate again
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };

  const endRide = useCallback(() => { setRide(false); nav(loc.pathname, { replace: true, state: null }); }, [nav, loc.pathname]);
  const endTour = useCallback(() => { setTour(null); if (user) localStorage.setItem(tourKey(user.id), '1'); }, [user]);

  // the first visit, once the bus has arrived, starts the guide's tour
  useEffect(() => {
    if (!user || ride || localStorage.getItem(tourKey(user.id))) return;
    const t = window.setTimeout(() => setTour(0), 500);
    return () => window.clearTimeout(t);
  }, [user, ride]);
  useEffect(() => {
    if (tour === null) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') endTour(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [tour, endTour]);

  /** The transform that brings a place to the middle of the square, zoomed in. */
  const lens = (id: PlaceId | 'gate') => {
    const w = world.current, el = w?.querySelector<HTMLElement>(`[data-place="${id}"]`);
    if (!w || !el) return null;
    const W = w.getBoundingClientRect(), r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2 - W.left, cy = r.top + r.height / 2 - W.top;
    return { origin: `${cx}px ${cy}px`, zoomed: `translate(${W.width / 2 - cx}px, ${W.height / 2 - cy}px) scale(${ZOOM})` };
  };

  // coming back from a place: start zoomed into it and pull back out to the whole square
  useLayoutEffect(() => {
    const back = st?.back;
    if (!back || prefersReduced()) return;
    const l = lens(back === 'board' ? 'gate' : back), w = world.current; // from the leaderboard you get back on at the door
    if (!l || !w) return;
    w.style.transformOrigin = l.origin;
    const a = w.animate([{ transform: l.zoomed, opacity: back === 'board' ? 1 : 0 }, { offset: 0.25, opacity: 1 }, { transform: 'none', opacity: 1 }],
      { duration: ZOOM_MS, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    nav(loc.pathname, { replace: true, state: null });
    // and the sunrise it stopped at gives way to the valley
    if (back === 'board') { later(900, () => setLand('valley')); later(2500, () => setRoad(['valley'])); }
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Going in: the square zooms into the place, then its page opens. A second tap while leaving changes nothing. */
  const enter = (e: React.MouseEvent, id: PlaceId, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // let new-tab clicks through
    e.preventDefault();
    if (id === 'tickets') { void toDriver(); return; }
    if (leaving.current || news || counter || (trip && 'to' in trip)) return; // on the way somewhere already
    if (id === 'board') { toBoard(); return; }
    leaving.current = true;
    const l = lens(id), w = world.current;
    if (!l || !w || prefersReduced()) { nav(to); return; }
    w.style.transformOrigin = l.origin;
    w.animate([{ transform: 'none', opacity: 1 }, { offset: 0.75, opacity: 1 }, { transform: l.zoomed, opacity: 0 }],
      { duration: ZOOM_MS, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' })
      .finished.then(() => nav(to), () => { leaving.current = false; });
  };

  const touring = tour !== null && !news && !trip;
  const stop = touring && tour > 0 ? PLACES[tour - 1]! : null;
  const shown: PlaceId | 'gate' | null = news ? 'board' : stop?.id ?? (touring ? null : point);
  const about = (id: PlaceId | 'gate') => (id === 'gate' ? GATE : placeOf(id));

  const scene = () => world.current?.querySelector<SVGSVGElement>('svg.bus-scene') ?? null;
  const kind = (window.innerWidth / window.innerHeight) <= 1 ? 'portrait' : 'landscape';
  /** Walk up the aisle to the driver; he asks where to. */
  const toDriver = async () => {
    if (counter || trip || news) return;
    setTour(null); setExit(null); setCounter('walking');
    const svg = scene();
    if (svg) await walkToDriver(svg, kind === 'portrait' ? portraitCam(ratio) : LANDSCAPE, AT_DRIVER[kind], false, prefersReduced() ? 1 : 1100);
    setCounter('open');
  };
  /** Back down the aisle to the last seat. */
  const fromDriver = async () => {
    setCounter('back');
    const svg = scene();
    if (svg) await walkToDriver(svg, kind === 'portrait' ? portraitCam(ratio) : LANDSCAPE, AT_DRIVER[kind], true, prefersReduced() ? 1 : 900);
    setCounter(null);
  };
  /** The journey to where the student chose. */
  const go = (to: Stop) => {
    const arrive = () => leave(to);
    if (prefersReduced()) { arrive(); return; }
    setTrip({ to }); setRoad(['valley', ...TRIPS[to].lands.map(([, l]) => l)]);
    const root = world.current, t = TRIPS[to];
    later(50, () => speed(root, 2.6, t.fast, pace));
    for (const [ms, l] of t.lands) later(ms, () => setLand(l));
    later(t.slow, () => speed(root, to === 'board' ? 0 : 0.12, t.out - t.slow, pace));
    if (to === 'board') { later(t.out - 700, () => setNews('here')); later(t.out, () => setHalt('stopped')); later(t.out + 900, () => void getOffThere(arrive)); return; }
    // the bus stops: the camera leaves through the windshield
    later(t.out, () => root?.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(3.2)', opacity: 0 }],
      { duration: t.end - t.out, easing: 'cubic-bezier(.55, 0, .7, .3)', fill: 'forwards', composite: 'replace' }).finished.then(arrive, arrive));
    if (root) root.style.transformOrigin = '50% 40%';
  };
  /** The one way off the bus to a stop, taken once however it ends: the ride, or Skip. */
  const leave = (to: Stop) => {
    if (gone.current) return;
    gone.current = true;
    nav(STOPS[to].to, { state: { arrive: true } });
  };
  /** At the leaderboard's stop: walk to the door, look out, step out. */
  const getOffThere = async (arrive: () => void) => {
    setHalt('off');
    const svg = scene(), view = outside.current, r = aspect(); // the screen may have been turned since the ride began
    if (svg && view) await walkToDoor(svg, r <= 1 ? portraitCam(r) : LANDSCAPE).then(() => stepOut(svg, view, 450, 850)).catch(() => undefined);
    arrive();
  };
  /** The uncle lowers his paper and says where the standings are, then the bus sets off. */
  const toBoard = () => {
    timers.current.forEach(clearTimeout); // still coming home from a mountain: that road ends here
    setTour(null); setExit(null); setTrip(null); setLand('valley'); setNews('says');
    later(prefersReduced() ? 1500 : NEWS_MS, () => { go('board'); later(500, () => setNews(null)); });
  };
  useEffect(() => {
    if (news !== 'says' || trip) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { timers.current.forEach(clearTimeout); setNews(null); speed(world.current, 1, 600, pace); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [news, trip]);
  /** Name a place: the driver turns its board to the road (CSS, about 0.9s), the camera goes back to your seat, the bus sets off. */
  const pick = (d: Destination) => {
    setPicked(d);
    later(prefersReduced() ? 0 : 950, async () => { await fromDriver(); setPicked(null); go(d); });
  };
  useEffect(() => {
    if (counter !== 'open' || picked) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') void fromDriver(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [counter, picked]); // eslint-disable-line react-hooks/exhaustive-deps -- fromDriver only reads the page
  // home from a mountain: the road runs back down from the high Himalaya to the valley
  useEffect(() => {
    if (!st?.from || prefersReduced()) return;
    const root = world.current;
    nav(loc.pathname, { replace: true, state: null });
    timers.current.push(window.setTimeout(() => { for (const a of strips(root)) a.playbackRate = 2.4; }, 60));
    timers.current.push(window.setTimeout(() => setLand('forest'), 700));
    timers.current.push(window.setTimeout(() => setLand('valley'), 2200));
    timers.current.push(window.setTimeout(() => speed(root, 1, 1200, pace), 2400));
    timers.current.push(window.setTimeout(() => { setTrip(null); setRoad(['valley']); }, 3800));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const words = useRef<HTMLDivElement>(null);
  useVoice(words, user ? helperOf(user.profile.guide).voice : 'didi', { name: user?.name.split(' ')[0] });

  if (!user) return null;
  const g = helperOf(user.profile.guide);
  const first = user.name.split(' ')[0];
  const days = user.profile.examDate ? daysUntil(user.profile.examDate) : null;
  const exam = boardExam(user.profile.grade) ?? 'your final exam';
  const cam = portrait ? portraitCam(ratio) : LANDSCAPE;
  const getOff = () => {
    setExit('going');
    const w = world.current;
    const go = async () => { await logout(); nav('/'); };
    if (!w || prefersReduced()) { void go(); return; }
    w.animate([{ opacity: 1, transform: 'none' }, { offset: 0.5, opacity: 1 }, { opacity: 0, transform: 'scale(1.08)', transformOrigin: '30% 45%' }], { duration: 900, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' })
      .finished.then(go, go);
  };
  // the guide's bubble: in landscape above the guide's head, on a phone across the top of the bus
  const bubble = (
    <foreignObject x={portrait ? 600 : Math.min(1030, 1590 - 400 * tk)} /* never left of x 990, where the ticket counter's tag ends */ y={portrait ? 900 : 140} width={portrait ? 400 : 400 * tk} height={portrait ? 200 : 200 * tk} className="pv-bubble-fo">
      {portrait && news && <span className="pv-face" aria-hidden="true"><svg viewBox="-92 -110 184 200"><UncleFace /></svg></span>}
      {portrait && !news && (
        <button type="button" className="pv-face" onClick={() => { setExit(null); setTour(touring ? null : 0); }} aria-label={`Talk to ${g.title}`}>
          <Student id={g.id} />
        </button>
      )}
      <div ref={words} style={portrait ? undefined : { zoom: tk }} className={`pv-say${portrait ? ' is-low' : ''}${news ? ' is-news' : ''}`} role="status" aria-live="polite" key={news ? `n${news}` : exit ? `x${exit}` : touring ? `t${tour}` : shown ?? 'hello'}>
        {news ? (
          <p>{news === 'says'
            ? <><b>This paper? Yesterday’s news, {first}!</b> Today’s names are up at the Hall of Achievers. Hold tight, we’re going.</>
            : <><b>Here we are, right on sunrise!</b> Come, let’s see who’s at the top.</>}</p>
        ) : trip ? (
          <p>{'from' in trip
            ? <><b>Back in the valley.</b> Tell the driver whenever you want to go again: up a mountain, or to the Training Centre.</>
            : <><b>Next stop: {STOPS[trip.to].en}.</b> {STOPS[trip.to].says}</>}</p>
        ) : exit ? (
          <>
            <p><b>Getting off already?</b> Going through the door logs you out of PiVerse.</p>
            <div className="say-acts">
              <button type="button" className="say-skip" onClick={() => setExit(null)} disabled={exit === 'going'}>Stay on</button>
              <button type="button" className="btn btn-night sm" onClick={getOff} disabled={exit === 'going'}>Get off</button>
            </div>
          </>
        ) : touring ? (
          <>
            {stop ? <p><b>{stop.en}.</b> {stop.says}</p> : <p><b><span lang="ne">नमस्ते</span>, {first}!</b> I’m your {g.title}. Let me show you round the bus.</p>}
            <div className="say-acts">
              <button type="button" className="say-skip" onClick={endTour}>Skip</button>
              <span className="say-dots" aria-hidden="true">{PLACES.map((q, i) => <i key={q.id} className={i < tour ? 'on' : ''} />)}</span>
              <button type="button" className="btn btn-night sm" onClick={() => (tour < PLACES.length ? setTour(tour + 1) : endTour())}>
                {tour < PLACES.length ? 'Next' : 'Let’s go'}
              </button>
            </div>
          </>
        ) : shown ? (
          <p><b>{about(shown).en}.</b> {about(shown).says}</p>
        ) : (
          <p>
            <b><span lang="ne">नमस्ते</span>, {first}!</b>{' '}
            {days !== null && days >= 0 ? <>{days === 0 ? `${exam} is today.` : `${days} days to ${exam}.`} </> : null}
            Tap someone on the bus to go in, or tap me for a tour.
          </p>
        )}
      </div>
    </foreignObject>
  );
  return (
    <AppShell fill>
      {ride && <RideToHome guide={user.profile.guide} onDone={endRide} />}
      <div className={`pv bus${touring ? ' is-touring' : ''}${counter ? ' is-counter' : ''}${trip ? ' is-journey' : ''}${news ? ' is-news' : ''}${halt ? ` is-${halt}` : ''} at-${land}`} ref={world}>
        <Scenery mode={land} road={road} goal={trip && 'to' in trip && trip.to === 'board' && (land === 'view' || halt) ? TRIPS.board.out - TRIPS.board.lands[1]![0] : undefined} />
        <BusScene cam={cam} textScale={portrait ? 1 : Math.min(tk, 1.3)} guide={g.id} guideTitle={g.title} shown={exit ? 'gate' : shown} touring={touring} doorOpen={exit === 'going'} bubble={bubble}
            onEnter={enter} onPoint={setPoint} onDoor={() => { if (!news && !trip) setExit('ask'); }} onGuide={() => { if (news || trip) return; setExit(null); setTour(touring ? null : 0); }} />
        {counter === 'open' && (
          <div className="counter is-fork" role="dialog" aria-label="The driver: where would you like to go today?">
            <Destinations picked={picked} onPick={pick} onLook={setLook} />
            <div className="fk-talk"><GuideHead id={g.id} /><p className="counter-say" role="status">{picked
              ? <><b>{DESTINATIONS[picked].en} it is!</b> {picked === 'trek' ? 'Back to your seat, the road gets steep.' : 'Good thinking. Back to your seat, we’ll be there soon.'}</>
              : look ? DESTINATIONS[look].ask : <><b>Where would you like to go today?</b> Left to learn first, right to start climbing.</>}</p></div>
            {!picked && <button type="button" className="counter-back" onClick={() => void fromDriver()}>Back to my seat</button>}
          </div>
        )}
        {trip && !halt && (() => {
          const home = 'from' in trip, far = home ? { en: `${SUBJECTS[trip.from].en} Base Camp`, ne: 'उपत्यका फर्कंदै' } : STOPS[trip.to];
          return (
            <div className="route-board" role="status" style={{ ['--ride' as string]: `${home ? 3.6 : TRIPS[trip.to].out / 1000}s` }}>
              <span className="rb-row"><span>{home ? far.en : 'PiVerse'}</span><span>{home ? 'PiVerse' : far.en}</span></span>
              <span className="rb-to">{home ? 'Back to the valley' : far.en}<span lang="ne">{far.ne}</span></span>
              <span className="rb-line"><i /></span>
            </div>
          );
        })()}
        {halt && <div className="pv-out ldr" ref={outside} inert aria-hidden="true"><Summit board={undefined} /></div>} {/* the top of the leaderboard page itself, so stepping out and the page are one picture */}
        {halt !== 'off' && (news === 'says' || (trip && 'to' in trip)) && <button type="button" className="ride-skip" onClick={() => leave(trip && 'to' in trip ? trip.to : 'board')}>Skip the ride</button>}
      </div>
    </AppShell>
  );
}
