import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { Answer, Checked, Completed, LevelDoc } from '../../features/learning/content';
import { readingMinutes, splitLevel, type Part } from '../../features/learning/levelParts';
import Icon from '../app/Icon';
import LevelContent, { Contents } from './LevelContent';
import QuizRunner from './QuizRunner';
import WatchPanel from './WatchPanel';

type Props = {
  doc: LevelDoc;
  final: boolean;
  passMark: number;
  media: (id: string) => string;
  check: (questionId: string, a: Answer) => Promise<Checked>;
  finish: (answers: Record<string, Answer>) => Promise<Completed>;
  /** What to offer once the level is finished (next level, back to the camp…). */
  after: (done: Completed) => ReactNode;
};

const NAMES: Record<Part, string> = { watch: 'Watch', read: 'Read', quiz: 'Quiz' };

/**
 * Inside a level: watch the videos, read the lesson (with its pictures), then the quiz. Students choose whether to start
 * by watching or reading, and can switch between the parts any time; each part keeps its place.
 */
export default function LevelPlayer({ doc, final, passMark, media, check, finish, after }: Props) {
  const { videos, read, questions, parts } = splitLevel(doc);
  const both = parts.includes('watch') && parts.includes('read');
  // a final level opens on its quiz; a level with videos and reading asks where to start; otherwise its first part
  const [part, setPart] = useState<Part | null>(() => (final && parts.includes('quiz') ? 'quiz' : both ? null : parts[0] ?? null));
  const choosing = part === null && both;
  const [seen, setSeen] = useState<Set<Part>>(new Set());
  const [done, setDone] = useState<Completed | null>(null);
  const scrollAt = useRef<Partial<Record<Part, number>>>({});
  const anchor = useRef<HTMLDivElement>(null); // not sticky, so it measures where the switcher sits in the page
  const readEnd = useRef<HTMLDivElement>(null);
  const shown = part && parts.includes(part) ? part : parts[0] ?? null; // the editor can remove a part while previewing

  const mark = (p: Part) => setSeen((s) => (s.has(p) ? s : new Set(s).add(p)));
  const open = (p: Part, focusTab = false) => {
    if (part !== null && shown) scrollAt.current[shown] = window.scrollY; // the chooser's scroll belongs to no part
    setPart(p);
    if (focusTab) requestAnimationFrame(() => document.getElementById(`lx-tab-${p}`)?.focus({ preventScroll: true }));
  };
  // each part comes back where you left it; the first visit starts at the switcher
  useLayoutEffect(() => {
    if (!shown || part === null || !anchor.current) return;
    const top = anchor.current.getBoundingClientRect().top + window.scrollY - 70;
    const back = scrollAt.current[shown];
    if (back !== undefined) window.scrollTo({ top: back, behavior: 'instant' });
    else if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the open part changes

  // reading to the end counts as having read it
  useEffect(() => {
    const el = readEnd.current;
    if (!el || shown !== 'read') return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) mark('read'); });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  async function finishNow(answers: Record<string, Answer>) {
    const r = await finish(answers);
    setDone(r);
    if (r.passed) mark('quiz');
    return r;
  }

  if (parts.length === 0) return <p className="lp-wait">Nothing in this level yet.</p>;

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shown || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = parts.indexOf(shown);
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? parts.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + parts.length) % parts.length;
    open(parts[to]!);
    requestAnimationFrame(() => document.getElementById(`lx-tab-${parts[to]}`)?.focus());
  };
  const after1 = (p: Part) => parts[parts.indexOf(p) + 1];
  const nextButton = (from: Part) => {
    const to = after1(from);
    if (to) {
      return (
        <button type="button" className="btn btn-glow" onClick={() => { mark(from); open(to); }}>
          <Icon name={to} size={18} />{to === 'quiz' ? `Start the quiz · ${questions.length} ${questions.length === 1 ? 'question' : 'questions'}` : to === 'read' ? 'Now read the lesson' : 'Watch the video'}
        </button>
      );
    }
    // nothing after this part and no quiz: finishing the level happens here
    if (parts.includes('quiz')) return null;
    return done ? after(done) : <FinishHere onFinish={() => finishNow({})} />;
  };
  const note = { watch: `${videos.length} ${videos.length === 1 ? 'video' : 'videos'}`, read: `${readingMinutes(read)} min read`, quiz: `${questions.length} ${questions.length === 1 ? 'question' : 'questions'}` };

  return (
    <div className="lx">
      <div ref={anchor} />
      {shown && !choosing && parts.length > 1 && (
        <div className="lx-trail">
          <div className="lx-tabs" role="tablist" aria-label="Parts of this level" onKeyDown={onTabKey} style={{ '--n': parts.length, '--i': parts.indexOf(shown) } as CSSProperties}>
            <span className="lx-mark" aria-hidden="true" />
            {parts.map((p) => (
              <button key={p} id={`lx-tab-${p}`} type="button" role="tab" aria-selected={p === shown} aria-controls={`lx-panel-${p}`} tabIndex={p === shown ? 0 : -1}
                className={`lx-tab${p === shown ? ' is-on' : ''}`} onClick={() => open(p)}>
                <span className="lx-tab-i"><Icon name={p} size={20} />{seen.has(p) && <span className="lx-tick"><Icon name="check" size={11} /><span className="sr-only">, done</span></span>}</span>
                <span className="lx-tab-t">{NAMES[p]}<small>{note[p]}</small></span>
              </button>
            ))}
          </div>
        </div>
      )}
      {choosing && <Chooser videos={videos} read={read} quiz={questions.length} minutes={readingMinutes(read)} onPick={(p) => open(p, true)} />}

      {!choosing && parts.map((p) => (
        <section key={p} id={`lx-panel-${p}`} className={`lx-panel is-${p}`} role={parts.length > 1 ? 'tabpanel' : undefined} aria-labelledby={parts.length > 1 ? `lx-tab-${p}` : undefined} hidden={p !== shown}>
          {p === 'watch' && <WatchPanel videos={videos} media={media} active={shown === 'watch'} onAllWatched={() => mark('watch')} next={nextButton('watch')} />}
          {p === 'read' && (
            <div className="lv-grid">
              <Contents blocks={read} />
              <article className="lv-body">
                <LevelContent blocks={read} media={media} />
                <div className="lx-next lx-next-read" ref={readEnd}>{nextButton('read')}</div>
              </article>
            </div>
          )}
          {p === 'quiz' && <QuizRunner questions={questions} mode={final ? 'exam' : 'practice'} passMark={passMark} check={check} finish={finishNow} after={after} />}
        </section>
      ))}
    </div>
  );
}

/** For a level without questions: finishing it is one button at the end. */
function FinishHere({ onFinish }: { onFinish: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button type="button" className="btn btn-glow" disabled={busy} onClick={() => {
        setBusy(true);
        onFinish()
          .then(() => requestAnimationFrame(() => document.querySelector<HTMLElement>('.lx-panel:not([hidden]) .lx-next .btn')?.focus()))
          .catch((e: unknown) => setError(e instanceof Error && e.message ? e.message : 'That didn’t save. Please try again.')).finally(() => setBusy(false));
      }}><Icon name="check" size={18} />{busy ? 'Saving…' : 'Finish level'}</button>
      {error && <p className="lp-err" role="alert">{error}</p>}
    </>
  );
}

/** Where to start: real previews of the level's first video and its sections, not just two labels. */
function Chooser({ videos, read, quiz, minutes, onPick }: {
  videos: ReturnType<typeof splitLevel>['videos']; read: ReturnType<typeof splitLevel>['read']; quiz: number; minutes: number; onPick: (p: Part) => void;
}) {
  const v = videos[0];
  const heads = read.filter((b) => b.type === 'heading').map((b) => ('text' in b ? b.text : '')).slice(0, 4);
  const pictures = read.filter((b) => b.type === 'image').length;
  const more = read.filter((b) => b.type === 'heading').length - heads.length;
  return (
    <section className="lx-choose" aria-labelledby="lx-choose-h">
      <h2 id="lx-choose-h" className="lx-choose-h">How do you want to start?</h2>
      <p className="lx-choose-p">Both teach the same lesson. You can switch between them any time{quiz ? ', then try the quiz' : ''}.</p>
      <div className="lx-cards">
        <button type="button" className="lx-card is-watch" onClick={() => onPick('watch')}>
          {/* nothing is downloaded until the student picks: phones on mobile data, and no request to YouTube before they choose it */}
          <span className="lx-thumb" aria-hidden="true">
            {videos.length > 1 && <span className="lx-thumb-n">{videos.length} videos</span>}
            {v?.caption && <span className="lx-thumb-t">{v.caption}</span>}
            <span className="lx-play"><Icon name="play" size={26} /></span>
          </span>
          <span className="lx-card-t"><b>Watch first</b><span>{videos.length} {videos.length === 1 ? 'video' : 'videos'}{v?.caption ? ` · ${v.caption}` : ''}</span></span>
        </button>
        <button type="button" className="lx-card is-read" onClick={() => onPick('read')}>
          <span className="lx-page" aria-hidden="true">
            {heads.length ? heads.map((h, i) => <span key={i} className="lx-page-h">{h}</span>) : <span className="lx-page-h">The lesson</span>}
            {more > 0 && <span className="lx-page-more">+{more} more</span>}
            <span className="lx-page-lines"><i /><i /><i /></span>
          </span>
          <span className="lx-card-t"><b>Read first</b><span>{minutes} min read{pictures ? ` · ${pictures} ${pictures === 1 ? 'picture' : 'pictures'}` : ''}</span></span>
        </button>
      </div>
      {quiz > 0 && <button type="button" className="lv-linkbtn lx-skip" onClick={() => onPick('quiz')}>Know it already? Go straight to the quiz<Icon name="arrow" size={16} /></button>}
    </section>
  );
}
