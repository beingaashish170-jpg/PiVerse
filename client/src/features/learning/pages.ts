/** Text flowed into columns, a column to a page of a book; `two` pages lie open at once. */
export const columnOf = (x: number, column: number, gap: number) => Math.max(0, Math.floor((x + gap / 2) / (column + gap)));
/** How many times the book lies open from the first page to the one where the text ends, `right` px from the start. */
export const spreads = (right: number, column: number, gap: number, two: boolean) => Math.max(1, Math.ceil((columnOf(right - 2, column, gap) + 1) / (two ? 2 : 1)));
/** A chapter's place in its subject, from its code: 2.10 comes after 2.9. */
export const orderOf = (code: string) => code.split('.').reduce((a, p) => a * 1000 + (parseInt(p, 10) || 0), 0);
