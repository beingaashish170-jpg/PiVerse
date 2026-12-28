import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import AssessmentPlayer from '../../components/learning/AssessmentPlayer';
import { useAuth } from '../../features/auth';
import { ApiError } from '../../features/auth/types';
import { learn, type Completed, type LevelView } from '../../features/learning/content';

/** Each level starts fresh, including when "Next" moves to the following one. */
export default function LevelRoute() {
  const { levelId = '' } = useParams();
  return <LevelPage key={levelId} />;
}

/** One level of the mountain: its questions, the result, then the next level. */
function LevelPage() {
  const { subject = '', levelId = '' } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [level, setLevel] = useState<LevelView | null>(null);
  const [error, setError] = useState<string | null>(null);

  // a final level's "next" is the next camp, which the level itself doesn't know: it comes from the mountain's outline
  const [nextCamp, setNextCamp] = useState<{ code: string; title: string } | null>(null);
  useEffect(() => {
    if (!level?.final) return;
    let on = true;
    learn.course(subject).then((c) => {
      const camps = c.units.flatMap((u) => u.chapters);
      const i = camps.findIndex((ch) => ch.id === level.chapter.id);
      const n = i >= 0 ? camps[i + 1] : undefined;
      if (on && n) setNextCamp({ code: `Camp ${n.code}`, title: n.title });
    }, () => undefined); // without it the celebration simply doesn't name the next camp
    return () => { on = false; };
  }, [level, subject]);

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
        <button type="button" className="btn btn-glow" onClick={() => nav(`/piverse/climb/${subject}/level/${level.next?.id ?? ''}`, { viewTransition: true })}>
          Next: {level.next.code} {level.next.title}<Icon name="arrow" size={18} className="arrow" />
        </button>
      )}
      {done.passed && !level.next && <Link className="btn btn-glow" to={`/piverse/climb/${subject}`}>Back to the mountain</Link>}
      <Link className="btn btn-line" to={camp} viewTransition>Back to the camp</Link>
      {!done.passed && <Link className="btn btn-line" to="/piverse/training">Go to the Training Centre</Link>}
    </>
  );

  return (
    <AppShell>
      <div className="lp lv">
        <Link className="lp-back" to={camp} viewTransition><Icon name="chevron" size={18} className="flip" />Camp {level.chapter.code} · {level.chapter.title}</Link>
        <AssessmentPlayer questions={level.doc.blocks} guide={user?.profile.guide ?? 'gurung'} name={user?.name.split(' ')[0] ?? ''} final={level.final} asks={level} attempt={level.attempt}
          head={{ code: level.code, title: level.title, sub: <>{level.final ? `The final level of camp ${level.chapter.code}.` : `${level.subject.name} · Camp ${level.chapter.code}, ${level.chapter.title}`}
            {level.progress?.passed && ` Passed before: best score ${level.progress.percent}%.`}</> }}
          save={level.final ? (q, a) => learn.save(levelId, q, a) : undefined}
          check={(q, a) => learn.check(levelId, q, a)} finish={(answers) => learn.complete(levelId, answers)} after={after}
          live={{ id: level.id, camp: level.chapter.code, next: level.final ? nextCamp : level.next }} />
      </div>
    </AppShell>
  );
}
