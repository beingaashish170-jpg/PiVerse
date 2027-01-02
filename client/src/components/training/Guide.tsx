import { useRef, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import { useVoice } from '../../features/sound/sound';
import { useWorld } from '../../world/stage';
import { helperOf } from '../illustrations/studentIds';
import { GuideFigure, GuideHead, type Mood } from '../learning/Trail';

/** The student's helper in the school: what they say changes with what the student is looking at. `id`: the student's own character. */
export default function Guide({ id, mood = 'idle', say, name, children }: { id: GuideId; mood?: Mood; /** a new key is a new sentence */ say: ReactNode; /** the student's first name, if the words have it in them */ name?: string; children?: ReactNode }) {
  const world = useWorld(), { id: helper, voice } = helperOf(id), words = useRef<HTMLParagraphElement>(null);
  useVoice(words, voice, { name });
  return (
    <aside className={`tg${world ? '' : ' is-drawn'}`} aria-label="Your guide">
      {world ? <GuideHead id={helper} /> : <GuideFigure id={helper} mood={mood} />}
      <div className="tg-say"><p ref={words} role="status">{say}</p>{children}</div>
    </aside>
  );
}
