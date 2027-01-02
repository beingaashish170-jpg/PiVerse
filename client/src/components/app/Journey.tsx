import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { prefersReduced } from '../landingpage/motion';
import { useAuth } from '../../features/auth';
import { useVoice } from '../../features/sound/sound';
import { journey, kindOf, placeAt, type Place } from '../../world/journey';
import { walking } from '../../world/live/pad';
import { stage, useWorldStatus } from '../../world/stage';

const NAMES: Record<Place, { en: string; ne: string; says: string }> = {
  landing: { en: 'PiVerse', ne: 'पाइभर्स', says: '' },
  stop: { en: 'PiVerse bus stop', ne: 'पाइभर्स बस बिसौनी', says: 'Over the pass and down to the river. The bus stops here for you.' },
  home: { en: 'PiVerse', ne: 'पाइभर्स गाउँ', says: 'Round by the great stupa, and home to the village.' },
  trek: { en: 'Mountain gateway', ne: 'हिमाल प्रवेशद्वार', says: 'The road climbs from here. Your mountains start at the gate.' },
  training: { en: 'Training Centre', ne: 'तालिम केन्द्र', says: 'Out through the town gate and up into the hills. Get your notebook ready.' },
  board: { en: 'Hall of Achievers', ne: 'अंक बोर्ड', says: 'Past the old temples and up to the viewpoint, in time for sunrise.' },
  tea: { en: 'Chiya Pasal', ne: 'चिया पसल', says: 'Just round the corner. The kettle is on.' },
  medals: { en: 'Medal Shop', ne: 'पदक पसल', says: 'The long way round, for a lap of honour.' },
  office: { en: 'Office', ne: 'कार्यालय', says: 'Through the town gate and round behind the village.' },
};
const has = (k: string) => { try { return Boolean(localStorage.getItem(k)); } catch { return false; } };
const keep = (k: string) => { try { localStorage.setItem(k, '1'); } catch { /* private mode: the long ride again next time */ } };

/**
 * Turns going from one place to another into a bus ride. It only follows the address: the next page is already open, and
 * waits unseen under the valley until the bus is there. Back and forward, a refresh and a typed address never ride, and
 * nor does anyone who asks their device for less movement. The first ride on a route is told in full, the next are short.
 */
export default function Journey() {
  const { pathname, state } = useLocation(), how = useNavigationType(), { user } = useAuth(), on = useWorldStatus() === 'on';
  const now = useSyncExternalStore(journey.on, journey.get, () => null), was = useRef<Place | null>(null), riding = now !== null;

  const driver = useRef<HTMLSpanElement>(null);
  useVoice(driver, 'daju', { aboard: true });

  useLayoutEffect(() => { // before the next page is painted, so it never flashes
    const from = was.current, to = placeAt(pathname), world = stage.get().world;
    if (from === to) return;
    was.current = to;
    const onFoot = Boolean((state as { walked?: boolean } | null)?.walked) || (to === 'home' && walking.came);
    if (to !== 'home') walking.came = onFoot;
    const kind = onFoot || how === 'POP' || prefersReduced() ? null : kindOf(from, to);
    if (!kind || !world || !from || !to) { journey.end(); return; }
    const key = `piverse:rode:${user?.id ?? 'guest'}:${from}>${to}`, quick = has(key);
    if (journey.start(from, to, quick, (_, tell) => world.ride(from, to, kind, quick, tell)) && kind === 'ride') keep(key);
  }, [pathname, state, how, user]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!riding) return;
    root.classList.add('is-travelling'); root.classList.remove('has-arrived');
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); journey.end(); } };
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('keydown', esc);
      stage.get().world?.skipRide(); // whoever ended it, the world stops riding too
      root.classList.remove('is-travelling'); root.classList.add('has-arrived');
      const main = document.querySelector<HTMLElement>('main'); // the keyboard goes on from the page, not from the vanished Skip button
      if (main && (document.activeElement === document.body || document.activeElement?.className === 'ride-skip')) { main.tabIndex = -1; main.focus({ preventScroll: true }); }
    };
  }, [riding]);
  useEffect(() => { if (!on) journey.end(); }, [on]); // the valley closed on the way

  if (!now) return null;
  const a = NAMES[now.from], b = NAMES[now.to];
  return (
    <div className="journey">
      <div className="route-board" key={now.id} style={{ ['--ride' as string]: now.quick ? '3.4s' : '7.6s' }}>
        <span className="rb-row" aria-hidden="true"><span>{a.en}</span><span>{b.en}</span></span>
        <span className="rb-to" role="status"><span className="sr-only">Bus to </span>{b.en}<span lang="ne">{b.ne}</span></span>
        <span className="rb-line" aria-hidden="true">{(now.step === 'travelling' || now.step === 'arriving') && <i />}</span>
        {!now.quick && b.says && <span ref={driver} className="rb-says">{now.step === 'calling' ? 'Here comes the bus.' : b.says}</span>}
      </div>
      <button type="button" className="ride-skip" onClick={() => journey.end()}>Skip the ride</button>
    </div>
  );
}
