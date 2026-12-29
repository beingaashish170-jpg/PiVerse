import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ne } from '../../data/curriculum';
import type { User } from '../../features/auth/types';
import { count, onPeaks, ordinal, percent, type Board, type Next } from '../../features/learning/leaderboard';
import Icon from '../app/Icon';
import Face from './Face';

const climb = (appKey: string) => `/piverse/climb/${encodeURIComponent(appKey)}`;

/** One next step, in words. The numbers are the server's, worked out from this student's own results. */
function step(next: Next, rank: number, peakLevels: number): { say: string; to: string; go: string } {
  switch (next.kind) {
    case 'retake': {
      const { level, target } = next;
      const name = level.final ? `the final level of ${level.title}` : level.title;
      return { say: `Raise ${name} (${level.subject}) from ${level.percent}% to ${target}% and you reach ${next.rank > 1 ? 'at least ' : ''}${ordinal(next.rank)} place.`, to: `${climb(level.appKey)}/level/${level.id}`, go: 'Climb it again' };
    }
    case 'subject': return { say: `${rank === 1 ? 'You’re leading. ' : ''}You haven’t climbed ${next.subject.name} yet. Its first level adds a new subject to your permit.`, to: climb(next.subject.appKey), go: 'Start climbing' };
    case 'levels': return { say: next.goal === peakLevels ? `${count(next.left, 'more level')} and you can hold a peak. It takes ${peakLevels}.` : `${rank === 1 ? 'You’re leading. ' : ''}${count(next.left, 'more level')} and you’ve finished ${next.goal}.`, to: '/piverse/trek', go: 'Pick a mountain' };
    case 'first': return { say: 'Finish one level with questions and your name joins the trail.', to: '/piverse/trek', go: 'Pick a mountain' };
  }
}

/** The student's own trekking permit: where they stand, every subject's average, and the next thing worth climbing. */
export default function Permit({ board, user }: { board: Board; user: User }) {
  const { me, subjects } = board;
  const next = board.next && step(board.next, me?.rank ?? 0, board.peakLevels);
  const scored = subjects.filter((s) => s.average !== null);
  const best = scored.length > 1 ? scored.reduce((a, b) => ((b.average ?? 0) > (a.average ?? 0) ? b : a)) : null;
  return (
    <section className="ldr-permit" aria-labelledby="permit-h">
      <header className="pt-top">
        <h2 id="permit-h">Your trekking permit</h2><span lang="ne">पदयात्रा अनुमतिपत्र</span>
      </header>
      <div className="pt-who">
        <Face who={{ id: user.id, name: user.name, photo: false }} src={user.photo} />
        <p><b>{user.name}</b><span lang="ne">कक्षा {ne(board.grade)}</span></p>
      </div>
      {me ? (
        <>
          <p className="pt-rank">{me.tied && 'Joint '}<b>{ordinal(me.rank)}</b> of {board.total.toLocaleString('en')}</p>
          <dl className="pt-facts">
            <div><dt>Average</dt><dd>{percent(me.average)}</dd></div>
            <div><dt>Levels done</dt><dd>{me.levels.toLocaleString('en')}</dd></div>
            <div><dt>XP (not ranked)</dt><dd>{me.xp.toLocaleString('en')}</dd></div>
          </dl>
          {!onPeaks(board).some((e) => e.you) && <a className="pt-find" href="#ldr-me">Find me on the trail</a>}
        </>
      ) : <p className="pt-none">You aren’t on the trail yet. Everyone starts here.</p>}

      {subjects.length > 0 && (
        <div className="pt-subs">
          <h3>Your subjects{me && <span> {scored.length} of {subjects.length} climbed</span>}</h3>
          <ul>
            {subjects.map((s) => (
              <li key={s.id} className={s.average === null ? 'is-new' : undefined}>
                <span className="pt-s-name">{s.name}{s === best && <em>Your strongest</em>}</span>
                <span className="pt-s-num">{s.average === null ? 'Not started' : <><b>{percent(s.average)}</b> {count(s.levels, 'level')}</>}</span>
                <span className="pt-s-bar" aria-hidden="true"><i style={{ '--to': (s.average ?? 0) / 100 } as CSSProperties} /></span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {next && (
        <div className="pt-next">
          <h3>Next summit</h3>
          <p>{next.say}</p>
          <Link className="btn btn-glow sm" to={next.to}>{next.go}<Icon name="arrow" size={18} className="arrow" /></Link>
        </div>
      )}
    </section>
  );
}
