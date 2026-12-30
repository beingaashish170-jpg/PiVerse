import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Permit from '../../components/leaderboard/Permit';
import Register from '../../components/leaderboard/Register';
import Summit from '../../components/leaderboard/Summit';
import WorldSummit from '../../components/leaderboard/WorldSummit';
import { prefersReduced } from '../../components/landingpage/motion';
import { useAuth } from '../../features/auth';
import { board as api } from '../../features/learning/content';
import { count, onPeaks } from '../../features/learning/leaderboard';
import { useLoad } from '../../features/learning/useLoad';
import { useScene, useWorld } from '../../world/stage';
import { placeOf } from './placeList';

const FAILED = 'The leaderboard didn’t load. Please try again.';

/** The leaderboard (/piverse/leaderboard): the grade's top three on their peaks, the student's own permit, and everyone else on the trail. */
export default function LeaderboardPage() {
  const { user } = useAuth();
  // off the bus (state.arrive): the view is already there from the bus door, so the camera settles and the page comes in round it
  const loc = useLocation(), nav = useNavigate();
  const came = Boolean((loc.state as { arrive?: boolean } | null)?.arrive);
  const [arrived] = useState(came && !prefersReduced());
  useEffect(() => { if (came) nav(loc.pathname, { replace: true, state: null }); }, [came, nav, loc.pathname]); // a reload doesn't arrive again
  const [subject, setSubject] = useState<string | null>(null);
  const all = useLoad('all', () => api.standings({ subject: null }), FAILED);
  const one = useLoad(subject ?? undefined, (id) => api.standings({ subject: id }), FAILED);
  const world = useWorld(), top = all.data && onPeaks(all.data);
  useScene(user ? { shot: 'board', guide: user.profile.guide, peaks: top && [1, 2, 3].map((p) => top.find((c) => c.place === p)?.rank ?? 0) } : null); // the view is there before the names are
  if (!user) return null;
  const board = all.data, view = subject ? one : all;
  const name = board?.subjects.find((s) => s.id === subject)?.name;
  const options = board ? [{ id: null, name: 'All subjects' }, ...board.subjects] : [];

  return (
    <AppShell place={placeOf('board')}>
      <div className={`ldr${world ? ' in-valley' : arrived ? ' is-arriving' : ''}`}>
        {world ? <WorldSummit board={board} photo={user.photo} /> : <Summit board={board} photo={user.photo} />}
        <div className="ldr-camp">
          {all.status === 'error' && !board && <p className="lp-err" role="alert">{all.error} <button type="button" className="btn btn-line sm" onClick={all.reload}>Try again</button></p>}
          {board ? <Permit board={board} user={user} /> : all.status === 'loading' && <div className="ldr-permit is-wait" aria-hidden="true" />}
          {(board || all.status === 'loading') && (
            <section className="ldr-trail" aria-labelledby="trail-h">
              <header className="tl-head">
                <h2 id="trail-h">{name ?? (board && board.total <= 3 ? 'The trail' : 'On the trail')}</h2>
                {board && <p>Grade {board.grade}, {count(view.data?.total ?? board.total, 'climber')}{subject ? ' in this subject' : ''}</p>}
              </header>
              {options.length > 2 && (
                <fieldset className="tl-subs">
                  <legend className="sr-only">Rank by</legend>
                  {options.map((o) => (
                    <label key={o.id ?? 'all'}><input type="radio" name="ldr-subject" className="sr-only" checked={o.id === subject} onChange={() => setSubject(o.id)} /><span>{o.name}</span></label>
                  ))}
                </fieldset>
              )}
              {view.data
                ? <Register key={subject ?? 'all'} first={view.data} from={subject ? 1 : onPeaks(view.data).length + 1} photo={user.photo} />
                : view.status === 'error'
                  ? <p className="lp-err" role="alert">{view.error} <button type="button" className="btn btn-line sm" onClick={view.reload}>Try again</button></p>
                  : <><p className="sr-only" role="status">Loading the leaderboard…</p><div className="rg is-wait" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div></>}
              <details className="tl-how">
                <summary>How the ranking works</summary>
                <ul>
                  <li>Your average is the mean of your best result on every level you’ve finished, in all your subjects.</li>
                  <li>Retake a level as often as you like. Only your best result counts, and it still counts as one level.</li>
                  <li>With equal averages, whoever has finished more levels goes first. If that’s equal too, you share the place (=).</li>
                  <li>It takes {board?.peakLevels ?? 'a few'} finished levels to hold a peak. Until then you’re listed after everyone who has them.</li>
                  <li>Levels with nothing to mark, and levels you haven’t handed in, don’t count. Neither does XP.</li>
                </ul>
              </details>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}
