import { count, onPeaks, ordinal, percent, type Board } from '../../features/learning/leaderboard';
import { anchor } from '../../world/stage';
import Face from './Face';

/** The top three on the 3D peaks: each climber's name flies at the summit they hold. The same facts as Summit.tsx. */
export default function WorldSummit({ board, photo }: { board: Board | undefined; photo?: string | null }) {
  const top = board ? onPeaks(board) : [];
  return (
    <section className="ws" aria-labelledby="ldr-h">
      <header className="ws-intro">
        <h1 id="ldr-h">Every climb has a story.</h1>
        <p>The three highest averages in your grade each hold a peak.</p>
      </header>
      <ol className="ldr-tops ws-tops" aria-label="Top three">
        {[1, 2, 3].map((place) => {
          const c = top.find((e) => e.place === place);
          return (
            <li key={place} className={`ldr-top pin is-${place}${c?.you ? ' is-you' : ''}${c || !board ? '' : ' is-free'}`} data-keep={board && ''} ref={anchor(`peak:${place - 1}`)}>
              <div className="ws-card">
                {c && <Face who={c} src={c.you ? photo : null} />}
                <div className="ldr-told">
                  <p className="ldr-rank">{c?.tied && 'Joint '}{ordinal(c?.rank ?? place)}{c?.you && <em>You</em>}</p>
                  {c ? <><p className="ldr-name" title={c.name}>{c.name}</p><p className="ldr-avg">{percent(c.average)}</p><p className="ldr-lv">{count(c.levels, 'level')}</p></>
                    : board && <><p className="ldr-name">Still unclaimed</p><p className="ldr-lv">Takes {board.peakLevels} levels</p></>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
