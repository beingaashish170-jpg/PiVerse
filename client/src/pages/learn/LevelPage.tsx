import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import LevelContent, { Contents } from '../../components/learning/LevelContent';
import { apiBase } from '../../features/auth/client';
import { ApiError } from '../../features/auth/types';
import { learn, type Answer, type Checked, type Completed, type LevelView } from '../../features/learning/content';

const media = (id: string) => `${apiBase}/media/${id}`;

/** Each level starts fresh, including when "Next" moves to the following one. */
export default function LevelRoute() {
  const { levelId = '' } = useParams();
  return <LevelPage key={levelId} />;
}

/** One level: what the teacher wrote, practice questions checked as you go, and finishing it to open the next. */
function LevelPage() {
  const { subject = '', levelId = '' } = useParams();
  const nav = useNavigate();
  const [level, setLevel] = useState<LevelView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [results, setResults] = useState<Record<string, Checked>>({});
  const [checking, setChecking] = useState<string | null>(null);
  const [done, setDone] = useState<Completed | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let live = true;
    learn.level(levelId).then((l) => { if (live) setLevel(l); }, (e: unknown) => { if (live) setError(e instanceof ApiError ? e.message : 'This level didn’t load. Please try again.'); });
    return () => { live = false; };
  }, [levelId]);

  const onAnswer = useCallback((id: string, a: Answer) => {
    setAnswers((s) => ({ ...s, [id]: a }));
    setResults((s) => { // a changed answer can be checked again
      if (!s[id] || s[id].correct === true) return s;
      const rest = { ...s };
      delete rest[id];
      return rest;
    });
  }, []);

  const camp = `/piverse/climb/${subject}/camp/${level?.chapter.id ?? ''}`;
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

  const exam = level.final;
  const questions = level.doc.blocks.filter((b) => b.type === 'question');
  const unanswered = questions.filter((b) => answers[b.id] === undefined || answers[b.id] === '').length;

  async function check(id: string) {
    setChecking(id);
    try {
      const r = await learn.check(levelId, id, answers[id] ?? '');
      setResults((s) => ({ ...s, [id]: r }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'That answer couldn’t be checked. Please try again.');
    }
    setChecking(null);
  }

  async function finish() {
    setSending(true);
    try {
      const r = await learn.complete(levelId, answers);
      setDone(r);
      if (exam) setResults(r.results);
      requestAnimationFrame(() => document.getElementById('lv-end')?.focus());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Your answers didn’t send. Please try again.');
    }
    setSending(false);
  }

  const retry = () => { setDone(null); setAnswers({}); setResults({}); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <AppShell>
      <div className="lp lv">
        <Link className="lp-back" to={camp}><Icon name="chevron" size={18} className="flip" />Camp {level.chapter.code} · {level.chapter.title}</Link>
        <header className="lp-head">
          <h1 className="lp-h1"><span className="lp-code">{level.code}</span> {level.title}</h1>
          <p className="lp-sub">{exam
            ? `Answer every question, then send them together. Score ${level.passMark ?? 70}% or more to pass and open the next camp.`
            : `${level.subject.name} · Camp ${level.chapter.code}${questions.length ? ` · ${questions.length} practice ${questions.length === 1 ? 'question' : 'questions'}` : ''}`}
            {level.progress?.passed && (exam ? ` You’ve passed this before: ${level.progress.percent}%.` : ' You’ve finished this level before.')}</p>
        </header>
        <div className="lv-grid">
          <Contents doc={level.doc} />
          <article className="lv-body">
            <LevelContent doc={level.doc} media={media} mode={exam ? 'exam' : 'practice'} answers={answers} onAnswer={onAnswer}
              results={results} onCheck={exam ? undefined : (id) => void check(id)} checking={checking} />

            <section className={`lv-end${done ? (done.passed ? ' is-pass' : ' is-fail') : ''}`} id="lv-end" tabIndex={-1} aria-live="polite">
              {!done && (
                <>
                  {exam && unanswered > 0 && <p className="lv-end-p">{unanswered} {unanswered === 1 ? 'question has' : 'questions have'} no answer yet. They count as wrong.</p>}
                  {!exam && <p className="lv-end-p">Read it all and tried the questions? Finish the level to open the next one.</p>}
                  <button type="button" className="btn btn-glow" disabled={sending} onClick={() => void finish()}>
                    {sending ? 'Sending…' : exam ? 'Send my answers' : 'Finish level'}
                  </button>
                </>
              )}
              {done && (
                <>
                  <p className="lv-end-h">{exam ? (done.passed ? `Passed with ${done.percent}%!` : `${done.percent}%. You need ${level.passMark ?? 70}% to pass.`) : 'Level finished!'}</p>
                  {done.possible > 0 && <p className="lv-end-p">{done.earned} of {done.possible} marks{!exam ? '.' : done.passed ? '. The right answers are shown above.' : '. The questions you got wrong are marked above. Go back over this camp’s levels, then try again.'}</p>}
                  {done.passed && (
                    <span className="cp-stars big" aria-label={`${done.stars} of 3 stars`}>
                      {[0, 1, 2].map((i) => <span key={i} className={i < done.stars ? 'on' : ''}><Icon name="star" size={26} /></span>)}
                    </span>
                  )}
                  <div className="lv-end-acts">
                    {!done.passed && <button type="button" className="btn btn-night" onClick={retry}>Try again</button>}
                    {done.passed && level.next && <button type="button" className="btn btn-night" onClick={() => nav(`/piverse/climb/${subject}/level/${level.next?.id ?? ''}`)}>Next: {level.next.code} {level.next.title}</button>}
                    {done.passed && !level.next && <Link className="btn btn-night" to={`/piverse/climb/${subject}`}>Back to the mountain</Link>}
                    <Link className="btn btn-line" to={camp}>Back to the camp</Link>
                  </div>
                </>
              )}
            </section>
          </article>
        </div>
      </div>
    </AppShell>
  );
}
