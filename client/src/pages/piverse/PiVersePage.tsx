import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import { Student } from '../../components/illustrations/Students';
import { guideOf } from '../../components/illustrations/studentIds';
import { prefersReduced } from '../../components/landingpage/ui';
import { useAuth } from '../../features/auth';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import RideToHome from '../home/RideToHome';
import { GATE, PLACES, type PlaceId, placeOf } from './placeList';
import { Bystander, Walker } from '../../components/town/Characters';
import ExitGate from '../../components/town/ExitGate';
import GuidePlatform from '../../components/town/GuidePlatform';
import PlaceArt from '../../components/town/PlaceArt';
import TempleRow from '../../components/town/Temples';
import TownBackdrop from '../../components/town/TownBackdrop';

const tourKey = (id: string) => `piverse:tour-done:${id}`;
const ZOOM = 2.6;
const ZOOM_MS = 520;

/**
 * PiVerse: a Kathmandu square at sunset, one screen, no scroll, nothing drawn over anything else. Only the five places and the guide can be opened. The student's guide stands on a chautari in the middle and
 * talks: a greeting and the exam countdown, a line about whichever place is pointed at, or a tour of every place.
 * Each place is a link; going in zooms the square into it, and coming back zooms out from the same place.
 * Arriving from log-in or sign-up (location.state.ride) plays the bus ride first.
 */
export default function PiVersePage() {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const st = loc.state as { ride?: boolean; back?: PlaceId } | null;
  const [ride, setRide] = useState(() => Boolean(st?.ride) && !prefersReduced());
  const [tour, setTour] = useState<number | null>(null);
  const [point, setPoint] = useState<PlaceId | 'gate' | null>(null);
  const world = useRef<HTMLDivElement>(null); // the whole square, sky and all: it zooms as one
  const me = useRef<HTMLButtonElement>(null);
  const leaving = useRef(false);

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

  // the guide turns to the place being talked about and points at it with the right arm (mirrored when it's on the left)
  useLayoutEffect(() => {
    const m = me.current, fig = m?.querySelector('svg');
    const t = shown ? world.current?.querySelector(`[data-place="${shown}"] .pl-art`) : null;
    if (!m || !fig || !t) { m?.classList.remove('is-pointing'); return; }
    const a = fig.getBoundingClientRect(), b = t.getBoundingClientRect();
    const left = b.left + b.width / 2 < a.left + a.width / 2;
    // the shoulder is at (84, 92) in the 120 x 230 drawing; at rest the arm hangs 81° below the horizontal
    const sx = a.left + a.width * (left ? 1 - 84 / 120 : 84 / 120), sy = a.top + a.height * (92 / 230);
    const deg = Math.atan2(b.top + b.height / 2 - sy, Math.abs(b.left + b.width / 2 - sx)) * 180 / Math.PI - 81;
    m.style.setProperty('--point', `${Math.max(-175, Math.min(10, deg)).toFixed(1)}deg`);
    m.classList.toggle('face-left', left);
    m.classList.add('is-pointing');
  }, [shown]);

  if (!user) return null;
  const g = guideOf(user.profile.guide);
  const first = user.name.split(' ')[0];
  const days = user.profile.examDate ? daysUntil(user.profile.examDate) : null;
  const exam = boardExam(user.profile.grade) ?? 'your final exam';
  return (
    <AppShell fill>
      {ride && <RideToHome guide={user.profile.guide} onDone={endRide} />}
      <div className={`pv${touring ? ' is-touring' : ''}`} ref={world}>
        <TownBackdrop />
        <div className="pv-world">
          {/* only to look at: the temples at the back, and a street where townspeople walk by, clear of every building */}
          <span className="pv-decor at-temples" aria-hidden="true"><TempleRow /></span>
          <div className="pv-street" aria-hidden="true">
            <Walker lane={1} c="#2F5BB7" /><Walker lane={2} c="#C0504D" skin="#D09A6C" top="#7A2B2B" />
            <Walker lane={3} c="#3E8E6A" skin="#B9784C" /><Walker lane={4} c="#E0A23B" top="#2B2B33" />
          </div>
          <Bystander className="by-1" c="#2F5BB7" />
          <Bystander className="by-2" c="#E0A23B" skin="#B9784C" top="#2B2B33" />
          {PLACES.map((p) => (
            <Link key={p.id} to={p.to} data-place={p.id} className={`pv-place at-${p.id}${shown === p.id ? ' is-pointed' : ''}`}
              aria-label={`${p.en}: ${p.says}`} onClick={(e) => enter(e, p.id, p.to)}
              onPointerEnter={() => setPoint(p.id)} onPointerLeave={() => setPoint(null)} onFocus={() => setPoint(p.id)} onBlur={() => setPoint(null)}>
              <PlaceArt id={p.id} />
              <span className="pl-name"><b>{p.en}</b><span lang="ne">{p.ne}</span></span>
            </Link>
          ))}

          {/* the exit gate: going through it logs out, the same as the office's Log out */}
          <button type="button" data-place="gate" className={`pv-place at-gate${shown === 'gate' ? ' is-pointed' : ''}`} aria-label={`${GATE.en}: ${GATE.says}`}
            onClick={async () => { await logout(); nav('/'); }}
            onPointerEnter={() => setPoint('gate')} onPointerLeave={() => setPoint(null)} onFocus={() => setPoint('gate')} onBlur={() => setPoint(null)}>
            <span className="pl-art pl-gate" aria-hidden="true"><ExitGate /></span>
            <span className="pl-name"><b>{GATE.en}</b><span lang="ne">{GATE.ne}</span></span>
          </button>

          <div className="pv-guide">
            <div className="pv-say" role="status" aria-live="polite" key={touring ? `t${tour}` : shown ?? 'hello'}>
              {touring ? (
                <>
                  {stop ? <p><b>{stop.en}.</b> {stop.says}</p> : <p><b><span lang="ne">नमस्ते</span>, {first}!</b> I’m your {g.title}. Let me show you around PiVerse.</p>}
                  <div className="say-acts">
                    <button type="button" className="say-skip" onClick={endTour}>Skip</button>
                    <span className="say-dots" aria-hidden="true">{PLACES.map((p, i) => <i key={p.id} className={i < tour ? 'on' : ''} />)}</span>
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
                  Tap a place to go in, or tap me for a tour.
                </p>
              )}
            </div>
            <button type="button" className="pv-me" ref={me} onClick={() => setTour(touring ? null : 0)} aria-label={`Talk to ${g.title}`}>
              <Student id={user.profile.guide} />
              <span className="pv-me-name">{g.title}</span>
            </button>
            <GuidePlatform />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

