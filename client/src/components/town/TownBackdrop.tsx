import Hillside from './Hillside';
import Mountains from './Mountains';
import PrayerFlags from './PrayerFlags';
import Terrace from './Terrace';

/**
 * Everything behind the square, only to look at: the sunset sky over the Himalaya, the town on the hill, prayer
 * flags, and the raised stone terrace with its stairs, trees and flag. The sky colour and the plaza's flagstones
 * come from piverse.css and assets/town/*.svg.
 */
export default function TownBackdrop() {
  return (
    <>
      <svg className="pv-sky" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <Mountains />
        <Hillside />
        <PrayerFlags />
      </svg>
      <Terrace />
    </>
  );
}
