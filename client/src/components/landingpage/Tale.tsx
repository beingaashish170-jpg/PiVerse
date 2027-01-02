import { useEffect, useRef } from 'react';
import { stage, useTale, useWorldStatus } from '../../world/stage';
import { murmur, sound } from '../../features/sound/sound';
import { rememberIntro } from './motion';

/**
 * What the student says. To give him a recorded voice, put the two files in public/ and name them here
 * (for example '/audio/tale-1.mp3'); each is played as its line begins. Without them the line is spoken
 * only where the device itself has a Nepali voice, and is always shown as a subtitle.
 */
const LINES: { text: string; voice?: string }[] = [
  { text: 'किन भगवान्, किन? यति धेरै प्रयास गर्दा पनि म पढाइमा राम्रो हुन किन सकिरहेको छैन?' },
  { text: 'म के गरूँ अब? जति पढे पनि केही बुझ्नै सक्दिनँ।' },
];

function speak(i: number) {
  const { text, voice } = LINES[i]!;
  if (!sound.get().effects) return;
  if (voice) { const a = new Audio(voice); void a.play().catch(() => { /* no sound before the first touch: the subtitle carries it */ }); return () => a.pause(); }
  const s = window.speechSynthesis as SpeechSynthesis | undefined, v = s?.getVoices().find((x) => /^ne\b/i.test(x.lang));
  if (!s || !v) return murmur(text, 0.95); // no Nepali voice on this device: one hears that he speaks, and reads what
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.92; s.speak(u);
  return () => s.cancel();
}

/** The opening story's words and its way out. The story itself plays in the valley (world/story.ts) and ends in the first stop's view. */
export default function Tale({ onDone }: { onDone: () => void }) {
  const tale = useTale(), status = useWorldStatus(), skip = useRef<HTMLButtonElement>(null);
  const line = tale && tale !== 'over' ? tale.line : -1;

  useEffect(() => { document.documentElement.classList.add('is-tale'); return () => document.documentElement.classList.remove('is-tale'); }, []);
  useEffect(() => { window.speechSynthesis?.getVoices(); skip.current?.focus({ preventScroll: true }); }, []); // the list of voices is fetched by asking for it
  useEffect(() => (line >= 0 ? speak(line) : undefined), [line]);
  useEffect(() => { if (tale === 'over' || status === 'off') { rememberIntro(); onDone(); } }, [tale, status, onDone]);
  const out = () => { stage.set({ tale: 'over' }); };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') out(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  return (
    <div className="tale" role="dialog" aria-label="Opening story">
      <p className="tale-say" lang="ne" aria-live="polite">{line >= 0 && <span key={line}>{LINES[line]!.text}</span>}</p>
      <button ref={skip} type="button" className="skip" onClick={out}>Skip intro</button>
    </div>
  );
}
