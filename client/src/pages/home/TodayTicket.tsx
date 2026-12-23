import { CountUp } from '../../components/landingpage/ui';
import Icon from '../../components/app/Icon';
import { ne } from '../../data/curriculum';
import type { Stats } from '../../features/learning';

/** Today at a glance, on one ticket stub: streak, XP, today's minutes against the daily goal, chapters done. */
export default function TodayTicket({ s }: { s: Stats }) {
  const goal = Math.min(1, s.goalMinutes ? s.minutesToday / s.goalMinutes : 0);
  return (
    <section className="today" aria-labelledby="today-h" data-tour="today">
      <h2 id="today-h" className="sr-only">Today</h2>
      <div className="td-cell td-streak">
        <Icon name="flame" size={26} className={`flame${s.streakDays ? ' lit' : ''}`} />
        <span><b className="num">{s.streakDays ? <CountUp to={s.streakDays} duration={600} /> : 0}</b> {s.streakDays === 1 ? 'day' : 'days'}<small>{s.streakDays ? <><span lang="ne">{ne(s.streakDays)} दिन</span> streak</> : 'Finish a level to start a streak'}</small></span>
      </div>
      <div className="td-cell td-xp">
        <Icon name="xp" size={24} />
        <span><b className="num">{s.xp ? <CountUp to={s.xp} duration={900} /> : 0}</b> XP<small>{s.xpToday ? `+${s.xpToday} today` : 'Earn XP at every stop'}</small></span>
      </div>
      <div className="td-cell td-goal">
        <Icon name="clock" size={24} />
        <span className="td-goal-txt"><b className="num">{s.minutesToday}</b> of {s.goalMinutes} min today
          <span className="td-bar" role="progressbar" aria-valuemin={0} aria-valuemax={s.goalMinutes} aria-valuenow={s.minutesToday} aria-label="Daily goal"><i style={{ transform: `scaleX(${goal})` }} /></span>
        </span>
      </div>
      <div className="td-cell td-ch">
        <Icon name="courses" size={24} />
        <span><b className="num">{s.chaptersDone}</b> of {s.chaptersTotal} chapters<small>Grade 11 Mathematics</small></span>
      </div>
    </section>
  );
}
