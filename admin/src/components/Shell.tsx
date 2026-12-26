import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ROLES } from '../api';
import { useSession } from '../useSession';
import { Brand } from './Brand';
import { Icon } from './Icon';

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
          <NavLink to="/" end><Icon name="home" />Home</NavLink>
          <NavLink to="/curriculum"><Icon name="curriculum" />Curriculum</NavLink>
          <NavLink to="/converter"><Icon name="convert" />Converter</NavLink>
          {staff.role === 'admin' && <NavLink to="/team"><Icon name="team" />Team</NavLink>}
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
