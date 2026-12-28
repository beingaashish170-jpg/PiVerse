import { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { api, type DocOf, type LevelState, type ReadingInfo, type Session } from '../api';
import { BlockList } from '../components/BlockList';
import { Icon } from '../components/Icon';
import { ImportTools, NoticeBox } from '../components/ImportTools';
import { StudentPreview, type PreviewMessage } from '../components/StudentPreview';
import { CONCEPT_BLOCKS, TECHNIQUE_BLOCKS } from '../content/blocks';
import { takeRows, type Incoming } from '../content/take';
import type { Row } from '../content/template';
import { newId, type Technique, type TechniquesDoc } from '../content/types';
import { useDraft } from '../useDraft';
import { useSession } from '../useSession';
import { STATE_WORDS } from '../words';

const ABOUT: Record<Session, { title: string; does: string }> = {
  concepts: { title: 'Concepts', does: 'The chapter’s textbook: what things mean and why they work, in reading order. Students get a contents list from your headings.' },
  techniques: { title: 'Techniques', does: 'How to solve the problems: one entry for each method, with its steps, worked examples, shortcuts and common mistakes. What things mean belongs in Concepts.' },
};

/** The editor for a chapter's Concepts or Techniques: a draft beside the live student preview, then publishing. */
export default function ReadingEditorPage() {
  const { id = '', session } = useParams();
  if (session !== 'concepts' && session !== 'techniques') return <Navigate to={`/curriculum/chapters/${id}`} replace />;
  return <Editor key={`${id}-${session}`} id={id} session={session} />;
}

function Editor({ id, session: which }: { id: string; session: Session }) {
  const session = useSession();
  const role = session.status === 'in' ? session.staff.role : 'reviewer';
  const canEdit = role !== 'reviewer';
  const canPublish = role !== 'editor';
  const imported = (useLocation().state as { rows?: Row[] } | null)?.rows;
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const { info, setInfo, doc, change, dirty, busy, setBusy, error, notice, setNotice, save, publish } = useDraft<DocOf[Session], ReadingInfo<DocOf[Session]>>({
    load: () => api.reading(id, which), save: (d, at) => api.saveReading(id, which, d, at), publish: (at) => api.publishReading(id, which, true, at),
  }, canEdit, () => {
    if (!imported?.length || which !== 'concepts') return;
    setIncoming(takeRows(imported, 'lessons'));
    window.history.replaceState({}, '');
  });

  const preview = useMemo((): PreviewMessage | null => {
    if (!info || !doc) return null;
    const title = `${info.chapter.code} ${info.chapter.title}`;
    return 'blocks' in doc ? { view: 'concepts', title, doc } : { view: 'techniques', title, doc };
  }, [info, doc]);
  if (!info || !doc) return notice ? <p className="notice bad" role="alert">{notice.text} <Link to="/curriculum">Back to the curriculum</Link></p> : <p className="loading-line" role="status">Loading…</p>;

  const empty = 'blocks' in doc ? doc.blocks.length === 0 : doc.techniques.length === 0;
  const state: LevelState = dirty ? (info.published ? 'changed' : 'draft') : !info.draftAt ? 'empty' : !info.published ? 'draft' : info.changed ? 'changed' : 'published';
  // the field a server error names, e.g. doc.blocks.3.text or doc.techniques.1.blocks.0.steps.2
  const at = /^doc\.(?:techniques\.(\d+)(?:\.blocks\.(\d+))?|blocks\.(\d+))/.exec(error?.field ?? '');
  const badTechnique = Number(at?.[1] ?? NaN);
  const badBlock = Number(at?.[2] ?? at?.[3] ?? NaN);
  const where = Number.isNaN(badTechnique) ? (Number.isNaN(badBlock) ? '' : `Block ${badBlock + 1}: `) : `Technique ${badTechnique + 1}${Number.isNaN(badBlock) ? '' : `, block ${badBlock + 1}`}: `;

  async function unpublish() {
    if (!info || !window.confirm(`Take ${ABOUT[which].title} away from students? The draft stays, and you can publish it again.`)) return;
    setBusy('publish');
    try {
      setInfo(await api.publishReading(id, which, false, info.draftAt));
      setNotice({ kind: 'good', text: 'Unpublished. Students don’t see it any more.' });
    } catch (e) { setNotice({ kind: 'bad', text: e instanceof Error ? e.message : 'That didn’t work. Please try again.' }); }
    setBusy(null);
  }

  return (
    <div className="editor-page">
      <nav className="crumbs" aria-label="You are here">
        <Link to="/curriculum">Curriculum</Link><span aria-hidden="true">/</span>
        <Link to={`/curriculum/subjects/${info.subject.id}`}>{info.subject.grade} {info.subject.name}</Link><span aria-hidden="true">/</span>
        <Link to={`/curriculum/chapters/${id}`}>{info.chapter.code} {info.chapter.title}</Link>
      </nav>
      <div className="page-head">
        <div><h1>{ABOUT[which].title}</h1><p>{ABOUT[which].does}{!canEdit && ' You can read and publish it; an admin or editor changes it.'}</p></div>
        <div className="row-actions">
          <span className={`pill state-${state}`}>{STATE_WORDS[state]}</span>
          {canPublish && info.published && <button type="button" className="btn danger" disabled={busy !== null} onClick={() => void unpublish()}>Unpublish</button>}
          {canEdit && <button type="button" className="btn ghost" disabled={!dirty || busy !== null} onClick={() => void save().then((ok) => ok && setNotice({ kind: 'good', text: 'Draft saved. Students still see the published version.' }))}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button>}
          {canPublish && <button type="button" className="btn" disabled={busy !== null || (!dirty && state === 'published') || empty} onClick={() => void publish()}>{busy === 'publish' ? 'Working…' : dirty ? 'Save and publish' : 'Publish'}</button>}
        </div>
      </div>

      <NoticeBox notice={notice} />
      {error && <p className="notice bad" role="alert">{where}{error.message}</p>}
      <div className="seg tabs-narrow" role="group" aria-label="Show">
        <button type="button" className={tab === 'edit' ? 'on' : undefined} aria-pressed={tab === 'edit'} onClick={() => setTab('edit')}>Edit</button>
        <button type="button" className={tab === 'preview' ? 'on' : undefined} aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
      </div>

      <div className={`editor-grid show-${tab}`}>
        <div className="editor-col">
          {'blocks' in doc ? (
            <>
              <ImportTools kind="lessons" name={`${info.chapter.title} concepts`} blocks={doc.blocks} canEdit={canEdit} incoming={incoming} onIncoming={setIncoming} onChange={(blocks) => change({ blocks })} onNotice={setNotice} />
              {empty && <div className="empty-level"><h2>No concepts yet</h2><p>Start with a heading, then explain the first idea. You can also import a spreadsheet, or turn a Google Doc into one with the <Link to="/converter">converter</Link>.</p></div>}
              <BlockList blocks={doc.blocks} add={CONCEPT_BLOCKS} canEdit={canEdit} errorAt={badBlock} error={error?.message} onChange={(blocks) => change({ blocks })} />
            </>
          ) : <Techniques doc={doc} canEdit={canEdit} bad={badTechnique} badBlock={badBlock} error={error?.message} onChange={change} />}
        </div>
        <aside className="preview-col">{preview && <StudentPreview message={preview} />}</aside>
      </div>
    </div>
  );
}

function Techniques({ doc, canEdit, bad, badBlock, error, onChange }: { doc: TechniquesDoc; canEdit: boolean; bad: number; badBlock: number; error?: string; onChange: (d: TechniquesDoc) => void }) {
  const list = doc.techniques;
  const [open, setOpen] = useState<string | null>(list[0]?.id ?? null);
  const shown = error && list[bad] ? list[bad].id : open; // the one with a problem opens itself
  const set = (i: number, t: Partial<Technique>) => onChange({ techniques: list.map((x, k) => (k === i ? { ...x, ...t } : x)) });
  const move = (i: number, d: -1 | 1) => { const next = [...list]; const [t] = next.splice(i, 1); if (t) next.splice(i + d, 0, t); onChange({ techniques: next }); };
  const add = () => {
    const id = newId();
    onChange({ techniques: [...list, { id, title: '', when: '', blocks: [] }] });
    setOpen(id);
    requestAnimationFrame(() => document.getElementById(`tq-${id}-title`)?.focus());
  };
  return (
    <>
      {list.length === 0 && <div className="empty-level"><h2>No techniques yet</h2><p>Add one for each kind of problem students must be able to solve, for example “Fill the middle of the Venn diagram first”.</p></div>}
      {list.map((t, i) => (
        <section key={t.id} className={`panel technique${i === bad && error ? ' has-error' : ''}`} aria-label={`Technique ${i + 1}: ${t.title || 'no name yet'}`}>
          <header className="blk-head">
            <button type="button" className={`twisty${shown === t.id ? ' open' : ''}`} aria-expanded={shown === t.id} aria-label={`${shown === t.id ? 'Close' : 'Open'} technique ${i + 1}`} onClick={() => setOpen(shown === t.id ? null : t.id)}><Icon name="chevron" size={16} /></button>
            <b>{i + 1}. {t.title || 'No name yet'}</b>
            {canEdit && (
              <span className="blk-tools">
                <button type="button" className="icon-btn" aria-label={`Move technique ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
                <button type="button" className="icon-btn" aria-label={`Move technique ${i + 1} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
                <button type="button" className="btn danger small" onClick={() => { if (!t.blocks.length || window.confirm(`Remove “${t.title || 'this technique'}” and everything in it?`)) onChange({ techniques: list.filter((_, k) => k !== i) }); }}>Remove</button>
              </span>
            )}
          </header>
          {shown === t.id && (
            <div className="technique-body">
              <fieldset className="blk-body" disabled={!canEdit}>
                <div className="field"><label htmlFor={`tq-${t.id}-title`}>Name</label><input id={`tq-${t.id}-title`} className="input" value={t.title} maxLength={160} onChange={(e) => set(i, { title: e.target.value })} /></div>
                <div className="field"><label htmlFor={`tq-${t.id}-when`}>Use it when… <span className="quiet">(optional)</span></label>
                  <textarea id={`tq-${t.id}-when`} className="input area" rows={2} maxLength={600} value={t.when} onChange={(e) => set(i, { when: e.target.value })} />
                  <span className="hint">What kind of question this solves, so students can recognise it.</span></div>
              </fieldset>
              <BlockList blocks={t.blocks} add={TECHNIQUE_BLOCKS} canEdit={canEdit} errorAt={i === bad ? badBlock : NaN} error={error} onChange={(blocks) => set(i, { blocks })} />
            </div>
          )}
        </section>
      ))}
      {canEdit && <button type="button" className="btn ghost" onClick={add}><Icon name="plus" size={16} />Add a technique</button>}
    </>
  );
}
