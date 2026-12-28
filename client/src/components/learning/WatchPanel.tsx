import { useEffect, useRef, useState, type ReactNode } from 'react';
import { youtubeId, type VideoBlock } from '../../features/learning/levelParts';
import Icon from '../app/Icon';

const YT_ORIGIN = 'https://www.youtube-nocookie.com';

type Props = {
  videos: VideoBlock[];
  media: (id: string) => string;
  /** false while another part is open: playing videos pause, and keep their place. */
  active: boolean;
  /** Called once every uploaded video has played to the end. */
  onAllWatched: () => void;
  /** What comes after the videos (read, or the quiz). */
  next: ReactNode;
  /** true while a video is playing: the world turns its lights down */
  onPlaying?: (playing: boolean) => void;
};

/** The level's videos: one player, and the list beside it when there is more than one. */
export default function WatchPanel({ videos, media, active, onAllWatched, next, onPlaying }: Props) {
  const [at, setAt] = useState(0);
  const [ended, setEnded] = useState<Set<string>>(new Set());
  const [started, setStarted] = useState<Set<string>>(new Set());
  const [playing, setPlaying] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const v = videos[Math.min(at, videos.length - 1)];
  const play = (p: boolean) => { setPlaying(p); onPlaying?.(p); };

  // YouTube tells us when it plays and pauses once we ask it to (the embed has enablejsapi=1)
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== YT_ORIGIN || typeof e.data !== 'string') return;
      try {
        const m = JSON.parse(e.data) as { event?: string; info?: number | { playerState?: number } };
        const state = m.event === 'onStateChange' ? m.info : m.event === 'infoDelivery' && typeof m.info === 'object' ? m.info?.playerState : undefined;
        if (typeof state === 'number') play(state === 1 || state === 3); // playing, or buffering while playing
      } catch { /* not a player message */ }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- play only calls setters and the latest prop

  useEffect(() => {
    if (active) return; // pausing reports back through onPause or YouTube's state, which lifts the lights again
    box.current?.querySelectorAll('video').forEach((el) => el.pause());
    // YouTube's player takes commands by message when the embed has enablejsapi=1
    box.current?.querySelectorAll('iframe').forEach((f) => f.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }), YT_ORIGIN));
  }, [active]);

  if (!v) return null;
  const finish = (id: string) => {
    const now = new Set(ended).add(id);
    setEnded(now);
    if (videos.every((b) => !b.mediaId || now.has(b.id))) onAllWatched();
  };
  const yt = v.url ? youtubeId(v.url) : null;
  const title = (b: VideoBlock, i: number) => b.caption || `Video ${i + 1}`;
  const go = started.has(v.id);
  // the title card: the video (or YouTube's player) only loads once the student presses play
  const start = () => {
    setStarted((s) => new Set(s).add(v.id));
    if (v.mediaId) void box.current?.querySelector('video')?.play().catch(() => undefined);
  };
  const listen = (f: HTMLIFrameElement) => {
    // asked a few times: the player can miss the first message while it starts up
    [0, 600, 1800].forEach((ms) => window.setTimeout(() => {
      f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: v.id, channel: 'widget' }), YT_ORIGIN);
      f.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }), YT_ORIGIN);
    }, ms));
  };
  const pick = (i: number) => { play(false); setAt(i); };

  return (
    <div className={`lx-watch${videos.length > 1 ? ' has-list' : ''}${playing ? ' is-playing' : ''}`} ref={box}>
      <figure className="lx-player">
        <div className="lx-screen">
          {v.mediaId ? <video key={v.id} src={media(v.mediaId)} controls={go} preload="metadata" playsInline
              onPlay={() => { play(true); if (!go) setStarted((s) => new Set(s).add(v.id)); }} onPause={() => play(false)} onEnded={() => { play(false); finish(v.id); }} />
            : yt && go ? <iframe key={v.id} src={`${YT_ORIGIN}/embed/${yt}?enablejsapi=1&rel=0&autoplay=1`} title={title(v, at)} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" onLoad={(e) => listen(e.currentTarget)} />
            : yt ? <img key={v.id} className="lx-thumb" src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
            : <div className="lv-missing">Video not uploaded yet</div>}
          {!go && (v.mediaId || yt) && (
            <button type="button" className="lx-poster" onClick={start}>
              <span className="lx-poster-play"><Icon name="play" size={34} /></span>
              <span className="sr-only">Play {title(v, at)}</span>
            </button>
          )}
        </div>
        <figcaption>
          {videos.length > 1 && <span className="lx-count">Video {at + 1} of {videos.length}</span>}
          {v.caption && <span className="lx-cap">{v.caption}</span>}
        </figcaption>
      </figure>

      {videos.length > 1 && (
        <ol className="lx-list" aria-label="Videos in this level">
          {videos.map((b, i) => (
            <li key={b.id}>
              <button type="button" className={`lx-item${i === at ? ' is-on' : ''}`} aria-current={i === at ? 'true' : undefined} onClick={() => pick(i)}>
                <span className={`lx-item-n${ended.has(b.id) ? ' is-done' : ''}`}>{ended.has(b.id) ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="lx-item-t">{title(b, i)}</span>
                {i === at && <span className="lx-item-now"><Icon name="play" size={14} />{playing ? 'Playing' : 'Up now'}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="lx-next">
        {at < videos.length - 1 && (
          <button type="button" className={`btn ${ended.has(v.id) ? 'btn-night' : 'btn-line'}`} onClick={() => pick(at + 1)}>
            <Icon name="play" size={18} />Next video: {title(videos[at + 1]!, at + 1)}
          </button>
        )}
        {next}
      </div>
    </div>
  );
}
