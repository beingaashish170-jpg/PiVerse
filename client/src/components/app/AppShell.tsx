import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Logo } from '../landingpage/Logo';
import { useAuth } from '../../features/auth';
import { useProgress } from '../../features/learning/progress';
import { usePrefs } from '../../features/settings/prefs';
import SoundButton from '../../features/sound/SoundButton';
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
 * screen tall with no scroll and no top bar; `chips` puts streak, XP, music and profile in the corner of the scene, without a bar.
 * Pages that have fresher XP than the bar's own pass it.
 */
export default function AppShell({ xp, place, fill = false, chips = false, children }: { xp?: number; place?: Place; fill?: boolean; chips?: boolean; children: ReactNode }) {
  const { stats } = usePrefs();
  const bar = !fill, mine = useProgress(bar || chips).data;
  const mineNow = (
    <div className="tb-right">
      {stats && <><span className="tb-chip streak" title="Streak"><Icon name="flame" size={18} className="flame" /><b className="num">{mine?.streak.now ?? '–'}</b><span className="sr-only">day streak</span></span>
      <span className="tb-chip xp" title="Total XP"><Icon name="xp" size={18} /><b className="num">{xp ?? mine?.xp ?? '–'}</b><span className="sr-only">XP</span></span></>}
      <SoundButton />
      <ProfileMenu />
    </div>
  );
  return (
    <div className={`app${fill ? ' app-fill' : ''}`}>
      {bar && <a className="skiplink" href="#app-main">Skip to content</a>}
      {bar && <header className="topbar">
        <div className="tb-in">
          {place
            ? <Link className="tb-back" to="/piverse" state={{ back: place.id }}><Icon name="chevron" size={18} className="flip" /><Icon name="bus" size={20} />PiVerse</Link>
            : <span className="tb-logo"><Logo to="/piverse" /></span>}
          {place && <p className="tb-place"><b>{place.en}</b><span lang="ne">{place.ne}</span></p>}
          {mineNow}
        </div>
      </header>}
      {chips && <div className="app-chips">{mineNow}</div>}
      <main id="app-main" className={`app-main${place ? ' place-page' : ''}`}>{children}</main>
    </div>
  );
}
