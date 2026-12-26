import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, base, type LevelInfo, type LevelState } from '../api';
import { BlockEditor } from '../components/BlockEditor';
import { Icon } from '../components/Icon';
import { LevelPreview } from '../components/LevelPreview';
import { BLOCK_NAMES, newQuestion } from '../content/blocks';
import { download, readSpreadsheet } from '../content/files';
import { cellsToRows, docToRows, rowsToDoc, TEMPLATE_ROWS, toCsv, type Row } from '../content/template';
import { newId, type Block, type LevelDoc } from '../content/types';
import { useSession } from '../useSession';
import { message } from '../utils';

const STATE_WORDS: Record<LevelState, string> = { empty: 'Empty', draft: 'Draft, not published', changed: 'Changes not published', published: 'Published' };
const ADD: Block['type'][] = ['heading', 'text', 'note', 'example', 'formula', 'image', 'video', 'file', 'question'];

function blank(type: Block['type']): Block {
  const id = newId();
  switch (type) {
    case 'heading': return { id, type, level: 1, text: '' };
    case 'text': return { id, type, text: '' };
    case 'note': return { id, type, tone: 'tip', text: '' };
    case 'example': return { id, type, title: '', text: '' };
    case 'formula': return { id, type, text: '', caption: '' };
    case 'image': return { id, type, alt: '', caption: '' };
    case 'video': return { id, type, caption: '' };
    case 'file': return { id, type, label: '' };
    case 'question': return { id, type, question: newQuestion('choice') };
  }
}

/** The editor for one level: blocks in order, uploads, spreadsheet import, live student preview, save and publish. */
export default function LevelEditorPage() {
  const { nodeId = '' } = useParams();
  return <Editor key={nodeId} nodeId={nodeId} />;
}

function Editor({ nodeId }: { nodeId: string }) {
  const session = useSession();
  const role = session.status === 'in' ? session.staff.role : 'reviewer';
  const canEdit = role !== 'reviewer';
  const canPublish = role !== 'editor';
  const nav = useNavigate();
  const imported = (useLocation().state as { rows?: Row[] } | null)?.rows;
  const [info, setInfo] = useState<LevelInfo | null>(null);
  const [doc, setDoc] = useState<LevelDoc>({ blocks: [] });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [notice, setNotice] = useState<{ kind: 'good' | 'bad'; text: string; list?: string[] } | null>(null);
  const [pending, setPending] = useState<{ doc: LevelDoc; problems: string[] } | null>(null);
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    api.level(nodeId).then((l) => {
      if (!live) return;
      setInfo(l);
      setDoc(l.draft);
      if (imported?.length) { // rows sent here from the converter
        const r = rowsToDoc(imported);
        if (l.draft.blocks.length === 0) { setDoc(r.doc); setDirty(true); setNotice({ kind: 'good', text: `${r.doc.blocks.length} blocks came from the converter. Check them, then save.`, list: r.problems }); }
        else setPending(r);
        window.history.replaceState({}, ''); // a reload shouldn't import them again
      }
    }, (e: unknown) => { if (live) setNotice({ kind: 'bad', text: message(e) }); });
    return () => { live = false; };
  }, [nodeId, imported]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = useCallback((next: LevelDoc) => { setDoc(next); setDirty(true); }, []);
  const setBlock = (i: number, b: Block) => change({ blocks: doc.blocks.map((x, k) => (k === i ? b : x)) });
  const move = (i: number, d: -1 | 1) => {
    const blocks = [...doc.blocks];
    const [b] = blocks.splice(i, 1);
    if (b) blocks.splice(i + d, 0, b);
    change({ blocks });
  };
  const add = (type: Block['type']) => {
    const b = blank(type);
    change({ blocks: [...doc.blocks, b] });
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#blk-${b.id} input, #blk-${b.id} textarea, #blk-${b.id} select`)?.focus());
  };

  // a server error names a field like doc.blocks.3.question.prompt: show it on block 4
  const errorBlock = error?.field ? Number(/^doc\.blocks\.(\d+)/.exec(error.field)?.[1] ?? NaN) : NaN;

  /** Saves the draft; gives the saved level back (or null if it failed), so publish can use its new version. */
  const save = useCallback(async (): Promise<LevelInfo | null> => {
    if (!canEdit) return info;
    setBusy('save');
    setError(null);
    setNotice(null);
    try {
      const l = await api.saveDraft(nodeId, doc, info?.draftAt ?? null);
      setInfo(l);
      setDirty(false);
      setBusy(null);
      return l;
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError('server', message(e));
      setError(err);
      setBusy(null);
      const i = err.field ? Number(/^doc\.blocks\.(\d+)/.exec(err.field)?.[1] ?? NaN) : NaN;
      const b = doc.blocks[i];
      if (b) requestAnimationFrame(() => document.getElementById(`blk-${b.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return null;
    }
  }, [canEdit, nodeId, doc, info]);

  async function publish() {
    const current = dirty ? await save() : info;
    if (!current) return;
    setBusy('publish');
    setNotice(null);
    try {
      const l = await api.publish(nodeId, current.draftAt);
      setInfo(l);
      setNotice({ kind: 'good', text: 'Published. Students see this version now.' });
    } catch (e) {
      setNotice({ kind: 'bad', text: message(e) });
    }
    setBusy(null);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void save().then((ok) => ok && setNotice({ kind: 'good', text: 'Draft saved.' })); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  async function importFile(file: File) {
    setNotice(null);
    try {
      const cells = await readSpreadsheet(file);
      const { rows, firstRow, problem } = cellsToRows(cells);
      if (problem) { setNotice({ kind: 'bad', text: problem }); return; }
      const r = rowsToDoc(rows, firstRow);
      if (r.doc.blocks.length === 0) { setNotice({ kind: 'bad', text: 'Nothing in that file could be read.', list: r.problems }); return; }
      if (doc.blocks.length === 0) { change(r.doc); setNotice({ kind: 'good', text: `${r.doc.blocks.length} blocks imported. Check them, then save.`, list: r.problems }); }
      else setPending(r);
    } catch (e) {
      setNotice({ kind: 'bad', text: e instanceof Error ? e.message : 'That file couldn’t be read.' });
    }
  }
  const applyImport = (how: 'replace' | 'append') => {
    if (!pending) return;
    change({ blocks: how === 'replace' ? pending.doc.blocks : [...doc.blocks, ...pending.doc.blocks] });
    setNotice({ kind: 'good', text: `${pending.doc.blocks.length} blocks ${how === 'replace' ? 'now make up this level' : 'added at the end'}. Check them, then save.`, list: pending.problems });
    setPending(null);
  };

  const preview = useMemo(() => info && { code: info.code, title: info.title, final: info.final, chapter: `Camp ${info.chapter.code} · ${info.chapter.title}` }, [info]);
  const go = (id: string) => { if (!dirty || window.confirm('You have changes that aren’t saved. Leave this level anyway?')) nav(`/curriculum/levels/${id}`); };

  if (!info) return notice ? <p className="notice bad" role="alert">{notice.text} <Link to="/curriculum">Back to the curriculum</Link></p> : <p className="loading-line" role="status">Loading the level…</p>;
  const state: LevelState = dirty ? (info.published ? 'changed' : 'draft') : (info.levels.find((l) => l.id === nodeId && l.final === info.final)?.state ?? 'empty');
  const questions = doc.blocks.filter((b) => b.type === 'question').length;

  return (
    <div className="editor-page">
      <nav className="crumbs" aria-label="You are here">
        <Link to="/curriculum">Curriculum</Link><span aria-hidden="true">/</span>
        <Link to={`/curriculum/subjects/${info.subject.id}`}>{info.subject.grade} {info.subject.name}</Link><span aria-hidden="true">/</span>
        <span>Camp {info.chapter.code} · {info.chapter.title}</span>
      </nav>
      <div className="page-head">
        <div>
          <h1>{info.code} {info.title}</h1>
          <p>{info.final
            ? 'The final level of this chapter. Add the questions students must pass (70%) to open the next camp: any mix of question types.'
            : 'A level for this topic. Students see it in three parts: videos under Watch, questions under Quiz (one at a time), and everything else under Read, in the order you put it here.'}
            {!canEdit && ' You can read and publish it; an admin or editor changes it.'}</p>
        </div>
        <div className="row-actions">
          <span className={`pill state-${state}`}>{STATE_WORDS[state]}</span>
          {canEdit && <button type="button" className="btn ghost" disabled={!dirty || busy !== null} onClick={() => void save().then((ok) => ok && setNotice({ kind: 'good', text: 'Draft saved. Students still see the published version.' }))}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button>}
          {canPublish && <button type="button" className="btn" disabled={busy !== null || (!dirty && state === 'published') || doc.blocks.length === 0} onClick={() => void publish()}>{busy === 'publish' ? 'Publishing…' : dirty ? 'Save and publish' : 'Publish'}</button>}
        </div>
      </div>

      <nav className="level-strip" aria-label="Levels in this chapter">
        {info.levels.map((l) => (
          <button key={`${l.id}-${l.final}`} type="button" className={`${l.id === nodeId && l.final === info.final ? 'on' : ''} st-${l.state}`} aria-current={l.id === nodeId && l.final === info.final ? 'page' : undefined} onClick={() => go(l.id)}>
            <b>{l.code}</b><span>{l.final ? 'Final level' : l.title}</span>
          </button>
        ))}
      </nav>

      {notice && (
        <div className={`notice ${notice.kind}`} role={notice.kind === 'bad' ? 'alert' : 'status'}>
          {notice.text}
          {notice.list && notice.list.length > 0 && <><p className="notice-sub">Skipped:</p><ul>{notice.list.map((p) => <li key={p}>{p}</li>)}</ul></>}
        </div>
      )}
      {error && !error.field && <p className="notice bad" role="alert">{error.message}</p>}
      {error?.field && <p className="notice bad" role="alert">Block {Number.isNaN(errorBlock) ? '' : errorBlock + 1}: {error.message}</p>}
      {pending && (
        <div className="notice good" role="status">
          The file has {pending.doc.blocks.length} blocks. This level already has {doc.blocks.length}.
          <div className="row-actions" style={{ marginTop: 10 }}>
            <button type="button" className="btn small" onClick={() => applyImport('append')}>Add them at the end</button>
            <button type="button" className="btn danger small" onClick={() => applyImport('replace')}>Replace what’s here</button>
            <button type="button" className="btn ghost small" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="seg tabs-narrow" role="group" aria-label="Show">
        <button type="button" className={tab === 'edit' ? 'on' : undefined} aria-pressed={tab === 'edit'} onClick={() => setTab('edit')}>Edit</button>
        <button type="button" className={tab === 'preview' ? 'on' : undefined} aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
      </div>

      <div className={`editor-grid show-${tab}`}>
        <div className="editor-col">
          <div className="editor-tools">
            <span className="quiet">{doc.blocks.length} {doc.blocks.length === 1 ? 'block' : 'blocks'}{questions ? `, ${questions} ${questions === 1 ? 'question' : 'questions'}` : ''}</span>
            <div className="row-actions">
              {canEdit && (
                <>
                  <input ref={fileInput} type="file" hidden accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }} />
                  <button type="button" className="btn ghost small" onClick={() => fileInput.current?.click()}><Icon name="up" size={16} />Import a spreadsheet</button>
                </>
              )}
              <button type="button" className="btn ghost small" disabled={doc.blocks.length === 0} onClick={() => download(`${info.code} ${info.title}.csv`, toCsv(docToRows(doc, base)))}><Icon name="down" size={16} />Download as spreadsheet</button>
              <button type="button" className="btn ghost small" onClick={() => download('PiVerse level template.csv', toCsv(TEMPLATE_ROWS))}>Blank template</button>
            </div>
          </div>

          {doc.blocks.length === 0 && (
            <div className="empty-level">
              <h2>This level is empty</h2>
              <p>Add blocks below, one by one: a heading, some text, a picture, a video, a question. Or import a spreadsheet made from the template, or turn a Google Doc into one with the <Link to="/converter">converter</Link>.</p>
            </div>
          )}

          {doc.blocks.map((b, i) => (
            <BlockEditor key={b.id} block={b} index={i} count={doc.blocks.length} readOnly={!canEdit} error={i === errorBlock ? error?.message : undefined}
              onChange={(nb) => setBlock(i, nb)} onMove={(d) => move(i, d)} onRemove={() => change({ blocks: doc.blocks.filter((_, k) => k !== i) })} />
          ))}

          {canEdit && (
            <div className="palette" role="group" aria-label="Add a block">
              <span className="quiet">Add</span>
              {ADD.map((t) => <button key={t} type="button" className="btn ghost small" onClick={() => add(t)}><Icon name="plus" size={16} />{BLOCK_NAMES[t]}</button>)}
            </div>
          )}
        </div>
        <aside className="preview-col">
          {preview && <LevelPreview level={preview} doc={doc} />}
        </aside>
      </div>
    </div>
  );
}
