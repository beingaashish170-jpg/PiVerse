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
};

/** The level's videos: one player, and the list beside it when there is more than one. */
export default function WatchPanel({ videos, media, active, onAllWatched, next }: Props) {
  const [at, setAt] = useState(0);
  const [ended, setEnded] = useState<Set<string>>(new Set());
  const box = useRef<HTMLDivElement>(null);
  const v = videos[Math.min(at, videos.length - 1)];

  useEffect(() => {
    if (active) return;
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

  return (
    <div className={`lx-watch${videos.length > 1 ? ' has-list' : ''}`} ref={box}>
      <figure className="lx-player">
        <div className="lx-screen">
          {v.mediaId ? <video key={v.id} src={media(v.mediaId)} controls preload="metadata" playsInline onEnded={() => finish(v.id)} />
            : yt ? <iframe key={v.id} src={`${YT_ORIGIN}/embed/${yt}?enablejsapi=1&rel=0`} title={title(v, at)} allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy" />
            : <div className="lv-missing">Video not uploaded yet</div>}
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
              <button type="button" className={`lx-item${i === at ? ' is-on' : ''}`} aria-current={i === at ? 'true' : undefined} onClick={() => setAt(i)}>
                <span className={`lx-item-n${ended.has(b.id) ? ' is-done' : ''}`}>{ended.has(b.id) ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="lx-item-t">{title(b, i)}</span>
                {i === at && <span className="lx-item-now"><Icon name="play" size={14} />Playing</span>}
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="lx-next">
        {at < videos.length - 1 && (
          <button type="button" className={`btn ${ended.has(v.id) ? 'btn-night' : 'btn-line'}`} onClick={() => setAt(at + 1)}>
            <Icon name="play" size={18} />Next video: {title(videos[at + 1]!, at + 1)}
          </button>
        )}
        {next}
      </div>
    </div>
  );
}
