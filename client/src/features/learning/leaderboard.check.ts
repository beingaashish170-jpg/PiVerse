// Self-check for joining leaderboard pages: node --experimental-strip-types src/features/learning/leaderboard.check.ts
import assert from 'node:assert/strict';
import { count, onPeaks, ordinal, percent, trail, type Board, type Climber } from './leaderboard.ts';

const board = (total: number, ...places: number[]) => ({ total, entries: places.map((place) => ({ id: `s${place}`, place }) as Climber) }) as Board;
const show = (pages: Board[], from = 1) => trail(pages, from).map((x) => ('gap' in x ? `${x.gap} after ${x.after}` : x.place));

assert.deepEqual(show([board(3, 1, 2, 3)]), [1, 2, 3], 'a small grade is one list');
assert.deepEqual(show([board(3, 1, 2, 3)], 4), [], 'the summit already shows everyone');
assert.deepEqual(show([board(40, 1, 2, 3, 4, 5, 20, 21, 22)], 4), [4, 5, '14 after 5', 20, 21, 22, '18 after 22'], 'the student’s own stretch comes after a gap');
assert.deepEqual(show([board(8, 1, 2, 3, 6), board(8, 4, 5, 6, 6)]), [1, 2, 3, 4, 5, 6, '2 after 6'], 'pages join without repeats');
const moved = board(2, 1); moved.entries[0]!.id = 's2';
assert.deepEqual(trail([board(2, 1, 2), moved], 1).filter((x) => 'id' in x && x.id === 's2').length, 1, 'someone who moved up shows once');
assert.deepEqual([1, 2, 3, 4, 11, 12, 21, 102, 113].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '21st', '102nd', '113th']);
assert.deepEqual([percent(88.75), percent(80), percent(66.7), count(1, 'level'), count(1200, 'level')], ['88.75%', '80%', '66.7%', '1 level', '1,200 levels']);
assert.deepEqual(onPeaks({ peakLevels: 5, entries: [[1, 9], [2, 5], [3, 4], [4, 1]].map(([place, levels]) => ({ place, levels })) } as Board).map((e) => e.place), [1, 2], 'four levels don’t hold a peak');
console.log('leaderboard: ok');
