import { useId, useRef, useState } from 'react';
import { api, ApiError, mediaUrl } from '../api';
import { BLOCK_NAMES, convert, KIND_NAMES, TONE_NAMES } from '../content/blocks';
import type { Block, Question, QuestionKind } from '../content/types';
import { Icon } from './Icon';

const TEXT_HINT = '**bold**, *italic*, `formula` in AsciiMath (for example `x^2 + 1`), and lines starting “- ” or “1. ” for lists.';

type Props = {
  block: Block; index: number; count: number; readOnly: boolean; error?: string;
  onChange: (b: Block) => void; onMove: (d: -1 | 1) => void; onRemove: () => void;
};

export function BlockEditor({ block: b, index, count, readOnly, error, onChange, onMove, onRemove }: Props) {
  const uid = useId();
  const f = (name: string) => `${uid}-${name}`;
  const title = b.type === 'question' ? `Question · ${KIND_NAMES[b.question.kind]}` : b.type === 'heading' ? ['Heading', 'Subheading', 'Small heading'][b.level - 1] ?? 'Heading' : BLOCK_NAMES[b.type];
  return (
    <section className={`blk${error ? ' has-error' : ''}`} id={`blk-${b.id}`} aria-label={`Block ${index + 1}: ${title}`}>
      <header className="blk-head">
        <span className="blk-n">{index + 1}</span>
        <b>{title}</b>
        {!readOnly && (
          <span className="blk-tools">
            <button type="button" className="icon-btn" aria-label={`Move block ${index + 1} up`} disabled={index === 0} onClick={() => onMove(-1)}><Icon name="up" /></button>
            <button type="button" className="icon-btn" aria-label={`Move block ${index + 1} down`} disabled={index === count - 1} onClick={() => onMove(1)}><Icon name="down" /></button>
            <button type="button" className="btn danger small" onClick={onRemove}>Remove</button>
          </span>
        )}
      </header>
      {error && <p className="err" role="alert">{error}</p>}
      <fieldset className="blk-body" disabled={readOnly}>
        {b.type === 'heading' && (
          <div className="grid-heading">
            <div className="field">
              <label htmlFor={f('lvl')}>Size</label>
              <select id={f('lvl')} className="input" value={b.level} onChange={(e) => onChange({ ...b, level: Number(e.target.value) as 1 | 2 | 3 })}>
                <option value={1}>Heading</option><option value={2}>Subheading</option><option value={3}>Small heading</option>
              </select>
            </div>
            <Text id={f('t')} label="Heading text" value={b.text} onChange={(text) => onChange({ ...b, text })} single />
          </div>
        )}
        {b.type === 'text' && <Text id={f('t')} label="Text" value={b.text} onChange={(text) => onChange({ ...b, text })} hint={TEXT_HINT} rows={5} />}
        {b.type === 'note' && (
          <>
            <div className="field">
              <label htmlFor={f('tone')}>Kind of note</label>
              <select id={f('tone')} className="input" value={b.tone} onChange={(e) => onChange({ ...b, tone: e.target.value as typeof b.tone })}>
                {Object.entries(TONE_NAMES).map(([tone, name]) => <option key={tone} value={tone}>{name}</option>)}
              </select>
            </div>
            <Text id={f('t')} label="Note" value={b.text} onChange={(text) => onChange({ ...b, text })} hint={TEXT_HINT} rows={3} />
          </>
        )}
        {b.type === 'definition' && (
          <>
            <Text id={f('term')} label="Word" value={b.term} onChange={(term) => onChange({ ...b, term })} single />
            <Text id={f('t')} label="What it means" value={b.text} onChange={(text) => onChange({ ...b, text })} hint={TEXT_HINT} rows={3} />
          </>
        )}
        {b.type === 'steps' && (
          <>
            <Text id={f('title')} label="Title (optional)" value={b.title} onChange={(title) => onChange({ ...b, title })} single hint="For another way to solve it, name it here, e.g. “Another way: with a table”." />
            <fieldset className="opts">
              <legend>Steps, in order</legend>
              {b.steps.map((s, i) => (
                <div className="opt is-step" key={i}>
                  <span className="opt-l" aria-hidden="true">{i + 1}</span>
                  <textarea className="input area" rows={2} aria-label={`Step ${i + 1}`} value={s} onChange={(e) => onChange({ ...b, steps: b.steps.map((x, k) => (k === i ? e.target.value : x)) })} />
                  <button type="button" className="icon-btn" aria-label={`Remove step ${i + 1}`} disabled={b.steps.length === 1} onClick={() => onChange({ ...b, steps: b.steps.filter((_, k) => k !== i) })}><Icon name="close" /></button>
                </div>
              ))}
              <button type="button" className="add-btn" onClick={() => onChange({ ...b, steps: [...b.steps, ''] })}><Icon name="plus" size={16} />Add step</button>
            </fieldset>
          </>
        )}
        {b.type === 'table' && <TableFields b={b} uid={uid} onChange={onChange} />}
        {b.type === 'example' && (
          <>
            <Text id={f('title')} label="Title (optional)" value={b.title} onChange={(title) => onChange({ ...b, title })} single />
            <Text id={f('t')} label="Steps" value={b.text} onChange={(text) => onChange({ ...b, text })} hint={`One step per line, e.g. “1. n(A) = 20”. ${TEXT_HINT}`} rows={5} />
          </>
        )}
        {b.type === 'formula' && (
          <>
            <Text id={f('t')} label="Formula, in AsciiMath" value={b.text} onChange={(text) => onChange({ ...b, text })} single mono
              hint="Examples: n(A uu B) = n(A) + n(B) - n(A nn B) · x = (-b +- sqrt(b^2 - 4ac))/(2a) · A = P(1 + R/100)^T" />
            <Text id={f('cap')} label="Caption (optional)" value={b.caption} onChange={(caption) => onChange({ ...b, caption })} single />
          </>
        )}
        {(b.type === 'image' || b.type === 'video' || b.type === 'file') && <MediaFields block={b} onChange={onChange} readOnly={readOnly} />}
        {b.type === 'question' && <QuestionFields q={b.question} uid={uid} onChange={(question) => onChange({ ...b, question })} />}
      </fieldset>
    </section>
  );
}

function TableFields({ b, uid, onChange }: { b: Extract<Block, { type: 'table' }>; uid: string; onChange: (b: Block) => void }) {
  const wide = b.rows[0]?.length ?? 1;
  const cell = (r: number, c: number, v: string) => onChange({ ...b, rows: b.rows.map((row, i) => (i === r ? row.map((x, k) => (k === c ? v : x)) : row)) });
  return (
    <>
      <div className="table-edit">
        <table>
          <tbody>
            {b.rows.map((row, r) => (
              <tr key={r}>
                {row.map((v, c) => <td key={c}><input className="input" aria-label={r ? `Row ${r}, column ${c + 1}` : `Header of column ${c + 1}`} value={v} onChange={(e) => cell(r, c, e.target.value)} /></td>)}
                <td><button type="button" className="icon-btn" aria-label={r ? `Remove row ${r}` : 'Remove the header row'} disabled={b.rows.length === 1} onClick={() => onChange({ ...b, rows: b.rows.filter((_, i) => i !== r) })}><Icon name="close" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row-actions">
        <button type="button" className="btn ghost small" onClick={() => onChange({ ...b, rows: [...b.rows, Array<string>(wide).fill('')] })}><Icon name="plus" size={16} />Add row</button>
        <button type="button" className="btn ghost small" disabled={wide >= 12} onClick={() => onChange({ ...b, rows: b.rows.map((r) => [...r, '']) })}><Icon name="plus" size={16} />Add column</button>
        <button type="button" className="btn ghost small" disabled={wide <= 1} onClick={() => onChange({ ...b, rows: b.rows.map((r) => r.slice(0, -1)) })}>Remove last column</button>
      </div>
      <Text id={`${uid}-cap`} label="Caption (optional)" value={b.caption} onChange={(caption) => onChange({ ...b, caption })} single hint="The first row is the header." />
    </>
  );
}

function Text(p: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number; single?: boolean; mono?: boolean }) {
  return (
    <div className="field">
      <label htmlFor={p.id}>{p.label}</label>
      {p.single
        ? <input id={p.id} className={`input${p.mono ? ' mono' : ''}`} value={p.value} onChange={(e) => p.onChange(e.target.value)} aria-describedby={p.hint ? `${p.id}-h` : undefined} />
        : <textarea id={p.id} className="input area" rows={p.rows ?? 3} value={p.value} onChange={(e) => p.onChange(e.target.value)} aria-describedby={p.hint ? `${p.id}-h` : undefined} />}
      {p.hint && <span className="hint" id={`${p.id}-h`}>{p.hint}</span>}
    </div>
  );
}

const ACCEPT = { image: 'image/jpeg,image/png,image/webp,image/gif', video: 'video/mp4,video/webm', file: 'application/pdf' } as const;

/** `source`: only where the file comes from, for places with their own title and description. */
export function MediaFields({ block: b, onChange, readOnly, source = false }: { block: Extract<Block, { type: 'image' | 'video' | 'file' }>; onChange: (b: Block, file?: File) => void; readOnly: boolean; source?: boolean }) {
  const uid = useId();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  async function upload(file: File) {
    setError(null);
    setProgress(0);
    try {
      const m = await api.upload(file, setProgress);
      setName(m.filename);
      onChange({ ...b, mediaId: m.id, ...(b.type === 'file' ? {} : { url: undefined }) } as Block, file);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The upload didn’t work. Please try again.');
    }
    setProgress(null);
  }
  const what = b.type === 'image' ? 'picture' : b.type === 'video' ? 'video' : 'PDF';
  const has = Boolean(b.mediaId) || ('url' in b && Boolean(b.url));
  return (
    <>
      <div className="media">
        {b.type === 'image' && has && <img className="media-thumb" src={b.mediaId ? mediaUrl(b.mediaId) : b.url} alt="" />}
        <div className="media-main">
          <p className="media-state">{progress !== null ? `Uploading… ${Math.round(progress * 100)}%` : b.mediaId ? `Uploaded${name ? `: ${name}` : ''}` : 'url' in b && b.url ? 'Using a link' : `No ${what} yet`}</p>
          {progress !== null && <progress max={1} value={progress} aria-label={`Upload progress for the ${what}`} />}
          {!readOnly && (
            <>
              <input ref={input} type="file" hidden accept={ACCEPT[b.type]} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file); }} />
              <button type="button" className="btn ghost small" disabled={progress !== null} onClick={() => input.current?.click()}>
                <Icon name="up" size={16} />{has ? `Replace the ${what}` : `Upload a ${what}`}
              </button>
            </>
          )}
          <span className="hint">{b.type === 'image' ? 'JPG, PNG, WebP or GIF, up to 15 MB.' : b.type === 'video' ? 'MP4 or WebM. Big videos take a while: keep this page open.' : 'PDF, up to 50 MB.'}</span>
          {error && <span className="err" role="alert">{error}</span>}
        </div>
      </div>
      {b.type !== 'file' && (
        <div className="field">
          <label htmlFor={`${uid}-url`}>{b.type === 'image' ? 'Or a link to a picture (https://…)' : 'Or a YouTube link'}</label>
          <input id={`${uid}-url`} className="input" value={b.url ?? ''} placeholder={b.type === 'video' ? 'https://www.youtube.com/watch?v=…' : 'https://…'}
            onChange={(e) => {
              const url = e.target.value.trim();
              const rest = { ...b } as typeof b;
              if (/^https:\/\/\S+\.\S+/.test(url)) delete rest.mediaId; // a full link replaces the upload; half-typed text never does
              onChange({ ...rest, url: url || undefined } as Block);
            }} />
        </div>
      )}
      {b.type === 'image' && (
        <>
          <Text id={`${uid}-alt`} label="Describe the picture" value={b.alt} onChange={(alt) => onChange({ ...b, alt })} single hint="Read aloud to students who can’t see it, e.g. “Venn diagram: A and B overlap; 5 in the middle.”" />
          <Text id={`${uid}-cap`} label="Caption (optional)" value={b.caption} onChange={(caption) => onChange({ ...b, caption })} single />
        </>
      )}
      {b.type === 'video' && !source && <Text id={`${uid}-cap`} label="Caption (optional)" value={b.caption} onChange={(caption) => onChange({ ...b, caption })} single />}
      {b.type === 'file' && <Text id={`${uid}-lbl`} label="Link text" value={b.label} onChange={(label) => onChange({ ...b, label })} single hint="For example: Download the chapter notes" />}
    </>
  );
}

function QuestionFields({ q, uid, onChange }: { q: Question; uid: string; onChange: (q: Question) => void }) {
  return (
    <>
      <div className="grid-q">
        <div className="field">
          <label htmlFor={`${uid}-kind`}>Question type</label>
          <select id={`${uid}-kind`} className="input" value={q.kind} onChange={(e) => onChange(convert(q, e.target.value as QuestionKind))}>
            {(Object.keys(KIND_NAMES) as QuestionKind[]).map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-marks`}>Marks</label>
          <input id={`${uid}-marks`} className="input narrow" type="number" min={1} max={20} value={q.marks}
            onChange={(e) => onChange({ ...q, marks: Math.min(20, Math.max(1, Number(e.target.value) || 1)) })} />
        </div>
      </div>
      <Text id={`${uid}-p`} label="Question" value={q.prompt} onChange={(prompt) => onChange({ ...q, prompt })} rows={2} hint={TEXT_HINT} />
      {(q.kind === 'choice' || q.kind === 'multi') && (
        <fieldset className="opts">
          <legend>Options: {q.kind === 'choice' ? 'select the right one' : 'tick every right one'}</legend>
          {q.options.map((o, i) => (
            <div className="opt" key={i}>
              <input type={q.kind === 'choice' ? 'radio' : 'checkbox'} name={`${uid}-right`} aria-label={`Option ${String.fromCharCode(65 + i)} is right`} checked={q.correct.includes(i)}
                onChange={() => onChange({ ...q, correct: q.kind === 'choice' ? [i] : q.correct.includes(i) ? q.correct.filter((x) => x !== i) : [...q.correct, i].sort() })} />
              <span className="opt-l" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
              <input className="input" aria-label={`Option ${String.fromCharCode(65 + i)}`} value={o} onChange={(e) => onChange({ ...q, options: q.options.map((x, k) => (k === i ? e.target.value : x)) })} />
              <button type="button" className="icon-btn" aria-label={`Remove option ${String.fromCharCode(65 + i)}`} disabled={q.options.length <= 2}
                onClick={() => onChange({ ...q, options: q.options.filter((_, k) => k !== i), correct: q.correct.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)) })}>
                <Icon name="close" />
              </button>
            </div>
          ))}
          {q.options.length < 8 && <button type="button" className="add-btn" onClick={() => onChange({ ...q, options: [...q.options, ''] })}><Icon name="plus" size={16} />Add option</button>}
        </fieldset>
      )}
      {q.kind === 'truefalse' && (
        <fieldset className="opts inline">
          <legend>The right answer</legend>
          {[true, false].map((v) => (
            <label key={String(v)} className="check"><input type="radio" name={`${uid}-tf`} checked={q.correct === v} onChange={() => onChange({ ...q, correct: v })} />{v ? 'True' : 'False'}</label>
          ))}
        </fieldset>
      )}
      {q.kind === 'short' && (
        <Text id={`${uid}-acc`} label="Accepted answers, one per line" value={q.accepted.join('\n')} rows={2}
          onChange={(v) => onChange({ ...q, accepted: v.split('\n') })} hint="Capital letters and extra spaces don’t matter, and 8 matches 8.0. Add other spellings too, e.g. “eight”." />
      )}
      {q.kind === 'written' && (
        <Text id={`${uid}-model`} label="Model answer" value={q.model} rows={3} onChange={(model) => onChange({ ...q, model })} hint="Shown after the student writes their own, so they can compare. Written answers aren’t marked." />
      )}
      <Text id={`${uid}-ex`} label="Explanation (optional)" value={q.explanation} rows={2} onChange={(explanation) => onChange({ ...q, explanation })} hint="Shown after they answer: why the answer is right." />
    </>
  );
}
