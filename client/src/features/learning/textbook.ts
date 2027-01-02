import type { ChapterSummary, SubjectOutline } from './training';

/** One side of a sheet in a subject's textbook. A `chapter` page has its rooms on the page beside it (`rooms`), or under it where one page is seen at a time. */
export type Entry = { unit: { id: string; title: string; titleNe: string } } | { chapter: ChapterSummary; page: number };
export type Page = { kind: 'cover' } | { kind: 'title' } | { kind: 'blank' } | { kind: 'contents'; rows: Entry[]; first: boolean } | { kind: 'chapter' | 'rooms'; chapter: ChapterSummary; unit: string };

/** The whole book as the server's outline gives it, for any number of chapters. `two`: it lies open, two pages at a time, and a chapter starts on the left. */
export function bookOf(units: SubjectOutline['units'], two: boolean, rows = 7): Page[] {
  const list: Entry[] = units.flatMap((u) => [{ unit: u }, ...u.chapters.map((chapter) => ({ chapter, page: 0 }))]), contents: Entry[][] = [[]];
  list.forEach((e, i) => { // a unit's name never stands alone at the foot of a page
    const on = contents.at(-1)!;
    if (on.length >= rows || ('unit' in e && on.length === rows - 1 && i < list.length - 1)) contents.push([e]); else on.push(e);
  });
  const front: Page[] = [{ kind: 'cover' }, ...(two ? [{ kind: 'title' } as const] : []), ...contents.map((r, i) => ({ kind: 'contents' as const, rows: r, first: i === 0 }))];
  if (two && front.length % 2 === 0) front.push({ kind: 'blank' }); // the cover has no page beside it
  let at = front.length; const body: Page[] = [], page = new Map<string, number>();
  for (const u of units) for (const chapter of u.chapters) { page.set(chapter.id, at); at += two ? 2 : 1; body.push({ kind: 'chapter', chapter, unit: u.title }); if (two) body.push({ kind: 'rooms', chapter, unit: u.title }); }
  for (const r of contents) for (const e of r) if ('page' in e) e.page = page.get(e.chapter.id)!;
  return [...front, ...body];
}
/** Which opening a page is on: the cover is 0; after it two pages to an opening, or one. */
export const openingOf = (page: number, two: boolean) => (two ? Math.ceil(page / 2) : page);
/** The pages seen at an opening, left and right. One at a time, it is the right one. */
export const pagesAt = (book: Page[], opening: number, two: boolean): [Page | undefined, Page | undefined] => (two && opening ? [book[opening * 2 - 1], book[opening * 2]] : [undefined, book[opening]]);
