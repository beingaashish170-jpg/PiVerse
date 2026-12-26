import { emptyRow, type Row } from './template.ts';

/**
 * The converter: a teacher's Google Doc, Word file or plain text, turned into PiVerse template rows.
 * Step 1 reads the document into simple lines (headings, paragraphs, list items, pictures). Step 2 (linesToRows) works out
 * what each line is: a heading, text, a tip, a worked example, a formula, or a question with its options and answer.
 */
export type Line = { kind: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'oli' | 'img'; text: string; src?: string };

const OPTION = /^\(?([A-Ha-h])[.)]\s+(.+)$/;
const QUESTION = /^(?:Q(?:uestion)?\s*\d*\s*[.):-]|\d+[.)]\s*(?=.*\?\s*$))\s*(.+)$/i;
const ANSWER = /^(?:Answer|Ans|Correct answer|उत्तर)\s*[:：-]\s*(.*)$/i;
const EXPLAIN = /^(?:Explanation|Because|Reason|Why)\s*[:：-]\s*(.*)$/i;
const NOTE = /^(Tip|Note|Hint|Remember|Careful|Warning|Important)\s*[:：-]\s*(.+)$/i;
const EXAMPLE = /^(?:Worked example|Example)\s*\d*\s*[:：.-]?\s*(.*)$/i;
const FORMULA = /^Formula\s*[:：-]\s*(.+)$/i;
const TONE: Record<string, string> = { tip: 'Tip', note: 'Tip', hint: 'Tip', remember: 'Remember', important: 'Remember', careful: 'Careful', warning: 'Careful' };

/** Works out what each line is and builds the rows. Pure, so it can be checked without a browser. */
export function linesToRows(lines: Line[]): Row[] {
  const rows: Row[] = [];
  let i = 0;
  const peek = () => lines[i];
  const text = (l: Line | undefined) => (l?.text ?? '').trim();
  while (i < lines.length) {
    const l = lines[i++];
    if (!l) break;
    const t = text(l);
    if (l.kind === 'img') { rows.push({ ...emptyRow('Picture'), text: t || 'Picture from the document', link: l.src?.startsWith('https://') && !/googleusercontent|docs\.google/.test(l.src) ? l.src : '' }); continue; }
    if (!t) continue;
    if (l.kind === 'h1' || l.kind === 'h2' || l.kind === 'h3') { rows.push({ ...emptyRow({ h1: 'Heading', h2: 'Subheading', h3: 'Small heading' }[l.kind]), text: t }); continue; }

    const q = QUESTION.exec(t);
    if (q?.[1] && (l.kind === 'p' || l.kind === 'oli')) {
      const prompt = [q[1].trim()];
      const options: string[] = [];
      let answer = '', explanation = '';
      while (i < lines.length) {
        const n = text(peek());
        const o = OPTION.exec(n);
        if (o?.[2] && !answer) { options.push(o[2].trim()); i++; continue; }
        const a = ANSWER.exec(n);
        if (a) { answer = (a[1] ?? '').trim(); i++; continue; }
        const e = EXPLAIN.exec(n);
        if (e) { explanation = (e[1] ?? '').trim(); i++; continue; }
        if (!options.length && !answer && peek()?.kind === 'p' && n && !QUESTION.test(n) && !NOTE.test(n) && !EXAMPLE.test(n) && !n.endsWith(':')) {
          prompt.push(n); i++; continue; // a question can run over two lines
        }
        break;
      }
      const letters = answer.split(/[,;&]|\band\b/).map((x) => x.trim().replace(/[.)]$/, '')).filter(Boolean);
      const allLetters = letters.length > 0 && letters.every((x) => /^[A-Ha-h]$/.test(x));
      let type = 'Question: written';
      if (options.length >= 2) type = allLetters && letters.length > 1 ? 'Question: choose all' : 'Question: choose one';
      else if (/^(true|false)$/i.test(answer)) type = 'Question: true or false';
      else if (answer && answer.length <= 60 && !/[.!?]\s/.test(answer)) type = 'Question: type the answer';
      rows.push({ ...emptyRow(type), text: prompt.join('\n'), options: options.join(' | '), answer, explanation });
      continue;
    }

    const note = NOTE.exec(t);
    if (note?.[1] && note[2]) { rows.push({ ...emptyRow(TONE[note[1].toLowerCase()] ?? 'Tip'), text: note[2].trim() }); continue; }
    const formula = FORMULA.exec(t);
    if (formula?.[1]) { rows.push({ ...emptyRow('Formula'), text: formula[1].replace(/^`|`$/g, '').trim() }); continue; }
    const example = EXAMPLE.exec(t);
    if (example && l.kind === 'p') {
      const steps: string[] = [];
      while (i < lines.length && peek()?.kind !== 'h1' && peek()?.kind !== 'h2' && peek()?.kind !== 'h3' && peek()?.kind !== 'img') {
        const n = text(peek());
        if (QUESTION.test(n) || NOTE.test(n) || EXAMPLE.test(n)) break;
        if (n) steps.push(peek()?.kind === 'li' ? `- ${n}` : peek()?.kind === 'oli' ? `${steps.filter((s) => /^\d+\./.test(s)).length + 1}. ${n}` : n);
        i++;
      }
      rows.push({ ...emptyRow('Worked example'), caption: (example[1] ?? '').trim(), text: steps.join('\n') || (example[1] ?? '') });
      continue;
    }
    if (l.kind === 'li' || l.kind === 'oli') {
      // a run of list items is one paragraph of bullets or numbered steps
      const items = [t];
      while (i < lines.length && peek()?.kind === l.kind) items.push(text(lines[i++]));
      rows.push({ ...emptyRow('Paragraph'), text: items.map((x, k) => (l.kind === 'li' ? `- ${x}` : `${k + 1}. ${x}`)).join('\n') });
      continue;
    }
    rows.push({ ...emptyRow('Paragraph'), text: t });
  }
  return rows;
}

/** Plain text: "#", "##", "###" for headings, blank lines between paragraphs, "-" and "1." for lists. */
export function textToLines(text: string): Line[] {
  const lines: Line[] = [];
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const s = raw.trim();
    if (!s) continue;
    const h = /^(#{1,3})\s+(.+)$/.exec(s);
    if (h?.[1] && h[2]) lines.push({ kind: (['h1', 'h2', 'h3'] as const)[h[1].length - 1] ?? 'h1', text: h[2] });
    else if (/^[-•*]\s+/.test(s)) lines.push({ kind: 'li', text: s.replace(/^[-•*]\s+/, '') });
    else if (/^\d+[.)]\s+/.test(s) && !s.trim().endsWith('?')) lines.push({ kind: 'oli', text: s.replace(/^\d+[.)]\s+/, '') });
    else lines.push({ kind: 'p', text: s });
  }
  return lines;
}

/** Reads pasted or converted HTML (Google Docs, Word through mammoth) into lines, keeping bold and italic as ** and *. */
export function htmlToLines(html: string): Line[] {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  const lines: Line[] = [];
  const inline = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? '';
    if (!(n instanceof HTMLElement)) return '';
    if (n.tagName === 'BR') return '\n';
    if (n.tagName === 'IMG') return '';
    const inner = [...n.childNodes].map(inline).join('');
    if (!inner.trim()) return inner;
    const style = n.getAttribute('style') ?? '';
    const bold = n.tagName === 'B' || n.tagName === 'STRONG' || /font-weight:\s*(bold|[6-9]00)/.test(style);
    const italic = n.tagName === 'I' || n.tagName === 'EM' || /font-style:\s*italic/.test(style);
    // Google Docs wraps a whole document in a <b style="font-weight:normal">: that is not bold
    if (/font-weight:\s*normal/.test(style)) return inner;
    const core = inner.trim(), lead = inner.slice(0, inner.indexOf(core)), tail = inner.slice(inner.indexOf(core) + core.length);
    return `${lead}${bold ? `**${italic ? `*${core}*` : core}**` : italic ? `*${core}*` : core}${tail}`;
  };
  const clean = (s: string) => s.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\*\*\s*\*\*/g, '').trim();
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      const tag = child.tagName;
      if (/^H[1-6]$/.test(tag)) lines.push({ kind: tag === 'H1' || tag === 'TITLE' ? 'h1' : tag === 'H2' ? 'h2' : 'h3', text: clean(child.textContent ?? '') });
      else if (tag === 'P' || tag === 'BLOCKQUOTE' || tag === 'PRE') {
        for (const img of child.querySelectorAll('img')) lines.push({ kind: 'img', text: img.getAttribute('alt') ?? '', src: img.getAttribute('src') ?? '' });
        for (const part of inline(child).split('\n')) lines.push({ kind: 'p', text: clean(part) });
      } else if (tag === 'UL' || tag === 'OL') {
        for (const li of child.querySelectorAll(':scope > li')) lines.push({ kind: tag === 'OL' ? 'oli' : 'li', text: clean(inline(li)) });
      } else if (tag === 'IMG') lines.push({ kind: 'img', text: child.getAttribute('alt') ?? '', src: child.getAttribute('src') ?? '' });
      else if (tag === 'TABLE') {
        for (const tr of child.querySelectorAll('tr')) lines.push({ kind: 'p', text: clean([...tr.children].map((td) => td.textContent ?? '').join(' | ')) });
      } else walk(child); // <div>, <b>, <span> wrappers
    }
  };
  walk(body);
  return lines.filter((l) => l.kind === 'img' || l.text);
}
