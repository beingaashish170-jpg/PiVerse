import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import SubjectMark from '../../components/landingpage/SubjectMark';
import { SUBJECTS, ne } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import { useHome } from '../../features/learning';
import ActivityList from '../home/ActivityList';
import BossCard from '../home/BossCard';
import BusPark from '../home/BusPark';
import ChapterRoute from '../home/ChapterRoute';
import ContinueCard from '../home/ContinueCard';
import HomeSkeleton from '../home/HomeSkeleton';
import TodayTicket from '../home/TodayTicket';
import { placeOf } from './placeList';

/**
 * The ticket counter: a ticket for each subject the student picked at sign-up, then the open route itself
 * (continue, chapters, boss test, today's numbers, recent rides).
 */
export default function TicketCounterPage() {
  const { user } = useAuth();
  const home = useHome();
  if (!user) return null;
  const d = home.data;
  const open = (s: string) => !!d && s === 'maths' && user.profile.grade === d.course.grade;

  return (
    <AppShell streak={d?.stats.streakDays} xp={d?.stats.xp} place={placeOf('tickets')}>
      {home.status === 'loading' && !d && <HomeSkeleton />}
      {home.status === 'error' && (
        <div className="home home-error" role="alert">
          <h1 className="h2">Your route didn’t load.</h1>
          <p>{home.error}</p>
          <button className="btn btn-night" onClick={home.reload}>Try again</button>
        </div>
      )}
      {d && (
        <div className="home">
          <header className="greet">
            <h1 className="greet-h">Your tickets</h1>
            <p className="greet-p"><span lang="ne">कक्षा {ne(user.profile.grade)}</span> · the subjects you picked</p>
          </header>
          <ul className="tk-row">
            {user.profile.subjects.map((s) => (
              <li key={s}>
                {open(s)
                  ? <a className="tk-sub is-open" href="#route"><SubjectMark id={s} /><span><b>{SUBJECTS[s].en}</b><span lang="ne">{SUBJECTS[s].ne}</span></span><em>Open</em></a>
                  : <span className="tk-sub"><SubjectMark id={s} /><span><b>{SUBJECTS[s].en}</b><span lang="ne">{SUBJECTS[s].ne}</span></span><em><Icon name="clock" size={14} />Soon</em></span>}
              </li>
            ))}
          </ul>
          {!user.profile.subjects.some(open) && (
            <p className="notice"><Icon name="info" size={20} />
              <span>Your subjects are on the way. Grade 11 Mathematics is the open route for now, so you can start riding today.</span>
            </p>
          )}
          <div className="home-grid" id="route">
            <div className="home-main">
              <ContinueCard c={d.continue} guide={user.profile.guide} />
              <ChapterRoute units={d.units} />
            </div>
            <div className="home-side">
              <TodayTicket s={d.stats} />
              {d.nextBoss && <BossCard b={d.nextBoss} />}
              <ActivityList items={d.activity} />
            </div>
          </div>
          <BusPark grade={user.profile.grade} />
        </div>
      )}
    </AppShell>
  );
}
