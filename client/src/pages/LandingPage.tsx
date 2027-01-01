import { useCallback, useState } from 'react';
import Intro from '../components/landingpage/Intro';
import Tale from '../components/landingpage/Tale';
import { introSeen } from '../components/landingpage/motion';
import { prefersReduced } from '../components/landingpage/motion';
import Deck, { type SlideRender } from '../components/landingpage/deck/Deck';
import Dawn from '../components/landingpage/deck/slides/Dawn';
import Universe from '../components/landingpage/deck/slides/Universe';
import Climb from '../components/landingpage/deck/slides/Climb';
import Bujhne from '../components/landingpage/deck/slides/Bujhne';
import Exams from '../components/landingpage/deck/slides/Exams';
import Summit from '../components/landingpage/deck/slides/Summit';
import { useWorld } from '../world/stage';

/** For devices that cannot draw the valley: your intro video, served from public/. Change this path to use a different file. */
const INTRO_VIDEO = '/videos/intro.mp4';

/** Same order as SLIDES in deck/scenes.ts. */
const SLIDES: SlideRender[] = [
  (on) => <Dawn active={on} />,
  (on) => <Universe active={on} />,
  (on) => <Climb active={on} />,
  (on) => <Bujhne active={on} />,
  (on) => <Exams active={on} />,
  (on) => <Summit active={on} />,
];

/**
 * The landing page: one take through the valley. A short story on the road in, then six stops the camera flies to without
 * a cut. Without 3D: the branded intro video and the drawn stops. The opening plays once per session; reduced motion skips it. The deck only starts moving
 * (and auto-advancing) once the intro has opened, so nothing interrupts the video.
 */
export default function LandingPage() {
  const [intro, setIntro] = useState(() => !introSeen() && !prefersReduced());
  const [ready, setReady] = useState(() => !intro);
  const world = useWorld(), [told] = useState(world); // a valley that gives up in the middle of the story isn't followed by a video

  const onOpen = useCallback(() => setReady(true), []);
  const onDone = useCallback(() => { setReady(true); setIntro(false); }, []);

  return (
    <>
      {intro && (told ? <Tale onDone={onDone} /> : <Intro src={INTRO_VIDEO} onOpen={onOpen} onDone={onDone} />)}
      <main id="main" inert={intro && !ready}>
        <Deck ready={ready} slides={SLIDES} />
      </main>
    </>
  );
}
