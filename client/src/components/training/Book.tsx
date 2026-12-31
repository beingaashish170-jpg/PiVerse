import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Centre } from '../../features/learning/training';
import { prefersReduced } from '../landingpage/motion';
import { coverOf } from './covers';

export type Subject = Centre['grades'][number]['subjects'][number];

export function Cover({ s }: { s: { name: string; appKey?: string | null } }) {
  return <svg className="sb-art" viewBox="0 0 120 92" aria-hidden="true" focusable="false">{coverOf(s).art}</svg>;
}

/** A subject as a book: lifted from the shelf when pointed at, opened when chosen. One that is still being written has a plain cover, tied with string. */
export default function Book({ s, i, onLook, onOpen, opening }: { s: Subject; i: number; onLook?: (s: Subject | null) => void; onOpen?: (s: Subject) => void; /** the book being opened, if any */ opening?: string | null }) {
  const nav = useNavigate(), to = `/piverse/training/subjects/${s.id}`;
  const [gone, setGone] = useState(false);
  useEffect(() => { if (!gone) return; const t = window.setTimeout(() => nav(to), 430); return () => window.clearTimeout(t); }, [gone, nav, to]); // walking out before it is open keeps the student out
  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || prefersReduced()) return; // a new tab, or no show: the plain link
    e.preventDefault(); if (gone) return;
    setGone(true); onOpen?.(s);
  };
  const look = { onPointerEnter: () => onLook?.(s), onPointerLeave: () => onLook?.(null), onFocus: () => onLook?.(s), onBlur: () => onLook?.(null) };
  const inside = (
    <span className="sb-in">
      <span className="sb-pages" aria-hidden="true"><i /><i /><i /></span>
      <span className="sb-cover">
        <Cover s={s} />
        <span className="sb-label"><b>{s.name}</b>{s.nameNe && <span className="sb-ne" lang="ne">{s.nameNe}</span>}</span>
        <small>{s.chapters ? `${s.chapters} ${s.chapters === 1 ? 'chapter' : 'chapters'} ready` : 'Being written'}</small>
        {s.mine && s.chapters > 0 && <span className="sb-mark">Yours</span>}
      </span>
    </span>
  );
  const style = { '--cover': coverOf(s).cloth, '--i': Math.min(i, 6) } as CSSProperties;
  return s.chapters ? <Link className={`sb${opening === s.id ? ' is-out' : ''}`} style={style} to={to} onClick={open} {...look}>{inside}</Link> : <div className="sb is-blank" style={style} {...look}>{inside}</div>;
}
