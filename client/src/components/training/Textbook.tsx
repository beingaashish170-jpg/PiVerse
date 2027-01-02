import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { bookOf, openingOf, pagesAt, type Page } from '../../features/learning/textbook';
import { SESSION, type ChapterSummary, type SubjectOutline } from '../../features/learning/training';
import { sound } from '../../features/sound/sound';
import { SESSION_ICON } from '../../pages/training/place';
import Icon from '../app/Icon';
import { prefersReduced } from '../landingpage/motion';
import { Cover } from './Book';
import { coverOf } from './covers';

const wide = matchMedia('(min-width: 861px)');
const onWide = (f: () => void) => { wide.addEventListener('change', f); return () => wide.removeEventListener('change', f); };
const STATUS = { soon: 'Being written', new: 'Not started', started: 'In progress', prepared: 'Prepared' } as const;
const digits = (s: string) => s.replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)]!);

/**
 * A subject's textbook: its cover, its contents, and an opening for each chapter that leads on to the Pathshala. Everything printed in it is the
 * subject's own outline, so it grows with the course. On a phone it is read a page at a time. The chapter it lies open at is kept in the address,
 * so coming back from the Pathshala finds the same page.
 */
export default function Textbook({ outline, next }: { outline: SubjectOutline; /** the chapter to go to next */ next?: ChapterSummary }) {
  const { subject, grade, units } = outline;
  const two = useSyncExternalStore(onWide, () => wide.matches), book = useMemo(() => bookOf(units, two), [units, two]);
  const [query, setQuery] = useSearchParams(), root = useRef<HTMLDivElement>(null), touch = useRef<{ x: number; y: number } | null>(null);
  const [place, setPlace] = useState<{ n: number; c?: string | null }>(() => ({ n: 0, c: query.get('chapter') }));
  const [leaf, setLeaf] = useState<{ from: number; to: number } | null>(null);
  const openingFor = useCallback((id: string) => { const p = book.findIndex((q) => q.kind === 'chapter' && q.chapter.id === id); return p < 0 ? 0 : openingOf(p, two); }, [book, two]);
  const last = openingOf(book.length - 1, two), at = Math.min(place.c ? openingFor(place.c) : place.n, last);

  /** `show`: the paper is seen turning. A key turns it at once. `focus`: what was pressed is gone with its page, so reading goes on at the new one. */
  const turn = useCallback((to: number, { show = true, focus = false } = {}) => {
    if (to < 0 || to > last || to === at) return;
    const on = pagesAt(book, to, two).find((p) => p?.kind === 'chapter'), c = on && 'chapter' in on ? on.chapter.id : null;
    sound.play(at && to ? 'page' : 'book', 0.8);
    setPlace({ n: to, c }); setLeaf(show && !prefersReduced() ? { from: at, to } : null);
    setQuery(c ? { chapter: c } : {}, { replace: true });
    if (focus) requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('.tb-page:not([inert]) [data-top]')?.focus({ preventScroll: true }));
  }, [at, book, last, setQuery, two]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('select, input, textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(at + 1, { show: false }); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(at - 1, { show: false }); else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [turn, at]);

  const face = (p: Page | undefined, side: 'l' | 'r', o: { off?: boolean; back?: boolean } = {}) => (
    <section className={`tb-page is-${side}${p ? ` is-${p.kind}` : ' is-none'}${o.back ? ' is-back' : ''}`} inert={o.off} aria-hidden={o.off || undefined}>
      {p?.kind === 'cover' && (
        <div className="tb-cover">
          <p className="tb-grade">{grade.name}</p>
          <Cover s={subject} />
          <h1 data-top="" tabIndex={-1}>{subject.name}{subject.nameNe && <span lang="ne">{subject.nameNe}</span>}</h1>
          <button type="button" className="btn btn-glow" data-sound="off" onClick={() => turn(1, { focus: true })}>Open the book<Icon name="arrow" size={18} className="arrow" /></button>
        </div>
      )}
      {p?.kind === 'title' && (
        <div className="tb-title">
          <Cover s={subject} />
          <p className="tb-name">{subject.name}</p>{subject.nameNe && <p className="tb-name-ne" lang="ne">{subject.nameNe}</p>}
          <p>{grade.name}</p>
          {next && <button type="button" className="tb-ribbon" onClick={() => turn(openingFor(next.id), { focus: true })}>{next.status === 'started' ? 'Carry on at' : 'Begin at'}<b>{next.code} {next.title}</b></button>}
        </div>
      )}
      {p?.kind === 'contents' && (
        <>
          <h2 data-top="" tabIndex={-1}>{p.first ? 'Contents' : 'Contents, continued'} <span lang="ne">विषयसूची</span></h2>
          <ol className="tb-toc">
            {p.rows.map((e) => ('unit' in e ? <li key={`u${e.unit.id}`} className="tb-unit">{e.unit.title}{e.unit.titleNe && <> <span lang="ne">{e.unit.titleNe}</span></>}</li> : (
              <li key={e.chapter.id}>
                <button type="button" className={`is-${e.chapter.status}${e.chapter.id === next?.id ? ' is-next' : ''}`} onClick={() => turn(openingFor(e.chapter.id), { focus: true })}>
                  <b>{e.chapter.code}</b><span>{e.chapter.title}{e.chapter.status === 'prepared' ? <em><Icon name="check" size={14} />Prepared</em> : e.chapter.status === 'started' ? <em>{e.chapter.percent ? `${e.chapter.percent}% prepared` : 'Started'}</em> : e.chapter.status === 'soon' ? <em>Being written</em> : null}</span><i aria-hidden="true" /><small><span className="sr-only">page </span>{e.page}</small>
                </button>
              </li>
            )))}
          </ol>
          {!p.rows.length && <p>This book has no chapters yet. Check back soon.</p>}
        </>
      )}
      {p?.kind === 'chapter' && (
        <>
          <div className="tb-band" aria-hidden="true"><Cover s={subject} /><b lang="ne">{digits(p.chapter.code)}</b></div>
          <p className="tb-no">Chapter {p.chapter.code}<span>{p.unit}</span></p>
          <h2 className="tb-h" data-top="" tabIndex={-1}>{p.chapter.title}{p.chapter.titleNe && <span lang="ne">{p.chapter.titleNe}</span>}</h2>
          {p.chapter.description && <p className="tb-about">{p.chapter.description}</p>}
          {!two && <Rooms c={p.chapter} />}
        </>
      )}
      {p?.kind === 'rooms' && <Rooms c={p.chapter} />}
      {p && p.kind !== 'cover' && p.kind !== 'title' && <span className="tb-folio" aria-hidden="true">{book.indexOf(p)}</span>}
    </section>
  );

  const now = pagesAt(book, at, two), old = leaf && pagesAt(book, leaf.from, two), on = leaf && leaf.to > leaf.from;
  return (
    <div className="tb" ref={root} style={{ '--cover': coverOf(subject).cloth } as CSSProperties}
      onTouchStart={(e) => { const t = e.touches[0]; touch.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }}
      onTouchEnd={(e) => { const a = touch.current, t = e.changedTouches[0]; touch.current = null; if (!a || !t) return; const dx = t.clientX - a.x; if (Math.abs(dx) > 45 && Math.abs(dx) > 1.6 * Math.abs(t.clientY - a.y)) turn(at + (dx < 0 ? 1 : -1)); }}>
      <div className={`tb-book${at ? '' : ' is-closed'}${two ? '' : ' is-one'}`}>
        {two && face(leaf && old && on ? old[0] : now[0], 'l', { off: Boolean(leaf && on) })}
        {face(leaf && old && !on ? old[1] : now[1], 'r', { off: Boolean(leaf && !on) })}
        {leaf && old && (
          <div className={`tb-leaf ${on ? 'is-on' : 'is-back'}`} key={`${leaf.from}-${leaf.to}`} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setLeaf(null); }}>
            {face(on ? old[1] : now[1], 'r', { off: true })}
            {two && face(on ? now[0] : old[0], 'l', { off: true, back: true })}
          </div>
        )}
      </div>
      <nav className="tb-bar" aria-label="Pages">
        <button type="button" className="btn btn-line" data-sound="off" disabled={at === 0} onClick={() => turn(at - 1)}><Icon name="chevron" size={18} className="flip" /><span>{at === 1 ? 'Close' : 'Back'}</span></button>
        <button type="button" className="btn btn-line" data-sound="off" disabled={at <= 1} onClick={() => turn(1, { focus: true })}>Contents</button>
        <button type="button" className="btn btn-line" data-sound="off" disabled={at === last} onClick={() => turn(at + 1)}><span>{at ? 'Turn the page' : 'Open'}</span><Icon name="chevron" size={18} /></button>
      </nav>
      <p className="sr-only" role="status">{at ? `Opening ${at} of ${last}` : 'The book is closed'}</p>
    </div>
  );
}

/** What waits for a chapter in the Pathshala, and the way there. */
function Rooms({ c }: { c: ChapterSummary }) {
  if (c.status === 'soon') return <p className="tb-soon"><Icon name="clock" size={18} />This chapter is still being written. Its rooms open when it is ready.</p>;
  return (
    <div className="tb-rooms">
      <h3>In the Pathshala <span lang="ne">पाठशालामा</span></h3>
      <ul>
        {c.sessions.map((s) => (
          <li key={s.session} className={s.ready ? undefined : 'is-none'}>
            <Icon name={s.completedAt ? 'check' : SESSION_ICON[s.session]} size={20} />
            <span><b lang="ne">{SESSION[s.session].ne}</b>{SESSION[s.session].name}</span>
            <small>{s.completedAt ? 'Finished' : !s.ready ? 'Not ready yet' : s.session === 'videos' ? `${s.count} ${s.count === 1 ? 'video' : 'videos'}` : s.session === 'techniques' ? `${s.count} ${s.count === 1 ? 'technique' : 'techniques'}` : 'To read'}</small>
          </li>
        ))}
      </ul>
      <p className="tb-way"><progress max={100} value={c.percent} aria-label="Prepared" /><span>{c.status === 'started' && c.percent ? `${c.percent}% prepared` : STATUS[c.status]}</span></p>
      <Link className="btn btn-glow" to={`/piverse/training/chapters/${c.id}`}>Enter the Pathshala<Icon name="arrow" size={18} className="arrow" /></Link>
    </div>
  );
}
