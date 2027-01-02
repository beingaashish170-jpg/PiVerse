/** node src/features/learning/pages.check.ts: the book's pages, the way its leaves turn, and a room that is kept shut. */
import assert from 'node:assert/strict';
import { withShut } from './closed.ts';
import { columnOf, orderOf, spreads } from './pages.ts';
import { leaves } from '../../world/rooms.ts';
import type { ChapterSummary, SessionState } from './training';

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
// with the third room shut, a chapter is prepared when the other two are done, and nobody is let in there
const room = (session: SessionState['session'], completedAt: string | null, after: SessionState['after'] = null): SessionState => ({ session, ready: true, count: 2, watched: 1, completedAt, after });
const chapter = (...sessions: SessionState[]) => withShut({ sessions, percent: 0, preparedAt: null, status: 'started' } as unknown as ChapterSummary);
const both = chapter(room('videos', '2026-01-01'), room('concepts', '2026-01-02'), room('techniques', null, 'concepts'));
assert.deepEqual([both.status, both.percent, both.preparedAt, both.sessions[2]!.ready, both.sessions[2]!.after], ['prepared', 100, '2026-01-02', false, 'concepts']);
assert.equal(chapter(room('videos', null), room('concepts', '2026-01-02'), room('techniques', '2026-01-03')).percent, 75); // half the videos, all of the reading
assert.equal(chapter(room('techniques', null)).status, 'soon');
console.log('pages ok');
