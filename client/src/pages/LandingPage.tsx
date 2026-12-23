import { useCallback, useState } from 'react';
import Intro from '../components/landingpage/Intro';
import { introSeen } from '../components/landingpage/motion';
import { prefersReduced } from '../components/landingpage/motion';
import Deck, { type SlideRender } from '../components/landingpage/deck/Deck';
import Dawn from '../components/landingpage/deck/slides/Dawn';
import Universe from '../components/landingpage/deck/slides/Universe';
import Climb from '../components/landingpage/deck/slides/Climb';
import Bujhne from '../components/landingpage/deck/slides/Bujhne';
import Exams from '../components/landingpage/deck/slides/Exams';
import Summit from '../components/landingpage/deck/slides/Summit';

/** Your intro video, served from public/. Change this path to use a different file. */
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
 * The landing page: the branded intro video, then six full-screen stops on one Himalayan stage.
 * The intro plays once per session; reduced motion skips it. The deck only starts moving
 * (and auto-advancing) once the intro has opened, so nothing interrupts the video.
 */
export default function LandingPage() {
  const [intro, setIntro] = useState(() => !introSeen() && !prefersReduced());
  const [ready, setReady] = useState(() => !intro);

  const onOpen = useCallback(() => setReady(true), []);
  const onDone = useCallback(() => setIntro(false), []);

  return (
    <>
      {intro && <Intro src={INTRO_VIDEO} onOpen={onOpen} onDone={onDone} />}
      <main id="main" inert={intro && !ready}>
        <Deck ready={ready} slides={SLIDES} />
      </main>
    </>
  );
}
