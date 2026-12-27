import { useEffect, useRef, useState } from 'react';
import type { Block } from '../../features/learning/content';
import { exampleSteps } from '../../features/learning/levelParts';
import type { GuideId } from '../../features/auth/types';
import Icon from '../app/Icon';
import { guideOf } from '../illustrations/studentIds';
import MathText from './MathText';
import { GuideHead } from './Trail';
import RichText from './RichText';

type Props = {
  /** The written part of a level (no videos or questions; see splitLevel). */
  blocks: Block[];
  /** Turns an uploaded file's id into a link the browser can load. */
  media: (id: string) => string;
  /** The student's guide: notes are things the guide tells them. */
  guide: GuideId;
};

const TONE = { remember: 'Remember this', warning: 'Careful here' } as const;

/** The level's contents list, from its headings: any number, at three depths. The one you're reading is marked. */
export function Contents({ blocks }: { blocks: Block[] }) {
  const heads = blocks.filter((b): b is Extract<Block, { type: 'heading' }> => b.type === 'heading');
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
    <nav className="lv-toc" aria-label="On this level">
      <details open>
        <summary>On this level</summary>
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
    <section className="lv-example" aria-label={title || 'Worked example'}>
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

/** Everything a teacher wrote for reading, in order, sized to the screen whatever its length. */
export default function LevelContent({ blocks, media, guide }: Props) {
  const who = guideOf(guide).title;
  return (
    <div className="lv-flow">
      {blocks.map((b) => {
        switch (b.type) {
          case 'heading': {
            const H = (`h${b.level + 1}`) as 'h2' | 'h3' | 'h4';
            return <H key={b.id} id={`h-${b.id}`} className={`lv-h lv-h${b.level}`}>{b.text}</H>;
          }
          case 'text':
            return <div key={b.id} className="lv-text"><RichText text={b.text} /></div>;
          case 'note':
            return (
              // the guide says it: their face, and a speech bubble
              <aside key={b.id} className={`lv-note is-${b.tone}`}>
                <GuideHead id={guide} className="lv-note-me" />
                <div className="lv-note-say"><b className="lv-note-k">{b.tone === 'tip' ? `${who}’s tip` : `${who}: ${TONE[b.tone]}`}</b><RichText text={b.text} /></div>
              </aside>
            );
          case 'example':
            return <Example key={b.id} title={b.title} text={b.text} />;
          case 'formula':
            return (
              <figure key={b.id} className="lv-formula">
                <MathText src={b.text} display />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          case 'image': {
            const src = b.mediaId ? media(b.mediaId) : b.url;
            return (
              <figure key={b.id} className="lv-figure">
                {src ? <img src={src} alt={b.alt} loading="lazy" decoding="async" /> : <div className="lv-missing">Picture not uploaded yet</div>}
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          }
          case 'file':
            return b.mediaId
              ? <a key={b.id} className="lv-file" href={media(b.mediaId)} download><span className="lv-file-k">PDF</span>{b.label || 'Download the notes'}</a>
              : <div key={b.id} className="lv-missing">File not uploaded yet</div>;
          default:
            return null; // videos are in Watch and questions in the quiz
        }
      })}
    </div>
  );
}
