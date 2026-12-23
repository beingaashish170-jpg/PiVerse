import { Link } from 'react-router-dom';
import Icon from '../../components/app/Icon';
import { BOSS_PASS_MARK } from '../../data/grade11Maths';
import type { NextBoss } from '../../features/learning';

/** The boss test at the end of the current chapter: ready, or how many levels are left, plus the early option. */
export default function BossCard({ b }: { b: NonNullable<NextBoss> }) {
  const ready = b.status === 'ready';
  return (
    <section className="boss-card" aria-labelledby="boss-h">
      <span className="bc-ring" aria-hidden="true"><Icon name="boss" size={30} /></span>
      <div className="bc-text">
        <h2 id="boss-h" className="bc-h">Boss test: {b.code} {b.title}</h2>
        <p>{ready ? `You're ready. Score ${BOSS_PASS_MARK}% or more to open the next chapter.` : `${b.levelsLeft} ${b.levelsLeft === 1 ? 'level' : 'levels'} to go before this boss test. Pass mark ${BOSS_PASS_MARK}%.`}</p>
      </div>
      <div className="bc-actions">
        {ready
          ? <Link className="btn btn-glow sm" to={`/chapters/${b.chapterId}/boss`}>Start boss test <Icon name="arrow" size={16} /></Link>
          : <Link className="bc-early" to={`/chapters/${b.chapterId}/boss`}>Know it already? Take the boss test early</Link>}
      </div>
    </section>
  );
}
