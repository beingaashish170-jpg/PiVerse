import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { youtubeId } from '../../features/learning/levelParts';
import { anchor, cues, useWorld } from '../../world/stage';
import type { Video, WatchReport } from '../../features/learning/training';
import { usePrefs } from '../../features/settings/prefs';
import { clock, played, whole, type Stretch } from '../../features/learning/watch';
import Icon from '../app/Icon';
import RichText from '../learning/RichText';

const YT_ORIGIN = 'https://www.youtube-nocookie.com';
const EVERY = 10_000; // ms between reports while a video plays

type Props = {
  videos: Video[];
  media: (id: string) => string;
  /** Keeps what was played; answers how much has been watched and whether that finished the video. Not in the editor's preview. */
  onWatch?: (id: string, r: WatchReport) => Promise<{ watched: number; completed: boolean }>;
  /** Says a linked video has been watched: its player may not tell us. */
  onMark?: (id: string) => Promise<unknown>;
  /** Called when a video becomes finished. */
  onDone?: () => void;
  /** true while a video is playing: the courtyard turns its lights down */
  onPlaying?: (playing: boolean) => void;
  /** In the 3D projector room: whether the student is close to the screen or back in the room. */
  onNear?: (near: boolean) => void;
  /** What stands over the programme: another subject or chapter. */
  head?: ReactNode;
  /** What comes after the videos. */
  next?: ReactNode;
};

/**
 * A chapter's playlist: one player and the list beside it. Only the seconds that really play count as watched, whether
 * the file is uploaded or on YouTube, and each video carries on from where the student left it.
 */
export default function VideoRoom({ videos: given, media, onWatch, onMark, onDone, onPlaying, onNear, head, next }: Props) {
  const world = useWorld(), cine = world && onNear !== undefined; // there the player hangs on the room's own screen, and choosing a video walks up to it
  const [mine, setMine] = useState<Record<string, Partial<Video>>>({}); // what changed here since the page loaded
  const videos = given.map((v) => ({ ...v, ...mine[v.id] }));
  const [at, setAt] = useState(() => Math.max(0, given.findIndex((v) => !v.completedAt)));
  const { speed } = usePrefs();
  const [started, setStarted] = useState(false);
  const [near, setNear] = useState(false);
  const go = useCallback((n: boolean) => { setNear(n); onNear?.(n); }, [onNear]);
  useEffect(() => { if (!cine || !near) return; const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') go(false); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [cine, near, go]);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef<{ id: string; list: Stretch[]; at: number; length: number | null }>({ id: '', list: [], at: 0, length: null });
  const v = videos[Math.min(at, videos.length - 1)];

  const flush = useCallback(() => {
    const s = seen.current;
    const watched = whole(s.list).slice(-60);
    if (!onWatch || !s.id || !watched.length) return;
    const report = { position: Math.floor(s.at), duration: s.length && Number.isFinite(s.length) ? Math.max(1, Math.round(s.length)) : null, watched };
    const sent = s.list;
    seen.current = { ...s, list: [[s.at, s.at]] };
    onWatch(s.id, report).then((r) => {
      setNote(null);
      setMine((m) => ({ ...m, [s.id]: { ...m[s.id], watched: r.watched, position: report.position, ...(report.duration && { duration: report.duration }), ...(r.completed && { completedAt: m[s.id]?.completedAt ?? new Date().toISOString() }) } }));
      if (r.completed) onDone?.();
    }, () => {
      // offline: keep the seconds and send them with the next report
      if (seen.current.id === s.id) seen.current.list = [...sent, ...seen.current.list];
      setNote('Your place isn’t being saved right now. Keep watching; it is sent again in a moment.');
    });
  }, [onWatch, onDone]);

  const reach = (t: number, length: number) => {
    if (!v || !Number.isFinite(t)) return;
    if (seen.current.id !== v.id) seen.current = { id: v.id, list: [], at: t, length };
    seen.current = { id: v.id, list: played(seen.current.list, t), at: t, length: length || seen.current.length };
  };
  const play = (p: boolean) => { setPlaying(p); cues.setPlaying(p); onPlaying?.(p); if (!p) flush(); };
  useEffect(() => () => cues.setPlaying(false), []);

  // YouTube tells us its place and when it plays once we ask it to (the embed has enablejsapi=1)
  const heard = useEffectEvent((e: MessageEvent) => {
    if (e.origin !== YT_ORIGIN || typeof e.data !== 'string') return;
    try {
      const m = JSON.parse(e.data) as { event?: string; info?: number | { playerState?: number; currentTime?: number; duration?: number } };
      const info = typeof m.info === 'object' && m.info ? m.info : {};
      const state = m.event === 'onStateChange' && typeof m.info === 'number' ? m.info : info.playerState;
      if (typeof info.currentTime === 'number' && (playing || state === 1)) reach(info.currentTime, info.duration ?? 0);
      if (typeof state === 'number') { const on = state === 1 || state === 3; if (on !== playing) play(on); } // playing, or buffering while playing
    } catch { /* not a player message */ }
  });
  useEffect(() => { window.addEventListener('message', heard); return () => window.removeEventListener('message', heard); }, []);

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(flush, EVERY);
    return () => window.clearInterval(t);
  }, [playing, flush]);
  // leaving the page, or switching to another app on a phone, keeps the last few seconds
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); flush(); };
  }, [flush]);

  if (!v) return null;
  const yt = v.url ? youtubeId(v.url) : null;
  // carry on where they left it, except in a finished video or right at the end
  const from = v.completedAt || (v.duration && v.position > v.duration - 5) ? 0 : v.position;
  const start = () => {
    setStarted(true); go(true);
    if (v.mediaId) void box.current?.querySelector('video')?.play().catch(() => undefined);
  };
  const listen = (f: HTMLIFrameElement) => {
    // asked a few times: the player can miss the first message while it starts up
    [0, 600, 1800].forEach((ms) => window.setTimeout(() => {
      f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: v.id, channel: 'widget' }), YT_ORIGIN);
      f.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }), YT_ORIGIN);
      f.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'setPlaybackRate', args: [speed] }), YT_ORIGIN);
    }, ms));
  };
  const pick = (i: number) => { if (i === at) { if (cine) { if (started) go(true); else start(); } return; } play(false); setStarted(cine); if (cine) go(true); setAt(i); };
  const share = (b: Video) => (b.completedAt ? 1 : b.duration ? Math.min(1, b.watched / b.duration) : 0);
  const mark = () => {
    setBusy(true);
    onMark?.(v.id).then(() => { setMine((m) => ({ ...m, [v.id]: { ...m[v.id], completedAt: new Date().toISOString() } })); setNote(null); onDone?.(); },
      () => setNote('That didn’t save. Please try again.')).finally(() => setBusy(false));
  };

  return (
    <div className={`lx-watch${videos.length > 1 ? ' has-list' : ''}${playing ? ' is-playing' : ''}${started ? ' is-started' : ''}${cine ? ` is-cine${near ? ' is-near' : ''}` : ''}`} ref={box}>
      {head}
      <div className="vr-main">
        <figure className="lx-player">
          <div className="lx-screen" key={cine ? 'cine' : 'page'} ref={cine ? anchor('screen') : undefined} data-off={cine ? '' : undefined}>
            {v.mediaId ? <video key={v.id} src={media(v.mediaId)} autoPlay={cine && started} controls={started} preload="metadata" playsInline
                onLoadedMetadata={(e) => { e.currentTarget.playbackRate = speed; if (from) e.currentTarget.currentTime = from; }}
                onTimeUpdate={(e) => { if (!e.currentTarget.paused && !e.currentTarget.seeking) reach(e.currentTarget.currentTime, e.currentTarget.duration); }}
                onPlay={() => { play(true); setStarted(true); }} onPause={() => play(false)} onEnded={(e) => { reach(e.currentTarget.duration, e.currentTarget.duration); play(false); }} />
              : yt && started ? <iframe key={v.id} src={`${YT_ORIGIN}/embed/${yt}?enablejsapi=1&rel=0&autoplay=1&origin=${encodeURIComponent(location.origin)}${from ? `&start=${from}` : ''}`} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" onLoad={(e) => listen(e.currentTarget)} />
              : yt ? <img key={v.id} className="lx-thumb" src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
              : <div className="lv-missing">Video not uploaded yet</div>}
            {!started && (v.mediaId || yt) && (
              <button type="button" className="lx-poster" onClick={start}>
                <span className="lx-poster-play"><Icon name="play" size={34} /></span>
                <span className="sr-only">Play {v.title}</span>
                {from > 0 && <span className="vr-resume">Carry on from {clock(from)}</span>}
              </button>
            )}
            <i className="vr-curtain" aria-hidden="true" /><i className="vr-curtain is-r" aria-hidden="true" />
          </div>
          <figcaption className="vr-cap">
            <span className="lx-count">Video {at + 1} of {videos.length}</span>
            <span className={`vr-state${v.completedAt ? ' is-done' : ''}`}>{v.completedAt ? <><Icon name="check" size={16} />Watched</> : share(v) > 0 ? `${Math.floor(share(v) * 100)}% watched` : v.duration ? clock(v.duration) : 'Not started'}</span>
          </figcaption>
        </figure>
        <div className="vr-text">
        <h2 className="vr-h">{v.title}</h2>
        {v.description && <div className="vr-about"><RichText text={v.description} /></div>}
        {note && <p className="vr-note" role="status">{note}</p>}
        <div className="lx-next vr-acts">
          {v.url && !v.completedAt && onMark && <button type="button" className="btn btn-line" disabled={busy} onClick={mark}><Icon name="check" size={18} />{busy ? 'Saving…' : 'I’ve watched this video'}</button>}
          {at > 0 && <button type="button" className="btn btn-line" onClick={() => pick(at - 1)}><Icon name="chevron" size={18} className="flip" />Previous</button>}
          {at < videos.length - 1 && <button type="button" className={`btn ${v.completedAt ? 'btn-glow' : 'btn-line'}`} onClick={() => pick(at + 1)}>Next video<Icon name="arrow" size={18} className="arrow" /></button>}
          {next}
        </div>
        </div>
      </div>

      {cine && near && (
        <div className="vr-bar-near">
          <button type="button" className="btn btn-line" onClick={() => go(false)}><Icon name="chevron" size={18} className="flip" />Back to the room</button>
          <p><b>{v.title}</b><span>{v.completedAt ? 'Watched' : `Video ${at + 1} of ${videos.length}`}</span></p>
          {at < videos.length - 1 && <button type="button" className={`btn ${v.completedAt ? 'btn-glow' : 'btn-line'}`} onClick={() => pick(at + 1)}>Next video<Icon name="arrow" size={18} className="arrow" /></button>}
        </div>
      )}
      {videos.length > 1 && (
        <div className="vr-side">
        <p className="vr-sum"><b>{videos.filter((b) => b.completedAt).length} of {videos.length}</b> watched</p>
        <ol className="lx-list" aria-label="Videos in this chapter">
          {videos.map((b, i) => (
            <li key={b.id}>
              <button type="button" className={`lx-item${i === at ? ' is-on' : ''}`} aria-current={i === at ? 'true' : undefined} onClick={() => pick(i)}>
                <span className={`lx-item-n${b.completedAt ? ' is-done' : ''}`}>{b.completedAt ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="lx-item-t">{b.title}
                  <small>{b.completedAt ? 'Watched' : i === at && playing ? 'Playing' : share(b) > 0 ? `${Math.floor(share(b) * 100)}% watched` : b.duration ? clock(b.duration) : 'Not started'}</small></span>
                <i className="vr-bar" aria-hidden="true" style={{ transform: `scaleX(${share(b)})` }} />
              </button>
            </li>
          ))}
        </ol>
        </div>
      )}
    </div>
  );
}
