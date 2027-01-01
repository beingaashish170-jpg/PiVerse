import { useEffect, useRef, useState } from 'react';
import type { Block, Tone } from '../../features/learning/content';
import { exampleSteps } from '../../features/learning/levelParts';
import type { GuideId } from '../../features/auth/types';
import Icon from '../app/Icon';
import { helperOf } from '../illustrations/studentIds';
import MathText from './MathText';
import { prefersReduced } from '../landingpage/motion';
import { GuideHead } from './Trail';
import RichText from './RichText';

type Props = {
  /** A lesson from the Training Centre: Concepts, or one technique. */
  blocks: Block[];
  /** Turns an uploaded file's id into a link the browser can load. */
  media: (id: string) => string;
  /** The student's guide: notes are things the guide tells them. */
  guide: GuideId;
};

const TONE: Record<Exclude<Tone, 'tip'>, string> = { remember: 'Remember this', warning: 'Careful here', mistake: 'A common mistake', shortcut: 'A quicker way', exam: 'In the exam' };

/** A page's contents list, at three depths. The part you're reading is marked. Headings carry the id h-…. */
export function Contents({ heads, label }: { heads: { id: string; level: 1 | 2 | 3; text: string }[]; label: string }) {
  const [here, setHere] = useState<string | null>(null);
  useEffect(() => {
    if (heads.length < 2) return;
    const els = heads.map((h) => document.getElementById(`h-${h.id}`)).filter((e): e is HTMLElement => e !== null);
    // the last heading that has scrolled above the middle of the screen is the section being read
    const io = new IntersectionObserver(() => {
      const above = els.filter((e) => e.getBoundingClientRect().top < window.innerHeight * 0.4);
      setHere(above.length ? above[above.length - 1]!.id.slice(2) : null);
    }, { rootMargin: '0px 0px -60% 0px', threshold: [0, 1] });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [heads.map((h) => h.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps -- re-observe only when the headings change
  if (heads.length < 2) return null;
  return (
    <nav className="lv-toc" aria-label={label}>
      <details open>
        <summary>{label}</summary>
        <ol>
          {heads.map((h) => (
            <li key={h.id} className={`d${h.level}${here === h.id ? ' is-here' : ''}`}>
              <a href={`#h-${h.id}`} aria-current={here === h.id ? 'location' : undefined}>{h.text}</a>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  );
}

/** A worked example that shows one step at a time, so students try the next step before they see it. */
function Example({ title, text }: { title: string; text: string }) {
  const { intro, steps, outro } = exampleSteps(text);
  const [shown, setShown] = useState(steps.length ? 1 : 0);
  const list = useRef<HTMLOListElement>(null);
  const all = shown >= steps.length;
  // the button disappears with the last step: focus goes to the steps, not to the top of the page
  const show = (to: number) => { setShown(to); if (to >= steps.length) requestAnimationFrame(() => list.current?.focus()); };
  return (
    <section className="lv-example" aria-label={title || 'Worked example'} data-rv="ex">
      <p className="lv-example-k"><Icon name="xp" size={18} /><span>Worked example{title && <span>: {title}</span>}</span></p>
      {intro && <RichText text={intro} />}
      {steps.length > 0 && (
        <ol className="lv-steps" aria-live="polite" ref={list} tabIndex={-1}>
          {steps.slice(0, shown).map((s, i) => <li key={i} className="lv-step"><RichText text={s} /></li>)}
        </ol>
      )}
      {all && outro && <div className="lv-step-end"><RichText text={outro} /></div>}
      {!all && (
        <div className="lv-step-acts">
          <button type="button" className="btn btn-night sm" onClick={() => show(shown + 1)}>Show step {shown + 1}</button>
          <button type="button" className="lv-linkbtn" onClick={() => show(steps.length)}>Show all {steps.length} steps</button>
        </div>
      )}
    </section>
  );
}

/** Everything a teacher wrote for a lesson, in order, sized to the screen whatever its length. */
export default function LevelContent({ blocks, media, guide }: Props) {
  const who = helperOf(guide).title;
  const flow = useRef<HTMLDivElement>(null);
  // each kind of block arrives in its own way as it scrolls in; plain text never moves. Without JS everything is shown.
  useEffect(() => {
    const el = flow.current;
    if (!el || prefersReduced()) return;
    el.classList.add('lv-reveal');
    let raf = 0;
    // anything above the bottom eighth of the screen is shown, so jumping down (contents links, coming back mid-way) leaves nothing hidden above
    const check = () => {
      raf = 0;
      // at the very bottom of the page, the last blocks can't scroll any higher: show them too
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      const line = end ? Infinity : window.innerHeight * 0.88;
      const left = [...el.querySelectorAll<HTMLElement>('[data-rv]:not([data-seen])')];
      if (!left.length) { window.removeEventListener('scroll', on); return; } // everything shown: stop listening
      // read every position first, then write, so the browser lays out once
      left.filter((b) => { const r = b.getBoundingClientRect(); return r.height && r.top < line; }).forEach((b) => b.setAttribute('data-seen', ''));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    const ro = new ResizeObserver(on); // also fires when the Read part is opened
    ro.observe(el);
    window.addEventListener('scroll', on, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, [blocks.map((b) => b.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps -- re-check when blocks change
  return (
    <div className="lv-flow" ref={flow}>
      {blocks.map((b) => {
        switch (b.type) {
          case 'heading': {
            const H = (`h${b.level + 1}`) as 'h2' | 'h3' | 'h4';
            return <H key={b.id} id={`h-${b.id}`} className={`lv-h lv-h${b.level}`} data-rv="h">{b.text}</H>;
          }
          case 'text':
            return <div key={b.id} className="lv-text"><RichText text={b.text} /></div>;
          case 'note':
            return (
              // the guide says it: their face, and a speech bubble
              <aside key={b.id} className={`lv-note is-${b.tone}`} data-rv="note">
                <GuideHead id={guide} className="lv-note-me" />
                <div className="lv-note-say"><b className="lv-note-k">{b.tone === 'tip' ? `${who}’s tip` : `${who}: ${TONE[b.tone]}`}</b><RichText text={b.text} /></div>
              </aside>
            );
          case 'definition':
            return (
              <dl key={b.id} className="lv-def">
                <dt>{b.term}</dt>
                <dd><RichText text={b.text} /></dd>
              </dl>
            );
          case 'steps':
            return (
              <section key={b.id} className="lv-method" aria-label={b.title || 'Steps'}>
                {b.title && <p className="lv-method-h">{b.title}</p>}
                <ol className="lv-steps">{b.steps.map((s, i) => <li key={i} className="lv-step"><RichText text={s} /></li>)}</ol>
              </section>
            );
          case 'table':
            return (
              <figure key={b.id} className="lv-table">
                {/* focusable, so a wide table can be scrolled with the keyboard */}
                <div tabIndex={0} role="region" aria-label={b.caption || 'Table'}>
                  <table>
                    <thead><tr>{b.rows[0]?.map((c, i) => <th key={i} scope="col"><RichText text={c} /></th>)}</tr></thead>
                    <tbody>{b.rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}><RichText text={c} /></td>)}</tr>)}</tbody>
                  </table>
                </div>
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          case 'example':
            return <Example key={b.id} title={b.title} text={b.text} />;
          case 'formula':
            return (
              <figure key={b.id} className="lv-formula" data-rv="math">
                <MathText src={b.text} display />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          case 'image': {
            const src = b.mediaId ? media(b.mediaId) : b.url;
            return (
              <figure key={b.id} className="lv-figure" data-rv="img">
                {src ? <img src={src} alt={b.alt} loading="lazy" decoding="async" /> : <div className="lv-missing">Picture not uploaded yet</div>}
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          }
          case 'file':
            return b.mediaId
              ? <a key={b.id} className="lv-file" href={media(b.mediaId)} download><span className="lv-file-k">PDF</span>{b.label || 'Download the notes'}</a>
              : <div key={b.id} className="lv-missing">File not uploaded yet</div>;
        }
      })}
    </div>
  );
}
