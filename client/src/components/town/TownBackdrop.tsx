import type { ReactNode } from 'react';
import Hillside from './Hillside';
import Mountains from './Mountains';
import PrayerFlags from './PrayerFlags';
import Terrace from './Terrace';

/** A strip of the backdrop with mirrored copies on both sides, so a window wider than the drawing shows more of the town instead of cropping its top. */
const Wide = ({ children }: { children: ReactNode }) => (
  <>
    <g transform="scale(-1 1)">{children}</g>
    {children}
    <g transform="translate(2400 0) scale(-1 1)">{children}</g>
  </>
);

/**
 * Everything behind the square, only to look at: the sunset sky over the Himalaya, the town on the hill, prayer
 * flags, and the raised stone terrace with its stairs, trees and flag. The drawing is sized by height (see .pv-sky),
 * so it is never cropped at the top; its mirrored copies fill any extra width.
 */
export default function TownBackdrop() {
  return (
    <>
      <svg className="pv-sky" viewBox="0 0 1200 260" aria-hidden="true">
        <Wide><Mountains /><Hillside /><PrayerFlags /></Wide>
      </svg>
      <Terrace />
    </>
  );
}
