import { newId, type Block, type Question, type ReadingDoc, type Tone } from './types.ts';

/**
 * The PiVerse spreadsheet: one row per block, in reading order. Its questions go to a mountain level and the rest to a
 * chapter's Concepts; each editor takes the rows that belong to it. Teachers fill it in Google Sheets or Excel (or the
 * converter fills it from a Google Doc or Word file), the admin uploads it as .csv or .xlsx, and the level is built from it.
 */
export const COLUMNS = ['Type', 'Text', 'Options', 'Answer', 'Explanation', 'Marks', 'Title or caption', 'Link'] as const;
export type Row = { type: string; text: string; options: string; answer: string; explanation: string; marks: string; caption: string; link: string };
export const emptyRow = (type = 'Paragraph'): Row => ({ type, text: '', options: '', answer: '', explanation: '', marks: '', caption: '', link: '' });

/** Every Type the spreadsheet understands, in the words teachers use, and what each becomes. */
export const TYPES = {
  Heading: 'A main heading', Subheading: 'A heading inside a section', 'Small heading': 'A smaller heading',
  Paragraph: 'Text. **bold**, *italic*, `formula`, "- " bullets, "1. " steps',
  Definition: 'What a word means (Title or caption: the word)',
  Tip: 'A helpful hint', Remember: 'Something to remember', Careful: 'Something to watch out for',
  'Common mistake': 'What students often get wrong', Shortcut: 'A quicker way', 'Exam tip': 'How to answer it in the exam',
  Steps: 'One step per line (Title or caption: its title)', Table: 'One row per line, cells split by |. The first line is the header',
  'Worked example': 'Steps of a solved problem (Title or caption: its title)', Formula: 'A formula on its own line, in AsciiMath',
  Picture: 'An image: Link to it, or leave Link empty and upload it in the editor', Video: 'A YouTube link, or upload the video in the editor',
  File: 'A PDF to download (upload it in the editor)',
  'Question: choose one': 'Options split by |. Answer: the letter (A) or the option', 'Question: choose all': 'Options split by |. Answer: letters, e.g. A, C',
  'Question: true or false': 'Answer: True or False', 'Question: type the answer': 'Answer: accepted answers split by |',
  'Question: written': 'Answer: the model answer, shown after they try',
} as const;
export type RowType = keyof typeof TYPES;

const HEADINGS: Record<string, 1 | 2 | 3> = { heading: 1, subheading: 2, 'small heading': 3 };
const TONES: Record<string, Tone> = { tip: 'tip', remember: 'remember', careful: 'warning', 'common mistake': 'mistake', shortcut: 'shortcut', 'exam tip': 'exam', note: 'tip', warning: 'warning' };
const TONE_TYPE: Record<Tone, RowType> = { tip: 'Tip', remember: 'Remember', warning: 'Careful', mistake: 'Common mistake', shortcut: 'Shortcut', exam: 'Exam tip' };
const KINDS: Record<string, Question['kind']> = {
  'question: choose one': 'choice', 'question: choose all': 'multi', 'question: true or false': 'truefalse',
  'question: type the answer': 'short', 'question: written': 'written',
};
const LETTERS = 'ABCDEFGH';
const MEDIA = /\/media\/([0-9a-f-]{36})(?:[?#]|$)/i;
const split = (s: string) => s.split('|').map((x) => x.trim()).filter(Boolean);

/** Which option an answer names: a letter (A), a number (1) or the option's own words. */
function optionIndex(answer: string, options: string[]) {
  const a = answer.trim().replace(/[.)]$/, '');
  if (/^[A-Ha-h]$/.test(a)) return LETTERS.indexOf(a.toUpperCase());
  if (/^[1-8]$/.test(a)) return Number(a) - 1;
  return options.findIndex((o) => o.trim().toLowerCase() === a.toLowerCase());
}

function media(link: string): { mediaId?: string; url?: string } {
  const m = MEDIA.exec(link);
  if (m?.[1]) return { mediaId: m[1].toLowerCase() };
  return link.startsWith('https://') ? { url: link } : {};
}

/** Builds a level from spreadsheet rows. Rows that can't be read are skipped and listed, with their row number. */
export function rowsToDoc(rows: Row[], firstRow = 2): { doc: ReadingDoc; problems: string[] } {
  const blocks: Block[] = [];
  const problems: string[] = [];
  rows.forEach((r, i) => {
    const n = i + firstRow;
    const type = r.type.trim().toLowerCase().replace(/\s+/g, ' ');
    const text = r.text.trim();
    if (!type && !text) return; // empty line
    const id = newId();
    const marks = Math.min(20, Math.max(1, Number.parseInt(r.marks, 10) || 1));
    if (type in HEADINGS) { if (text) blocks.push({ id, type: 'heading', level: HEADINGS[type] ?? 1, text }); else problems.push(`Row ${n}: the heading has no text.`); return; }
    if (type === 'paragraph' || type === 'text' || (!type && text)) { blocks.push({ id, type: 'text', text }); return; }
    if (type in TONES) { if (text) blocks.push({ id, type: 'note', tone: TONES[type] ?? 'tip', text }); else problems.push(`Row ${n}: the ${r.type} has no text.`); return; }
    if (type === 'definition') { if (text && r.caption.trim()) blocks.push({ id, type: 'definition', term: r.caption.trim(), text }); else problems.push(`Row ${n}: a definition needs the word (Title or caption) and what it means (Text).`); return; }
    if (type === 'steps') { if (text) blocks.push({ id, type: 'steps', title: r.caption.trim(), steps: text.split('\n').map((s) => s.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean) }); else problems.push(`Row ${n}: there are no steps.`); return; }
    if (type === 'table') {
      const cells = text.split('\n').map((line) => line.split('|').map((c) => c.trim()));
      const wide = Math.max(...cells.map((c) => c.length));
      if (text) blocks.push({ id, type: 'table', caption: r.caption.trim(), rows: cells.map((c) => [...c, ...Array<string>(wide - c.length).fill('')]) });
      else problems.push(`Row ${n}: the table is empty.`);
      return;
    }
    if (type === 'worked example' || type === 'example') { if (text) blocks.push({ id, type: 'example', title: r.caption.trim(), text }); else problems.push(`Row ${n}: the worked example has no steps.`); return; }
    if (type === 'formula') { if (text) blocks.push({ id, type: 'formula', text, caption: r.caption.trim() }); else problems.push(`Row ${n}: the formula is empty.`); return; }
    if (type === 'picture' || type === 'image') { blocks.push({ id, type: 'image', ...media(r.link.trim()), alt: text, caption: r.caption.trim() }); return; }
    if (type === 'video') {
      const m = media(r.link.trim());
      if (m.url && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(m.url)) { problems.push(`Row ${n}: video links must be YouTube links. Upload other videos in the editor.`); return; }
      blocks.push({ id, type: 'video', ...m, caption: r.caption.trim() || text });
      return;
    }
    if (type === 'file' || type === 'pdf') { blocks.push({ id, type: 'file', ...media(r.link.trim()), label: text || r.caption.trim() }); return; }
    const kind = KINDS[type];
    if (!kind) { problems.push(`Row ${n}: “${r.type}” isn’t a type the template knows. Use one from the Type list.`); return; }
    if (!text) { problems.push(`Row ${n}: the question has no text.`); return; }
    const base = { prompt: text, explanation: r.explanation.trim(), marks };
    if (kind === 'choice' || kind === 'multi') {
      const options = split(r.options);
      if (options.length < 2) { problems.push(`Row ${n}: give at least two options, split by |.`); return; }
      const correct = (kind === 'multi' ? r.answer.split(/[,;]/) : [r.answer]).map((a) => optionIndex(a, options)).filter((x) => x >= 0);
      if (correct.length === 0 || (kind === 'choice' && correct.length !== 1)) { problems.push(`Row ${n}: the Answer must name ${kind === 'choice' ? 'one option' : 'the right options'}, by letter (A) or by its words.`); return; }
      blocks.push({ id, type: 'question', question: { kind, ...base, options, correct: [...new Set(correct)] } });
    } else if (kind === 'truefalse') {
      const a = r.answer.trim().toLowerCase();
      if (!['true', 'false', 't', 'f', 'yes', 'no'].includes(a)) { problems.push(`Row ${n}: the Answer must be True or False.`); return; }
      blocks.push({ id, type: 'question', question: { kind, ...base, correct: ['true', 't', 'yes'].includes(a) } });
    } else if (kind === 'short') {
      const accepted = split(r.answer);
      if (accepted.length === 0) { problems.push(`Row ${n}: give the accepted answer (or several, split by |).`); return; }
      blocks.push({ id, type: 'question', question: { kind, ...base, accepted } });
    } else blocks.push({ id, type: 'question', question: { kind, ...base, model: r.answer.trim() } });
  });
  return { doc: { blocks }, problems };
}

const KIND_TYPE: Record<Question['kind'], RowType> = {
  choice: 'Question: choose one', multi: 'Question: choose all', truefalse: 'Question: true or false', short: 'Question: type the answer', written: 'Question: written',
};

/** A level as spreadsheet rows, so it can be downloaded, changed and uploaded again. Uploaded files keep their link. */
export function docToRows(doc: ReadingDoc, apiBase: string): Row[] {
  const link = (b: { mediaId?: string; url?: string }) => (b.mediaId ? `${apiBase}/media/${b.mediaId}` : b.url ?? '');
  return doc.blocks.map((b): Row => {
    const r = emptyRow();
    switch (b.type) {
      case 'heading': return { ...r, type: (['Heading', 'Subheading', 'Small heading'] as const)[b.level - 1] ?? 'Heading', text: b.text };
      case 'text': return { ...r, type: 'Paragraph', text: b.text };
      case 'note': return { ...r, type: TONE_TYPE[b.tone], text: b.text };
      case 'definition': return { ...r, type: 'Definition', text: b.text, caption: b.term };
      case 'steps': return { ...r, type: 'Steps', text: b.steps.map((s) => s.replace(/\n+/g, ' ')).join('\n'), caption: b.title };
      case 'table': return { ...r, type: 'Table', text: b.rows.map((x) => x.map((c) => c.replace(/\s*[|\n]\s*/g, ' ')).join(' | ')).join('\n'), caption: b.caption };
      case 'example': return { ...r, type: 'Worked example', text: b.text, caption: b.title };
      case 'formula': return { ...r, type: 'Formula', text: b.text, caption: b.caption };
      case 'image': return { ...r, type: 'Picture', text: b.alt, caption: b.caption, link: link(b) };
      case 'video': return { ...r, type: 'Video', caption: b.caption, link: link(b) };
      case 'file': return { ...r, type: 'File', text: b.label, link: link(b) };
      case 'question': {
        const q = b.question;
        let answer: string;
        if (q.kind === 'choice' || q.kind === 'multi') answer = q.correct.map((i) => LETTERS[i]).join(', ');
        else if (q.kind === 'truefalse') answer = q.correct ? 'True' : 'False';
        else if (q.kind === 'short') answer = q.accepted.join(' | ');
        else answer = q.model;
        return { ...r, type: KIND_TYPE[q.kind], text: q.prompt, options: 'options' in q ? q.options.join(' | ') : '', answer, explanation: q.explanation, marks: q.marks > 1 ? String(q.marks) : '' };
      }
    }
  });
}

// ---- CSV, the way Google Sheets and Excel write it (quotes around cells with commas, quotes or line breaks)

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** Excel reads a cell starting with = + - @, a tab or a return as a formula: bullets become "•", and anything else gets a leading space. */
const safe = (s: string) => {
  const v = s.replace(/^- /gm, '• ');
  return /^[=+\-@\t\r]/.test(v) ? ` ${v}` : v;
};
const quote = (raw: string) => {
  const s = safe(raw);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV with a byte-order mark, so Excel shows Nepali correctly. */
export function toCsv(rows: Row[]): string {
  const lines = [COLUMNS.join(','), ...rows.map((r) => [r.type, r.text, r.options, r.answer, r.explanation, r.marks, r.caption, r.link].map(quote).join(','))];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** Spreadsheet cells to rows. The header row is found by its column names, so extra rows above it (a title) are fine. */
export function cellsToRows(cells: string[][]): { rows: Row[]; firstRow: number; problem: string | null } {
  const norm = (s: unknown) => String(s ?? '').trim().toLowerCase();
  const at = cells.findIndex((r) => r.some((c) => norm(c) === 'type') && r.some((c) => norm(c) === 'text'));
  if (at < 0) return { rows: [], firstRow: 1, problem: 'This file has no Type and Text columns. Start from the PiVerse template.' };
  const head = (cells[at] ?? []).map(norm);
  const col = (name: string) => head.indexOf(name.toLowerCase());
  const idx = COLUMNS.map((c) => col(c));
  const cellAt = (r: string[], i: number) => (i >= 0 ? String(r[i] ?? '') : '');
  const rows = cells.slice(at + 1).map((r): Row => ({
    type: cellAt(r, idx[0] ?? -1), text: cellAt(r, idx[1] ?? -1), options: cellAt(r, idx[2] ?? -1), answer: cellAt(r, idx[3] ?? -1),
    explanation: cellAt(r, idx[4] ?? -1), marks: cellAt(r, idx[5] ?? -1), caption: cellAt(r, idx[6] ?? -1), link: cellAt(r, idx[7] ?? -1),
  }));
  return { rows, firstRow: at + 2, problem: null };
}

/** The blank template, with one example of each kind of row. */
export const TEMPLATE_ROWS: Row[] = [
  { ...emptyRow('Heading'), text: 'What a set is' },
  { ...emptyRow('Paragraph'), text: 'A **set** is a well-defined collection of objects. We write the number of members of A as `n(A)`.' },
  { ...emptyRow('Paragraph'), text: '- Sets use capital letters: A, B, U\n- Members go inside curly brackets: {2, 4, 6}' },
  { ...emptyRow('Remember'), text: 'The universal set U holds every member we are talking about.' },
  { ...emptyRow('Definition'), text: 'The set of members that are in A, in B, or in both.', caption: 'Union' },
  { ...emptyRow('Table'), text: 'Sign | Meaning\nuu | union\nnn | intersection', caption: 'Signs for sets' },
  { ...emptyRow('Formula'), text: 'n(A uu B) = n(A) + n(B) - n(A nn B)', caption: 'The union of two sets' },
  { ...emptyRow('Worked example'), text: '1. n(A) = 20, n(B) = 15, n(A nn B) = 5\n2. n(A uu B) = 20 + 15 - 5\n3. n(A uu B) = 30', caption: 'Finding the union' },
  { ...emptyRow('Picture'), text: 'A Venn diagram of A and B overlapping', caption: 'Two overlapping sets' },
  { ...emptyRow('Video'), caption: 'Venn diagrams in 5 minutes', link: 'https://www.youtube.com/watch?v=REPLACE_ME' },
  { ...emptyRow('Question: choose one'), text: 'If n(A) = 10, n(B) = 8 and n(A nn B) = 3, what is n(A uu B)?', options: '15 | 18 | 21', answer: 'A', explanation: '10 + 8 - 3 = 15' },
  { ...emptyRow('Question: choose all'), text: 'Which of these are sets?', options: 'The days of the week | Tall students | Even numbers below 10', answer: 'A, C', explanation: '“Tall” is not well defined.' },
  { ...emptyRow('Question: true or false'), text: 'Every set is a subset of itself.', answer: 'True' },
  { ...emptyRow('Question: type the answer'), text: 'n(U) = 50 and n(A uu B) = 42. How many are in neither set?', answer: '8 | eight', explanation: '50 - 42 = 8', marks: '2' },
  { ...emptyRow('Question: written'), text: 'Explain why we subtract n(A nn B) in the union formula.', answer: 'The overlap is counted once in n(A) and again in n(B), so we take it away once.' },
];
