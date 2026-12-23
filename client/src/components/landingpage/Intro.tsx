import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { Mark, Wordmark } from './Logo';

const KEY = 'piverse:intro-done';
export const introSeen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
const remember = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* storage unavailable */ } };

/** Timeline (ms) of the code-drawn fallback, and of the tear that follows either intro. */
const T = { open: 1750, reveal: 70, done: 950, skipDone: 700, startWait: 5000 };

/**
 * Opening sequence. Plays once per session; "Skip intro" and Escape skip it.
 *
 * With `src`: your intro video plays full screen with no player controls. When it ends, its last frame
 * tears open along a Himalayan ridge onto the hero. If the video can't play (missing file, autoplay
 * blocked, too slow to start), the code-drawn intro runs instead, so the page never gets stuck.
 * Without `src`: the code-drawn intro (the logo builds itself, a ridge draws, the night tears open).
 *
 * `onOpen` fires as the tear starts so the hero entrance runs underneath it.
 */
export default function Intro({ src, onOpen, onDone }: { src?: string; onOpen: () => void; onDone: () => void }) {
  const [mode, setMode] = useState<'video' | 'code'>(src ? 'video' : 'code');
  const [phase, setPhase] = useState<'build' | 'open'>('build');
  const [fast, setFast] = useState(false);
  const [frame, setFrame] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const opened = useRef(false);

  /** Freeze the current video frame so both halves of the tear carry it. */
  const grabFrame = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    try {
      const c = document.createElement('canvas');
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d')!.drawImage(v, 0, 0);
      setFrame(c.toDataURL('image/jpeg', 0.85));
    } catch { /* cross-origin video: the halves fall back to plain night */ }
  };

  const open = useCallback((isFast: boolean) => {
    if (opened.current) return;
    opened.current = true;
    remember();
    timers.current.forEach(clearTimeout);
    if (mode === 'video') grabFrame();
    setFast(isFast);
    setPhase('open');
    timers.current = [
      window.setTimeout(onOpen, isFast ? 0 : T.reveal),
      window.setTimeout(onDone, isFast ? T.skipDone : T.done),
    ];
  }, [mode, onOpen, onDone]);

  // code-drawn intro opens on its own timer
  useEffect(() => {
    if (mode !== 'code') return;
    const t = window.setTimeout(() => open(false), T.open);
    timers.current.push(t);
    return () => clearTimeout(t);
  }, [mode, open]);

  // video intro: start playing; fall back to the code intro if it can't
  useEffect(() => {
    if (mode !== 'video') return;
    const v = video.current;
    if (!v) return;
    const fallback = () => { if (!opened.current) setMode('code'); };
    v.play().catch(fallback);
    const t = window.setTimeout(() => { if (v.readyState < 2) fallback(); }, T.startWait);
    timers.current.push(t);
    return () => clearTimeout(t);
  }, [mode]);

  useEffect(() => {
    skipRef.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') open(true); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const halves = frame ? ({ '--frame': `url("${frame}")` } as CSSProperties) : undefined;

  return (
    <div className={`intro ${phase} mode-${mode}${fast ? ' fast' : ''}`} role="dialog" aria-modal="true" aria-label="Piverse intro" style={halves}>
      <div className="tear-rim rim-top" aria-hidden="true" />
      <div className="tear-rim rim-bottom" aria-hidden="true" />
      <div className="tear tear-top" aria-hidden="true" />
      <div className="tear tear-bottom" aria-hidden="true" />

      {mode === 'video' ? (
        <video ref={video} className="intro-video" src={src} muted playsInline autoPlay preload="auto" aria-hidden="true" tabIndex={-1}
          onEnded={() => open(false)} onError={() => { if (!opened.current) setMode('code'); }} />
      ) : (
        <>
          {/* the ridge is drawn first, then the night tears along it */}
          <svg className="tear-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points="0,50 11,55 20,47 28,54 37,43 45,49 52,38 61,52 69,45 78,56 86,50 93,57 100,52" />
          </svg>
          <div className="intro-logo" aria-hidden="true">
            <Mark />
            <Wordmark />
            <p className="intro-tag">Where it all clicks.</p>
          </div>
        </>
      )}
      <button ref={skipRef} className="skip" onClick={() => open(true)}>Skip intro</button>
    </div>
  );
}
