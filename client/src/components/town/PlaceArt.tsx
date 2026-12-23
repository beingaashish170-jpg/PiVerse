import type { ReactElement } from 'react';
import type { PlaceId } from '../../pages/piverse/placeList';
import ChiyaPasal from './ChiyaPasal';
import Leaderboard from './Leaderboard';
import MedalShop from './MedalShop';
import Office from './Office';
import TicketCounter from './TicketCounter';

const DRAW: Record<PlaceId, () => ReactElement> = { board: Leaderboard, medals: MedalShop, tea: ChiyaPasal, tickets: TicketCounter, office: Office };

/** The drawing of one of the five places, for the square and for the head of its own page. */
export default function PlaceArt({ id }: { id: PlaceId }) {
  const D = DRAW[id];
  return <span className={`pl-art pl-${id}`} aria-hidden="true"><D /></span>;
}
