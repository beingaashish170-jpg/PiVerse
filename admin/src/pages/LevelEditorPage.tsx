import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, type LevelInfo, type LevelState } from '../api';
import { BlockList } from '../components/BlockList';
import { ImportTools, NoticeBox } from '../components/ImportTools';
import { StudentPreview } from '../components/StudentPreview';
import { takeRows, type Incoming } from '../content/take';
import type { Row } from '../content/template';
import type { Block, Difficulty, LevelDoc, LevelSettings } from '../content/types';
import { useDraft } from '../useDraft';
import { useSession } from '../useSession';
import { STATE_WORDS } from '../words';

const DIFFICULTY: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', advanced: 'Advanced' };

/** The mountain's assessment editor, one level at a time: its questions and how it is marked. Lessons live in the Training Centre. */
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
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const { info, doc, change, dirty, busy, error, notice, setNotice, save, publish } = useDraft<LevelDoc, LevelInfo>({
    load: () => api.level(nodeId), save: (d, at) => api.saveDraft(nodeId, d, at), publish: (at) => api.publish(nodeId, at),
  }, canEdit, () => {
    if (!imported?.length) return; // rows sent here from the converter wait for a yes, like a spreadsheet
    setIncoming(takeRows(imported, 'questions'));
    window.history.replaceState({}, ''); // a reload shouldn't import them again
  });

  const settings = doc?.settings ?? info?.settings;
  const preview = useMemo(() => info && doc && settings && {
    view: 'level' as const, doc,
    level: { code: info.code, title: info.title, final: info.final, chapter: `Camp ${info.chapter.code} · ${info.chapter.title}`, ...settings },
  }, [info, doc, settings]);
  if (!info || !doc || !settings) return notice ? <p className="notice bad" role="alert">{notice.text} <Link to="/curriculum">Back to the curriculum</Link></p> : <p className="loading-line" role="status">Loading the level…</p>;

  const set = (s: Partial<LevelSettings>) => change({ ...doc, settings: { ...settings, ...s } });
  const setBlocks = (blocks: Block[]) => change({ ...doc, blocks });
  // a server error names a field like doc.blocks.3.question.prompt: show it on question 4
  const errorAt = Number(/^doc\.blocks\.(\d+)/.exec(error?.field ?? '')?.[1] ?? NaN);
  const go = (id: string) => { if (!dirty || window.confirm('You have changes that aren’t saved. Leave this level anyway?')) nav(`/curriculum/levels/${id}`); };
  const state: LevelState = dirty ? (info.published ? 'changed' : 'draft') : (info.levels.find((l) => l.id === nodeId && l.final === info.final)?.state ?? 'empty');
  const marks = doc.blocks.reduce((sum, b) => sum + (b.type === 'question' ? b.question.marks : 0), 0);

  return (
    <div className="editor-page">
      <nav className="crumbs" aria-label="You are here">
        <Link to="/curriculum">Curriculum</Link><span aria-hidden="true">/</span>
        <Link to={`/curriculum/subjects/${info.subject.id}`}>{info.subject.grade} {info.subject.name}</Link><span aria-hidden="true">/</span>
        <Link to={`/curriculum/chapters/${info.chapter.id}`}>Camp {info.chapter.code} · {info.chapter.title}</Link>
      </nav>
      <div className="page-head">
        <div>
          <h1>{info.code} {info.title}</h1>
          <p>{info.final ? 'The chapter’s final assessment on the mountain. Passing it opens the next camp.' : 'This topic’s level on the mountain. Students answer one question at a time.'} Questions only: lessons go in the chapter’s <Link to={`/curriculum/chapters/${info.chapter.id}`}>Training Centre</Link>.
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

      <NoticeBox notice={notice} />
      {error && <p className="notice bad" role="alert">{Number.isNaN(errorAt) ? '' : `Question ${errorAt + 1}: `}{error.message}</p>}

      <div className="seg tabs-narrow" role="group" aria-label="Show">
        <button type="button" className={tab === 'edit' ? 'on' : undefined} aria-pressed={tab === 'edit'} onClick={() => setTab('edit')}>Edit</button>
        <button type="button" className={tab === 'preview' ? 'on' : undefined} aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
      </div>

      <div className={`editor-grid show-${tab}`}>
        <div className="editor-col">
          <fieldset className="panel level-settings" disabled={!canEdit}>
            <legend className="sr-only">How this level works</legend>
            <div className="field">
              <label htmlFor="ls-d">Difficulty</label>
              <select id="ls-d" className="input" value={settings.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })}>
                {Object.entries(DIFFICULTY).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
              </select>
            </div>
            <NumberField id="ls-p" label="Pass mark (%)" value={settings.passPercent} max={100} onChange={(passPercent) => set({ passPercent })} />
            <NumberField id="ls-x" label="XP for passing" value={settings.xp} max={1000} onChange={(xp) => set({ xp })} />
            <p className="hint">{settings.passPercent === 0 ? 'Pass mark 0: finishing the level is enough.' : `Students need ${settings.passPercent}% of the marks that can be checked.`} XP is given once, the first time a student passes.</p>
            <label className="check"><input type="checkbox" checked={settings.needsPrevious} onChange={(e) => set({ needsPrevious: e.target.checked })} />Opens after the level before it is done</label>
          </fieldset>

          <ImportTools kind="questions" name={`${info.code} ${info.title}`} blocks={doc.blocks} canEdit={canEdit} incoming={incoming} onIncoming={setIncoming} onChange={setBlocks} onNotice={setNotice} />
          {marks > 0 && <p className="quiet">{marks} {marks === 1 ? 'mark' : 'marks'} in all.</p>}

          {doc.blocks.length === 0 && (
            <div className="empty-level">
              <h2>No questions yet</h2>
              <p>{canEdit ? <>Add the first one below, import a spreadsheet made from the template, or turn a Google Doc into one with the <Link to="/converter">converter</Link>. Students see this level as “coming soon” until it is published.</> : 'An admin or editor adds the questions. You can publish them once they’re here.'}</p>
            </div>
          )}
          <BlockList blocks={doc.blocks} add={['question']} canEdit={canEdit} errorAt={errorAt} error={error?.message} onChange={setBlocks} />
        </div>
        <aside className="preview-col">{preview && <StudentPreview message={preview} />}</aside>
      </div>
    </div>
  );
}

function NumberField(p: { id: string; label: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="field">
      <label htmlFor={p.id}>{p.label}</label>
      <input id={p.id} className="input" type="number" min={0} max={p.max} value={p.value} onChange={(e) => p.onChange(Math.min(p.max, Math.max(0, Math.round(Number(e.target.value)) || 0)))} />
    </div>
  );
}
