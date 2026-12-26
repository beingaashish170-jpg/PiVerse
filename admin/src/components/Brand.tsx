import { Link } from 'react-router-dom';

/** Same mark and wordmark as client/src/components/landingpage/Logo.tsx. The PiVerse mark (the world cut open by π, the Himalaya on top) and wordmark, with an Admin tag. */
export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link className="brand" to={to} aria-label="PiVerse Admin, home">
      <svg viewBox="0 0 120 112" aria-hidden="true">
        <path className="mark-peak" d="M14 46 44 9l14 18 10-12 38 31z" />
        <path className="mark-bowl" d="M6 52h108a54 54 0 0 1-108 0z" />
        <rect className="mark-pi" x="38" y="52" width="14" height="36" rx="7" />
        <path className="mark-pi" d="M68 52h14v22a8 8 0 0 0 8 8h2v8h-6a18 18 0 0 1-18-18z" />
      </svg>
      <b className="wordmark" aria-hidden="true"><span>p</span><span className="wm-i">ı<svg viewBox="0 0 12 8"><path d="M0 8 6 0l6 8z" /></svg></span><span>verse</span></b>
      <small>Admin</small>
    </Link>
  );
}
