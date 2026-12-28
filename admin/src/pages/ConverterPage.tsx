import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type CurriculumNode, type Grade, type SubjectSummary } from '../api';
import { Icon } from '../components/Icon';
import { StudentPreview, type PreviewMessage } from '../components/StudentPreview';
import { htmlToLines, linesToRows, textToLines } from '../content/convert';
import { download, readDocx } from '../content/files';
import { emptyRow, rowsToDoc, TEMPLATE_ROWS, toCsv, TYPES, type Row } from '../content/template';
import { message } from '../utils';

type Source = 'paste' | 'word' | 'text';
const QUESTION = /^question/i;

/**
 * The converter: a teacher's Google Doc, Word file or plain text becomes PiVerse template rows. The admin checks and
 * fixes the rows beside a live student preview, then downloads the spreadsheet or sends it straight into a chapter.
 */
export default function ConverterPage() {
  const nav = useNavigate();
  const [source, setSource] = useState<Source>('paste');
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [target, setTarget] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const { doc, problems } = useMemo(() => rowsToDoc(rows), [rows]);
  const [part, setPart] = useState<'lessons' | 'questions'>('lessons');
  const preview = useMemo((): PreviewMessage => (part === 'lessons'
    ? { view: 'concepts', title: 'Converted lesson', doc: { blocks: doc.blocks.filter((b) => b.type !== 'question' && b.type !== 'video') } }
    : { view: 'level', doc: { blocks: doc.blocks.filter((b) => b.type === 'question') }, level: { code: '1.1', title: 'Converted level', final: false, chapter: 'Preview from the converter', difficulty: 'medium', passPercent: 0, xp: 20, needsPrevious: true } }), [doc, part]);

  const take = (r: Row[], what: string) => {
    setError(null);
    if (r.length === 0) { setError('Nothing could be read from that. Check it has text in it.'); return; }
    setRows(r);
    setFrom(what);
  };
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData('text/html');
    if (!html) return; // plain text: let it land in the box, then Convert reads it
    e.preventDefault();
    const r = linesToRows(htmlToLines(html));
    setText(e.clipboardData.getData('text/plain'));
    take(r, 'the pasted document');
  };
  async function word(file: File) {
    try {
      take(linesToRows(htmlToLines(await readDocx(file))), file.name);
    } catch (e) {
      setError(`That Word file couldn’t be read (${message(e)}). Save it as .docx and try again.`);
    }
  }

  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: -1 | 1) => { const next = [...rows]; const [r] = next.splice(i, 1); if (r) next.splice(i + d, 0, r); setRows(next); };

  return (
    <div className="converter">
      <div className="page-head">
        <div>
          <h1>Converter</h1>
          <p>Turn a teacher’s Google Doc or Word file into the PiVerse spreadsheet. Check the rows, watch the student preview, then download it or put it straight into a chapter: lessons in Concepts, questions on the mountain.</p>
        </div>
        <button type="button" className="btn ghost" onClick={() => download('PiVerse level template.csv', toCsv(TEMPLATE_ROWS))}>Download the blank template</button>
      </div>

      <section className="panel" aria-labelledby="step1">
        <div className="panel-head"><h2 id="step1">1. Bring in the document</h2><span>Bold, italic, headings, lists and questions are kept.</span></div>
        <div className="panel-body conv-source">
          <div className="seg" role="group" aria-label="Where the document comes from">
            {([['paste', 'Paste from Google Docs'], ['word', 'Word file (.docx)'], ['text', 'Plain text']] as const).map(([k, label]) => (
              <button key={k} type="button" className={source === k ? 'on' : undefined} aria-pressed={source === k} onClick={() => setSource(k)}>{label}</button>
            ))}
          </div>
          {source === 'paste' && (
            <div className="field">
              <label htmlFor="paste">In Google Docs, select everything (Ctrl+A), copy it (Ctrl+C), then paste it here (Ctrl+V).</label>
              <textarea id="paste" className="input area" rows={5} value={text} onChange={(e) => setText(e.target.value)} onPaste={onPaste} placeholder="Paste the Google Doc here" />
            </div>
          )}
          {source === 'word' && (
            <div className="field">
              <span>Choose the teacher’s .docx file. In Google Docs: File, Download, Microsoft Word.</span>
              <input ref={fileInput} type="file" hidden accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void word(f); }} />
              <button type="button" className="btn ghost" onClick={() => fileInput.current?.click()}><Icon name="file" size={16} />Choose a Word file</button>
            </div>
          )}
          {source === 'text' && (
            <div className="field">
              <label htmlFor="plain">Type or paste plain text. Start headings with # (## and ### for smaller ones), and lists with - or 1.</label>
              <textarea id="plain" className="input area mono" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'# Sets\nA set is a collection.\nTip: Use capital letters.\nQ1. Which is a set?\nA) Tall boys\nB) Even numbers\nAnswer: B'} />
            </div>
          )}
          {source !== 'word' && <button type="button" className="btn" disabled={!text.trim()} onClick={() => take(linesToRows(textToLines(text)), 'the text')}>Convert</button>}
          {error && <p className="notice bad" role="alert">{error}</p>}
          <details className="guide">
            <summary>How teachers should write their document</summary>
            <ul>
              <li><b>Headings</b>: use Google Docs’ Heading 1, 2 and 3 styles (Format, Paragraph styles).</li>
              <li><b>Notes</b>: start a line with <code>Tip:</code>, <code>Remember:</code> or <code>Careful:</code>.</li>
              <li><b>Formulas</b>: <code>Formula: n(A uu B) = n(A) + n(B) - n(A nn B)</code>, or inside text between backticks: <code>`x^2 + 1`</code>.</li>
              <li><b>Worked examples</b>: a line starting <code>Example:</code> (its title after the colon), then the steps as a numbered list.</li>
              <li><b>Questions</b>: <code>Q1.</code> then the question; options on their own lines as <code>A)</code>, <code>B)</code>…; then <code>Answer: B</code> (or <code>A, C</code> for several right options, <code>True</code>, or the typed answer) and optionally <code>Explanation:</code>. No answer means a written question.</li>
              <li><b>Pictures and videos</b> can’t come through a copy and paste. They appear as empty Picture rows: upload them in the editor.</li>
            </ul>
          </details>
        </div>
      </section>

      {rows.length > 0 && (
        <>
          <div className="conv-grid">
            <section className="panel" aria-labelledby="step2">
              <div className="panel-head"><h2 id="step2">2. Check the rows</h2><span>{rows.length} rows from {from}</span></div>
              {problems.length > 0 && (
                <div className="notice bad conv-problems" role="status">
                  {problems.length === 1 ? 'One row needs fixing' : `${problems.length} rows need fixing`} before they can be used:
                  <ul>{problems.map((p) => <li key={p}>{p.replace(/^Row (\d+)/, (_m, n: string) => `Row ${Number(n) - 1}`)}</li>)}</ul>
                </div>
              )}
              <ol className="rows">
                {rows.map((r, i) => (
                  <li key={i} className="row-card">
                    <div className="row-top">
                      <span className="blk-n">{i + 1}</span>
                      <label className="sr-only" htmlFor={`t-${i}`}>Type of row {i + 1}</label>
                      <select id={`t-${i}`} className="input" value={r.type} onChange={(e) => set(i, { type: e.target.value })}>
                        {!(r.type in TYPES) && <option value={r.type}>{r.type || 'Choose a type'}</option>}
                        {Object.keys(TYPES).map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <span className="blk-tools">
                        <button type="button" className="icon-btn" aria-label={`Move row ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
                        <button type="button" className="icon-btn" aria-label={`Move row ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
                        <button type="button" className="icon-btn" aria-label={`Remove row ${i + 1}`} onClick={() => setRows(rows.filter((_, k) => k !== i))}><Icon name="close" /></button>
                      </span>
                    </div>
                    <label className="sr-only" htmlFor={`x-${i}`}>Text of row {i + 1}</label>
                    <textarea id={`x-${i}`} className="input area" rows={Math.min(8, Math.max(2, r.text.split('\n').length))} value={r.text} onChange={(e) => set(i, { text: e.target.value })} />
                    {QUESTION.test(r.type) && (
                      <div className="row-q">
                        {/choose/i.test(r.type) && <input className="input" aria-label={`Options for row ${i + 1}, split by |`} placeholder="Options, split by |" value={r.options} onChange={(e) => set(i, { options: e.target.value })} />}
                        <input className="input" aria-label={`Answer for row ${i + 1}`} placeholder="Answer" value={r.answer} onChange={(e) => set(i, { answer: e.target.value })} />
                        <input className="input" aria-label={`Explanation for row ${i + 1}`} placeholder="Explanation (optional)" value={r.explanation} onChange={(e) => set(i, { explanation: e.target.value })} />
                      </div>
                    )}
                    {(r.type === 'Worked example' || r.type === 'Formula' || r.type === 'Picture' || r.type === 'Video') && (
                      <input className="input" aria-label={`Title or caption for row ${i + 1}`} placeholder="Title or caption (optional)" value={r.caption} onChange={(e) => set(i, { caption: e.target.value })} />
                    )}
                  </li>
                ))}
              </ol>
              <div className="panel-body"><button type="button" className="add-btn" onClick={() => setRows([...rows, emptyRow()])}><Icon name="plus" size={16} />Add a row</button></div>
            </section>
            <aside className="preview-col">
              <div className="seg small conv-part" role="group" aria-label="Which part to preview">
                {(['lessons', 'questions'] as const).map((k) => <button key={k} type="button" className={part === k ? 'on' : undefined} aria-pressed={part === k} onClick={() => setPart(k)}>{k === 'lessons' ? 'Lessons' : 'Questions'}</button>)}
              </div>
              <StudentPreview message={preview} />
            </aside>
          </div>

          <section className="panel" aria-labelledby="step3">
            <div className="panel-head"><h2 id="step3">3. Use it</h2><span>{doc.blocks.length} blocks ready{problems.length ? `, ${problems.length} rows skipped` : ''}</span></div>
            <div className="panel-body row-actions">
              <button type="button" className="btn ghost" onClick={() => download('Converted level.csv', toCsv(rows))}><Icon name="down" size={16} />Download the spreadsheet (.csv)</button>
              <button type="button" className="btn" onClick={() => setTarget(true)}>Put it into a chapter…</button>
            </div>
            {target && <PickLevel onPick={(to) => nav(to, { state: { rows } })} onCancel={() => setTarget(false)} />}
          </section>
        </>
      )}
    </div>
  );
}

/** Choosing where the converted rows go: grade and subject, then a chapter, then its Concepts (the lessons) or one of its levels (the questions). */
function PickLevel({ onPick, onCancel }: { onPick: (to: string) => void; onCancel: () => void }) {
  const [grades, setGrades] = useState<(Grade & { subjects: SubjectSummary[] })[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [nodes, setNodes] = useState<CurriculumNode[]>([]);
  const [chapterId, setChapterId] = useState('');
  const [levelId, setLevelId] = useState('');
  useEffect(() => { api.curriculum().then(({ grades: g }) => setGrades(g.filter((x) => !x.retired)), () => {}); }, []);
  useEffect(() => {
    if (!subjectId) return;
    api.subject(subjectId).then((d) => setNodes(d.nodes.filter((n) => !n.retired)), () => {});
  }, [subjectId]);
  const sorted = (kind: string, parent?: string) => nodes.filter((n) => n.kind === kind && (parent === undefined || n.parentId === parent)).sort((a, b) => a.position - b.position);
  const chapters = sorted('unit').flatMap((u) => sorted('chapter', u.id));
  const topics = chapterId ? sorted('topic', chapterId) : [];
  return (
    <div className="panel-body pick">
      <div className="grid-3">
        <div className="field">
          <label htmlFor="pk-s">Subject</label>
          <select id="pk-s" className="input" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setChapterId(''); setLevelId(''); setNodes([]); }}>
            <option value="">Choose…</option>
            {grades.map((g) => <optgroup key={g.id} label={g.name}>{g.subjects.filter((s) => !s.retired).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pk-c">Chapter</label>
          <select id="pk-c" className="input" value={chapterId} disabled={!chapters.length} onChange={(e) => { setChapterId(e.target.value); setLevelId(''); }}>
            <option value="">{subjectId && !chapters.length ? 'No chapters yet' : 'Choose…'}</option>
            {chapters.map((c, i) => <option key={c.id} value={c.id}>{i + 1}. {c.title}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pk-l">Lessons or questions</label>
          <select id="pk-l" className="input" value={levelId} disabled={!chapterId} onChange={(e) => setLevelId(e.target.value)}>
            <option value="">Choose…</option>
            {chapterId && <option value={`/curriculum/chapters/${chapterId}/concepts`}>Lessons: the chapter’s Concepts</option>}
            {topics.map((t, i) => <option key={t.id} value={`/curriculum/levels/${t.id}`}>Questions: level {i + 1}, {t.title}</option>)}
            {chapterId && <option value={`/curriculum/levels/${chapterId}`}>Questions: the final level</option>}
          </select>
        </div>
      </div>
      <div className="row-actions">
        <button type="button" className="btn" disabled={!levelId} onClick={() => onPick(levelId)}>Open in the editor</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
      </div>
      <p className="hint">You’ll see the rows in the editor first. Nothing is saved until you press Save. A document with both lessons and questions goes in twice: each editor takes its own part.</p>
    </div>
  );
}
