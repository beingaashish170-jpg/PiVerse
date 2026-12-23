import { Link } from 'react-router-dom';
/**
 * The Piverse mark: the world (a bowl) cut open by π, with the Himalaya on top.
 * The gold peak is the moment it clicks; the same peak sits over the i in the wordmark.
 * Drawn in a 120x112 box. Parts carry classes so the intro and hero can animate them.
 */
export function Mark({ className = '', title }: { className?: string; title?: string }) {
  return (
    <svg className={`mark ${className}`} viewBox="0 0 120 112" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path className="mark-peak" pathLength="1" d="M14 46 44 9l14 18 10-12 38 31z" />
      <path className="mark-bowl" d="M6 52h108a54 54 0 0 1-108 0z" />
      <rect className="mark-pi" x="38" y="52" width="14" height="36" rx="7" />
      <path className="mark-pi" d="M68 52h14v22a8 8 0 0 0 8 8h2v8h-6a18 18 0 0 1-18-18z" />
    </svg>
  );
}

/** Wordmark: lowercase, the dot of the i replaced by the gold peak. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`} aria-hidden="true">
      <span>p</span><span className="wm-i">ı<svg viewBox="0 0 12 8"><path d="M0 8 6 0l6 8z" /></svg></span><span>verse</span>
    </span>
  );
}

export function Logo({ tone = 'night', to = '/' }: { tone?: 'night' | 'snow'; to?: string }) {
  return (
    <Link className={`logo logo-${tone}`} to={to} aria-label="PIVERSE home">
      <Mark />
      <Wordmark />
    </Link>
  );
}
