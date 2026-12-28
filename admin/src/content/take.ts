import { rowsToDoc, type Row } from './template';
import type { Block } from './types';

export type Kind = 'questions' | 'lessons';
export type Incoming = { blocks: Block[]; problems: string[] };
const OTHER: Record<Kind, string> = { questions: 'aren’t questions: add them to the chapter’s Concepts', lessons: 'don’t belong in Concepts: questions go to a mountain level, and videos to the chapter’s Videos' };

/** The rows of a spreadsheet (or the converter) that belong in this editor, and what was left out. */
export function takeRows(rows: Row[], kind: Kind, firstRow?: number): Incoming {
  const { doc, problems } = rowsToDoc(rows, firstRow);
  const blocks = doc.blocks.filter((b) => (kind === 'questions' ? b.type === 'question' : b.type !== 'question' && b.type !== 'video'));
  const left = doc.blocks.length - blocks.length;
  return { blocks, problems: left ? [...problems, `${left} ${left === 1 ? 'row' : 'rows'} ${OTHER[kind]}.`] : problems };
}
