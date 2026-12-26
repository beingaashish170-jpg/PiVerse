import { useId } from 'react';
import type { Answer, Block, Checked, FullQuestion, LevelDoc } from '../../features/learning/content';
import MathText from './MathText';
import RichText from './RichText';

export type QuizMode = 'practice' | 'exam';
type Props = {
  doc: LevelDoc;
  /** Turns an uploaded file's id into a link the browser can load. */
  media: (id: string) => string;
  /** practice: each question is checked on its own. exam (a final level): answers are sent together at the end. */
  mode: QuizMode;
  answers: Record<string, Answer>;
  onAnswer: (questionId: string, a: Answer) => void;
  results: Record<string, Checked>;
  onCheck?: (questionId: string) => void;
  checking?: string | null;
};

const TONE = { tip: 'Tip', remember: 'Remember', warning: 'Careful' } as const;

/** A YouTube link's video id, for the privacy-friendly embed. */
function youtubeId(url: string) {
  const m = /(?:youtu\.be\/|v=|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{6,15})/.exec(url);
  return m?.[1] ?? null;
}

/** The level's contents list, from its headings: any number, at three depths. */
export function Contents({ doc }: { doc: LevelDoc }) {
  const heads = doc.blocks.filter((b): b is Extract<Block, { type: 'heading' }> => b.type === 'heading');
  if (heads.length < 2) return null;
  return (
    <nav className="lv-toc" aria-label="On this level">
      <details open>
        <summary>On this level</summary>
        <ol>
          {heads.map((h) => <li key={h.id} className={`d${h.level}`}><a href={`#h-${h.id}`}>{h.text}</a></li>)}
        </ol>
      </details>
    </nav>
  );
}

/** Everything a teacher put in a level, in order, sized to the screen whatever its length. */
export default function LevelContent(p: Props) {
  let q = 0;
  const total = p.doc.blocks.filter((b) => b.type === 'question').length;
  return (
    <div className="lv-flow">
      {p.doc.blocks.map((b) => {
        switch (b.type) {
          case 'heading': {
            const H = (`h${b.level + 1}`) as 'h2' | 'h3' | 'h4';
            return <H key={b.id} id={`h-${b.id}`} className={`lv-h lv-h${b.level}`}>{b.text}</H>;
          }
          case 'text':
            return <div key={b.id} className="lv-text"><RichText text={b.text} /></div>;
          case 'note':
            return (
              <aside key={b.id} className={`lv-note is-${b.tone}`}>
                <b className="lv-note-k">{TONE[b.tone]}</b>
                <div><RichText text={b.text} /></div>
              </aside>
            );
          case 'example':
            return (
              <section key={b.id} className="lv-example" aria-label={b.title || 'Worked example'}>
                <p className="lv-example-k">Worked example{b.title && <span>: {b.title}</span>}</p>
                <RichText text={b.text} />
              </section>
            );
          case 'formula':
            return (
              <figure key={b.id} className="lv-formula">
                <MathText src={b.text} display />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          case 'image': {
            const src = b.mediaId ? p.media(b.mediaId) : b.url;
            return (
              <figure key={b.id} className="lv-figure">
                {src ? <img src={src} alt={b.alt} loading="lazy" decoding="async" /> : <div className="lv-missing">Picture not uploaded yet</div>}
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          }
          case 'video': {
            const yt = b.url ? youtubeId(b.url) : null;
            return (
              <figure key={b.id} className="lv-figure lv-video">
                {b.mediaId ? <video src={p.media(b.mediaId)} controls preload="metadata" playsInline />
                  : yt ? <iframe src={`https://www.youtube-nocookie.com/embed/${yt}`} title={b.caption || 'Lesson video'} allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy" />
                  : <div className="lv-missing">Video not uploaded yet</div>}
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          }
          case 'file':
            return b.mediaId
              ? <a key={b.id} className="lv-file" href={p.media(b.mediaId)} download><span className="lv-file-k">PDF</span>{b.label || 'Download the notes'}</a>
              : <div key={b.id} className="lv-missing">File not uploaded yet</div>;
          case 'question':
            q++;
            return <QuestionCard key={b.id} id={b.id} n={q} total={total} q={b.question} {...p} />;
        }
      })}
    </div>
  );
}

function QuestionCard({ id, n, total, q, mode, answers, onAnswer, results, onCheck, checking }: Props & { id: string; n: number; total: number; q: FullQuestion }) {
  const uid = useId();
  const a = answers[id];
  const r = results[id];
  const locked = Boolean(r) && (mode === 'exam' || r?.correct === true);
  const options = q.kind === 'truefalse' ? ['True', 'False'] : q.options ?? [];
  const isPicked = (i: number) => (q.kind === 'truefalse' ? a === (i === 0) : Array.isArray(a) ? a.includes(i) : a === i);
  const pick = (i: number) => {
    if (q.kind === 'truefalse') onAnswer(id, i === 0);
    else if (q.kind === 'multi') { const cur = Array.isArray(a) ? a : []; onAnswer(id, cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]); }
    else onAnswer(id, i);
  };
  const answered = a !== undefined && a !== '' && !(Array.isArray(a) && a.length === 0);
  const state = r ? (r.correct === null ? 'is-seen' : r.correct ? 'is-right' : 'is-wrong') : '';
  return (
    <fieldset className={`lv-q ${state}`} aria-describedby={r ? `${uid}-r` : undefined}>
      <legend className="lv-q-k">Question {n}{total > 1 ? ` of ${total}` : ''}{q.marks > 1 ? ` · ${q.marks} marks` : ''}</legend>
      <div className="lv-q-prompt"><RichText text={q.prompt} /></div>
      {q.kind === 'multi' && <p className="lv-q-hint">Choose all that are right.</p>}
      {options.length > 0 && (
        <div className="lv-opts">
          {options.map((o, i) => {
            const right = r?.correctOptions?.includes(i) || (q.kind === 'truefalse' && r && r.answer === o);
            return (
              <label key={i} className={`lv-opt${isPicked(i) ? ' is-picked' : ''}${r && right ? ' is-answer' : ''}`}>
                <input type={q.kind === 'multi' ? 'checkbox' : 'radio'} name={`${uid}-o`} checked={isPicked(i)} disabled={locked} onChange={() => pick(i)} />
                <span><RichText text={o} /></span>
              </label>
            );
          })}
        </div>
      )}
      {q.kind === 'short' && (
        <input className="lv-input" aria-label={`Your answer to question ${n}`} value={typeof a === 'string' ? a : ''} disabled={locked}
          onChange={(e) => onAnswer(id, e.target.value)} placeholder="Type your answer" autoComplete="off" spellCheck={false} />
      )}
      {q.kind === 'written' && (
        <textarea className="lv-input" rows={5} aria-label={`Your answer to question ${n}`} value={typeof a === 'string' ? a : ''} disabled={locked}
          onChange={(e) => onAnswer(id, e.target.value)} placeholder="Write your answer, then compare it with the model answer." />
      )}
      {mode === 'practice' && onCheck && !locked && (
        <button type="button" className="btn btn-night sm lv-check" disabled={!answered || checking === id} onClick={() => onCheck(id)}>
          {checking === id ? 'Checking…' : q.kind === 'written' ? 'Show the model answer' : r ? 'Check again' : 'Check'}
        </button>
      )}
      {r && (
        <div className="lv-q-r" id={`${uid}-r`} role="status">
          <b>{r.correct === null ? 'Model answer' : r.correct ? 'Right!' : 'Not quite.'}</b>
          {r.correct === false && r.answer && <span> The answer is <RichText text={r.answer} /></span>}
          {r.correct === null && r.answer && <div className="lv-model"><RichText text={r.answer} /></div>}
          {r.explanation && <div className="lv-expl"><RichText text={r.explanation} /></div>}
        </div>
      )}
    </fieldset>
  );
}
