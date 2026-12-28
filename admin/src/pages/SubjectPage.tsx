import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, CHILD_KINDS, count, KINDS, type CurriculumNode, type Grade, type NodeKind, type Subject } from '../api';
import { ConfirmDialog } from '../components/Dialog';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { useSave } from '../useSave';
import { useSession } from '../useSession';
import { message } from '../utils';

type Data = { grade: Grade; subject: Subject; nodes: CurriculumNode[] };
type Tree = {
  children: Map<string | null, CurriculumNode[]>;
  code: Map<string, string>;
  live: Set<string>; // not retired and nothing above it retired
  parent: Map<string, string | null>;
};
const ORDER: NodeKind[] = ['unit', 'chapter', 'topic', 'concept', 'problem_type'];
const HAS_MARKS: NodeKind[] = ['unit', 'chapter'];
/** Runs one change at a time; a second click while one is saving is ignored. */
const oneAtATime = (() => {
  let running = false;
  return async (fn: () => Promise<boolean>) => {
    if (running) return false;
    running = true;
    try {
      return await fn();
    } finally {
      running = false;
    }
  };
})();

/** Children in order, the 1 / 1.1 / 1.1.1 codes students see, and which items are live. */
function buildTree(nodes: CurriculumNode[]): Tree {
  const children = new Map<string | null, CurriculumNode[]>();
  for (const n of [...nodes].sort((a, b) => a.position - b.position)) children.set(n.parentId, [...(children.get(n.parentId) ?? []), n]);
  const code = new Map<string, string>();
  const live = new Set<string>();
  const parent = new Map(nodes.map((n) => [n.id, n.parentId]));
  let chapter = 0;
  const walk = (parentId: string | null, prefix: string, alive: boolean) => {
    let i = 0;
    for (const n of children.get(parentId) ?? []) {
      const on = alive && !n.retired;
      if (on) live.add(n.id);
      let c = '';
      if (on && n.kind === 'unit') c = `Unit ${++i}`;
      else if (on && n.kind === 'chapter') c = String(++chapter);
      else if (on && (n.kind === 'topic' || n.kind === 'concept')) c = `${prefix}.${++i}`;
      if (c) code.set(n.id, c);
      walk(n.id, n.kind === 'unit' ? '' : c, on);
    }
  };
  walk(null, '', true);
  return { children, code, live, parent };
}

/** One subject's outline, units down to concepts, edited in place. */
export default function SubjectPage() {
  const { id = '' } = useParams();
  const session = useSession();
  const canEdit = session.status === 'in' && session.staff.role !== 'reviewer';
  const [data, setData] = useState<Data | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);
  const [open, setOpen] = useState<Set<string> | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ parentId: string | null; kind: NodeKind } | null>(null);
  const [query, setQuery] = useState('');
  const [showRetired, setShowRetired] = useState(false);
  const [confirm, setConfirm] = useState<{ node: CurriculumNode; inside: string } | null>(null);
  const load = useCallback(() => api.subject(id).then((d) => {
    setData(d);
    setOpen((o) => o ?? new Set(d.nodes.filter((n) => n.kind === 'unit').map((n) => n.id))); // start with chapters showing
  }, (err: unknown) => setLoadError(message(err))), [id]);
  useEffect(() => { void load(); }, [load]);

  const tree = useMemo(() => buildTree(data?.nodes ?? []), [data]);

  // while searching, show matches and everything above them, opened
  const match = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !data) return null;
    const keep = new Set<string>();
    const below = (id: string) => { for (const c of tree.children.get(id) ?? []) { keep.add(c.id); below(c.id); } };
    for (const n of data.nodes) {
      if (!`${n.title} ${n.titleNe}`.toLowerCase().includes(q)) continue;
      for (let at: string | null | undefined = n.id; at; at = tree.parent.get(at)) keep.add(at); // the way down to it
      below(n.id); // and what it holds
    }
    return keep;
  }, [query, data, tree]);

  const act = (run: () => Promise<unknown>, done: string) => oneAtATime(async () => {
    setNotice(null);
    let ok = true;
    try {
      await run();
      setNotice({ kind: 'good', text: done });
    } catch (err) {
      setNotice({ kind: 'bad', text: message(err) });
      ok = false;
    }
    await load();
    return ok;
  });

  // closing an editor puts focus back on its row, so keyboard users keep their place
  const deselect = (nid: string) => {
    setSelected(null);
    requestAnimationFrame(() => document.getElementById(`row-${nid}`)?.focus());
  };
  const retire = (n: CurriculumNode, retired: boolean) => void act(() => api.updateNode(n.id, { retired }), retired
    ? `“${n.title}” is retired. Turn on “Show retired” to see it again.`
    : `“${n.title}” is back.`).then(() => deselect(n.id));

  if (loadError) return <p className="notice bad" role="alert">{loadError} <Link to="/curriculum">Back to the curriculum</Link></p>;
  if (!data || !open) return <p className="loading-line" role="status">Loading the outline…</p>;
  const { grade, subject } = data;
  const editable = canEdit && !subject.retired && !grade.retired;

  const totals = ORDER.map((k) => [k, data.nodes.filter((n) => n.kind === k && tree.live.has(n.id)).length] as const).filter(([, n]) => n > 0);
  const toggle = (nid: string) => setOpen((o) => { const s = new Set(o); if (s.has(nid)) s.delete(nid); else s.add(nid); return s; });
  const isOpen = (nid: string) => (match ? match.has(nid) : open.has(nid));
  const shown = (n: CurriculumNode) => (showRetired || tree.live.has(n.id)) && (!match || match.has(n.id));

  const startAdd = (parentId: string | null, kind: NodeKind) => {
    setSelected(null);
    setAdding({ parentId, kind });
    if (parentId) setOpen((o) => new Set(o).add(parentId));
  };

  const renderList = (parentId: string | null, depth: number) => {
    const items = (tree.children.get(parentId) ?? []).filter(shown);
    const parentKind = parentId ? data.nodes.find((n) => n.id === parentId)?.kind ?? 'top' : 'top';
    const addKinds = editable && !match && (!parentId || tree.live.has(parentId)) ? CHILD_KINDS[parentKind] : [];
    if (items.length === 0 && addKinds.length === 0) return null;
    // problem types sit after the topics, under their own small heading
    const groups = parentKind === 'chapter'
      ? [{ kind: 'topic' as const, label: null }, { kind: 'problem_type' as const, label: 'Problem types' }]
      : [{ kind: null, label: null }];
    return groups.map(({ kind, label }) => {
      const list = items.filter((n) => kind === null || n.kind === kind);
      const add = addKinds.filter((k) => kind === null || k === kind);
      if (list.length === 0 && add.length === 0) return null;
      return (
        <div key={kind ?? 'all'} className={`outline-group depth-${depth}`}>
          {label && <h4 className="outline-label">{label}</h4>}
          <ul className="outline" role="list">
            {list.map((n) => (
              <OutlineItem key={n.id} node={n} depth={depth} tree={tree}
                editable={editable && (n.parentId === null || tree.live.has(n.parentId))} // a retired item opens too, to be restored
                isOpen={isOpen(n.id)} onToggle={() => toggle(n.id)} selected={selected === n.id}
                onSelect={() => { setAdding(null); if (selected === n.id) deselect(n.id); else setSelected(n.id); }}
                siblings={(tree.children.get(parentId) ?? []).filter((x) => x.kind === n.kind && tree.live.has(x.id))}
                onSave={async (fields) => {
                  await api.updateNode(n.id, fields); // a refusal stays in the editor, next to the field
                  setNotice({ kind: 'good', text: `${KINDS[n.kind].one} saved.` });
                  deselect(n.id);
                  await load();
                }}
                onMove={(d) => void act(() => api.moveNode(n.id, d), `${KINDS[n.kind].one} moved ${d}.`)}
                onRetire={(retired) => {
                  if (retired) {
                    const under: CurriculumNode[] = [];
                    const walk = (pid: string) => { for (const c of tree.children.get(pid) ?? []) if (tree.live.has(c.id)) { under.push(c); walk(c.id); } };
                    walk(n.id);
                    const parts = ORDER.map((k) => [k, under.filter((x) => x.kind === k).length] as const).filter(([, c]) => c > 0).map(([k, c]) => count(c, k));
                    if (parts.length) { setConfirm({ node: n, inside: parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1) ?? ''}` : parts.join('') }); return; }
                  }
                  retire(n, retired);
                }}
              >
                {renderList(n.id, depth + 1)}
              </OutlineItem>
            ))}
          </ul>
          {add.map((k) => (adding && adding.parentId === parentId && adding.kind === k
            ? <AddRow key={k} kind={k} onCancel={() => setAdding(null)} onAdd={(fields) => api.createNode(subject.id, { parentId, kind: k, ...fields }).then(() => {
              setNotice({ kind: 'good', text: `${KINDS[k].one} “${fields.title}” added.` });
              return load();
            })} />
            : <button key={k} type="button" className="add-btn" onClick={() => startAdd(parentId, k)}><Icon name="plus" size={16} />Add {KINDS[k].one.toLowerCase()}</button>))}
        </div>
      );
    });
  };

  return (
    <>
      <nav className="crumbs" aria-label="You are here">
        <Link to="/curriculum">Curriculum</Link><span aria-hidden="true">/</span>
        <Link to={`/curriculum?grade=${grade.level}`}>{grade.name}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{subject.name}</span>
      </nav>
      <div className="page-head">
        <div>
          <h1>{subject.name}{subject.nameNe && <span className="quiet" lang="ne"> {subject.nameNe}</span>}</h1>
          <p>{totals.length ? `${totals.map(([k, n]) => count(n, k)).join(', ')}.` : 'This outline is empty. Start with the first unit.'}
            {!canEdit && ' You can read the outline; an admin or editor can change it.'}</p>
          {(subject.retired || grade.retired) && <p className="notice bad">This subject is retired{grade.retired ? ` (${grade.name} is retired)` : ''}, so it can’t be changed. Restore it on the Curriculum page.</p>}
        </div>
      </div>

      {notice && <p className={`notice ${notice.kind}`} role={notice.kind === 'bad' ? 'alert' : 'status'}>{notice.text}</p>}

      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor="find">Find in this outline</label>
          <input id="find" className="input" type="search" placeholder="Find a chapter, topic or concept" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="row-actions">
          <button type="button" className="btn ghost small" disabled={!!match} onClick={() => setOpen(new Set(data.nodes.filter((n) => n.kind !== 'concept' && n.kind !== 'problem_type').map((n) => n.id)))}>Open all</button>
          <button type="button" className="btn ghost small" disabled={!!match} onClick={() => setOpen(new Set())}>Close all</button>
          <label className="check"><input type="checkbox" checked={showRetired} onChange={(e) => setShowRetired(e.target.checked)} />Show retired</label>
        </div>
      </div>
      {match && !data.nodes.some((n) => match.has(n.id) && shown(n)) && <p className="empty">Nothing in this outline matches “{query.trim()}”.</p>}

      <div className="outline-root">{renderList(null, 0)}</div>

      {confirm && (
        <ConfirmDialog title={`Retire “${confirm.node.title}”?`} keep="Keep it" confirm={`Retire ${KINDS[confirm.node.kind].one.toLowerCase()}`}
          body={`This also hides the ${confirm.inside} inside it from students. Nothing is deleted, and you can restore it at any time.`}
          onClose={() => setConfirm(null)} onConfirm={() => { const c = confirm; setConfirm(null); retire(c.node, true); }} />
      )}
    </>
  );
}

function OutlineItem(p: {
  node: CurriculumNode; depth: number; tree: Tree; editable: boolean; isOpen: boolean; selected: boolean; siblings: CurriculumNode[];
  onToggle: () => void; onSelect: () => void; onSave: (f: { title: string; titleNe: string; marks: string }) => Promise<void>;
  onMove: (d: 'up' | 'down') => void; onRetire: (retired: boolean) => void; children: ReactNode;
}) {
  const { node: n, tree } = p;
  const kids = (tree.children.get(n.id) ?? []).filter((x) => tree.live.has(x.id));
  const hasKids = (tree.children.get(n.id) ?? []).length > 0 || CHILD_KINDS[n.kind].length > 0;
  const live = tree.live.has(n.id);
  const summary = CHILD_KINDS[n.kind].map((k) => [k, kids.filter((x) => x.kind === k).length] as const).filter(([, c]) => c > 0).map(([k, c]) => count(c, k)).join(', ');
  const at = p.siblings.findIndex((x) => x.id === n.id);
  const panelId = `edit-${n.id}`;
  return (
    <li className={`item kind-${n.kind}${live ? '' : ' is-retired'}${p.selected ? ' is-selected' : ''}`}>
      <div className="item-row">
        {hasKids && CHILD_KINDS[n.kind].length > 0
          ? <button type="button" className={`twisty${p.isOpen ? ' open' : ''}`} aria-expanded={p.isOpen} aria-label={`${p.isOpen ? 'Close' : 'Open'} ${n.title}`} onClick={p.onToggle}><Icon name="chevron" size={16} /></button>
          : <span className="twisty-gap" aria-hidden="true" />}
        <button type="button" id={`row-${n.id}`} className="item-main" onClick={p.editable ? p.onSelect : hasKids ? p.onToggle : undefined}
          aria-expanded={p.editable ? p.selected : undefined} aria-controls={p.editable && p.selected ? panelId : undefined} disabled={!p.editable && !hasKids}>
          {tree.code.get(n.id) && <span className="code">{tree.code.get(n.id)}</span>}
          <span className="title">{n.title}{n.titleNe && <span className="ne" lang="ne"> · {n.titleNe}</span>}</span>
          {n.marks && <span className="marks">{/^[\d\s–-]+$/.test(n.marks) ? `${n.marks} marks` : `Marks: ${n.marks}`}</span>}
          {!live && <span className="pill off">Retired</span>}
          {summary && <span className="summary">{summary}</span>}
        </button>
        {live && n.kind === 'chapter' && <Link className="btn ghost small level-link" to={`/curriculum/chapters/${n.id}`} aria-label={`Training and mountain for ${n.title}`}>Training and mountain</Link>}
        {live && n.kind === 'topic' && <Link className="btn ghost small level-link" to={`/curriculum/levels/${n.id}`} aria-label={`Questions for ${n.title}`}>Questions</Link>}
      </div>
      {p.selected && <ItemEditor id={panelId} node={n} first={at <= 0} last={at === -1 || at === p.siblings.length - 1} onSave={p.onSave} onMove={p.onMove} onRetire={p.onRetire} onClose={p.onSelect} />}
      {p.isOpen && p.children}
    </li>
  );
}

function ItemEditor(p: {
  id: string; node: CurriculumNode; first: boolean; last: boolean; onClose: () => void;
  onSave: (f: { title: string; titleNe: string; marks: string }) => Promise<void>; onMove: (d: 'up' | 'down') => void; onRetire: (retired: boolean) => void;
}) {
  const { node: n } = p;
  const [title, setTitle] = useState(n.title);
  const [titleNe, setTitleNe] = useState(n.titleNe);
  const [marks, setMarks] = useState(n.marks);
  const { error, busy, save, fieldError } = useSave(p.onSave);
  const word = KINDS[n.kind].one.toLowerCase();
  return (
    <form id={p.id} className="editor" onSubmit={(e) => void save(e, { title, titleNe, marks })} onKeyDown={(e) => { if (e.key === 'Escape') p.onClose(); }} noValidate>
      {error && !error.field && <p className="notice bad" role="alert">{error.message}</p>}
      <div className={HAS_MARKS.includes(n.kind) ? 'grid-3' : 'grid-2'}>
        <Field id={`${p.id}-t`} label={`${KINDS[n.kind].one} title`} value={title} onChange={setTitle} error={fieldError('title')} required maxLength={160} />
        <Field id={`${p.id}-ne`} label="Title in Nepali" value={titleNe} onChange={setTitleNe} error={fieldError('titleNe')} lang="ne" maxLength={160} />
        {HAS_MARKS.includes(n.kind) && <Field id={`${p.id}-m`} label="Marks" value={marks} onChange={setMarks} error={fieldError('marks')} maxLength={40} hint="As the curriculum writes it, e.g. 5 or 2–4." />}
      </div>
      <div className="editor-foot">
        {!n.retired && (
          <div className="row-actions">
            <button type="button" className="btn ghost small" disabled={p.first} onClick={() => p.onMove('up')}><Icon name="up" size={16} />Move up</button>
            <button type="button" className="btn ghost small" disabled={p.last} onClick={() => p.onMove('down')}><Icon name="down" size={16} />Move down</button>
            <button type="button" className="btn danger small" onClick={() => p.onRetire(true)}>Retire this {word}</button>
          </div>
        )}
        {n.retired && <button type="button" className="btn ghost small" onClick={() => p.onRetire(false)}>Restore this {word}</button>}
        <div className="row-actions">
          <button type="button" className="btn ghost small" onClick={p.onClose}>Cancel</button>
          <button className="btn small" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </form>
  );
}

/** A quick line for adding items one after another: type, press Enter, type the next. */
function AddRow(p: { kind: NodeKind; onAdd: (f: { title: string; titleNe: string; marks: string }) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const word = KINDS[p.kind].one.toLowerCase();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError(`Type the ${word}’s title.`); return; }
    setBusy(true);
    setError(null);
    try {
      await p.onAdd({ title: title.trim(), titleNe: '', marks: '' });
      setTitle('');
    } catch (err) {
      setError(message(err));
    }
    setBusy(false);
    input.current?.focus();
  }
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onCancel(); };
  return (
    <form className="add-row" onSubmit={(e) => void submit(e)} onKeyDown={onKey} noValidate>
      <label className="sr-only" htmlFor={`add-${p.kind}`}>New {word} title</label>
      <input id={`add-${p.kind}`} ref={input} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`New ${word} title`} maxLength={160} autoFocus
        aria-invalid={error ? true : undefined} aria-describedby={error ? `add-${p.kind}-err` : `add-${p.kind}-hint`} />
      <button className="btn small" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
      <button type="button" className="btn ghost small" onClick={p.onCancel}>Done</button>
      <span className="hint" id={`add-${p.kind}-hint`}>Press Enter to add, then type the next one. Nepali title and marks can be added by selecting it.</span>
      {error && <span className="err" id={`add-${p.kind}-err`}>{error}</span>}
    </form>
  );
}
