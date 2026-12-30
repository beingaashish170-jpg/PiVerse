import { useWorld } from '../../world/stage';
import PiVersePage from './PiVersePage';
import VillagePage from './VillagePage';

/** PiVerse home: the 3D village, or the drawn bus on devices that can't show it. */
export default function HomePage() {
  return useWorld() ? <VillagePage /> : <PiVersePage />;
}
