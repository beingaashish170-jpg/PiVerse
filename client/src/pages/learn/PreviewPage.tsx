import { useEffect, useState } from 'react';
import LevelPlayer from '../../components/learning/LevelPlayer';
import { apiBase } from '../../features/auth/client';
import { checkLocally, type LevelDoc } from '../../features/learning/content';
import { completeLocally } from '../../features/learning/levelParts';

/** The admin panel's address: the only page allowed to send a level here (VITE_ADMIN_ORIGIN; local default in development). */
const ADMIN = (import.meta.env.VITE_ADMIN_ORIGIN || (import.meta.env.DEV ? 'http://localhost:5174' : '')).replace(/\/$/, '');
const media = (id: string) => `${apiBase}/media/${id}`;

type Incoming = { type: 'piverse:preview'; level: { code: string; title: string; final: boolean; chapter: string }; doc: LevelDoc };

/**
 * /preview/level: the student level page, fed by the admin editor through postMessage so editors see exactly what students
 * will see while they type. Answers are marked here with the server's rules, since the draft includes them.
 */
export default function PreviewPage() {
  const [data, setData] = useState<Incoming | null>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== ADMIN || (e.data as { type?: string } | null)?.type !== 'piverse:preview') return;
      setData(e.data as Incoming);
    };
    window.addEventListener('message', onMessage);
    if (ADMIN) window.parent.postMessage({ type: 'piverse:preview-ready' }, ADMIN);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!ADMIN) return <p className="lp-err">Preview needs VITE_ADMIN_ORIGIN.</p>;
  if (!data) return <div className="lp lv"><p className="lp-wait" role="status">Waiting for the editor…</p></div>;
  const { level, doc } = data;
  const questions = doc.blocks.flatMap((b) => (b.type === 'question' ? [{ id: b.id, question: b.question }] : []));

  return (
    <div className="lp lv is-preview">
      {doc.blocks.length === 0 ? <><h1 className="lp-h1"><span className="lp-code">{level.code}</span> {level.title}</h1><p className="lp-wait">Nothing in this level yet. Add a block in the editor and it appears here.</p></> : (
        // students see their own guide and name here; the preview shows the first guide
        <LevelPlayer doc={doc} guide="gurung" name="" head={{ code: level.code, title: level.title, sub: level.chapter }} final={level.final} passMark={70} media={media}
          check={(id, a) => {
            const q = questions.find((x) => x.id === id);
            return q ? Promise.resolve(checkLocally(q.question, a)) : Promise.reject(new Error('That question was removed in the editor.'));
          }}
          finish={(answers) => Promise.resolve(completeLocally(questions, answers, level.final, checkLocally))}
          after={() => <span className="lx-preview-note">In the student app, the next level opens here.</span>} />
      )}
    </div>
  );
}
