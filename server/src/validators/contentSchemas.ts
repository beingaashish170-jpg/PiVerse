import { z } from 'zod';

/**
 * What staff write: a mountain level (questions and how it is marked) and a chapter's Concepts and Techniques (blocks in
 * reading order). Teachers can use any number of headings and paragraphs; the student page builds its contents list from them. Text uses a little markdown: **bold**, *italic*, `formula`
 * (AsciiMath), and lines starting "- " or "1. " for lists. Kept in step with admin/src/content/types.ts and
 * client/src/features/learning/content.ts.
 */
const text = (max: number) => z.string().max(max, `Use at most ${max} characters.`);
const filled = (what: string, max: number) => z.string({ error: `Enter the ${what}.` }).trim().min(1, `Enter the ${what}.`).max(max, `Use at most ${max} characters.`);
const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, 'Each block needs an id.');
const mediaId = z.uuid({ error: 'That file isn’t uploaded yet.' });
const https = z.url({ protocol: /^https$/, error: 'Use a full https:// link.' }).max(500);
export const youtube = https.refine((u) => /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(u), 'Video links must be YouTube links. Upload other videos as files.');

const questionBase = {
  prompt: filled('question', 5000),
  explanation: text(5000).default(''),
  marks: z.number().int().min(1, 'Marks start at 1.').max(20, 'Use at most 20 marks.').default(1),
};
const options = z.array(filled('option', 500)).min(2, 'Give at least 2 options.').max(8, 'Use at most 8 options.');
const index = z.number().int().min(0);

export const questionSchema = z
  .discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('choice'), ...questionBase, options, correct: z.array(index).length(1, 'Pick the one right option.') }),
    z.strictObject({ kind: z.literal('multi'), ...questionBase, options, correct: z.array(index).min(1, 'Pick at least one right option.') }),
    z.strictObject({ kind: z.literal('truefalse'), ...questionBase, correct: z.boolean({ error: 'Choose true or false.' }) }),
    z.strictObject({ kind: z.literal('short'), ...questionBase, accepted: z.array(filled('accepted answer', 200)).min(1, 'Give at least one accepted answer.').max(10) }),
    z.strictObject({ kind: z.literal('written'), ...questionBase, model: text(5000).default('') }),
  ], { error: 'Choose a question type.' })
  .refine((q) => !('options' in q) || q.correct.every((i) => i < q.options.length), { error: 'The right answer must be one of the options.', path: ['correct'] });

export type Question = z.output<typeof questionSchema>;

const note = (tones: [string, ...string[]]) => z.strictObject({ id, type: z.literal('note'), tone: z.enum(tones), text: filled('note', 5000) });
const reading = [
  z.strictObject({ id, type: z.literal('heading'), level: z.union([z.literal(1), z.literal(2), z.literal(3)]), text: filled('heading', 300) }),
  z.strictObject({ id, type: z.literal('text'), text: filled('text', 20000) }),
  note(['tip', 'remember', 'warning', 'mistake', 'shortcut', 'exam']),
  z.strictObject({ id, type: z.literal('definition'), term: filled('term', 200), text: filled('definition', 5000) }),
  z.strictObject({ id, type: z.literal('example'), title: text(300).default(''), text: filled('worked example', 20000) }),
  z.strictObject({ id, type: z.literal('steps'), title: text(300).default(''), steps: z.array(filled('step', 5000)).min(1, 'Add at least one step.').max(40, 'Use at most 40 steps.') }),
  z.strictObject({ id, type: z.literal('formula'), text: filled('formula', 2000), caption: text(300).default('') }),
  z.strictObject({
    id, type: z.literal('table'), caption: text(300).default(''),
    rows: z.array(z.array(text(1000)).min(1).max(12, 'Use at most 12 columns.')).min(1, 'Add at least one row.').max(100, 'Use at most 100 rows.')
      .refine((r) => r.every((x) => x.length === r[0]?.length), 'Every row needs the same number of columns.'), // the first row is the header
  }),
  z.strictObject({ id, type: z.literal('image'), mediaId: mediaId.optional(), url: https.optional(), alt: text(300).default(''), caption: text(300).default('') }),
  z.strictObject({ id, type: z.literal('file'), mediaId: mediaId.optional(), label: text(200).default('') }),
] as const;

export const readingBlock = z.discriminatedUnion('type', [...reading], { error: 'Videos go in the chapter’s Videos, and questions on the mountain.' });
export type ReadingBlock = z.output<typeof readingBlock>;

const sameIds = (list: { id: string }[]) => new Set(list.map((b) => b.id)).size === list.length;
const twice = 'Two items have the same id. Reload the page.';

/** Holds everything the Training Centre migration can bring together from a chapter's levels. */
const blocks = z.array(readingBlock).max(4000, 'That is more than a chapter can hold.').refine(sameIds, twice);

export const conceptsSchema = z.strictObject({ blocks });
export type ConceptsDoc = z.output<typeof conceptsSchema>;

export const techniquesSchema = z.strictObject({
  techniques: z.array(z.strictObject({
    id, title: filled('technique’s name', 160), when: text(600).default(''), blocks: blocks.max(200, 'Use at most 200 blocks in one technique.'),
  })).max(60, 'Use at most 60 techniques.').refine(sameIds, twice),
});
export type TechniquesDoc = z.output<typeof techniquesSchema>;

export const DIFFICULTIES = ['easy', 'medium', 'hard', 'advanced'] as const;

/** How a level is played. Part of the document, so a change reaches students only when a reviewer publishes it. */
export const settingsSchema = z.strictObject({
  difficulty: z.enum(DIFFICULTIES),
  passPercent: z.number({ error: 'Enter a number from 0 to 100.' }).int().min(0, 'Use 0 to 100.').max(100, 'Use 0 to 100.'), // 0: finishing the level is enough
  xp: z.number({ error: 'Enter the XP.' }).int().min(0, 'XP can’t be negative.').max(1000, 'Use at most 1000 XP.'),
  needsPrevious: z.boolean(), // false: open as soon as its camp is
});
export type LevelSettings = z.output<typeof settingsSchema>;

export const docSchema = z.strictObject({
  blocks: z.array(z.strictObject({ id, type: z.literal('question', { error: 'Only questions belong on the mountain. Lessons go in the chapter’s Training Centre.' }), question: questionSchema }))
    .max(400, 'A level can hold at most 400 questions. Split it into more topics.').refine(sameIds, twice),
  settings: settingsSchema.optional(),
});
export type LevelDoc = z.output<typeof docSchema>;

/** draftAt: the draft the admin page loaded (null if none), so a save or publish over someone else's newer draft is refused. */
const draftAt = z.iso.datetime().nullable().optional();
export const saveDraftSchema = z.strictObject({ doc: docSchema, draftAt });
export const publishSchema = z.strictObject({ draftAt }).default({});

/** A student's answer: an option index, several indices, true/false, or typed text. */
export const answerSchema = z.union([index, z.array(index).max(8), z.boolean(), z.string().max(2000)]);
export type Answer = z.output<typeof answerSchema>;

export const checkSchema = z.strictObject({ questionId: id, answer: answerSchema });
export const completeSchema = z.strictObject({ answers: z.record(id, answerSchema).default({}) });
