import { useEffect, useRef, useState } from 'react';
import { studentUrl } from '../api';
import type { LevelDoc, LevelSettings, ReadingDoc, TechniquesDoc } from '../content/types';

/** What to show, as client/src/pages/learn/PreviewPage.tsx reads it. Keep the two in step. */
export type PreviewMessage =
  | { view: 'level'; level: { code: string; title: string; final: boolean; chapter: string } & LevelSettings; doc: LevelDoc }
  | { view: 'concepts'; title: string; doc: ReadingDoc }
  | { view: 'techniques'; title: string; doc: TechniquesDoc }
  | { view: 'video'; title: string; description: string; mediaId: string | null; url: string | null };

const STUDENT_ORIGIN = studentUrl ? new URL(studentUrl).origin : '';
const WIDTH = { desktop: 1180, phone: 390 } as const;

/**
 * The page as students will see it: the student app's own page in a frame, sent every change as it happens.
 * Desktop is drawn at laptop width and scaled down to fit; phone at a phone's width.
 */
export function StudentPreview({ message }: { message: PreviewMessage }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [device, setDevice] = useState<keyof typeof WIDTH>(() => (window.innerWidth < 760 ? 'phone' : 'desktop')); // a phone shows the phone view first
  const [size, setSize] = useState({ w: 600, h: 700 });

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === STUDENT_ORIGIN && e.source === frame.current?.contentWindow && (e.data as { type?: string } | null)?.type === 'piverse:preview-ready') setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // every change goes to the frame, so the preview follows the editor as you type
  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ type: 'piverse:preview', ...message }, STUDENT_ORIGIN);
  }, [ready, message]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => { if (entry) setSize({ w: entry.contentRect.width, h: entry.contentRect.height }); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!STUDENT_ORIGIN) return <p className="notice bad">Set VITE_STUDENT_URL in admin/.env so the preview can show the student page.</p>;
  const width = WIDTH[device];
  const scale = Math.min(1, size.w / width) || 1; // the box has no width for a moment while its page opens
  return (
    <div className="preview">
      <div className="preview-bar">
        <span className="preview-k">What students see</span>
        <div className="seg small" role="group" aria-label="Preview size">
          {(['desktop', 'phone'] as const).map((d) => (
            <button key={d} type="button" className={device === d ? 'on' : undefined} aria-pressed={device === d} onClick={() => setDevice(d)}>{d === 'desktop' ? 'Laptop' : 'Phone'}</button>
          ))}
        </div>
      </div>
      <div className="preview-stage" ref={box}>
        <iframe ref={frame} title="Student view" src={`${studentUrl}/preview/level`}
          style={{ width, height: size.h / scale, transform: `scale(${scale})`, left: device === 'phone' ? Math.max(0, (size.w - width * scale) / 2) : 0 }} />
        {!ready && <p className="preview-wait">Opening the student page… If this stays, start the student app (npm run dev starts all three).</p>}
      </div>
    </div>
  );
}
