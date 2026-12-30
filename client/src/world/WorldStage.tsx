import { useEffect, useRef, useSyncExternalStore } from 'react';
import { prefersReduced } from '../components/landingpage/motion';
import { stage, useWorldStatus } from './stage';

const fonts = () => Promise.race([
  Promise.all([document.fonts.load('700 32px Mukta', 'चिया'), document.fonts.load("700 32px 'Space Grotesk Variable'", 'Pi')]),
  new Promise((r) => { setTimeout(r, 1500); }),
]).catch(() => undefined);

/**
 * The one 3D canvas behind the whole app. It stays while pages change, so moving between them is moving through the
 * valley. It never blocks a page: text and buttons are ordinary HTML above it, and if anything goes wrong the pages
 * draw their own scenery instead.
 */
export default function WorldStage() {
  const status = useWorldStatus();
  const wanted = useSyncExternalStore(stage.on, () => stage.get().scene !== null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const off = status === 'off';

  useEffect(() => {
    if (!wanted || off) return;
    let gone = false, close: (() => void) | undefined;
    const giveUp = () => { close?.(); close = undefined; gone = true; stage.set({ status: 'off', world: null }); };
    const late = setTimeout(giveUp, 20000); // a very slow connection: the drawn pages are already there
    void Promise.all([import('./valley'), fonts()])
      .then(([{ openValley }]) => (gone ? undefined : openValley(canvas.current!, box.current!, prefersReduced(), giveUp)))
      .then((v) => {
        clearTimeout(late);
        if (!v) return;
        if (gone) { v.close(); return; }
        close = v.close; stage.set({ status: 'on', world: v.handle });
      })
      .catch((e: unknown) => { clearTimeout(late); console.warn('PiVerse: showing the drawn pages, the 3D valley could not start.', e); if (!gone) giveUp(); });
    return () => { gone = true; clearTimeout(late); close?.(); };
  }, [wanted, off]);

  useEffect(() => { document.documentElement.classList.toggle('has-world', wanted && !off); }, [wanted, off]);
  if (!wanted || off) return null;
  return (
    <div ref={box} className={`world${status === 'on' ? ' is-on' : ''}`} aria-hidden="true">
      <canvas ref={canvas} />
      <p className="world-wait"><i />Opening the valley…</p>
    </div>
  );
}
