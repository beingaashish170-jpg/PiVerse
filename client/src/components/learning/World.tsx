import { useEffect, useRef } from 'react';
import { prefersReduced } from '../landingpage/motion';
import { Flags, Pagoda, Stupa } from '../illustrations/Landmarks';
import { useWorld } from '../../world/stage';
import type { Place } from '../../features/learning/levelParts';

/**
 * The place a level or camp happens in: the whole page stands on its stretch of the mountain. Each level has its own
 * landmark on the ridge (a stupa, a pagoda, a chautari under a pipal tree), the final level is up on the snow, and a camp
 * is tents and flags. As the student scrolls down the level, the land sinks below them (they are climbing) and the
 * morning light turns golden. While a video plays, the world goes dark like a cinema.
 */
/** The layers of a place, back to front. Used by the page's world and by the arrival, which pushes the camera through them. */
export function Layers({ place }: { place: Place }) {
  const high = place === 'summit';
  return (
    <>
      <div className="lw-sky" />
      <div className="lw-gold" />
      <div className="lw-sun" />
      <svg className="lw-l lw-far" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" focusable="false">
        <path d={high ? 'M0 250L120 150l70 50 150-120 110 90 90-60 150 110 120-150 120 120 100-60 170 110V420H0z' : 'M0 290L100 220l70 40 120-90 100 70 80-40 130 90 110-70 120 80 90-50 110 70 170-30V420H0z'} fill="#B9C1DE" />
        <path d={high ? 'M340 80l-58 48 30-8 28 22 26-16 30 8zM770 90l-48 40 28-6 22 14 24-12 22 6zM160 150l-30 26 18-4 14 10 14-8z' : 'M290 170l-40 34 24-6 16 12 18-10 20 4zM620 180l-34 30 22-6 12 10 16-8 18 2zM910 200l-30 26 18-4 14 10 14-8z'} fill="#F7F9FC" />
      </svg>
      <svg className="lw-l lw-mid" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" focusable="false">
        <path d="M0 318Q190 262 420 300T820 282T1200 296V420H0z" fill={high ? '#DCE4F0' : '#A9BC93'} />
        <g className="lw-mark">{landmark(place)}</g>
      </svg>
      <svg className="lw-l lw-near" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" focusable="false">
        <path d="M0 362Q280 318 560 350T1200 340V420H0z" fill={high ? '#F7F9FC' : '#7E9F5A'} />
        {high ? <path d="M90 372l26-18 18 10 22-6 12 16zM1020 360l20-14 16 8 18-4 10 12z" fill="#9AA6BC" />
          : <g fill="#3F6E4A">{[[70, 356], [104, 362], [1060, 346], [1092, 352], [1150, 344]].map(([x, y]) => <path key={x} d={`M${x} ${y! - 40}l-15 40h30z`} />)}</g>}
        <path d="M30 380V300M1170 372V292" stroke="#5A5A66" strokeWidth="3" />
        <g className="lw-flags"><Flags d="M30 302Q600 392 1170 294" /></g>
      </svg>
    </>
  );
}

/** What stands on the ridge: drawn around x = 880, base on the ridge line. */
function landmark(place: Place) {
  switch (place) {
    case 'stupa': return <Stupa x={880} base={287} scale={0.42} />;
    case 'pagoda': return <Pagoda x={880} base={287} scale={0.62} />;
    case 'chautari':
      // a stone resting platform with a pipal tree, where walkers stop on every trail in Nepal
      return (
        <g>
          <path d="M836 288h96v-10h-8v-8h-80v8h-8z" fill="#C9BFAE" /><path d="M848 270h72" stroke="#A89C88" strokeWidth="2" />
          <path d="M882 270c0-18-4-30-10-40M886 270c0-16 6-30 14-38" stroke="#6B4A2A" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M884 196c-34 0-52 18-50 36 2 16 22 22 40 18 10 6 26 6 36-2 20 4 36-6 34-22-2-18-26-30-60-30z" fill="#3F6E4A" />
          <path d="M860 214c10-6 22-8 34-6M898 222c10-4 20-2 28 4" stroke="#5E8E52" strokeWidth="5" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'summit':
      // the top of this camp's climb: a stone cairn with a pole of prayer flags
      return (
        <g>
          <path d="M850 288l8-14h44l10 14z" fill="#8C94A8" /><path d="M860 274l6-12h30l6 12z" fill="#A3AABB" /><path d="M868 262l5-9h18l4 9z" fill="#8C94A8" />
          <path d="M882 253V188" stroke="#5A5A66" strokeWidth="3" />
          <g className="lw-flags"><Flags d="M882 192Q930 210 990 236" /><Flags d="M882 192Q830 214 780 246" /></g>
        </g>
      );
    case 'camp':
      return (
        <g>
          <path d="M800 290l38-52 38 52z" fill="#E0703E" /><path d="M838 238l-10 52h20z" fill="#B4522A" />
          <path d="M890 290l30-40 30 40z" fill="#3F6FD8" /><path d="M920 250l-8 40h16z" fill="#2B53A8" />
          <path d="M974 290V214" stroke="#5A5A66" strokeWidth="3" /><path d="M976 216h30l-8 9 8 9h-30z" fill="#D32F37" />
        </g>
      );
  }
}

/** The world behind the page. `dim` turns the lights down while a video plays. */
export default function World({ place, dim = false }: { place: Place; dim?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const valley = useWorld();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    // one variable for every layer: how far down the page the student has read, 0 to 1
    const set = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      el.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)).toFixed(3) : '0');
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(set); };
    set();
    el.classList.toggle('is-still', prefersReduced());
    const ro = new ResizeObserver(on);
    ro.observe(document.body);
    window.addEventListener('scroll', on, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  if (valley) return null; // the 3D valley is this place
  return (
    <div ref={ref} className={`lw is-${place}`} data-dim={dim || undefined} aria-hidden="true">
      <Layers place={place} />
      <div className="lw-night"><i /></div>
    </div>
  );
}
