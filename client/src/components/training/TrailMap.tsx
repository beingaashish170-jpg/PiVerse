import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { GuideId } from '../../features/auth/types';
import { SESSION, type ChapterSummary, type SubjectOutline } from '../../features/learning/training';
import { SESSION_ICON } from '../../pages/training/place';
import Icon from '../app/Icon';
import { GuideHead } from '../learning/Trail';

const STATUS = { soon: 'Coming soon', new: 'Not started', started: 'In progress', prepared: 'Prepared' } as const;

type Line = { w: number; h: number; pts: [number, number][] };
/** A soft path through the stops. */
const curve = (p: [number, number][]) => p.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = p[i - 1]!, k = (y - b) * 0.5; return `C${a} ${b + k} ${x} ${y - k} ${x} ${y}`; }).join('');

/**
 * A subject as a trail on a paper map: every chapter is a stop, in the order they are taught, winding down the sheet. The
 * path is drawn through the stops wherever the page puts them, so it fits any number of chapters and any screen.
 */
export default function TrailMap({ units, guide, next }: { units: SubjectOutline['units']; guide: GuideId; /** the chapter to go to next */ next?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<Line | null>(null);
  const all = units.flatMap((u) => u.chapters);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect(); if (!r.width) return;
      setLine({ w: Math.round(r.width), h: Math.round(r.height), pts: [...el.querySelectorAll('.tm-stop')].map((s) => { const q = s.getBoundingClientRect(); return [Math.round(q.left - r.left + q.width / 2), Math.round(q.top - r.top + q.height / 2)]; }) });
    };
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, [units]);
  // the walked part ends at the last chapter that is prepared without a gap before it
  const gap = all.findIndex((c) => c.status !== 'prepared'), walked = gap < 0 ? all.length : gap;
  let n = 0;
  return (
    <div className="tm" ref={box}>
      {line && line.pts.length > 1 && (
        <svg className="tm-path" width={line.w} height={line.h} viewBox={`0 0 ${line.w} ${line.h}`} aria-hidden="true" focusable="false">
          <path className="tm-road" d={curve(line.pts)} />
          <path className="tm-steps" d={curve(line.pts)} />
          {walked > 0 && <path className="tm-done" d={curve(line.pts.slice(0, walked + 1))} pathLength={1} />}
        </svg>
      )}
      {units.map((u) => (
        <section key={u.id} className="tm-unit" aria-labelledby={`u-${u.id}`}>
          <h2 id={`u-${u.id}`} className="tm-h">{u.title}{u.titleNe && <> <span lang="ne">{u.titleNe}</span></>}</h2>
          <ol className="tm-list">{u.chapters.map((c) => <li key={c.id} className={`tm-at-${n++ % 4}`}><Stop c={c} here={c.id === next} guide={guide} /></li>)}</ol>
        </section>
      ))}
    </div>
  );
}

function Stop({ c, here, guide }: { c: ChapterSummary; here: boolean; guide: GuideId }) {
  const inside = (
    <>
      <span className={`tm-stop is-${c.status}`}>
        {here ? <GuideHead id={guide} /> : c.status === 'prepared' ? <Icon name="check" size={26} /> : c.status === 'soon' ? <Icon name="clock" size={22} /> : <b>{c.code}</b>}
      </span>
      <span className="ch-main">
        <b>{c.code} {c.title}</b>
        {c.titleNe && <span className="ch-ne" lang="ne">{c.titleNe}</span>}
        {c.description && c.status !== 'soon' && <span className="ch-about">{c.description}</span>}
        {c.status !== 'soon' && (
          <span className="ch-has">
            {c.sessions.map((s) => (
              <span key={s.session} className={s.completedAt ? 'is-done' : s.ready ? undefined : 'is-none'}>
                <Icon name={s.completedAt ? 'check' : SESSION_ICON[s.session]} size={16} />
                {!s.ready ? `No ${SESSION[s.session].name.toLowerCase()} yet` : s.session === 'videos' ? `${s.count} ${s.count === 1 ? 'video' : 'videos'}` : SESSION[s.session].name}
                {s.completedAt && <span className="sr-only">, finished</span>}
              </span>
            ))}
          </span>
        )}
        <span className={`ch-state is-${c.status}`}>{c.status === 'started' ? `${c.percent}% prepared` : STATUS[c.status]}{here && <em>{c.status === 'started' ? 'Carry on here' : 'Start here'}<Icon name="arrow" size={16} className="arrow" /></em>}</span>
      </span>
    </>
  );
  return c.status === 'soon' ? <div className="ch-row is-soon">{inside}</div> : <Link className={`ch-row${here ? ' is-here' : ''}`} to={`/piverse/training/chapters/${c.id}`}>{inside}</Link>;
}
