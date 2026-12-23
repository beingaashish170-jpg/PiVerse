import { type CSSProperties, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/app/Icon';
import { MicrobusShape } from '../../components/landingpage/ui';
import type { ChapterView, UnitView } from '../../features/learning';

const prevTitle = (units: UnitView[], ch: ChapterView) => {
  const all = units.flatMap((u) => u.chapters);
  const i = all.findIndex((c) => c.id === ch.id);
  const p = all.slice(0, i).reverse().find((c) => c.status !== 'locked' && c.code !== ch.code);
  return p ? `${p.code} ${p.title}` : 'the previous chapter';
};

function ChapterStop({ c, units }: { c: ChapterView; units: UnitView[] }) {
  const [shake, setShake] = useState(0);
  const [msg, setMsg] = useState(false);
  const body = (
    <>
      <span className="cs-dot" aria-hidden="true">{c.status === 'done' ? <Icon name="check" size={14} /> : c.status === 'locked' ? <Icon name="lock" size={12} /> : null}</span>
      <span className="cs-main">
        <span className="cs-title"><span className="cs-code">{c.code}</span> {c.title}</span>
        <span className="cs-sub">
          {c.status === 'locked' ? 'Locked' : <>
            <span className="cs-lv" aria-label={`${c.levelsDone} of ${c.levels} levels`}>{Array.from({ length: c.levels }, (_, i) => <i key={i} className={i < c.levelsDone ? 'on' : ''} />)}</span>
            {c.stars > 0 && <span className="cs-stars"><Icon name="star" size={13} />{c.stars}</span>}
            <span className={`cs-boss b-${c.boss}`}>{c.boss === 'passed' ? 'Boss passed' : c.boss === 'ready' ? 'Boss test ready' : 'Boss test'}</span>
          </>}
        </span>
      </span>
      {c.status !== 'locked' && <Icon name="chevron" size={18} className="cs-go" />}
    </>
  );
  return (
    <li className={`cstop s-${c.status}`}>
      {c.status === 'current' && <svg className="cs-bus" viewBox="0 0 32 34" aria-hidden="true"><MicrobusShape /></svg>}
      {c.status === 'locked' ? (
        <>
          <button type="button" className="cs-row" key={shake} data-shake={shake > 0 || undefined} aria-expanded={msg} onClick={() => { setShake((n) => n + 1); setMsg(true); }}>{body}</button>
          {msg && <p className="cs-msg" role="status">Pass the boss test of {prevTitle(units, c)} to open this chapter.</p>}
        </>
      ) : (
        <Link className="cs-row" to={`/chapters/${c.id}`} aria-current={c.status === 'current' ? 'step' : undefined}>{body}</Link>
      )}
    </li>
  );
}

/** One unit: a button that opens its list of chapter stops. */
function Unit({ u, units, isOpen, onToggle }: { u: UnitView; units: UnitView[]; isOpen: boolean; onToggle: () => void }) {
  const done = u.chapters.filter((c) => c.status === 'done').length;
  return (
    <div className={`unit${isOpen ? ' open' : ''}`}>
      <button type="button" className="unit-h" aria-expanded={isOpen} onClick={onToggle}>
        <span className="unit-n" aria-hidden="true">{u.n}</span>
        <span className="unit-name"><b>{u.en}</b><span lang="ne">{u.ne}</span></span>
        <span className="unit-meta">{done} of {u.chapters.length} done</span>
        <Icon name="chevron" size={18} className="unit-chev" />
      </button>
      <div className="unit-body" {...(!isOpen && { inert: true })}><div><ol className="stops">{u.chapters.map((c) => <ChapterStop key={c.id} c={c} units={units} />)}</ol></div></div>
    </div>
  );
}

/**
 * The Grade 11 Mathematics route: a strip of the seven units with the bus at the current one,
 * then each unit as a section of stops. Unit 7 is a fork: the school picks one option.
 */
export default function ChapterRoute({ units }: { units: UnitView[] }) {
  const main = units.filter((u) => !u.option);
  const fork = units.filter((u) => u.option);
  const curUnit = units.find((u) => u.chapters.some((c) => c.status === 'current'))?.id ?? units[0].id;
  const [open, setOpen] = useState<Record<string, boolean>>({ [curUnit]: true });
  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));
  const strip = [...main, { ...fork[0], en: 'Unit 7' }];
  const curIndex = strip.findIndex((u) => u.id === curUnit || (u.option && fork.some((f) => f.id === curUnit)));

  return (
    <section className="route" aria-labelledby="route-h" data-tour="route">
      <div className="route-head">
        <h2 id="route-h" className="h2">Your route: Grade 11 Mathematics</h2>
        <Link className="cc-link" to="/subjects/math">Full chapter map</Link>
      </div>
      <div className="ustrip" style={{ '--n': strip.length, '--at': curIndex } as CSSProperties} aria-hidden="true">
        {strip.map((u, i) => {
          const chs = u.option ? fork.flatMap((f) => f.chapters) : u.chapters;
          const f = chs.filter((c) => c.status === 'done').length / chs.length;
          return <span key={u.id} className={`us-seg${i === curIndex ? ' cur' : ''}`}><i style={{ transform: `scaleX(${u.option ? Math.max(...fork.map((x) => x.chapters.filter((c) => c.status === 'done').length / x.chapters.length)) : f})` }} /><em>{u.option ? 'Unit 7' : u.en}</em></span>;
        })}
        <svg className="us-bus" viewBox="0 0 32 34"><MicrobusShape /></svg>
      </div>
      <div className="units">
        {main.map((u) => <Unit key={u.id} u={u} units={units} isOpen={open[u.id] ?? false} onToggle={() => toggle(u.id)} />)}
        <div className="fork">
          <p className="fork-h"><Icon name="fork" size={20} /> Unit 7 has two options. Your school picks one.</p>
          <div className="fork-opts">{fork.map((u) => <Unit key={u.id} u={u} units={units} isOpen={open[u.id] ?? false} onToggle={() => toggle(u.id)} />)}</div>
        </div>
      </div>
    </section>
  );
}
