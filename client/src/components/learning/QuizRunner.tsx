import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import type { Answer, Attempt, Checked, Completed, FullQuestion, QuestionBlock } from '../../features/learning/content';
import { reaction } from '../../features/learning/guideTalk';
import { answered } from '../../features/learning/levelParts';
import Icon from '../app/Icon';
import { helperOf } from '../illustrations/studentIds';
import { prefersReduced } from '../landingpage/motion';
import { CountUp } from '../landingpage/ui';
import { sound, useVoice } from '../../features/sound/sound';
import RichText from './RichText';
import { GuideFigure, type Mood } from './Trail';

type Props = {
  /** the student's guide, who walks the bridge with them */
  guide: GuideId;
  /** what the guide says before the first answer */
  line: string;
  questions: QuestionBlock[];
  /** practice: each answer is checked before the next question. exam (a final level): marked together at the end. */
  mode: 'practice' | 'exam';
  /** 0: any score finishes the level */
  passMark: number;
  /** where an unfinished attempt was left */
  attempt?: Attempt;
  /** exam: keeps an answer on the server while the student is still working */
  save?: (questionId: string, a: Answer) => Promise<void>;
  check: (questionId: string, a: Answer) => Promise<Checked>;
  finish: (answers: Record<string, Answer>) => Promise<Completed>;
  /** What to offer once the level is finished (next level, back to the camp…). */
  after: (done: Completed) => ReactNode;
  onClimb?: (p: number) => void;
};

const LETTERS = 'ABCDEFGH';
// the gold sparks of a right answer: angle and distance of each (the brand's "click" moment)
const SPARKS = [[-80, 34], [-38, 42], [0, 38], [40, 44], [82, 34], [-120, 26], [120, 28], [180, 22]] as const;

/** A level's questions, one at a time, with a moment for each answer. */
export default function QuizRunner({ guide, line, questions, mode, passMark, attempt = {}, save, check, finish, after, onClimb }: Props) {
  const exam = mode === 'exam';
  const n = questions.length;
  const resuming = questions.some((q) => attempt[q.id]);
  const [started, setStarted] = useState(!exam || resuming);
  // n = the summary (practice) or review (exam) screen; an attempt left open carries on at its first open question
  const [at, setAt] = useState(() => { const i = questions.findIndex((q) => !attempt[q.id]); return !resuming ? 0 : i < 0 ? n : i; });
  const [dir, setDir] = useState(1);
  const [answers, setAnswers] = useState<Record<string, Answer>>(() => Object.fromEntries(questions.flatMap((q) => (attempt[q.id] ? [[q.id, attempt[q.id]!.answer]] : []))));
  const [results, setResults] = useState<Record<string, Checked>>(() => Object.fromEntries(questions.flatMap((q) => (attempt[q.id]?.checked ? [[q.id, attempt[q.id]!.checked!]] : []))));
  const [unsaved, setUnsaved] = useState(false);
  const timers = useRef(new Map<string, number>()); // answers waiting to be saved, by question
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Completed | null>(null);
  const [said, setSaid] = useState<{ id: string; right: boolean } | null>(null); // the guide's reaction to the answer just checked
  const climbed = done ? (done.passed ? 1 : 0.95) : Math.min(at / Math.max(1, n), 0.95); // only a pass reaches the camp
  useEffect(() => { onClimb?.(climbed); }, [climbed, onClimb]);
  const head = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // a new question: its heading takes focus (screen readers announce it) and comes into view if it is off screen
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = head.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    // clear the sticky top bar and switcher
    const cover = document.querySelector('.lx-trail')?.getBoundingClientRect().bottom ?? document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
    const top = el.getBoundingClientRect().top;
    if (top < cover + 8) window.scrollTo({ top: window.scrollY + top - cover - 16, behavior: prefersReduced() ? 'instant' : 'smooth' });
  }, [at, started, done]);

  const go = (i: number) => { setDir(i >= at ? 1 : -1); setAt(Math.max(0, Math.min(n, i))); setError(null); setSaid(null); };
  const setAnswer = (id: string, a: Answer) => {
    setAnswers((s) => ({ ...s, [id]: a }));
    if (!save) return;
    // half a second after the last change; it still runs if the student leaves the level in between
    window.clearTimeout(timers.current.get(id));
    timers.current.set(id, window.setTimeout(() => {
      timers.current.delete(id);
      saving.current = saving.current.then(() => save(id, a)).then(() => setUnsaved(false), () => setUnsaved(true));
    }, 500));
  };
  const fail = (e: unknown, fallback: string) => setError(e instanceof Error && e.message ? e.message : fallback);

  async function checkOne(id: string) {
    setBusy(true);
    try {
      const r = await check(id, answers[id] ?? '');
      setResults((s) => ({ ...s, [id]: r }));
      if (r.correct !== null) { setSaid({ id, right: r.correct }); sound.play(r.correct ? 'right' : 'wrong', 0.6); }
    }
    catch (e) { fail(e, 'That answer couldn’t be checked. Please try again.'); }
    setBusy(false);
  }
  async function send() {
    setBusy(true);
    // sending carries every answer, and a save that lands after it would open a new attempt
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current.clear();
    await saving.current;
    // every question's result, so the review explains skipped ones too (a failed final level only says right or wrong)
    try { const r = await finish(answers); setDone(r); setUnsaved(false); setResults((s) => ({ ...r.results, ...s })); setDir(1); setAt(n); }
    catch (e) { fail(e, 'Your answers didn’t send. Please try again.'); }
    setBusy(false);
  }
  const retry = () => { setError(null); setAnswers({}); setResults({}); setDone(null); setDir(-1); setAt(0); setStarted(!exam); };

  // ---- the final level's first screen
  if (!started) {
    const marks = questions.reduce((s, q) => s + (q.question.kind === 'written' ? 0 : q.question.marks), 0);
    return (
      <section className="qz-start" ref={head} tabIndex={-1} aria-labelledby="qz-start-h">
        <span className="qz-start-peak" aria-hidden="true"><Icon name="boss" size={34} /></span>
        <h2 id="qz-start-h" className="qz-start-h">Final quiz</h2>
        <p className="qz-start-p">{n} {n === 1 ? 'question' : 'questions'} · {marks} {marks === 1 ? 'mark' : 'marks'} · {passMark ? `you need ${passMark}% to pass and open the next camp.` : 'finishing it opens the next camp.'}</p>
        <p className="qz-start-small">One question at a time. Your answers are kept if you leave, and you can change any of them before you send. Your score comes at the end.</p>
        <button type="button" className="btn btn-glow" onClick={() => setStarted(true)}>Start the final quiz<Icon name="arrow" size={18} className="arrow" /></button>
      </section>
    );
  }

  const state = (q: QuestionBlock) => {
    const r = results[q.id];
    if (r) return r.correct === null ? (r.answer ? 'seen' : 'unmarked') : r.correct ? 'right' : 'wrong';
    return answered(answers[q.id]) ? 'answered' : 'empty';
  };
  const unanswered = questions.filter((q) => !answered(answers[q.id])).length;
  const cur = Math.min(at, n); // the admin preview can remove questions while this screen is open

  return (
    <div className="qz">
      <div className="qz-top">
        <p className="qz-count">{cur < n ? <>Question <b>{cur + 1}</b> of {n}</> : exam && !done ? 'Check and send' : done ? 'Your result' : 'All done'}</p>
      </div>
      <Bridge guide={guide} n={n} cur={cur} exam={exam} done={done}
        states={questions.map(state)} onGo={go}
        say={said && questions[cur]?.id === said.id ? reaction(said.right, cur) : done ? (done.passed ? (exam ? 'Bhayo! We made it across.' : 'Bhayo! Level done.') : 'We’ll cross it next time. Look at what slipped, then try again.')
          : cur === n ? (exam ? 'Send them when you’re ready.' : 'Finish the level from here.') : cur === 0 && !Object.keys(answers).length ? line : null}
        mood={done ? (done.passed ? 'cheer' : 'think') : said && questions[cur]?.id === said.id ? (said.right ? 'cheer' : 'think') : 'idle'} />

      {error && <p className="lp-err qz-err" role="alert">{error}</p>}
      {unsaved && !done && <p className="qz-unsaved" role="status">Your answers aren’t being kept right now. Check your connection, and stay on this page until you send them.</p>}

      {cur < n && questions[cur] && (
        <QuestionCard key={questions[cur].id} n={cur + 1} q={questions[cur].question} dir={dir} exam={exam} headRef={head}
          answer={answers[questions[cur].id]} result={results[questions[cur].id]} locked={Boolean(done) || (!exam && Boolean(results[questions[cur].id]))}
          busy={busy} onAnswer={(a) => setAnswer(questions[cur]!.id, a)} onCheck={() => void checkOne(questions[cur]!.id)}
          onBack={cur > 0 ? () => go(cur - 1) : undefined} onNext={() => go(cur + 1)} isLast={cur === n - 1} />
      )}

      {cur === n && !done && (
        <section className="qz-card qz-sum" style={{ '--dir': dir } as CSSProperties} ref={head} tabIndex={-1} aria-label={exam ? 'Check and send' : 'Finish the level'}>
          {exam ? (
            <>
              <h2 className="qz-sum-h">{unanswered ? `${unanswered} ${unanswered === 1 ? 'question has' : 'questions have'} no answer yet` : 'Every question has an answer'}</h2>
              <p className="qz-sum-p">{unanswered ? 'Questions with no answer count as wrong. Tap a plank on the bridge to go back to any question.' : 'Tap a plank on the bridge to look at any answer again, or send them now.'}</p>
            </>
          ) : (
            <>
              <h2 className="qz-sum-h">{(() => {
                const marked = questions.filter((q) => results[q.id] && results[q.id]!.correct !== null);
                const right = marked.filter((q) => results[q.id]!.correct).length;
                return marked.length ? `You got ${right} of ${marked.length} right` : 'Ready to finish';
              })()}</h2>
              <p className="qz-sum-p">{unanswered ? `${unanswered} ${unanswered === 1 ? 'question is' : 'questions are'} still open. You can finish now or go back to ${unanswered === 1 ? 'it' : 'them'}.` : passMark ? `You need ${passMark}% to pass and open the next level.` : 'Finish the level to open the next one.'}</p>
            </>
          )}
          <div className="qz-acts">
            <button type="button" className="btn btn-glow" aria-disabled={busy || undefined} onClick={() => { if (!busy) void send(); }}>{busy ? 'Sending…' : exam ? 'Send my answers' : 'Finish level'}</button>
            <button type="button" className="btn btn-line" onClick={() => go(n - 1)}><Icon name="chevron" size={18} className="flip" />Back</button>
          </div>
        </section>
      )}

      {cur === n && done && (
        <Result done={done} exam={exam} passMark={passMark} headRef={head} onReview={() => go(0)} onRetry={retry}>{after(done)}</Result>
      )}
    </div>
  );
}

type CardProps = {
  n: number; q: FullQuestion; dir: number; exam: boolean; headRef: React.RefObject<HTMLDivElement | null>;
  answer: Answer | undefined; result: Checked | undefined; locked: boolean; busy: boolean; isLast: boolean;
  onAnswer: (a: Answer) => void; onCheck: () => void; onBack?: () => void; onNext: () => void;
};

function QuestionCard({ n, q, dir, exam, headRef, answer, result, locked, busy, isLast, onAnswer, onCheck, onBack, onNext }: CardProps) {
  const uid = useId();
  const [hadResult] = useState(Boolean(result)); // reviewing an answer later: no replayed shake or sparks
  const fresh = Boolean(result) && !hadResult;
  const options = q.kind === 'truefalse' ? ['True', 'False'] : q.options ?? [];
  const isPicked = (i: number) => (q.kind === 'truefalse' ? answer === (i === 0) : Array.isArray(answer) ? answer.includes(i) : answer === i);
  const pick = (i: number) => {
    if (locked) return;
    if (q.kind === 'truefalse') onAnswer(i === 0);
    else if (q.kind === 'multi') { const cur = Array.isArray(answer) ? answer : []; onAnswer(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((x, y) => x - y)); }
    else onAnswer(i);
  };
  const has = answered(answer);
  const verdict = result ? (result.correct === null ? (result.answer ? 'seen' : 'unmarked') : result.correct ? 'right' : 'wrong') : '';
  const said = verdict ? { right: 'That’s right.', wrong: 'Not quite.', seen: 'Model answer', unmarked: 'Not marked' }[verdict] : '';
  // practice: check first, then next. exam: just next (marked at the end)
  const primary = !exam && !result && q.kind !== 'written' && has ? { label: busy ? 'Checking…' : 'Check', run: onCheck }
    : !exam && !result && q.kind === 'written' && has ? { label: busy ? 'Checking…' : 'Show the model answer', run: onCheck }
    : { label: isLast ? (exam ? 'Review and send' : 'See how you did') : has || result ? 'Next question' : 'Skip for now', run: onNext };

  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    const typing = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'text');
    // Enter never skips: an unanswered question moves on only with a click on "Skip for now"
    if (e.key === 'Enter' && !e.shiftKey && t.tagName !== 'TEXTAREA' && t.tagName !== 'BUTTON' && !busy) { e.preventDefault(); if (has || result) primary.run(); return; }
    if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toUpperCase();
    const k = /^[1-8]$/.test(e.key) ? Number(e.key) - 1 : q.kind === 'truefalse' ? 'TF'.indexOf(key) : key.length === 1 ? LETTERS.indexOf(key) : -1;
    if (k >= 0 && k < options.length) { e.preventDefault(); pick(k); }
  };

  return (
    <section className={`qz-card${verdict ? ` is-${verdict}` : ''}${fresh ? ' is-fresh' : ''}`} style={{ '--dir': dir } as CSSProperties} onKeyDown={onKey} aria-labelledby={`${uid}-h`}>
      <div className="qz-q" ref={headRef} tabIndex={-1}>
        <p className="qz-k" id={`${uid}-h`}>Question {n}{q.marks > 1 ? <span> · {q.marks} marks</span> : null}</p>
        <div className="qz-prompt"><RichText text={q.prompt} /></div>
        {q.kind === 'multi' && <p className="qz-hint">Choose all that are right.</p>}
      </div>

      {options.length > 0 && (
        <div className={`qz-opts${q.kind === 'truefalse' ? ' is-pair' : ''}`} role={q.kind === 'multi' ? 'group' : 'radiogroup'} aria-labelledby={`${uid}-h`}>
          {options.map((o, i) => {
            const right = result?.correctOptions?.includes(i) || (q.kind === 'truefalse' && result?.answer === o);
            const wrongPick = Boolean(result && result.correct === false && isPicked(i) && !right);
            return (
              <label key={i} className={`qz-opt${isPicked(i) ? ' is-picked' : ''}${result && right ? ' is-answer' : ''}${wrongPick ? ' is-miss' : ''}`}>
                <input type={q.kind === 'multi' ? 'checkbox' : 'radio'} name={`${uid}-o`} checked={isPicked(i)} disabled={locked} onChange={() => pick(i)} />
                <span className="qz-letter" aria-hidden="true">{result && right ? <Icon name="check" size={16} /> : wrongPick ? <Icon name="cross" size={16} /> : q.kind === 'truefalse' ? (i === 0 ? 'T' : 'F') : LETTERS[i]}</span>
                <span className="qz-opt-t"><RichText text={o} /></span>
              </label>
            );
          })}
        </div>
      )}
      {q.kind === 'short' && (
        <input className="qz-input" aria-labelledby={`${uid}-h`} value={typeof answer === 'string' ? answer : ''} disabled={locked}
          onChange={(e) => onAnswer(e.target.value)} placeholder="Type your answer" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done" />
      )}
      {q.kind === 'written' && (
        <textarea className="qz-input" rows={5} aria-labelledby={`${uid}-h`} value={typeof answer === 'string' ? answer : ''} disabled={locked}
          onChange={(e) => onAnswer(e.target.value)} placeholder={exam ? 'Write your answer. This one isn’t marked; you’ll see a model answer after you pass.' : 'Write your answer, then compare it with the model answer.'} />
      )}

      {result && (
        <div className={`qz-r is-${verdict}`}>
          {verdict === 'right' && fresh && (
            <span className="qz-stamp" aria-hidden="true">
              {SPARKS.map(([a, r], i) => <i key={i} style={{ '--a': `${a}deg`, '--r': `${r}px` } as CSSProperties} />)}
              Bhayo!
            </span>
          )}
          <p className="qz-r-h">{said}</p>
          {verdict === 'unmarked' && <div className="qz-r-x">Written answers aren’t marked. You’ll see a model answer once you pass.</div>}
          {verdict === 'wrong' && result.answer && <div className="qz-r-a">Right answer: <RichText text={result.answer} /></div>}
          {verdict === 'seen' && result.answer && <div className="qz-r-a"><RichText text={result.answer} /></div>}
          {result.explanation && <div className="qz-r-x"><RichText text={result.explanation} /></div>}
        </div>
      )}

      <p className="sr-only" role="status">{fresh ? `${said}${verdict === 'wrong' && result?.answer ? ` Right answer: ${result.answer}` : ''}` : ''}</p>

      <div className="qz-acts">
        {/* never disabled while checking: a disabled button drops keyboard focus, and Enter would stop working */}
        <button type="button" className={`btn ${primary.run === onNext ? (has || result ? 'btn-night' : 'btn-line') : 'btn-glow'}`} aria-disabled={busy || undefined} onClick={() => { if (!busy) primary.run(); }}>
          {primary.label}{primary.run === onNext && <Icon name="arrow" size={18} className="arrow" />}
        </button>
        {onBack && <button type="button" className="qz-back" onClick={onBack}><Icon name="chevron" size={18} className="flip" />Back</button>}
      </div>
      {options.length > 1 && <p className="qz-keys" aria-hidden="true">Tip: press {q.kind === 'truefalse' ? 'T or F' : `A to ${LETTERS[options.length - 1]}`} to choose, and Enter to go on.</p>}
    </section>
  );
}

function Result({ done, exam, passMark, headRef, onReview, onRetry, children }: {
  done: Completed; exam: boolean; passMark: number; headRef: React.RefObject<HTMLDivElement | null>; onReview: () => void; onRetry: () => void; children: ReactNode;
}) {
  return (
    <section className={`qz-card qz-res${done.passed ? ' is-pass' : ' is-fail'}`} ref={headRef} tabIndex={-1} aria-live="polite">
      {done.passed && <span className="qz-res-peak" aria-hidden="true"><svg viewBox="0 0 120 60"><path d="M4 56 38 18l12 13L70 6l46 50z" /><path className="tip" d="M70 6 58 22h24z" /></svg></span>}
      <p className="qz-res-k">{!done.passed ? 'Not passed yet' : exam ? 'Click bhayo? Bhayo!' : passMark ? 'Level passed' : 'Level finished'}</p>
      {done.possible > 0 && <p className="qz-res-n"><CountUp to={done.percent} suffix="%" duration={900} /></p>}
      <p className="qz-res-p">
        {done.possible > 0 && `${done.earned} of ${done.possible} marks. `}
        {done.passed ? (exam ? 'You passed, and the next camp is open. Tap a plank on the bridge to see every answer explained.' : 'The next level is open.')
          : `You need ${passMark}% to pass. The planks on the bridge show which answers were wrong. ${exam ? 'Go back over this camp’s levels, then try again.' : 'Look at them, then try again.'}`}
      </p>
      {done.xpAwarded > 0 && <p className="qz-xp"><Icon name="xp" size={20} />+{done.xpAwarded} XP</p>}
      {done.passed && (
        <span className="qz-stars" aria-label={`${done.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => <span key={i} className={i < done.stars ? 'on' : ''} style={{ '--i': i } as CSSProperties}><Icon name="star" size={30} /></span>)}
        </span>
      )}
      <div className="qz-acts">
        {!done.passed && <button type="button" className="btn btn-night" onClick={onRetry}><Icon name="retry" size={18} />Try again</button>}
        {children}
        <button type="button" className="btn btn-line" onClick={onReview}>Look at my answers</button>
        {done.passed && !exam && <button type="button" className="qz-back" onClick={onRetry}><Icon name="retry" size={16} />Try the questions again</button>}
      </div>
    </section>
  );
}

const LABEL = { right: 'right', wrong: 'wrong', seen: 'model answer shown', unmarked: 'not marked', answered: 'answered', empty: 'no answer yet' } as const;

/**
 * The questions as a suspension bridge across a gorge, like the footbridges of the hills: a plank for each question,
 * the far side is the end. The guide walks to the plank you're on and reacts to each answer; planks show how it went.
 */
function Bridge({ guide, n, cur, exam, done, states, onGo, say, mood }: {
  guide: GuideId; n: number; cur: number; exam: boolean; done: Completed | null; states: (keyof typeof LABEL)[];
  onGo: (i: number) => void; say: string | null; mood: Mood;
}) {
  const span = n + 1.6; // planks, then the far side (wider)
  const sag = (i: number) => Math.sin(Math.PI * ((i + 0.5) / n)) * 16; // the deck hangs lowest in the middle
  const x = cur < n ? (cur + 0.5) / span : (n + 0.8) / span;
  const wrap = useRef<HTMLDivElement>(null), words = useRef<HTMLSpanElement>(null);
  useVoice(words, helperOf(guide).voice);
  // a long bridge scrolls sideways on narrow screens: keep the guide's plank in view
  useLayoutEffect(() => {
    const w = wrap.current;
    if (w && w.scrollWidth > w.clientWidth) w.scrollTo({ left: x * w.scrollWidth - w.clientWidth / 2, behavior: 'instant' });
  }, [x]);
  return (
    <div className="br-wrap" ref={wrap}>
    <div className={`br${exam ? ' is-exam' : ''}`} style={{ '--span': span } as CSSProperties}>
      {/* 1 unit = 1px down: the deck cable hangs from y 34 (the cliff top) by up to 16px, the handrail 26px above it */}
      <svg className="br-ropes" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {[34, 8].map((y0, r) => (
          <polyline key={r} className="br-rope" fill="none"
            points={Array.from({ length: 21 }, (_, k) => `${(k / 20) * (n / span) * 100},${y0 + Math.sin(Math.PI * (k / 20)) * (r ? 14 : 16)}`).join(' ')} />
        ))}
        {Array.from({ length: n + 1 }, (_, i) => {
          const t = i / n, px = (i / span) * 100;
          return <path key={i} d={`M${px} ${8 + Math.sin(Math.PI * t) * 14}V${34 + Math.sin(Math.PI * t) * 16}`} className="br-hanger" />;
        })}
      </svg>
      <span className="br-cliff is-near" aria-hidden="true" />
      <ol className="br-deck" aria-label="Questions">
        {states.map((st, i) => (
          <li key={i} style={{ '--y': `${sag(i)}px` } as CSSProperties}>
            <button type="button" className={`br-plank is-${st}${i === cur ? ' is-now' : ''}`} onClick={() => onGo(i)}
              aria-label={`Question ${i + 1}: ${LABEL[st]}`} aria-current={i === cur ? 'step' : undefined} />
          </li>
        ))}
        <li className={`br-end${cur === n ? ' is-now' : ''}${done?.passed ? ' is-won' : ''}`}>
          <button type="button" className="br-far" onClick={() => onGo(n)} aria-label={exam ? 'Check and send' : 'Finish'} />
          {/* the flag on the far side goes up when you get there, and flies when you pass */}
          <svg className="br-flagpole" viewBox="0 0 40 50" aria-hidden="true"><path d="M8 48V6" className="br-pole" /><path d="M9 7l22 7-22 7z" className="br-flag" /></svg>
        </li>
      </ol>
      <span className="br-me" style={{ '--x': x, '--y': `${cur < n ? sag(cur) : 0}px` } as CSSProperties} aria-hidden="true">
        {say && <span ref={words} className={`br-say${x > 0.62 ? ' is-r' : x < 0.3 ? ' is-l' : ''}`} key={say}>{say}</span>}
        <GuideFigure id={guide} mood={mood} key={`${cur}-${mood}`} />
      </span>
    </div>
    </div>
  );
}
