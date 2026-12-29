import type { CSSProperties } from 'react';
import { count, onPeaks, ordinal, percent, type Board, type Climber } from '../../features/learning/leaderboard';
import { Flags, Stupa } from '../illustrations/Landmarks';
import Face from './Face';

/** One peak: a lit and a shaded side, and snow that catches the first sun. Stretched to fit its climber's words. */
const Peak = () => (
  <svg className="ldr-peak" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path className="pk-shade" d="M200 0L232 42 262 70 296 128 338 176 400 300H0L52 206 98 158 128 96 166 48z" />
    <path className="pk-lit" d="M200 0L166 48 128 96 98 158 52 206 0 300H176L206 214 184 160 212 104 192 58z" />
    <path className="pk-snow" d="M200 0L166 48 142 78 156 73 163 88 176 66 185 82 199 60 192 58z" />
    <path className="pk-snow-dk" d="M200 0L232 42 256 64 246 68 240 82 224 60 210 72 199 60 192 58z" />
  </svg>
);

/** What makes this climb theirs, from their own results. */
const known = (c: Climber) => (c.fullMarks ? count(c.fullMarks, 'perfect level') : `Across ${count(c.subjects, 'subject')}`);

/** The view at dawn: the three highest averages of the grade, among students with enough levels, each hold a peak. Equal scores stand equally high. */
export default function Summit({ board, photo }: { board: Board | undefined; photo?: string | null }) {
  const top = board ? onPeaks(board) : [];
  return (
    <section className="ldr-view" aria-labelledby="ldr-h">
      <div className="ldr-sky" aria-hidden="true">
        <i className="ldr-stars" /><i className="ldr-sun" />
        <svg className="ldr-far" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" focusable="false">
          <path fill="#8C86BE" d="M0 214l84-62 58 34 96-98 72 60 60-34 104 92 92-70 80 44 118-112 76 66 70-36 110 84 92-66 84 52 98-92 78 60 68-30v214H0z" />
          <path fill="#F5B69E" d="M238 88l-40 41 26-8 18 15 20-14 22 6zM846 68l-46 44 28-8 20 16 22-14 20 8zM1294 76l-36 34 24-6 18 13 18-12 14 5z" />
        </svg>
        <svg className="ldr-mid" viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" focusable="false">
          <path fill="#5C5FA6" d="M0 150l130-74 84 48 112-60 126 78 138-90 100 62 124-52 140 78 118-66 130 60 112-48 126 62v112H0z" />
        </svg>
      </div>

      <header className="ldr-intro">
        <h1 id="ldr-h">Every climb has a story.</h1>
        <p>See how far you’ve climbed, discover the students leading the way, and find your next summit.</p>
      </header>

      <ol className="ldr-tops" aria-label="Top three">
        {[1, 2, 3].map((place) => {
          const c = top.find((e) => e.place === place);
          return (
            <li key={place} className={`ldr-top is-${place}${(c?.rank ?? place) === 1 ? ' is-best' : ''}${c?.you ? ' is-you' : ''}${c || !board ? '' : ' is-free'}`} style={{ '--high': c?.rank ?? place } as CSSProperties}>
              <Peak />
              <span className="ldr-pole">
                {c ? <Face who={c} src={c.you ? photo : null} /> : !board ? <span className="ldr-face is-wait" /> : <svg viewBox="0 0 44 64" aria-hidden="true"><path d="M8 64V4" /><path className="fl" d="M8 5h32l-9 10 9 10H8z" /></svg>}
              </span>
              <div className="ldr-told">
                {c ? (
                  <>
                    <p className="ldr-rank">{c.tied && 'Joint '}{ordinal(c.rank)}{c.you && <em>You</em>}</p>
                    <p className="ldr-name" title={c.name}>{c.name}</p>
                    <p className="ldr-avg">{percent(c.average)}</p>
                    <p className="ldr-lv">{count(c.levels, 'level')}</p>
                    <p className="ldr-known">{known(c)}</p>
                  </>
                ) : board && <><p className="ldr-rank">{ordinal(place)}</p><p className="ldr-name">Still unclaimed</p><p className="ldr-lv">Takes {board.peakLevels} levels</p></>}
              </div>
            </li>
          );
        })}
      </ol>

      <svg className="ldr-near" viewBox="0 0 1440 150" preserveAspectRatio="xMinYMax slice" aria-hidden="true" focusable="false">
        <path fill="#C9C8E6" d="M0 74Q250 22 560 70T1080 62T1440 48V150H0z" />
        <Stupa x={300} base={62} scale={0.62} />
        <Flags d="M300 -42Q430 40 620 66" /><Flags d="M300 -42Q150 20 -20 -14" />
        <path fill="#EEEDF9" d="M0 104Q300 56 700 100T1440 84V150H0z" />
      </svg>
    </section>
  );
}
