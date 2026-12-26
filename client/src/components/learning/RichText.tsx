import { Fragment, type ReactNode } from 'react';
import MathText from './MathText';

/** **bold**, *italic* and `formula` inside a line. Anything else stays plain text (no HTML is ever read). */
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g).map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <MathText key={i} src={part.slice(1, -1)} />;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/**
 * A teacher's text: paragraphs split by blank lines, "- " lines as bullets and "1. " lines as numbered steps. However much
 * they write, it flows into the reading column.
 */
export default function RichText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  for (const [p, para] of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/).entries()) {
    const lines = para.split('\n').filter((l) => l.trim() !== '');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i] ?? '';
      const bullet = /^\s*[-•]\s+/.test(line), numbered = /^\s*\d+[.)]\s+/.test(line);
      if (bullet || numbered) {
        const items: string[] = [];
        while (i < lines.length && (bullet ? /^\s*[-•]\s+/ : /^\s*\d+[.)]\s+/).test(lines[i] ?? '')) items.push((lines[i++] ?? '').replace(/^\s*([-•]|\d+[.)])\s+/, ''));
        const List = bullet ? 'ul' : 'ol';
        out.push(<List key={`${p}-${i}`}>{items.map((t, k) => <li key={k}>{inline(t)}</li>)}</List>);
      } else {
        const start = i;
        while (i < lines.length && !/^\s*([-•]|\d+[.)])\s+/.test(lines[i] ?? '')) i++;
        out.push(<p key={`${p}-${start}`}>{lines.slice(start, i).map((l, k) => <Fragment key={k}>{k > 0 && <br />}{inline(l)}</Fragment>)}</p>);
      }
    }
  }
  return <>{out}</>;
}
