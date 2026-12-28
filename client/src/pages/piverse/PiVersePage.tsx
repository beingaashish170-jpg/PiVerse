import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import BusScene from '../../components/bus/BusScene';
import { LANDSCAPE, portrait as portraitCam } from '../../components/bus/camera';
import { guideOf } from '../../components/illustrations/studentIds';
import { prefersReduced } from '../../components/landingpage/motion';
import { Student } from '../../components/illustrations/Students';
import { useAuth } from '../../features/auth';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import RideToHome from '../home/RideToHome';
import { DESTINATIONS, GATE, PLACES, type Destination, type PlaceId, placeOf } from './placeList';
import { walkToDriver } from '../../components/bus/dolly';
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
/** The journeys, in ms: speed up, forest, slow down, leave through the windshield. The mountain is a longer road, up past the trees; the Training Centre is in the hills below them. */
const TRIPS = { trek: { fast: 1200, forest: 1300, high: 3300, slow: 4700, out: 6000, end: 6700 }, training: { fast: 900, forest: 900, high: null, slow: 2400, out: 3500, end: 4200 } } as const;
const STOPS: Record<Destination, { to: string; en: string; ne: string; says: string }> = {
  trek: { to: '/piverse/trek', en: 'Mountain gateway', ne: 'हिमाल प्रवेशद्वार', says: 'Hold on, the road climbs from here. Your mountains start at the gate.' },
  training: { to: '/piverse/training', en: 'Training Centre', ne: 'तालिम केन्द्र', says: 'It’s a short ride into the hills. Get your notebook ready.' },
};
/** Where the camera brings the driver when it walks up to him, in viewBox units. */
const AT_DRIVER: Record<'landscape' | 'portrait', [number, number]> = { landscape: [1060, 330], portrait: [880, 560] };

/** Every scenery strip's animation, so the bus can speed up and slow down without the strips jumping. */
const strips = (root: HTMLElement | null) => (root ? [...root.querySelectorAll('.sc-strip i')].flatMap((el) => el.getAnimations()) : []);
/** Ease the scenery's speed to `to` over ms. */
function speed(root: HTMLElement | null, to: number, ms: number) {
  const anims = strips(root), from = anims[0]?.playbackRate ?? 1, t0 = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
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
 * through the windshield for the mountain gateway (/piverse/trek) or the Training Centre (/piverse/training). Coming back from a mountain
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
  const [counter, setCounter] = useState<'walking' | 'open' | 'back' | null>(null);
  const [picked, setPicked] = useState<Destination | null>(null);
  const [trip, setTrip] = useState<{ to: Destination } | { from: SubjectId } | null>(() => (st?.from && !prefersReduced() ? { from: st.from } : null));
  const [land, setLand] = useState<Landscape>(() => (st?.from && !prefersReduced() ? 'high' : 'valley'));
  const timers = useRef<number[]>([]);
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
  const lens = (id: PlaceId) => {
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
    const l = lens(back), w = world.current;
    if (!l || !w) return;
    w.style.transformOrigin = l.origin;
    const a = w.animate([{ transform: l.zoomed, opacity: 0 }, { offset: 0.25, opacity: 1 }, { transform: 'none', opacity: 1 }],
      { duration: ZOOM_MS, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    nav(loc.pathname, { replace: true, state: null });
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Going in: the square zooms into the place, then its page opens. A second tap while leaving changes nothing. */
  const enter = (e: React.MouseEvent, id: PlaceId, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // let new-tab clicks through
    e.preventDefault();
    if (id === 'tickets') { void toDriver(); return; }
    if (leaving.current) return;
    leaving.current = true;
    const l = lens(id), w = world.current;
    if (!l || !w || prefersReduced()) { nav(to); return; }
    w.style.transformOrigin = l.origin;
    w.animate([{ transform: 'none', opacity: 1 }, { offset: 0.75, opacity: 1 }, { transform: l.zoomed, opacity: 0 }],
      { duration: ZOOM_MS, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' })
      .finished.then(() => nav(to), () => { leaving.current = false; });
  };

  const touring = tour !== null;
  const stop = touring && tour > 0 ? PLACES[tour - 1]! : null;
  const shown: PlaceId | 'gate' | null = stop?.id ?? (touring ? null : point);
  const about = (id: PlaceId | 'gate') => (id === 'gate' ? GATE : placeOf(id));

  const scene = () => world.current?.querySelector<SVGSVGElement>('svg.bus-scene') ?? null;
  const kind = (window.innerWidth / window.innerHeight) <= 1 ? 'portrait' : 'landscape';
  /** Walk up the aisle to the driver; he asks where to. */
  const toDriver = async () => {
    if (counter || trip) return;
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
  const go = (to: Destination) => {
    const arrive = () => nav(STOPS[to].to, { state: { arrive: true } });
    if (prefersReduced()) { arrive(); return; }
    setTrip({ to });
    const root = world.current, t = TRIPS[to];
    later(50, () => speed(root, 2.6, t.fast));
    later(t.forest, () => setLand('forest'));
    if (t.high) later(t.high, () => setLand('high'));
    later(t.slow, () => speed(root, 0.12, t.out - t.slow));
    // the bus stops: the camera leaves through the windshield
    later(t.out, () => root?.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(3.2)', opacity: 0 }],
      { duration: t.end - t.out, easing: 'cubic-bezier(.55, 0, .7, .3)', fill: 'forwards', composite: 'replace' }).finished.then(arrive, arrive));
    if (root) root.style.transformOrigin = '50% 40%';
  };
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
    timers.current.push(window.setTimeout(() => speed(root, 1, 1200), 2400));
    timers.current.push(window.setTimeout(() => setTrip(null), 3800));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) return null;
  const g = guideOf(user.profile.guide);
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
      {portrait && (
        <button type="button" className="pv-face" onClick={() => { setExit(null); setTour(touring ? null : 0); }} aria-label={`Talk to ${g.title}`}>
          <Student id={user.profile.guide} />
        </button>
      )}
      <div style={portrait ? undefined : { zoom: tk }} className={`pv-say${portrait ? ' is-low' : ''}`} role="status" aria-live="polite" key={exit ? `x${exit}` : touring ? `t${tour}` : shown ?? 'hello'}>
        {trip ? (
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
      <div className={`pv bus${touring ? ' is-touring' : ''}${counter ? ' is-counter' : ''}${trip ? ' is-journey' : ''}`} ref={world}>
        <Scenery mode={land} travel={!!trip} />
        <BusScene cam={cam} textScale={portrait ? 1 : Math.min(tk, 1.3)} guide={user.profile.guide} guideTitle={g.title} shown={exit ? 'gate' : shown} touring={touring} doorOpen={exit === 'going'} bubble={bubble}
            onEnter={enter} onPoint={setPoint} onDoor={() => setExit('ask')} onGuide={() => { setExit(null); setTour(touring ? null : 0); }} />
        {counter === 'open' && (
          <div className="counter" role="dialog" aria-label="The driver: where would you like to go today?">
            <p className="counter-say" role="status">{picked
              ? <><b>{DESTINATIONS[picked].en} it is!</b> {picked === 'trek' ? 'Back to your seat, the road gets steep.' : 'Good thinking. Back to your seat, we’ll be there soon.'}</>
              : <><b><span lang="ne">नमस्ते</span>, {first}!</b> Where would you like to go today?</>}</p>
            <Destinations picked={picked} onPick={pick} />
            {!picked && <button type="button" className="counter-back" onClick={() => void fromDriver()}>Back to my seat</button>}
          </div>
        )}
        {trip && (() => {
          const home = 'from' in trip, far = home ? { en: `${SUBJECTS[trip.from].en} Base Camp`, ne: 'उपत्यका फर्कंदै' } : STOPS[trip.to];
          return (
            <div className="route-board" role="status" style={{ ['--ride' as string]: `${home ? 3.6 : TRIPS[trip.to].out / 1000}s` }}>
              <span className="rb-row"><span>{home ? far.en : 'PiVerse'}</span><span>{home ? 'PiVerse' : far.en}</span></span>
              <span className="rb-to">{home ? 'Back to the valley' : far.en}<span lang="ne">{far.ne}</span></span>
              <span className="rb-line"><i /></span>
            </div>
          );
        })()}
        {trip && 'to' in trip && <button type="button" className="ride-skip" onClick={() => nav(STOPS[trip.to].to, { state: { arrive: true } })}>Skip the ride</button>}
      </div>
    </AppShell>
  );
}
