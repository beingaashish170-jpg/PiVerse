import lines from './lines.json' with { type: 'json' };

/**
 * What the characters say aloud. lines.json is the one list: sound/speak.py makes the recordings from it, and here the
 * words in a speech bubble find theirs. A line is [as it is written, as it is spoken] where the two differ, and a * stands
 * for what only the page knows (a chapter's title, a number). No browser in here, so it can be checked on its own.
 */
export type LineId = keyof typeof lines;
/** Who speaks; the driver is a man, so his lines exist only as daju. */
export type Speaker = 'didi' | 'daju' | 'student';

const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{M}\p{N}*%]+/gu, ' ').trim();
const exact = new Map<string, LineId>(), open: [RegExp, LineId][] = [];
// plain() leaves only letters, numbers, spaces, % and *, so nothing here needs escaping
for (const [id, l] of Object.entries(lines) as [LineId, string | string[]][]) {
  const key = plain(typeof l === 'string' ? l : l[0]!);
  if (key.includes('*')) open.push([new RegExp(`^${key.split('*').join('.+')}$`, 'u'), id]); else if (!exact.has(key)) exact.set(key, id);
}

/** The recordings for a bubble's words, in order. The student's own name is not spoken, nor is a sentence nobody recorded. */
export function linesOf(text: string, name = ''): LineId[] {
  const said = name ? text.replaceAll(`, ${name}`, '') : text;
  return said.split(/(?<=[.!?।])\s+/u).map(plain).filter(Boolean).map((s) => exact.get(s) ?? open.find(([r]) => r.test(s))?.[1]).filter((id) => id !== undefined);
}
