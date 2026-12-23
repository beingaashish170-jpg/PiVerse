import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once the element has entered the viewport (or, with `once: false`, while it is in view). */
export function useInView<T extends Element>(opts: { once?: boolean; margin?: string; threshold?: number } = {}) {
  const { once = true, margin = '0px 0px -10% 0px', threshold = 0.15 } = opts;
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setInView(true); if (once) io.disconnect(); }
      else if (!once) setInView(false);
    }, { rootMargin: margin, threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [once, margin, threshold]);
  return [ref, inView] as const;
}

type RevealKind = 'rise' | 'pop' | 'mask' | 'left' | 'right' | 'fade';

/** Scroll reveal. `kind` picks the motion; `delay` (ms) staggers siblings. Content stays in the DOM and readable. */
export function Reveal({ children, kind = 'rise', delay = 0, className = '', as: Tag = 'div', style }: {
  children: ReactNode; kind?: RevealKind; delay?: number; className?: string; as?: 'div' | 'li' | 'span'; style?: CSSProperties;
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <Tag ref={ref as never} className={`rv rv-${kind}${inView ? ' in' : ''} ${className}`} style={{ ...style, '--d': `${delay}ms` } as CSSProperties}>
      {/* a mask clips an inner wrapper: a fully clipped observed element would never report as in view */}
      {kind === 'mask' ? <span className="rv-mask-in">{children}</span> : children}
    </Tag>
  );
}

/** Counts up from 0 once visible. Screen readers only ever get the final value. */
export function CountUp({ to, suffix = '', delay = 0, duration = 1000, start = true }: { to: number; suffix?: string; delay?: number; duration?: number; start?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (!prefersReduced() && ref.current) ref.current.textContent = `0${suffix}`; }, [suffix]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !start) return;
    if (prefersReduced()) { el.textContent = `${to}${suffix}`; return; }
    let raf = 0, timer = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      timer = window.setTimeout(() => {
        let t0 = 0;
        const step = (t: number) => {
          if (!t0) t0 = t;
          const p = Math.min(1, (t - t0) / duration);
          el.textContent = `${Math.round(to * (1 - Math.pow(1 - p, 3)))}${suffix}`;
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      }, delay);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.clearTimeout(timer); };
  }, [to, suffix, delay, duration, start]);
  return <><span className="sr-only">{to}{suffix}</span><span ref={ref} className="num" aria-hidden="true">{to}{suffix}</span></>;
}

export const Arrow = () => (
  <svg className="arrow" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const Check = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
export const Cross = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M7 7l10 10M17 7L7 17" /></svg>
);
export const Star = ({ on = true, size = 26 }: { on?: boolean; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`star${on ? ' on' : ''}`}>
    <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
  </svg>
);
/** Small two-peak mountain, used as a separator and bullet. */
export const Peak = ({ size = 22 }: { size?: number }) => (
  <svg viewBox="0 0 28 18" width={size} height={size * 18 / 28} aria-hidden="true" className="peak-ico"><path d="M1 17 10 3l5 7 3-4 9 11z" /></svg>
);

/** Front view of a Kathmandu microbus with its red route board. Drawn in a 32x34 box. */
export const MicrobusShape = () => (
  <g className="mb">
    <rect x="0.5" y="12" width="3" height="6" rx="1.2" className="mb-dark" />
    <rect x="28.5" y="12" width="3" height="6" rx="1.2" className="mb-dark" />
    <rect x="5" y="27" width="5.5" height="6" rx="1.6" className="mb-dark" />
    <rect x="21.5" y="27" width="5.5" height="6" rx="1.6" className="mb-dark" />
    <rect x="3" y="2" width="26" height="27.5" rx="7" className="mb-body" />
    <rect x="7.5" y="5" width="17" height="5" rx="1.4" className="mb-board" />
    <path d="M10 7.5h12" className="mb-board-txt" />
    <rect x="6" y="11.5" width="20" height="8.5" rx="2.4" className="mb-glass" />
    <path d="M9 18.5l6-5.5M13 18.5l4-3.6" className="mb-shine" />
    <circle cx="9" cy="24.2" r="2.1" className="mb-light" />
    <circle cx="23" cy="24.2" r="2.1" className="mb-light" />
    <path d="M13.5 24.2h5" className="mb-grille" />
  </g>
);

/** A route stop anchor. The Route Line draws a numbered stop wherever one of these sits. */
export const Stop = ({ id, n }: { id: string; n: string }) => <span className="stop-anchor" data-stop={id} data-n={n} aria-hidden="true" />;
