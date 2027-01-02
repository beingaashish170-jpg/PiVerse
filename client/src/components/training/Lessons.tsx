import { useRef, useState, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import type { Block } from '../../features/learning/content';
import type { Technique } from '../../features/learning/training';
import Icon from '../app/Icon';
import LevelContent, { Contents } from '../learning/LevelContent';
import { ReadTrail } from '../learning/Trail';

type Shared = { media: (id: string) => string; guide: GuideId; /** what stands at the end: finishing the session */ end?: ReactNode };

/** The chapter's textbook: its contents beside one reading column. */
export function Concepts({ blocks, media, guide, end }: Shared & { blocks: Block[] }) {
  const body = useRef<HTMLElement>(null);
  const heads = blocks.flatMap((b) => (b.type === 'heading' ? [{ id: b.id, level: b.level, text: b.text }] : []));
  return (
    <div className="lv-grid">
      <Contents heads={heads} label="In this chapter" />
      <article className="lv-body tr-paper" ref={body}>
        <ReadTrail guide={guide} body={body} active />
        <LevelContent blocks={blocks} media={media} guide={guide} />
        {end}
      </article>
    </div>
  );
}

/** Problem-solving: the methods hang on a rack; the chosen one is on the board, when to reach for it first and then its steps. */
export function Techniques({ techniques, media, guide, end }: Shared & { techniques: Technique[] }) {
  const [at, setAt] = useState(0), [tried, setTried] = useState<readonly string[]>([]), head = useRef<HTMLHeadingElement>(null);
  const t = techniques[at]; if (!t) return <>{end}</>;
  const show = (i: number, focus = false) => {
    if (i !== at) setTried((l) => (l.includes(t.id) ? l : [...l, t.id]));
    setAt(i); if (focus) requestAnimationFrame(() => { head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: 'nearest' }); });
  };
  return (
    <div className={`tq${techniques.length > 1 ? ' has-rack' : ''}`}>
      {techniques.length > 1 && (
        <nav className="tq-rack" aria-label="Techniques in this chapter">
          <ol>{techniques.map((q, i) => <li key={q.id}><button type="button" data-sound="pick" className={`tq-tool${i === at ? ' is-on' : ''}${tried.includes(q.id) ? ' is-tried' : ''}`} aria-current={i === at ? 'true' : undefined} onClick={() => show(i)}><span className="tq-n">{i + 1}</span><span>{q.title || 'No name yet'}</span></button></li>)}</ol>
        </nav>
      )}
      <div>
        <article key={t.id} className="tq-one tr-paper" aria-labelledby={`h-${t.id}`}>
          <header className="tq-board">
            {techniques.length > 1 && <p className="tq-of">Technique {at + 1} of {techniques.length}</p>}
            <h2 id={`h-${t.id}`} className="tq-h" ref={head} tabIndex={-1}>{t.title || 'No name yet'}</h2>
            {t.when && <p className="tq-when"><b>Use it when</b> {t.when}</p>}
          </header>
          <LevelContent blocks={t.blocks} media={media} guide={guide} />
          {at < techniques.length - 1 && <p className="tq-go"><button type="button" className="btn btn-night" onClick={() => show(at + 1, true)}>Next technique<Icon name="arrow" size={18} className="arrow" /></button></p>}
        </article>
        {end}
      </div>
    </div>
  );
}
