import { useCallback, useEffect, useState } from 'react';
import LevelContent, { Contents } from '../../components/learning/LevelContent';
import { apiBase } from '../../features/auth/client';
import { checkLocally, type Answer, type Checked, type LevelDoc } from '../../features/learning/content';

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
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [results, setResults] = useState<Record<string, Checked>>({});

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== ADMIN || (e.data as { type?: string } | null)?.type !== 'piverse:preview') return;
      setData(e.data as Incoming);
    };
    window.addEventListener('message', onMessage);
    if (ADMIN) window.parent.postMessage({ type: 'piverse:preview-ready' }, ADMIN);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const question = useCallback((id: string) => {
    const b = data?.doc.blocks.find((x) => x.id === id);
    return b?.type === 'question' ? b.question : null;
  }, [data]);
  const onAnswer = useCallback((id: string, a: Answer) => {
    setAnswers((s) => ({ ...s, [id]: a }));
    setResults((s) => { const rest = { ...s }; delete rest[id]; return rest; });
  }, []);

  if (!ADMIN) return <p className="lp-err">Preview needs VITE_ADMIN_ORIGIN.</p>;
  if (!data) return <div className="lp lv"><p className="lp-wait" role="status">Waiting for the editor…</p></div>;
  const { level, doc } = data;
  const exam = level.final;
  const check = (id: string) => { const q = question(id); if (q) setResults((s) => ({ ...s, [id]: checkLocally(q, answers[id] ?? '') })); };
  const sendAll = () => setResults(Object.fromEntries(doc.blocks.flatMap((b) => (b.type === 'question' ? [[b.id, checkLocally(b.question, answers[b.id] ?? '')]] : []))));

  return (
    <div className="lp lv is-preview">
      <header className="lp-head">
        <p className="lp-sub">{level.chapter}</p>
        <h1 className="lp-h1"><span className="lp-code">{level.code}</span> {level.title}</h1>
        {exam && <p className="lp-sub">Answer every question, then send them together. Score 70% or more to pass and open the next camp.</p>}
      </header>
      {doc.blocks.length === 0 && <p className="lp-wait">Nothing in this level yet. Add a block in the editor and it appears here.</p>}
      <div className="lv-grid">
        <Contents doc={doc} />
        <article className="lv-body">
          <LevelContent doc={doc} media={media} mode={exam ? 'exam' : 'practice'} answers={answers} onAnswer={onAnswer} results={results} onCheck={exam ? undefined : check} />
          {doc.blocks.length > 0 && (
            <section className="lv-end">
              <button type="button" className="btn btn-glow" onClick={exam ? sendAll : undefined}>{exam ? 'Send my answers' : 'Finish level'}</button>
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
