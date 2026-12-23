import { Link } from 'react-router-dom';
import Icon from '../../components/app/Icon';
import type { Activity } from '../../features/learning';

const when = (iso: string) => {
  const h = (Date.now() - new Date(iso).getTime()) / 3600e3;
  if (h < 1) return 'Just now';
  if (h < 24) return `${Math.floor(h)} h ago`;
  if (h < 48) return 'Yesterday';
  return `${Math.floor(h / 24)} days ago`;
};

/** Recent activity, newest first. The empty state tells a new student what will appear here. */
export default function ActivityList({ items }: { items: Activity[] }) {
  return (
    <section className="activity" aria-labelledby="act-h">
      <div className="side-head"><h2 id="act-h" className="h3">Recent rides</h2><Link to="/activity" className="cc-link">Your Activity</Link></div>
      {items.length ? (
        <ol className="act-list">
          {items.slice(0, 4).map((a) => (
            <li key={a.id}>
              <span className={`act-ico k-${a.kind}`}><Icon name={a.kind === 'boss' ? 'boss' : 'check'} size={16} /></span>
              <span className="act-txt"><b>{a.title}</b><span>{a.detail} · {when(a.at)}</span></span>
              {a.xp && <span className="act-xp">+{a.xp} XP</span>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">Finished levels and boss tests show up here, with the XP they earned. Your first one is one stop away.</p>
      )}
    </section>
  );
}
