import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import type { Answer, Checked, Completed, LevelDoc } from '../../features/learning/content';
import { FORK, greeting, partLine } from '../../features/learning/guideTalk';
import { placeFor, readingMinutes, splitLevel, type Part } from '../../features/learning/levelParts';
import Icon from '../app/Icon';
import { GuideLine, LevelScene, ReadTrail, TrailFork } from './Trail';
import LevelContent, { Contents } from './LevelContent';
import QuizRunner from './QuizRunner';
import WatchPanel from './WatchPanel';
import Arrive from './Arrive';
import Celebrate from './Celebrate';
import RichText from './RichText';
import World from './World';

type Props = {
  /** the level's title and the line under it, shown on its banner */
  head: { code: string; title: string; sub: ReactNode };
  /** the student's guide and first name: the guide walks the level with them */
  guide: GuideId;
  name: string;
  doc: LevelDoc;
  final: boolean;
  passMark: number;
  media: (id: string) => string;
  check: (questionId: string, a: Answer) => Promise<Checked>;
  finish: (answers: Record<string, Answer>) => Promise<Completed>;
  /** What to offer once the level is finished (next level, back to the camp…). */
  after: (done: Completed) => ReactNode;
  /** In the student app (not the editor's preview): the arrival the first time, and the celebration on passing. */
  live?: { id: string; camp: string; next: { code: string; title: string } | null };
};

const NAMES: Record<Part, string> = { watch: 'Watch', read: 'Read', quiz: 'Quiz' };

/**
 * Inside a level: watch the videos, read the lesson (with its pictures), then the quiz. Students choose whether to start
 * by watching or reading, and can switch between the parts any time; each part keeps its place.
 */
export default function LevelPlayer({ head, guide, name, doc, final, passMark, media, check, finish, after, live }: Props) {
  const { videos, read, questions, parts } = splitLevel(doc);
  const both = parts.includes('watch') && parts.includes('read');
  // a final level opens on its quiz; a level with videos and reading asks where to start; otherwise its first part
  const [part, setPart] = useState<Part | null>(() => (final && parts.includes('quiz') ? 'quiz' : both ? null : parts[0] ?? null));
  const choosing = part === null && both;
  const [seen, setSeen] = useState<Set<Part>>(new Set());
  const [done, setDone] = useState<Completed | null>(null);
  const [party, setParty] = useState(false);
  const [playing, setPlaying] = useState(false);
  const scrollAt = useRef<Partial<Record<Part, number>>>({});
  const anchor = useRef<HTMLDivElement>(null); // not sticky, so it measures where the switcher sits in the page
  const readEnd = useRef<HTMLDivElement>(null);
  const readBody = useRef<HTMLElement>(null);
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
    if (r.passed && live) setParty(true);
    return r;
  }

  const facts = { code: head.code, final, videos: videos.length, minutes: read.length ? readingMinutes(read) : 0, questions: questions.length, passMark, examples: read.filter((b) => b.type === 'example').length };
  const place = placeFor(head.code, final);
  const world = (
    <>
      <World place={place} dim={playing && shown === 'watch'} />
      {live && <Arrive id={`level:${live.id}`} place={place} guide={guide} kicker={final ? `Final level · Camp ${live.camp}` : `Level ${head.code}`} title={head.title}
        line={final ? `Pass ${passMark}% to open the next camp.` : [videos.length && `${videos.length} ${videos.length === 1 ? 'video' : 'videos'}`, read.length && `${readingMinutes(read)} min read`, questions.length && `${questions.length} ${questions.length === 1 ? 'question' : 'questions'}`].filter(Boolean).join(' · ')} />}
    </>
  );
  const scene = <LevelScene guide={guide} title={head.title} code={head.code} sub={head.sub} greeting={greeting(name || null, facts)} facts={facts} high={final} />;
  if (parts.length === 0) return <>{world}{scene}<p className="lp-wait">Nothing in this level yet.</p></>;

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
    <div className={`lx${playing && shown === 'watch' ? ' is-dim' : ''}`}>
      {world}
      {scene}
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
      {choosing && <Chooser guide={guide} videos={videos} read={read} quiz={questions.length} minutes={readingMinutes(read)} onPick={(p) => open(p, true)}
        teaser={!final ? questions[0]?.question.prompt : undefined} />}

      {!choosing && parts.map((p) => (
        <section key={p} id={`lx-panel-${p}`} className={`lx-panel is-${p}`} role={parts.length > 1 ? 'tabpanel' : undefined} aria-labelledby={parts.length > 1 ? `lx-tab-${p}` : undefined} hidden={p !== shown}>
          {p !== 'quiz' && <GuideLine id={guide}>{partLine(p, facts)}</GuideLine>}
          {p === 'watch' && <WatchPanel videos={videos} media={media} active={shown === 'watch'} onAllWatched={() => mark('watch')} next={nextButton('watch')} onPlaying={setPlaying} />}
          {p === 'read' && (
            <div className="lv-grid">
              <Contents blocks={read} />
              <article className="lv-body" ref={readBody}>
                <ReadTrail guide={guide} body={readBody} active={shown === 'read'} />
                <LevelContent blocks={read} media={media} guide={guide} />
                <div className="lx-next lx-next-read" ref={readEnd}>{nextButton('read')}</div>
              </article>
            </div>
          )}
          {p === 'quiz' && <QuizRunner guide={guide} line={partLine('quiz', facts)} questions={questions} mode={final ? 'exam' : 'practice'} passMark={passMark} check={check} finish={finishNow} after={after} />}
        </section>
      ))}
      {party && done && live && <Celebrate guide={guide} done={done} final={final} camp={live.camp} next={live.next} actions={after(done)} onClose={() => {
        setParty(false);
        // a level without questions swapped its Finish button for the next steps: focus those, not the page
        requestAnimationFrame(() => { if (document.activeElement === document.body) document.querySelector<HTMLElement>('.lx-panel:not([hidden]) .lx-next .btn, .qz-res h2, .qz-res [tabindex]')?.focus(); });
      }} />}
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

/** Where to start: a fork in the trail, a signpost for each way in, previews of what's down each path. */
function Chooser({ guide, videos, read, quiz, minutes, onPick, teaser }: {
  guide: GuideId; videos: ReturnType<typeof splitLevel>['videos']; read: ReturnType<typeof splitLevel>['read']; quiz: number; minutes: number; onPick: (p: Part) => void;
  /** the level's first question, to wonder about before starting (never its answers) */
  teaser?: string;
}) {
  const heads = read.filter((b) => b.type === 'heading').map((b) => ('text' in b ? b.text : ''));
  const pictures = read.filter((b) => b.type === 'image').length;
  return (
    <TrailFork guide={guide} line={FORK} onPick={onPick}
      signs={[
        { part: 'watch', title: 'Watch first', detail: `${videos.length} ${videos.length === 1 ? 'video' : 'videos'}`,
          preview: <>{videos.slice(0, 3).map((v, i) => <span key={v.id} className="tf-row"><Icon name="play" size={13} />{v.caption || `Video ${i + 1}`}</span>)}{videos.length > 3 && <span className="tf-more">+{videos.length - 3} more</span>}</> },
        { part: 'read', title: 'Read first', detail: `${minutes} min read${pictures ? ` · ${pictures} ${pictures === 1 ? 'picture' : 'pictures'}` : ''}`,
          // the first heading is usually the level's own title, so the sections start after it (when there are any)
          preview: <>{(heads.length > 1 ? heads.slice(1, 4) : [heads[0] ?? 'The lesson']).map((h, i) => <span key={i} className="tf-row">{h}</span>)}{heads.length > 4 && <span className="tf-more">+{heads.length - 4} more</span>}</> },
      ]}
      skip={<>
        {teaser && (
          <aside className="tq" aria-label="A question to think about">
            <p className="tq-k"><Icon name="quiz" size={18} />Can you answer this yet?</p>
            <div className="tq-q"><RichText text={teaser} /></div>
            <p className="tq-foot">Keep it in mind. It’s the first plank on the bridge at the end.</p>
          </aside>
        )}
        {quiz > 0 && <button type="button" className="lv-linkbtn tf-skip" onClick={() => onPick('quiz')}>Know it already? Go straight to the bridge (the quiz)<Icon name="arrow" size={16} /></button>}
      </>} />
  );
}
