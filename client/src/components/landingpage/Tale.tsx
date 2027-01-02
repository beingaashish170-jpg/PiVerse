import { useEffect, useRef, useSyncExternalStore } from 'react';
import { stage, useTale, useWorldStatus } from '../../world/stage';
import { say, sound } from '../../features/sound/sound';
import Icon from '../app/Icon';
import { rememberIntro } from './motion';

/** What the student says: recorded (public/audio/voice/student), and always shown as a subtitle. */
const LINES = [
  'किन भगवान्, किन? यति धेरै प्रयास गर्दा पनि म पढाइमा राम्रो हुन किन सकिरहेको छैन?',
  'म के गरूँ अब? जति पढे पनि केही बुझ्नै सक्दिनँ।',
];

/** The opening story's words and its way out. The story itself plays in the valley (world/story.ts) and ends in the first stop's view. */
export default function Tale({ onDone }: { onDone: () => void }) {
  const tale = useTale(), status = useWorldStatus(), skip = useRef<HTMLButtonElement>(null), awake = useSyncExternalStore(sound.on, sound.awake);
  const line = tale && tale !== 'over' ? tale.line : -1;

  useEffect(() => { document.documentElement.classList.add('is-tale'); return () => document.documentElement.classList.remove('is-tale'); }, []);
  useEffect(() => { skip.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => (line >= 0 ? say('student', [line ? 'story-2' : 'story-1'], true) : undefined), [line]);
  useEffect(() => { if (tale === 'over' || status === 'off') { rememberIntro(); onDone(); } }, [tale, status, onDone]);
  const out = () => { stage.set({ tale: 'over' }); };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') out(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  return (
    <div className="tale" role="dialog" aria-label="Opening story">
      <p className="tale-say" lang="ne" aria-live="polite">{line >= 0 && <span key={line}>{LINES[line]}</span>}</p>
      {!awake && status === 'on' && <button type="button" className="skip tale-hear" data-sound="off"><Icon name="sound" size={18} />Tap for sound</button>}
      <button ref={skip} type="button" className="skip" onClick={out}>Skip intro</button>
    </div>
  );
}
