import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import type { Block } from '../../features/learning/content';
import { columnOf, spreads } from '../../features/learning/pages';
import { sound } from '../../features/sound/sound';
import { anchor } from '../../world/stage';
import Icon from '../app/Icon';
import LevelContent from '../learning/LevelContent';

type Props = { title: string; blocks: Block[]; media: (id: string) => string; guide: GuideId; end?: ReactNode; /** the spread it is open at, counted from 0: the world turns the paper */ at: number; onTurn: (spread: number) => void };

/**
 * The chapter's textbook, set on the pages of the book that lies open in the 3D library. The lesson is the same text as anywhere else,
 * flowed into columns, a column to a page; the world lays it on the paper and hides it while a leaf is in the air.
 */
export default function OpenBook({ title, blocks, media, guide, end, at, onTurn }: Props) {
  const page = useRef<HTMLElement>(null), clip = useRef<HTMLDivElement>(null), flow = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ column: 0, gap: 0, two: true, n: 1 });
  const world = anchor('page'), keep = useCallback((el: HTMLElement | null) => { page.current = el; return world(el); }, [world]);
  const heads = blocks.flatMap((b) => (b.type === 'heading' ? [{ id: b.id, level: b.level, text: b.text }] : []));
  useEffect(() => {
    const c = clip.current!, f = flow.current!;
    const measure = () => {
      const W = c.clientWidth; if (!W) return;
      const two = page.current!.offsetWidth > page.current!.offsetHeight * 1.1, gap = parseFloat(getComputedStyle(page.current!).paddingLeft) * 2, column = two ? (W - gap) / 2 : W;
      const last = f.lastElementChild as HTMLElement, n = spreads(last.offsetLeft + last.offsetWidth, column, gap, two);
      setFit((o) => (o.column === column && o.gap === gap && o.two === two && o.n === n ? o : { column, gap, two, n }));
    };
    const ro = new ResizeObserver(measure); ro.observe(c); ro.observe(f); f.addEventListener('load', measure, true); void document.fonts.ready.then(() => { if (f.isConnected) measure(); });
    const grew = new MutationObserver(measure); grew.observe(f, { childList: true, subtree: true, attributeFilter: ['open'] }); // formulas are drawn a moment after the words, and the text beyond them moves on
    return () => { ro.disconnect(); grew.disconnect(); f.removeEventListener('load', measure, true); };
  }, [blocks, fit.column]);
  const here = Math.min(at, fit.n - 1), step = (fit.column + fit.gap) * (fit.two ? 2 : 1);
  const turn = useCallback((n: number) => { if (n < 0 || n >= fit.n || n === here) return; page.current?.toggleAttribute('data-off', true); sound.play('page', 0.8); onTurn(n); }, [fit.n, here, onTurn]); // hidden at once; the world shows it again when the leaf is down
  const find = (el: Element | null) => { if (!el || !fit.column) return; const x = (el as HTMLElement).offsetLeft; turn(Math.floor(columnOf(x, fit.column, fit.gap) / (fit.two ? 2 : 1))); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('select, input, textarea, .lv-table')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(here + 1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(here - 1); else return; e.preventDefault(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [turn, here]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  return (
    <>
      <section className="rb" ref={keep} data-off="" aria-label={title}
        onTouchStart={(e) => { const t = e.touches[0]; touch.current = t && e.touches.length === 1 && !(e.target as HTMLElement).closest('.lv-table') ? { x: t.clientX, y: t.clientY } : null; }}
        onTouchEnd={(e) => { const a = touch.current, t = e.changedTouches[0]; touch.current = null; if (!a || !t) return; const dx = t.clientX - a.x; if (Math.abs(dx) > 45 && Math.abs(dx) > 1.6 * Math.abs(t.clientY - a.y)) turn(here + (dx < 0 ? 1 : -1)); }}>
        <div className="rb-clip" ref={clip} onScroll={(e) => { e.currentTarget.scrollLeft = 0; }} onFocus={(e) => { if (e.target.matches(':focus-visible')) find(e.target); }}>
          <div className="rb-flow lv-body" ref={flow} style={fit.column ? { columnWidth: fit.column, columnGap: fit.gap, transform: `translateX(${-here * step}px)` } : undefined}>
            <h2 className="rb-h">{title}</h2>
            <LevelContent blocks={blocks} media={media} guide={guide} />
            <div className="rb-end">{end}<i className="rb-last" /></div>
          </div>
        </div>
      </section>
      <nav className="rb-bar" aria-label="Pages">
        <button type="button" className="btn btn-line" disabled={here === 0} onClick={() => turn(here - 1)}><Icon name="chevron" size={18} className="flip" /><span>Back</span></button>
        {heads.length > 1 ? (
          <select aria-label="Go to a part of this chapter" value="" onChange={(e) => find(document.getElementById(`h-${e.target.value}`))}>
            <option value="" disabled>{fit.n > 1 ? `Page ${here + 1} of ${fit.n}` : 'In this chapter'}</option>
            {heads.map((h) => <option key={h.id} value={h.id}>{'  '.repeat(h.level - 1)}{h.text}</option>)}
          </select>
        ) : <span className="rb-n" role="status">Page {here + 1} of {fit.n}</span>}
        <button type="button" className={`btn ${here < fit.n - 1 ? 'btn-glow' : 'btn-line'}`} disabled={here >= fit.n - 1} onClick={() => turn(here + 1)}><span>Turn the page</span><Icon name="chevron" size={18} /></button>
      </nav>
    </>
  );
}
