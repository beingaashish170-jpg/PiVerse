import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Logo } from '../landingpage/Logo';
import { useAuth } from '../../features/auth';
import { learn } from '../../features/learning/content';
import { useLoad } from '../../features/learning/useLoad';
import Icon from './Icon';

/** Profile button with a small menu: Settings, About, Log out. Closes on Escape or an outside click. */
function ProfileMenu() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (!user) return null;
  return (
    <div className="pmenu" ref={box}>
      <button className="pm-btn" aria-expanded={open} aria-haspopup="menu" aria-label={`Account menu for ${user.name}`} onClick={() => setOpen(!open)}>
        {user.photo ? <img className="pm-photo" src={user.photo} alt="" /> : <span className="pm-initial" aria-hidden="true">{[...user.name.trim()][0]?.toUpperCase() ?? '?'}</span>}
      </button>
      {open && (
        <div className="pm-pop" role="menu">
          <p className="pm-name">{user.name}<span>{user.email}</span></p>
          <Link role="menuitem" to="/piverse/office" onClick={() => setOpen(false)}><Icon name="settings" size={18} />Settings</Link>
          <Link role="menuitem" to="/about" onClick={() => setOpen(false)}><Icon name="info" size={18} />About PIVERSE</Link>
          <button role="menuitem" onClick={async () => { await logout(); nav('/'); }}><Icon name="logout" size={18} />Log out</button>
        </div>
      )}
    </div>
  );
}

/** Where an inner page sits in PiVerse: its name, and the place the zoom back out should start from. */
export type Place = { id: string; en: string; ne: string };

/**
 * Student layout: a top bar (logo, streak, XP, profile). Inside a place (`place` set) the bar leads with
 * "Back to PiVerse", which zooms back out to the square from that place. `fill` makes the page exactly one
 * screen tall with no scroll and no top bar, for the PiVerse square itself. Pages that already know the student's XP
 * pass it; the rest leave it to the bar.
 */
export default function AppShell({ streak, xp, place, fill = false, children }: { streak?: number; xp?: number; place?: Place; fill?: boolean; children: ReactNode }) {
  const own = useLoad(fill || xp !== undefined ? undefined : 'xp', learn.xp, '').data?.xp;
  return (
    <div className={`app${fill ? ' app-fill' : ''}`}>
      {!fill && <a className="skiplink" href="#app-main">Skip to content</a>}
      {!fill && <header className="topbar">
        <div className="tb-in">
          {place
            ? <Link className="tb-back" to="/piverse" state={{ back: place.id }}><Icon name="chevron" size={20} className="flip" />PiVerse</Link>
            : <span className="tb-logo"><Logo to="/piverse" /></span>}
          {place && <p className="tb-place"><b>{place.en}</b><span lang="ne">{place.ne}</span></p>}
          <div className="tb-right">
            <span className="tb-chip streak" title="Streak"><Icon name="flame" size={18} className="flame" /><b className="num">{streak ?? '–'}</b><span className="sr-only">day streak</span></span>
            <span className="tb-chip xp" title="Total XP"><Icon name="xp" size={18} /><b className="num">{xp ?? own ?? '–'}</b><span className="sr-only">XP</span></span>
            <ProfileMenu />
          </div>
        </div>
      </header>}
      <main id="app-main" className={`app-main${place ? ' place-page' : ''}`}>{children}</main>
    </div>
  );
}
