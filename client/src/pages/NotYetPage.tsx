import { Link, useLocation } from 'react-router-dom';
import AppShell from '../components/app/AppShell';
import Icon from '../components/app/Icon';
import { useAuth } from '../features/auth';
import { useScene } from '../world/stage';

const NAMES: [RegExp, string][] = [
  [/^\/levels\//, 'Level player'], [/^\/chapters\/[^/]+\/boss/, 'Boss test'], [/^\/chapters\//, 'Level map'],
  [/^\/subjects\//, 'Chapter map'], [/^\/courses/, 'Your Courses'], [/^\/activity/, 'Your Activity'],
  [/^\/settings/, 'Settings'], [/^\/saved/, 'Saved'], [/^\/profile/, 'Profile'], [/^\/leaderboard/, 'Leaderboard'],
];

/** Shown for student pages that are planned but not built yet, so every link on Home leads somewhere honest. */
export default function NotYetPage() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  useScene(user ? { shot: 'rest', guide: user.profile.guide } : null);
  const name = NAMES.find(([r]) => r.test(pathname))?.[1] ?? 'This page';
  return (
    <AppShell>
      <div className="notyet">
        <span className="ny-ico" aria-hidden="true"><Icon name="clock" size={34} /></span>
        <h1 className="h2">{name} is the next stop we’re building.</h1>
        <p>It isn’t open yet. Your progress is saved, so nothing is lost while you wait.</p>
        <Link className="btn btn-night" to="/piverse">Back to PiVerse <Icon name="arrow" size={18} /></Link>
      </div>
    </AppShell>
  );
}
