import type { ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import { useWorld } from '../../world/stage';
import { GuideFigure, GuideHead, type Mood } from '../learning/Trail';

/** The student's guide, walking the school with them: what they say changes with what the student is looking at. In the 3D school they are there in person. */
export default function Guide({ id, mood = 'idle', say, children }: { id: GuideId; mood?: Mood; /** a new key is a new sentence */ say: ReactNode; children?: ReactNode }) {
  const world = useWorld();
  return (
    <aside className={`tg${world ? '' : ' is-drawn'}`} aria-label="Your guide">
      {world ? <GuideHead id={id} /> : <GuideFigure id={id} mood={mood} />}
      <div className="tg-say"><p role="status">{say}</p>{children}</div>
    </aside>
  );
}
