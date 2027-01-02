import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { prefersReduced } from '../motion';
import {
  FLAT, FOLD_EASE, FOLD_MS, SETTLE_MS, TIMING, UNFOLD_MS, backside, crease, drop, held, order, packIn, packOut, settle, shade, type Panel,
} from './pamphlet';
import { stage as valley, useScene, useWorld } from '../../../world/stage';
import { flight, flightTime } from './flight';
import SoundButton from '../../../features/sound/SoundButton';
import Stage, { type StageHandle } from './Stage';
import { LAST, SLIDES } from './scenes';

/** After any interaction, auto-advance waits this long before carrying on. */
const IDLE_RESUME = 7000;
/** A press that starts on one of these never drags the deck. */
const INTERACTIVE = 'a,button,input,select,textarea,label,summary,[role="slider"],[data-no-swipe]';
/** How close the camera must be to a stop before its words come, in parts of a flight. The grades wait until it stands inside the library, before the book. */
const NEAR: Record<number, number> = { 1: 0.07 };
/** Spring for the camera: no overshoot, settles in about 0.6 s. */
const SPRING = { k: 95, zeta: 0.92 };

export type SlideRender = (active: boolean) => ReactNode;

/** Can this element (or one of its ancestors inside the deck) still scroll vertically in the wheel's direction? */
const scrollsWith = (el: EventTarget | null, dy: number, root: HTMLElement) => {
  for (let n = el instanceof Element ? el : null; n && n !== root; n = n.parentElement) {
    if (n.scrollHeight <= n.clientHeight + 1 || !/(auto|scroll)/.test(getComputedStyle(n).overflowY)) continue;
    if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0) return true;
  }
  return false;
};

const editable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.getAttribute('role') === 'slider');

/**
 * Full-screen slide deck over one shared Himalayan stage.
 * One number, `pos` (fractional slide index), drives both the slides and the stage, so the camera,
 * the light and the content never drift apart, including mid-drag and mid-transition.
 */
/** A sheet's own print of the range, fixed at its stop, so the whole page is the pamphlet and the scene flies with it. */
function SheetScene({ i }: { i: number }) {
  const s = useRef<StageHandle>(null);
  useLayoutEffect(() => {
    const draw = () => s.current?.render(i, window.innerWidth);
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [i]);
  return <Stage ref={s} />;
}

/** Three paper copies of a sheet, one per third, with a back face and a shadow on each side panel. */
function rig(src: HTMLElement, kind: 'out' | 'in', dir: number) {
  const r = document.createElement('div');
  r.className = `fold-rig ${kind}`;
  r.setAttribute('aria-hidden', 'true');
  r.inert = true;
  r.insertAdjacentHTML('beforeend', '<i class="fold-dim"></i><i class="fold-drop"></i>');
  const [first, second] = order(dir);
  const panel = (side: Panel | 'm', z: number) => {
    const p = document.createElement('div');
    p.className = `fold-p fold-${side}`;
    p.style.zIndex = String(z);
    const copy = src.cloneNode(true) as HTMLElement;
    delete copy.dataset.fly;
    if (kind === 'in') copy.querySelector('.dk-pane')?.remove(); // opens blank-faced: its words print in afterwards
    copy.style.transform = '';
    p.append(copy);
    if (side !== 'm') p.insertAdjacentHTML('beforeend', '<i class="fold-back"><b>PIVERSE</b><span lang="ne">पाइभर्स</span></i><i class="fold-shade"></i>');
    r.append(p);
    return p;
  };
  panel('m', 1);
  const under = panel(first, 2), top = panel(second, 3);
  const panels: Record<Panel, HTMLElement> = first === 'r' ? { r: under, l: top } : { l: under, r: top };
  return { r, panels, first, second };
}

export default function Deck({ ready, slides }: { ready: boolean; slides: SlideRender[] }) {
  const deck = useRef<HTMLElement>(null);
  const stage = useRef<StageHandle>(null);
  const pos = useRef(0);
  const vel = useRef(0);
  const raf = useRef(0);
  const activeRef = useRef(0);
  const holdTimer = useRef(0);

  const [active, setActive] = useState(0);
  const [leg, setLeg] = useState(0); // seconds of flight before this stop: reading time starts after it
  const [nav, setNav] = useState(0); // bumps on every move, restarting the auto-advance timer
  const [playing, setPlaying] = useState(() => !prefersReduced());
  const [hold, setHold] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [focusIn, setFocusIn] = useState(false); // focus inside a slide: someone is using it, so never move it away
  const keepFocus = useRef(false);
  const [announce, setAnnounce] = useState('');

  /** The world behind the sheets: the camera pans across the range as the deck moves. */
  const world = useWorld();
  useScene({ shot: 'deck', at: 0, ...(ready ? {} : { tale: true }) });
  const apply = useCallback((p: number) => {
    if (world) { const { angle, solved } = valley.get().scene ?? {}; valley.set({ scene: { shot: 'deck', at: p, angle, solved, ...(ready ? {} : { tale: true }) } }); return; }
    stage.current?.render(p, deck.current?.clientWidth ?? window.innerWidth);
  }, [world, ready]);

  /** Release phase: a spring seeded with the gesture's velocity (slides per second). Interruptible. */
  const animateTo = useCallback((target: number, v0?: number) => {
    cancelAnimationFrame(raf.current);
    if (prefersReduced()) { pos.current = target; vel.current = 0; apply(target); return; }
    vel.current = v0 ?? vel.current; // a retarget mid-glide keeps its momentum instead of stopping dead
    if (world) { // a stop is a flight through the valley: it takes the time the way needs, and may be turned round at any moment
      const way = flight(pos.current, vel.current, target), t0 = performance.now(); let seen = t0, lost = 0;
      const fly_ = (now: number) => {
        lost += Math.max(0, now - seen - 250); seen = now; // a tab that was away carries on where it was
        const t = Math.max(0, (now - t0 - lost) / 1000); [pos.current, vel.current] = way.at(t); apply(pos.current);
        deck.current?.toggleAttribute('data-flying', Math.abs(pos.current - target) > (NEAR[target] ?? 0.28)); // the words come when the camera is there, however long it took
        if (t < way.over) raf.current = requestAnimationFrame(fly_);
      };
      raf.current = requestAnimationFrame(fly_); return;
    }
    const k = SPRING.k;
    const c = 2 * SPRING.zeta * Math.sqrt(k);
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000) / 2;
      last = now;
      for (let i = 0; i < 2; i++) {
        const a = -k * (pos.current - target) - c * vel.current;
        vel.current += a * dt;
        pos.current += vel.current * dt;
      }
      if (Math.abs(pos.current - target) < 0.0004 && Math.abs(vel.current) < 0.002) {
        pos.current = target; vel.current = 0; apply(target);
        return;
      }
      apply(pos.current);
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [apply, world]);

  /** Pauses auto-advance for a while after the visitor does anything. */
  const poke = useCallback(() => {
    setHold(true);
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => setHold(false), IDLE_RESUME);
  }, []);

  // ---- pamphlets. Each stop is a tri-fold sheet; a move folds it shut and opens the next one (see pamphlet.ts).
  // Web Animations on paper copies of the sheets, so a turn can be cut short: a new move clears it and starts its own.
  const flights = useRef(new Map<HTMLElement, Animation>());
  const sheet = (i: number) => deck.current?.querySelectorAll<HTMLElement>('.dk-track > .dk-slide')[i];
  const busy = () => [...flights.current.values()].some((a) => a.playState === 'running' || a.pending);
  const aim = useCallback(() => activeRef.current, []);

  // flight state lives in data-fly, not in className: React rewrites className on every move
  const fly = useCallback((el: HTMLElement, frames: Keyframe[], o: { ms: number; delay?: number; easing: string; cls: 'out' | 'in' }) => {
    flights.current.get(el)?.cancel();
    el.dataset.fly = o.cls;
    const a = el.animate(frames, { duration: o.ms, delay: o.delay ?? 0, easing: o.easing, fill: 'both' });
    el.style.transform = ''; // the animation owns the sheet now; a drag's inline transform must not linger after it
    flights.current.set(el, a);
    a.onfinish = () => {
      if (flights.current.get(el) !== a) return;
      flights.current.delete(el);
      delete el.dataset.fly;
      a.cancel();
    };
  }, []);

  // the turn in progress: its paper copies, and a number that tells a stale turn to stop
  const rigs = useRef<HTMLElement[]>([]);
  const foldId = useRef(0);
  /** Ends any fold at once: copies gone, the real sheet shown. */
  const endFold = useCallback(() => {
    foldId.current++;
    rigs.current.forEach((r) => { flights.current.delete(r); r.getAnimations({ subtree: true }).forEach((a) => a.cancel()); r.remove(); });
    rigs.current = [];
    deck.current?.querySelectorAll<HTMLElement>('.dk-track > .dk-slide[data-fly="wait"]').forEach((el) => { delete el.dataset.fly; });
  }, []);
  useEffect(() => endFold, [endFold]);

  /** The visible part of a turn. `from` is where the outgoing sheet is (a drag's transform), if not at rest. */
  const turn = useCallback((prev: number, next: number, from?: string) => {
    const out = sheet(prev), inn = sheet(next);
    if (!out || !inn) return;
    endFold();
    if (world || prefersReduced()) {
      // no paper to fold: in 3D the camera flies there; with reduced motion nothing does: the new sheet simply fades in over a moment
      flights.current.forEach((a) => a.cancel()); flights.current.clear();
      delete out.dataset.fly; out.style.transform = '';
      if (!world || prefersReduced()) { inn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease' }); return; }
      fly(out, [{ opacity: 1 }, { opacity: 0 }], { ms: 380, easing: 'ease', cls: 'out' });
      return;
    }
    deck.current?.classList.add('has-flown');
    const dir = Math.sign(next - prev) || 1;
    const id = foldId.current;
    const track = out.parentElement!;
    flights.current.get(out)?.cancel();
    out.style.transform = '';
    inn.dataset.fly = 'wait'; // the real sheet stays hidden until its copy has opened
    const play = (el: Element, frames: Keyframe[], ms: number, delay = 0, reverse = false) =>
      el.animate(frames, { duration: ms, delay, easing: FOLD_EASE, fill: 'both', direction: reverse ? 'reverse' : 'normal' });
    /** Turns both side panels: the first-folded one first when shutting, the top one first when opening. */
    const sides = (k: ReturnType<typeof rig>, total: number, opening: boolean) => {
      (['first', 'second'] as const).forEach((which) => {
        const side = k[which], p = k.panels[side];
        const t = TIMING[opening ? (which === 'first' ? 'second' : 'first') : which];
        const ms = t.span * total, delay = t.delay * total;
        play(p, crease(side), ms, delay, opening);
        play(p.querySelector('.fold-back')!, backside, ms, delay, opening);
        play(p.querySelector('.fold-shade')!, shade, ms, delay, opening);
      });
      k.r.querySelectorAll('.fold-dim, .fold-drop').forEach((el) => play(el, drop, total, 0, opening));
    };

    const shut = rig(out, 'out', dir);
    track.append(shut.r);
    rigs.current.push(shut.r);
    const closing = play(shut.r, packOut(from ?? FLAT), FOLD_MS);
    flights.current.set(shut.r, closing);
    sides(shut, FOLD_MS, false);

    closing.finished.then(() => {
      if (foldId.current !== id) return;
      // shut, the old pamphlet shows only its back cover; the new one starts in exactly that pose
      flights.current.delete(shut.r); shut.r.remove();
      const open = rig(inn, 'in', dir);
      track.append(open.r);
      rigs.current = [open.r];
      const opening = play(open.r, packIn, UNFOLD_MS);
      flights.current.set(open.r, opening);
      sides(open, UNFOLD_MS, true);
      return opening.finished.then(() => { if (foldId.current === id) endFold(); });
    }).catch(() => { /* cancelled by a newer turn */ });
  }, [endFold, fly, world]);

  const move = useCallback((to: number, opts: { manual?: boolean; v?: number; from?: string } = {}) => {
    const i = Math.max(0, Math.min(LAST, to));
    const prev = activeRef.current;
    keepFocus.current = !!deck.current?.contains(document.activeElement);
    activeRef.current = i;
    setActive(i);
    if (world && !prefersReduced()) { setLeg(flightTime(pos.current, i)); deck.current?.toggleAttribute('data-flying', Math.abs(pos.current - i) > (NEAR[i] ?? 0.28)); }
    setNav((n) => n + 1);
    if (prev !== i) turn(prev, i, opts.from);
    animateTo(i, opts.v);
    if (opts.manual) {
      poke();
      setAnnounce(`Stop ${i + 1} of ${SLIDES.length}: ${SLIDES[i]!.label}`);
    }
  }, [animateTo, poke, turn, world]);

  /** Keys, wheel, buttons, dots and autoplay turn a sheet; a drag hands over where the sheet is (`from`). */
  const go = useCallback((to: number, opts: { manual?: boolean; v?: number; from?: string; dx?: number } = {}) => {
    const i = Math.max(0, Math.min(LAST, to));
    if (i !== activeRef.current) { move(i, opts); return; }
    // dropped without enough of a throw: the sheet settles back where it was
    const el = sheet(i);
    if (el && opts.from && !world) fly(el, settle(opts.from, opts.dx ?? 0), { ms: SETTLE_MS, easing: 'cubic-bezier(.25,1,.5,1)', cls: 'in' });
    animateTo(i);
  }, [animateTo, fly, move, world]);

  const advance = useCallback(() => go(aim() + 1), [aim, go]);

  useLayoutEffect(() => { apply(0); }, [apply]);

  // the old slide turns inert when the deck moves; if focus was in it, hand focus to the new slide instead of <body>
  useEffect(() => {
    if (!keepFocus.current) return;
    keepFocus.current = false;
    const a = document.activeElement;
    if (a === document.body || a?.closest('[inert]') || (active === LAST && a?.closest('.dk-next'))) deck.current?.querySelectorAll<HTMLElement>('.dk-track > .dk-slide')[active]?.focus({ preventScroll: true });
  }, [active, nav]);

  useEffect(() => {
    const onResize = () => apply(pos.current);
    const onVis = () => setHidden(document.hidden);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      cancelAnimationFrame(raf.current);
      window.clearTimeout(holdTimer.current);
    };
  }, [apply]);

  // the landing page never scrolls; the deck owns the whole viewport
  useEffect(() => {
    document.documentElement.classList.add('dk-lock');
    return () => document.documentElement.classList.remove('dk-lock');
  }, []);

  // keyboard: arrows, Page Up/Down, Home/End. Leaves inputs (like the slider) alone.
  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || editable(e.target)) return;
      const k = e.key;
      const to = k === 'ArrowRight' || k === 'PageDown' ? aim() + 1
        : k === 'ArrowLeft' || k === 'PageUp' ? aim() - 1
          : k === 'Home' ? 0 : k === 'End' ? LAST : null;
      if (to === null) return;
      e.preventDefault();
      go(to, { manual: true });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, go, aim]);

  // wheel and trackpad: one slide per gesture; momentum after the gesture is ignored until it stops
  useEffect(() => {
    const el = deck.current;
    if (!el || !ready) return;
    let acc = 0, locked = false, quiet = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch-zoom
      if (scrollsWith(e.target, e.deltaY, el)) return; // let an overflowing panel scroll first
      e.preventDefault();
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => { locked = false; acc = 0; }, 350); // a gesture ends after 350 ms of quiet, even on a slow device
      if (locked || busy()) return; // one gesture, one stop: momentum while a sheet is still landing doesn't count
      acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(acc) < 40) return;
      locked = true;
      go(aim() + Math.sign(acc), { manual: true });
      acc = 0;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); window.clearTimeout(quiet); };
  }, [ready, go, aim]);

  // pointer: track 1:1 while down (no easing), spring on release with the finger's velocity
  const drag = useRef<{ id: number; x0: number; y0: number; dx: number; axis: 'x' | 'y' | null; samples: { t: number; x: number }[] } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!ready) return;
    poke(); // any press inside the deck, a grade or a button included, means someone is here
    if (e.button !== 0 || (e.target as Element).closest(INTERACTIVE)) return;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, axis: null, samples: [{ t: e.timeStamp, x: e.clientX }] };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.axis === 'y') return;
      deck.current?.setPointerCapture(e.pointerId);
      endFold(); // grabbing the deck mid-turn opens the sheet under the finger at once
      flights.current.get(sheet(activeRef.current)!)?.finish();
      cancelAnimationFrame(raf.current);
      d.x0 = e.clientX;
      deck.current?.classList.add('is-dragging');
      poke();
    }
    if (d.axis !== 'x') return;
    poke(); // a long drag never lets auto-advance fight the finger
    const w = deck.current?.clientWidth ?? window.innerWidth;
    const base = activeRef.current;
    d.dx = e.clientX - d.x0;
    const edge = (base === 0 && d.dx > 0) || (base === LAST && d.dx < 0); // rubber band: resistance, not a wall
    const el = sheet(base);
    if (el && !world) el.style.transform = held(d.dx, w, edge);
    pos.current = base - ((edge ? 0.3 : 1) * d.dx / w) * 0.5; // the range pans a little with the sheet
    apply(pos.current);
    d.samples.push({ t: e.timeStamp, x: e.clientX });
    if (d.samples.length > 6) d.samples.shift();
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.axis !== 'x') return;
    deck.current?.classList.remove('is-dragging');
    const w = deck.current?.clientWidth ?? window.innerWidth;
    const first = d.samples[0]!, lastS = d.samples[d.samples.length - 1]!;
    const dt = lastS.t - first.t;
    // a flick needs a real gesture behind it; a reading over a few ms is noise
    // a flick needs a real gesture behind it, and a finger that stopped before lifting has no velocity left
    const v = dt < 40 || e.timeStamp - lastS.t > 80 ? 0 : -((lastS.x - first.x) / dt) * 1000 / w; // slides per second, positive = forward
    const moved = -d.dx / w;
    const base = activeRef.current;
    // a clear flick wins over distance, so throwing it back goes back
    const to = v > 0.7 ? base + 1 : v < -0.7 ? base - 1 : moved > 0.22 ? base + 1 : moved < -0.22 ? base - 1 : base;
    go(to, { manual: true, v: Math.max(-6, Math.min(6, v)), from: sheet(base)?.style.transform || FLAT, dx: d.dx });
  };

  const running = ready && playing && !hold && !hidden && !focusIn && active < LAST && SLIDES[active]!.hold > 0;
  const next = active < LAST ? SLIDES[active + 1]! : SLIDES[0]!;

  const stops = () => (
    <ol className="dk-stops dk-stops-dots">
      {SLIDES.map((s, i) => (
        <li key={s.id}>
          <button type="button" onClick={() => go(i, { manual: true })} aria-current={i === active ? 'step' : undefined}
            aria-label={`Stop ${i + 1}: ${s.label}`}>
            <span className="dk-rail">
              {i === active && s.hold > 0 && (
                <span key={`fill-${nav}`} className="dk-fill" onAnimationEnd={advance}
                  style={{ animationDuration: `${s.hold + leg * 1000}ms`, animationPlayState: running ? 'running' : 'paused' }} />
              )}
              {i < active && <span className="dk-fill is-done" />}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );

  return (
    <section ref={deck} className={`dk${world ? ' in-valley' : ''}${active === LAST ? ' at-end' : ''}`} aria-roledescription="carousel" aria-label="PIVERSE in six stops"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
      onKeyDownCapture={(e) => { if (editable(e.target)) poke(); }} onInput={poke}
      onFocus={(e) => setFocusIn(!!(e.target as Element).closest('.dk-slide') && e.target !== e.target.closest('.dk-slide'))}
      onBlur={(e) => { if (!e.relatedTarget || !(e.relatedTarget as Element).closest?.('.dk-slide')) setFocusIn(false); }}>
      {!world && <Stage ref={stage} />}

      <div className="dk-track">
        {SLIDES.map((s, i) => (
          <div key={s.id} className={`dk-slide dk-${s.id}${i === active ? ' is-active' : ''}`} role="group" aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}: ${s.label}`} inert={i !== active} tabIndex={-1}>
            {!world && <SheetScene i={i} />}
            {slides[i]?.(i === active && ready)}
          </div>
        ))}
      </div>

      <div className="dk-bottom">
        <button type="button" className="dk-next" onClick={() => go(aim() < LAST ? aim() + 1 : 0, { manual: true })}>
          <span className="dk-thumb" aria-hidden="true" style={{ background: `linear-gradient(${next.scene.skyTop}, ${next.scene.skyLow})` }}>
            <i style={{ background: next.scene.sun }} />
            <svg viewBox="0 0 60 30" preserveAspectRatio="none"><path d="M0 30V20l12-12 8 8 12-14 14 16 6-6 8 8v10z" fill={next.scene.far} /><path d="M0 30v-6l10-6 12 8 14-10 12 8 12-6v12z" fill={next.scene.near} /></svg>
          </span>
          <span className="dk-next-txt">
            <small>{active < LAST ? 'Next stop' : 'Back to the start'}</small>
            <b>{next.label}</b>
          </span>
        </button>

        <div className="dk-controls">
          <button type="button" className="dk-arrow" onClick={() => aim() > 0 && go(aim() - 1, { manual: true })} aria-disabled={active === 0} aria-label="Previous stop">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <nav className="dk-dots" aria-label="Stops">{stops()}</nav>
          <button type="button" className="dk-play" onClick={() => { setPlaying((p) => !p); setHold(false); }}
            aria-label={playing ? 'Pause the slides' : 'Play the slides'}>
            {playing
              ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
              : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>}
          </button>
          <button type="button" className="dk-arrow" onClick={() => aim() < LAST && go(aim() + 1, { manual: true })} aria-disabled={active === LAST} aria-label="Next stop">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
          <SoundButton className="dk-play" />
        </div>

        <div className="dk-cta">
          <Link to="/login" className="dk-login">Log in</Link>
          <Link to="/signup" className="dk-cta-main">Start learning<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></Link>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{announce}</p>
    </section>
  );
}
