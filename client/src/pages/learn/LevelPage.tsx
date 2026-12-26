import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import LevelPlayer from '../../components/learning/LevelPlayer';
import { apiBase } from '../../features/auth/client';
import { ApiError } from '../../features/auth/types';
import { learn, type Completed, type LevelView } from '../../features/learning/content';

const media = (id: string) => `${apiBase}/media/${id}`;

/** Each level starts fresh, including when "Next" moves to the following one. */
export default function LevelRoute() {
  const { levelId = '' } = useParams();
  return <LevelPage key={levelId} />;
}

/** One level: watch, read and the quiz, then finishing it to open the next. */
function LevelPage() {
  const { subject = '', levelId = '' } = useParams();
  const nav = useNavigate();
  const [level, setLevel] = useState<LevelView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    learn.level(levelId).then((l) => { if (live) setLevel(l); }, (e: unknown) => { if (live) setError(e instanceof ApiError ? e.message : 'This level didn’t load. Please try again.'); });
    return () => { live = false; };
  }, [levelId]);

  if (error) {
    return (
      <AppShell>
        <div className="lp">
          <Link className="lp-back" to={`/piverse/climb/${subject}`}><Icon name="chevron" size={18} className="flip" />Back to the mountain</Link>
          <p className="lp-err" role="alert">{error}</p>
        </div>
      </AppShell>
    );
  }
  if (!level) return <AppShell><div className="lp"><p className="lp-wait" role="status">Loading the level…</p></div></AppShell>;

  const camp = `/piverse/climb/${subject}/camp/${level.chapter.id}`;
  const after = (done: Completed) => (
    <>
      {done.passed && level.next && (
        <button type="button" className="btn btn-glow" onClick={() => nav(`/piverse/climb/${subject}/level/${level.next?.id ?? ''}`)}>
          Next: {level.next.code} {level.next.title}<Icon name="arrow" size={18} className="arrow" />
        </button>
      )}
      {done.passed && !level.next && <Link className="btn btn-glow" to={`/piverse/climb/${subject}`}>Back to the mountain</Link>}
      <Link className="btn btn-line" to={camp}>Back to the camp</Link>
    </>
  );

  return (
    <AppShell>
      <div className="lp lv">
        <Link className="lp-back" to={camp}><Icon name="chevron" size={18} className="flip" />Camp {level.chapter.code} · {level.chapter.title}</Link>
        <header className="lp-head">
          <h1 className="lp-h1"><span className="lp-code">{level.code}</span> {level.title}</h1>
          <p className="lp-sub">{level.final ? `The final level of camp ${level.chapter.code}. Pass it to open the next camp.` : `${level.subject.name} · Camp ${level.chapter.code}`}
            {level.progress?.passed && (level.final ? ` You’ve passed this before: ${level.progress.percent}%.` : ' You’ve finished this level before.')}</p>
        </header>
        <LevelPlayer doc={level.doc} final={level.final} passMark={level.passMark ?? 70} media={media}
          check={(id, a) => learn.check(levelId, id, a)} finish={(answers) => learn.complete(levelId, answers)} after={after} />
      </div>
    </AppShell>
  );
}
