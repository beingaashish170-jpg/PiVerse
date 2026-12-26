import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ROLES } from '../api';
import { useSession } from '../useSession';
import { Brand } from './Brand';

const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  team: 'M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zM8 12a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm8 2c-3 0-7 1.5-7 4v2h14v-2c0-2.5-4-4-7-4zM8 14c-.5 0-1 0-1.6.1C4.3 14.5 1 15.5 1 18v2h6v-2c0-1.5.7-2.8 2-3.7z',
};
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;

/** The signed-in frame: the night sidebar (a slide-over menu on small screens) and the page. */
export function Shell({ children }: { children: ReactNode }) {
  const session = useSession();
  const { pathname } = useLocation();
  // the menu belongs to the page it was opened on, so choosing a page closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean) => {
    setOpenOn(v ? pathname : null);
    if (v) requestAnimationFrame(() => document.querySelector<HTMLElement>('.nav a')?.focus()); // move focus into the opened menu
  };
  if (session.status !== 'in') return null;
  const { staff } = session;
  return (
    <div className={`shell${open ? ' open' : ''}`} onKeyDown={(e) => { if (open && e.key === 'Escape') setOpen(false); }}>
      <header className="topbar">
        <Brand />
        <button type="button" className="menu" aria-expanded={open} aria-controls="side" onClick={() => setOpen(!open)}>Menu</button>
      </header>
      {open && <button type="button" className="scrim" aria-label="Close the menu" onClick={() => setOpen(false)} />}
      <nav className="side" id="side" aria-label="Admin">
        <Brand />
        <div className="nav">
          <NavLink to="/" end><Icon d={ICONS.home} />Home</NavLink>
          {staff.role === 'admin' && <NavLink to="/team"><Icon d={ICONS.team} />Team</NavLink>}
        </div>
        <div className="me">
          <div><b>{staff.name}</b><span>{ROLES[staff.role].label} · {staff.email}</span></div>
          <button type="button" className="btn small" onClick={() => void session.signOut()}>Sign out</button>
        </div>
      </nav>
      <main className="page">{children}</main>
    </div>
  );
}
