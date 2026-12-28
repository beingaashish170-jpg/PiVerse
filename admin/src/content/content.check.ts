// Self-check for the spreadsheet template and the converter: node --experimental-strip-types src/content/content.check.ts
import assert from 'node:assert/strict';
import { clock, seconds } from './clock.ts';
import { linesToRows, textToLines } from './convert.ts';
import { cellsToRows, docToRows, emptyRow, parseCsv, rowsToDoc, TEMPLATE_ROWS, toCsv } from './template.ts';

// the template round-trips: rows -> CSV -> rows -> level, with every example row understood
const csv = toCsv(TEMPLATE_ROWS);
assert.ok(csv.startsWith('\uFEFF'), 'Excel needs the byte-order mark to show Nepali');
assert.ok(!/^"?[-=+@]/m.test(csv.split('\r\n').slice(1).join('\n').replace(/^[^,]*,/gm, '')), 'no cell starts like an Excel formula');
// a cell starting with a tab is also read as a formula by Excel
const tabbed = toCsv([emptyRow('Paragraph')].map((r) => ({ ...r, text: '\t=1+1' })));
assert.ok(tabbed.includes(' \t=1+1'), 'a leading tab gets a space in front');
const back = cellsToRows(parseCsv(csv));
assert.equal(back.problem, null);
assert.equal(back.rows.length, TEMPLATE_ROWS.length);
const { doc, problems } = rowsToDoc(back.rows, back.firstRow);
assert.deepEqual(problems, []);
assert.deepEqual(doc.blocks.map((b) => b.type), ['heading', 'text', 'text', 'note', 'definition', 'table', 'formula', 'example', 'image', 'video', 'question', 'question', 'question', 'question', 'question']);
const qs = doc.blocks.flatMap((b) => (b.type === 'question' ? [b.question] : []));
assert.deepEqual(qs.map((q) => q.kind), ['choice', 'multi', 'truefalse', 'short', 'written']);
assert.deepEqual(qs[0] && 'correct' in qs[0] ? qs[0].correct : null, [0]);
assert.deepEqual(qs[1] && 'correct' in qs[1] ? qs[1].correct : null, [0, 2]);
assert.deepEqual(qs[3] && 'accepted' in qs[3] ? qs[3].accepted : null, ['8', 'eight']);
assert.equal(qs[3]?.marks, 2);
const bullets = doc.blocks[2];
assert.ok(bullets?.type === 'text' && bullets.text.startsWith('• Sets'), 'bullets survive the trip as •');

// a level downloaded and uploaded again keeps its uploaded files
const withMedia = rowsToDoc(docToRows({ blocks: [{ id: 'x', type: 'image', mediaId: '6f1c1a8e-2b4f-4b8a-9c1d-0e2f3a4b5c6d', alt: 'Venn', caption: '' }] }, 'http://localhost:4000')).doc;
assert.equal(withMedia.blocks[0]?.type === 'image' ? withMedia.blocks[0].mediaId : null, '6f1c1a8e-2b4f-4b8a-9c1d-0e2f3a4b5c6d');

// every teaching block makes the trip to a spreadsheet and back
const lesson = [
  { type: 'definition', term: 'Union', text: 'In A, in B, or both.' }, { type: 'steps', title: 'Fill it in', steps: ['Write n(A nn B)', 'Take it away'] },
  { type: 'table', caption: 'Signs', rows: [['Sign', 'Meaning'], ['uu', 'union']] }, { type: 'note', tone: 'mistake', text: 'Counting twice' }, { type: 'note', tone: 'exam', text: 'Draw it' },
] as const;
const again = rowsToDoc(docToRows({ blocks: structuredClone(lesson).map((b, i) => ({ ...b, id: `b${i}` })) as never }, ''));
assert.deepEqual(again.problems, []);
assert.deepEqual(again.doc.blocks.map((b) => ({ ...b, id: undefined })), lesson.map((b) => ({ ...b, id: undefined })));

// a header row lower down (a title above it) and Excel quirks are fine; unknown types are reported with their row
const odd = cellsToRows([['Sets: level 1.1'], ['TYPE', 'Text'], ['Heading', 'Sets'], ['Poem', 'x'], ['Question: choose one', 'Pick', '', ''], ['', '']]);
const oddDoc = rowsToDoc(odd.rows, odd.firstRow);
assert.equal(oddDoc.doc.blocks.length, 1);
assert.deepEqual(oddDoc.problems, ['Row 4: “Poem” isn’t a type the template knows. Use one from the Type list.', 'Row 5: give at least two options, split by |.']);
assert.match(cellsToRows([['a', 'b']]).problem ?? '', /Type and Text/);

// CSV with quotes, commas and line breaks inside cells
assert.deepEqual(parseCsv('Type,Text\r\nParagraph,"one, two\n""three"""\r\n'), [['Type', 'Text'], ['Paragraph', 'one, two\n"three"']]);

// the converter: headings, notes, formulas, worked examples, lists and every kind of question
const rows = linesToRows(textToLines(`# Sets
A set is a collection.
Tip: Use capital letters for sets.
Formula: n(A uu B) = n(A) + n(B) - n(A nn B)
Example 1: Find the union
1. n(A) = 20, n(B) = 15
2. So n(A uu B) = 30
## Practice
Q1. Which is a set?
A) Tall boys
B) Even numbers
Answer: B
Explanation: "Tall" is not well defined.
Q2. Which are vowels?
a) a
b) b
c) e
Answer: A, C
Q3. Every set is a subset of itself.
Answer: True
Q4. n(U) = 50 and n(A uu B) = 42. How many are in neither?
Answer: 8
Q5. Explain the union formula.
- first point
- second point`));
assert.deepEqual(rows.map((r) => r.type), ['Heading', 'Paragraph', 'Tip', 'Formula', 'Worked example', 'Subheading',
  'Question: choose one', 'Question: choose all', 'Question: true or false', 'Question: type the answer', 'Question: written', 'Paragraph']);
assert.equal(rows[4]?.caption, 'Find the union');
assert.equal(rows[4]?.text, '1. n(A) = 20, n(B) = 15\n2. So n(A uu B) = 30');
assert.equal(rows[6]?.options, 'Tall boys | Even numbers');
assert.equal(rows[6]?.explanation, '"Tall" is not well defined.');
assert.equal(rows[11]?.text, '- first point\n- second point');
assert.deepEqual(rowsToDoc(rows).problems, [], 'what the converter makes, the template reads');
assert.deepEqual([clock(330), clock(3725), seconds('5:30'), seconds('1:02:05'), seconds('90:00')], ['5:30', '1:02:05', 330, 3725, 5400]);
assert.deepEqual(['', '5', '5:75', 'abc', '0:00'].map(seconds), [null, null, null, null, null]);
console.log('content checks passed');
