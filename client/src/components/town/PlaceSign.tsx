import type { PlaceId } from '../../pages/piverse/placeList';
import Icon, { type IconName } from '../app/Icon';

const ICON: Record<PlaceId | 'gate', IconName> = { tickets: 'bus', board: 'trophy', tea: 'tea', medals: 'medal', office: 'settings', gate: 'logout' };

/**
 * What hangs at each place in the village, and no two are alike: the tea shop's board swings from its bracket, the medal
 * shop has a medal on a ribbon, the leaderboard is this morning's paper, the office an enamel plate, the driver his
 * route plate, and the way out an arrow. The words are the same size everywhere, so they read as one set.
 */
export default function PlaceSign({ id, en, ne }: { id: PlaceId | 'gate'; en: string; ne: string }) {
  return (
    <span className={`sg is-${id}`}>
      {id === 'tea' && <i className="sg-ropes" aria-hidden="true" />}
      {id === 'medals' && <i className="sg-medal" aria-hidden="true"><Icon name="star" size={16} /></i>}
      <span className="sg-face">
        {id === 'tea' && <svg className="sg-cup" viewBox="0 0 26 30" width="22" height="26" aria-hidden="true"><path className="sg-steam" d="M10 9q-3-3 0-5M16 9q3-3 0-5" fill="none" stroke="#FFF6E2" strokeWidth="1.8" strokeLinecap="round" /><path d="M5 11h16l-2 17H7z" fill="#DCE8F2" /><path d="M6 15h14l-1.400 11.500H7.400z" fill="#C97F3D" /></svg>}
        {(id === 'tickets' || id === 'office' || id === 'gate') && <Icon name={ICON[id]} size={20} />}
        <span className="sg-t"><b>{en}</b><span lang="ne">{ne}</span></span>
        {id === 'board' && <i className="sg-print" aria-hidden="true"><i /><i /><i /></i>}
      </span>
    </span>
  );
}
