import { useState } from 'react';
import { ApiError } from '../../features/auth/types';
import { board as api } from '../../features/learning/content';
import { count, PAGE, percent, trail, type Board, type Climber } from '../../features/learning/leaderboard';
import Face from './Face';

function Line({ c, photo }: { c: Climber; photo?: string | null }) {
  return (
    <li id={c.you ? 'ldr-me' : undefined} tabIndex={c.you ? -1 : undefined} className={`rg-line${c.you ? ' is-you' : ''}`}>
      <span className={`rg-rank${c.rank > 999 ? ' is-far' : ''}`}><span className="sr-only">{c.tied ? 'Joint place ' : 'Place '}</span>{c.tied && <i aria-hidden="true">=</i>}{c.rank}</span>
      <Face who={c} src={c.you ? photo : null} />
      <span className="rg-who">
        <b>{c.name}{c.you && <em>You</em>}</b>
        <span>{count(c.levels, 'level')}{c.subjects > 1 && `, ${count(c.subjects, 'subject')}`}</span>
      </span>
      <span className="rg-avg">{percent(c.average)}<span className="sr-only"> average</span></span>
    </li>
  );
}

/** The checkpost's register: one line per climber along the trail. Lines not loaded yet are a gap that says how many. */
export default function Register({ first, from, photo }: { first: Board; from: number; photo?: string | null }) {
  const [more, setMore] = useState<Board[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lines = trail([first, ...more], from);
  const open = lines.findIndex((x) => 'gap' in x); // only the first gap has the button: pages load from the top down

  async function load(after: number) {
    setBusy(true); setError(null);
    try { const page = await api.standings({ subject: first.subject, offset: after }); setMore((m) => [...m, page]); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'The next lines didn’t load. Please try again.'); }
    setBusy(false);
  }

  if (!lines.length) return <p className="rg-none">{first.total ? 'Everyone who has finished a level is on the summit above. The next name goes here.' : 'Nobody has finished a level here yet. The first name goes at the top.'}</p>;
  return (
    <ol className="rg" aria-busy={busy}>
      {lines.map((x, i) => ('gap' in x ? (
        <li key={`gap-${x.after}`} className="rg-gap">
          <span>{count(x.gap, 'more climber')}</span>
          {i === open && <button type="button" className="btn btn-line sm" disabled={busy} onClick={() => void load(x.after)}>{busy ? 'Loading…' : `Show ${x.gap > PAGE ? `the next ${PAGE}` : 'them'}`}</button>}
          {i === open && error && <span className="rg-err" role="alert">{error}</span>}
        </li>
      ) : <Line key={x.id} c={x} photo={photo} />))}
    </ol>
  );
}
