import { z } from 'zod';
import { SUBJECT_IDS } from './authSchemas.js';

export const NODE_KINDS = ['unit', 'chapter', 'topic', 'concept', 'problem_type'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);
const required = (what: string, max: number) =>
  z.string({ error: `Enter the ${what}.` }).trim().min(1, `Enter the ${what}.`).max(max, `Use at most ${max} characters.`);
const retired = z.boolean();
const somethingToChange = (v: object) => Object.values(v).some((x) => x !== undefined);

export const gradeCreateSchema = z.strictObject({
  level: z.number({ error: 'Enter the grade number, 1 to 12.' }).int().min(1, 'Enter the grade number, 1 to 12.').max(12, 'Enter the grade number, 1 to 12.'),
  name: required('grade name', 40),
  note: optionalText(80).default(''),
});

export const gradeUpdateSchema = z
  .strictObject({ name: required('grade name', 40).optional(), note: optionalText(80).optional(), retired: retired.optional() })
  .refine(somethingToChange, 'Nothing to change.');

const subjectFields = {
  name: required('subject name', 80),
  nameNe: optionalText(80),
  kind: z.enum(['compulsory', 'optional'], { error: 'Choose compulsory or optional.' }),
  code: optionalText(20),
  choiceGroup: optionalText(80),
  marks: optionalText(20),
  note: optionalText(120),
  /** The student app's subject id this is (users pick these at sign-up), or '' for none. */
  appKey: z.enum(['', ...SUBJECT_IDS], { error: 'Choose a subject from the student app’s list.' }),
};

export const subjectCreateSchema = z.strictObject({
  gradeId: z.uuid({ error: 'Choose a grade.' }),
  name: subjectFields.name,
  kind: subjectFields.kind,
  nameNe: subjectFields.nameNe.default(''),
  code: subjectFields.code.default(''),
  choiceGroup: subjectFields.choiceGroup.default(''),
  marks: subjectFields.marks.default(''),
  note: subjectFields.note.default(''),
  appKey: subjectFields.appKey.default(''),
});

export const subjectUpdateSchema = z
  .strictObject({
    name: subjectFields.name.optional(), nameNe: subjectFields.nameNe.optional(), kind: subjectFields.kind.optional(),
    code: subjectFields.code.optional(), choiceGroup: subjectFields.choiceGroup.optional(), marks: subjectFields.marks.optional(),
    note: subjectFields.note.optional(), appKey: subjectFields.appKey.optional(), retired: retired.optional(),
  })
  .refine(somethingToChange, 'Nothing to change.');

export const nodeCreateSchema = z.strictObject({
  parentId: z.uuid({ error: 'Choose where this goes.' }).nullable(),
  kind: z.enum(NODE_KINDS, { error: 'Choose what to add.' }),
  title: required('title', 160),
  titleNe: optionalText(160).default(''),
  marks: optionalText(40).default(''),
});

export const nodeUpdateSchema = z
  .strictObject({ title: required('title', 160).optional(), titleNe: optionalText(160).optional(), marks: optionalText(40).optional(), retired: retired.optional() })
  .refine(somethingToChange, 'Nothing to change.');

export const moveSchema = z.strictObject({ direction: z.enum(['up', 'down'], { error: 'Choose up or down.' }) });
