import { useEffect, useState } from 'react';
import AssessmentPlayer from '../../components/learning/AssessmentPlayer';
import CentreWorld from '../../components/training/CentreWorld';
import { Concepts, Techniques } from '../../components/training/Lessons';
import VideoRoom from '../../components/training/VideoRoom';
import { mediaUrl } from '../../features/auth/client';
import { checkLocally, type Block, type LevelDoc } from '../../features/learning/content';
import { completeLocally } from '../../features/learning/levelParts';
import type { Difficulty } from '../../features/learning/levelWords';
import type { Technique } from '../../features/learning/training';

/** The admin panel's address: the only page allowed to send content here (VITE_ADMIN_ORIGIN; local default in development). */
const ADMIN = (import.meta.env.VITE_ADMIN_ORIGIN || (import.meta.env.DEV ? 'http://localhost:5174' : '')).replace(/\/$/, '');

/** What the editor sends (admin/src/components/StudentPreview.tsx). Keep the two in step. */
type Incoming = { type: 'piverse:preview' } & (
  | { view: 'level'; level: { code: string; title: string; final: boolean; chapter: string; difficulty: Difficulty; passPercent: number; xp: number }; doc: LevelDoc }
  | { view: 'concepts'; title: string; doc: { blocks: Block[] } }
  | { view: 'techniques'; title: string; doc: { techniques: Technique[] } }
  | { view: 'video'; title: string; description: string; mediaId: string | null; url: string | null }
);

/**
 * /preview/level: the student's pages, fed by the admin editors through postMessage so they see exactly what students will
 * see while they type. Answers are marked here with the server's rules, since the draft includes them; nothing is saved.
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

  // students see their own guide and name here; the preview shows the first guide
  if (data.view !== 'level') {
    const empty = data.view === 'concepts' ? !data.doc.blocks.length : data.view === 'techniques' && !data.doc.techniques.length;
    return (
      <div className="lp lv tr is-preview">
        <CentreWorld shot="videos" />
        <h1 className="tr-h1">{data.title}</h1>
        {empty ? <p className="lp-wait">Nothing here yet. Add something in the editor and it appears here.</p>
          : data.view === 'concepts' ? <Concepts blocks={data.doc.blocks} media={mediaUrl} guide="gurung" />
          : data.view === 'techniques' ? <Techniques techniques={data.doc.techniques} media={mediaUrl} guide="gurung" />
          : <VideoRoom key={data.mediaId ?? data.url} media={mediaUrl} videos={[{ id: 'preview', title: data.title, description: data.description, mediaId: data.mediaId, url: data.url, duration: null, position: 0, watched: 0, completedAt: null }]} />}
      </div>
    );
  }
  const { level, doc } = data;
  const marks = doc.blocks.reduce((n, b) => n + (b.question.kind === 'written' ? 0 : b.question.marks), 0);
  return (
    <div className="lp lv is-preview">
      {doc.blocks.length === 0 ? <><h1 className="lp-h1"><span className="lp-code">{level.code}</span> {level.title}</h1><p className="lp-wait">No questions in this level yet. Add one in the editor and it appears here.</p></> : (
        <AssessmentPlayer questions={doc.blocks} guide="gurung" name="" head={{ code: level.code, title: level.title, sub: level.chapter }} final={level.final}
          asks={{ difficulty: level.difficulty, passPercent: level.passPercent, xp: level.xp, questions: doc.blocks.length, marks }}
          check={(id, a) => {
            const q = doc.blocks.find((x) => x.id === id);
            return q ? Promise.resolve(checkLocally(q.question, a)) : Promise.reject(new Error('That question was removed in the editor.'));
          }}
          finish={(answers) => Promise.resolve(completeLocally(doc.blocks, answers, level.passPercent, checkLocally))}
          after={() => <span className="lx-preview-note">In the student app, the next level opens here.</span>} />
      )}
    </div>
  );
}
