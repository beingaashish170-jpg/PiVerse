import { forwardRef, useImperativeHandle, useRef } from 'react';
import { LAST, sceneAt } from './scenes';

/** How far each layer travels per slide, as a share of the viewport width. Far layers move least: depth. */
const DEPTH = { far: 0.16, mid: 0.34, near: 0.62 } as const;
/** Narrow screens stretch the range wider so peaks keep their shape instead of turning into spikes. */
/** Same breakpoint as the phone compositions in deck.css. */
const narrowQuery = typeof window === 'undefined' ? null : window.matchMedia('(max-width: 760px), (max-width: 1024px) and (orientation: portrait)');
const narrow = () => narrowQuery?.matches ?? false;
const depthFor = (key: keyof typeof DEPTH) => DEPTH[key] * (narrow() ? 2.4 : 1);

/**
 * A ridge as a sequence of straight-edged peaks, the way the brand sheet draws them.
 * Deterministic (no Math.random) so the range never changes between visits.
 */
function ridge(width: number, base: number, peaks: [x: number, h: number][]) {
  const pts: string[] = [`0,${base}`];
  peaks.forEach(([x, h], i) => {
    const next = peaks[i + 1]?.[0] ?? width;
    pts.push(`${x},${base - h}`, `${(x + next) / 2},${base - h * 0.42}`);
  });
  pts.push(`${width},${base}`, `${width},200`, `0,200`);
  return pts.join(' ');
}

/** Lit faces of the far peaks: the right flank of each peak, catching the sun. */
function litFaces(base: number, peaks: [number, number][]) {
  return peaks.map(([x, h], i) => {
    const next = peaks[i + 1]?.[0] ?? x + 120;
    const valley = (x + next) / 2;
    return `M${x},${base - h} L${valley},${base - h * 0.42} L${x + (valley - x) * 0.35},${base} Z`;
  }).join(' ');
}

// widths are in viewBox units; each layer's box is (1 + LAST * depth) viewports wide
const FAR: [number, number][] = [[40, 70], [170, 150], [300, 92], [440, 178], [600, 84], [760, 160], [920, 104], [1080, 140]];
const MID: [number, number][] = [[0, 60], [120, 85], [260, 70], [400, 100], [560, 78], [720, 110], [880, 84], [1040, 98], [1200, 90], [1360, 104]];
const NEAR: [number, number][] = [[0, 38], [150, 56], [320, 44], [470, 62], [640, 48], [820, 66], [990, 52], [1160, 58], [1330, 46], [1520, 54], [1730, 132], [1900, 46]]; // the tall one is the summit slide's peak

const STARS = Array.from({ length: 46 }, (_, i) => {
  // golden-angle spiral: even, natural-looking spread without randomness
  const a = i * 2.39996, r = Math.sqrt(i / 46);
  return { x: 50 + Math.cos(a) * r * 52, y: 4 + ((Math.sin(a) * r + 1) / 2) * 46, s: i % 7 === 0 ? 2.4 : i % 3 === 0 ? 1.6 : 1.1 };
});

export type StageHandle = { render: (pos: number, width: number) => void };

/**
 * The persistent Himalaya behind every slide. Rendering is imperative (no React state per frame):
 * the deck calls `render(pos)` on every animation frame of a drag or transition.
 */
const Stage = forwardRef<StageHandle>(function Stage(_, ref) {
  const sky = useRef<HTMLDivElement>(null);
  const skyNext = useRef<HTMLDivElement>(null);
  const last = useRef({ i0: -1, i1: -1 });
  const halo = useRef<HTMLDivElement>(null);
  const sun = useRef<HTMLDivElement>(null);
  const stars = useRef<SVGSVGElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const mid = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const farPath = useRef<SVGPathElement>(null);
  const farPoly = useRef<SVGPolygonElement>(null);
  const midPoly = useRef<SVGPolygonElement>(null);
  const nearPoly = useRef<SVGPolygonElement>(null);

  useImperativeHandle(ref, () => ({
    render(pos, width) {
      const s = sceneAt(pos, narrow());
      const p = Math.min(LAST + 0.25, Math.max(-0.25, pos)); // a little travel past the ends for rubber-banding
      // the sky: this stop's and the next stop's gradient, cross-faded by opacity (same colours as a blend, but
      // composited, so it repaints only when the camera passes a whole stop)
      const c = Math.min(LAST, Math.max(0, pos)), i0 = Math.floor(c), i1 = Math.min(LAST, i0 + 1);
      const grad = (i: number) => { const k = sceneAt(i, narrow()); return `linear-gradient(180deg, ${k.skyTop} 0%, ${k.skyLow} 78%)`; };
      if (i0 !== last.current.i0 && sky.current) { sky.current.style.background = grad(i0); last.current.i0 = i0; }
      if (i1 !== last.current.i1 && skyNext.current) { skyNext.current.style.background = grad(i1); last.current.i1 = i1; }
      if (skyNext.current) skyNext.current.style.opacity = (c - i0).toFixed(4);
      if (sun.current) {
        // sized by scale, not width and height, so moving it never triggers layout
        sun.current.style.transform = `translate3d(calc(${s.sunX}vw - 50%), calc(${s.sunY}dvh - 50%), 0) scale(${(s.sunR / 10).toFixed(4)})`;
        sun.current.style.background = s.sun;
      }
      if (halo.current) {
        halo.current.style.transform = `translate3d(calc(${s.sunX}vw - 50%), calc(${s.sunY}dvh - 50%), 0)`;
        halo.current.style.opacity = String(s.halo);
      }
      if (stars.current) stars.current.style.opacity = String(s.stars);
      // each layer is exactly as wide as its travel, so the last slide shows the same part of the range at any size
      for (const [key, el] of [['far', far.current], ['mid', mid.current], ['near', near.current]] as const) {
        if (!el) continue;
        const d = depthFor(key);
        const wpx = `${(1 + LAST * d) * width}px`;
        if (el.style.width !== wpx) el.style.width = wpx; // only on resize
        el.style.transform = `translate3d(${-p * d * width}px,0,0)`;
      }
      farPoly.current?.setAttribute('fill', s.far);
      farPath.current?.setAttribute('fill', s.lit);
      midPoly.current?.setAttribute('fill', s.mid);
      nearPoly.current?.setAttribute('fill', s.near);
    },
  }), []);

  return (
    <div className="dk-stage" aria-hidden="true">
      <div ref={sky} className="dk-sky" />
      <div ref={skyNext} className="dk-sky" />
      <svg ref={stars} className="dk-stars" viewBox="0 0 100 50" preserveAspectRatio="none">
        {STARS.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={st.s * 0.12} />)}
      </svg>
      <div ref={halo} className="dk-halo" />
      <div ref={sun} className="dk-sun" />
      <div ref={far} className="dk-layer dk-far">
        <svg viewBox="0 0 1200 200" preserveAspectRatio="none">
          <polygon ref={farPoly} points={ridge(1200, 200, FAR)} />
          <path ref={farPath} d={litFaces(200, FAR)} />
        </svg>
      </div>
      <div ref={mid} className="dk-layer dk-mid">
        <svg viewBox="0 0 1500 200" preserveAspectRatio="none"><polygon ref={midPoly} points={ridge(1500, 200, MID)} /></svg>
      </div>
      <div ref={near} className="dk-layer dk-near">
        <svg viewBox="0 0 2000 200" preserveAspectRatio="none"><polygon ref={nearPoly} points={ridge(2000, 200, NEAR)} /></svg>
      </div>
    </div>
  );
});

export default Stage;
