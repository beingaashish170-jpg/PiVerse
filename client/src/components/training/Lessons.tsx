import { useRef, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import type { Block } from '../../features/learning/content';
import type { Technique } from '../../features/learning/training';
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

/** Problem-solving, one method at a time: when to reach for it, then how it goes. */
export function Techniques({ techniques, media, guide, end }: Shared & { techniques: Technique[] }) {
  return (
    <div className="lv-grid">
      <Contents heads={techniques.map((t) => ({ id: t.id, level: 1, text: t.title || 'No name yet' }))} label="Techniques" />
      <div className="tq-list">
        {techniques.map((t, i) => (
          <article key={t.id} className="tq-one tr-paper" aria-labelledby={`h-${t.id}`}>
            <header className="tq-board">
              <span className="tq-n" aria-hidden="true">{i + 1}</span>
              <h2 id={`h-${t.id}`} className="tq-h">{t.title || 'No name yet'}</h2>
              {t.when && <p className="tq-when"><b>Use it when</b> {t.when}</p>}
            </header>
            <LevelContent blocks={t.blocks} media={media} guide={guide} />
          </article>
        ))}
        {end}
      </div>
    </div>
  );
}
