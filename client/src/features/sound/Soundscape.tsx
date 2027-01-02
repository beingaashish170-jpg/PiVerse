import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { journey } from '../../world/journey';
import { cues, stage } from '../../world/stage';
import { mixOf } from './mix';
import { hum, sound, startSound, type Effect } from './sound';

/** What the world's own moments sound like: the story's light and gate, a step, the temple bell, a prayer wheel. */
const CUE: Record<string, [Effect, number]> = { light: ['light', 0.75], rise: ['rise', 0.75], step: ['step', 0.3], bell: ['bell', 0.7], wheel: ['star', 0.35] };
/** Doors one goes through, by the view behind them. */
const ROOMS = new Set(['hall', 'videos', 'concepts', 'techniques', 'office', 'medals', 'tea', 'centre']);

/** Listens to where the student is and what happens there, and lets it be heard. One of it, beside the world. */
export default function Soundscape() {
  const { pathname } = useLocation(), { scene, tale } = useSyncExternalStore(stage.on, stage.get), ride = useSyncExternalStore(journey.on, journey.get), playing = useSyncExternalStore(cues.on, () => cues.playing);
  const step = ride?.step ?? 'idle', shot = scene?.shot, was = useRef<{ shot?: string; step: string }>({ step: 'idle' });

  useEffect(() => startSound(), []);
  const mix = mixOf({ path: pathname, scene, tale, step, playing }), key = JSON.stringify(mix);
  useEffect(() => { sound.scene(JSON.parse(key) as typeof mix, () => cues.t); }, [key]);

  // the ride: the horn, the door, the motor, the brakes, and the bell of having arrived
  useEffect(() => {
    const before = was.current.step; was.current.step = step; if (before === step) return;
    if (step === 'calling') sound.play('horn', 0.5); else if (step === 'boarding') sound.play('busdoor', 0.8);
    else if (step === 'arriving') { sound.play('brake', 0.55); window.setTimeout(() => sound.play('busdoor', 0.7), 1100); } else if (step === 'idle') sound.play('arrive', 0.55);
    hum(step === 'travelling' || step === 'arriving');
  }, [step]);

  // going into a place on foot, or the camera moving on
  useEffect(() => {
    const before = was.current.shot; was.current.shot = shot; if (!shot || !before || before === shot || journey.get()) return;
    if (ROOMS.has(shot)) sound.play('door', 0.6); else if (shot === 'map') sound.play('book', 0.8); else sound.play('swish', 0.35);
  }, [shot]);
  const at = shot === 'deck' ? Math.round(scene?.at ?? 0) : -1;
  useEffect(() => { if (at > 0) sound.play('swish', 0.4); }, [at]);

  useEffect(() => cues.hear((name) => { const e = CUE[name]; if (e) sound.play(e[0], e[1], name === 'step' ? 0.9 + Math.random() * 0.2 : 1); }), []);
  // every button and link answers; one that has a sound of its own names it (data-sound="page", or "off")
  useEffect(() => {
    const tap = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>('button, a[href], summary, [role="button"], input[type="checkbox"], input[type="radio"], select') : null; if (!el || (el as HTMLButtonElement).disabled) return;
      const own = el.closest<HTMLElement>('[data-sound]')?.dataset.sound ?? 'tap'; if (own !== 'off') sound.play(own as Effect, own === 'tap' ? 0.4 : 0.7);
    };
    document.addEventListener('click', tap, true); return () => document.removeEventListener('click', tap, true);
  }, []);
  return null;
}
