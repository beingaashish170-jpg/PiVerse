/** node src/features/learning/pages.check.ts: the book's pages, the way its leaves turn, and the subject's textbook. */
import assert from 'node:assert/strict';
import { bookOf, openingOf, pagesAt } from './textbook.ts';
import { columnOf, orderOf, spreads } from './pages.ts';
import { leaves } from '../../world/rooms.ts';
import type { ChapterSummary } from './training';

const col = 300, gap = 60;
assert.equal(spreads(300, col, gap, true), 1); // one column
assert.equal(spreads(660, col, gap, true), 1); // two columns lie open together
assert.equal(spreads(1020, col, gap, true), 2);
assert.equal(spreads(1020, col, gap, false), 3); // a page at a time
assert.equal(columnOf(720, col, gap), 2);
assert.ok(orderOf('2.10') > orderOf('2.9') && orderOf('3.1') > orderOf('2.10')); // numbers, not letters
assert.equal(leaves([1001, 0], [1001, 1]), 1);
assert.equal(leaves([1001, 2], [1001, 0]), -2);
assert.equal(leaves([1001, 4], [1003, 0]), 5); // a later chapter: a run of leaves, forward
assert.equal(leaves([2001, 0], [1003, 0]), -5);
// the textbook: a chapter starts on the left, its number in the contents is its page, and no unit's name is left alone at the foot of a page
const units = [1, 2, 3].map((u) => ({ id: `u${u}`, title: `Unit ${u}`, titleNe: '', chapters: Array.from({ length: u * 4 }, (_, i) => ({ id: `${u}.${i + 1}`, code: `${u}.${i + 1}` }) as ChapterSummary) }));
for (const two of [true, false]) for (const some of [units, units.slice(0, 1), []]) {
  const book = bookOf(some, two), rows = book.flatMap((p) => (p.kind === 'contents' ? p.rows : []));
  assert.equal(rows.filter((e) => 'page' in e).length, some.flatMap((u) => u.chapters).length);
  for (const p of book) if (p.kind === 'contents') assert.ok(p.rows.length <= 7 && !(p.rows.length && 'unit' in p.rows.at(-1)!));
  for (const e of rows) if ('page' in e) { const p = book[e.page]!; assert.ok(p.kind === 'chapter' && p.chapter.id === e.chapter.id); assert.equal(pagesAt(book, openingOf(e.page, two), two)[two ? 0 : 1], p); }
}
console.log('pages ok');
