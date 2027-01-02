import { z } from 'zod';
import { normalizeNepalPhone } from '../utils/phone.js';

/** Same ids as client/src/data/curriculum.ts (SubjectId). */
export const SUBJECT_IDS = [
  'nepali', 'english', 'maths', 'science', 'social', 'socialHv', 'hpca',
  'optMaths', 'computer', 'accounts', 'economics',
  'physics', 'chemistry', 'biology', 'business', 'accountancy',
] as const;

export const email = z
  .string({ error: 'Enter your email.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Enter a valid email address.' }).max(254, 'That email is too long.'));

/** 8–128 characters with a letter and a number (the same rule the sign-up form shows). */
export const password = z
  .string({ error: 'Enter a password.' })
  .min(8, 'Use at least 8 characters with letters and a number.')
  .max(128, 'Use at most 128 characters.')
  .regex(/[A-Za-z]/, 'Use at least 8 characters with letters and a number.')
  .regex(/\d/, 'Use at least 8 characters with letters and a number.');

/** Optional Nepali mobile. Empty means none. Stored as +9779XXXXXXXX. */
const phone = z
  .string()
  .max(30)
  .transform((v, ctx) => {
    if (!v.trim()) return null;
    const n = normalizeNepalPhone(v);
    if (n) return n;
    ctx.addIssue({ code: 'custom', message: 'Use a Nepali mobile number, like 98XXXXXXXX.' });
    return z.NEVER;
  });

const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.');

/** YYYY-MM-DD, a real calendar date, from yesterday (time zones) up to 3 years ahead. */
const examDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the exam date as YYYY-MM-DD.')
  .refine((v) => new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), 'Enter a real date.')
  .refine((v) => {
    const t = Date.parse(`${v}T00:00:00Z`), day = 864e5;
    return t >= Date.now() - 2 * day && t <= Date.now() + 3 * 366 * day;
  }, 'Pick a date between today and 3 years from now.');

const guide = z.enum(['gurung', 'bahun', 'newar', 'madhesi']);
const name = z.string().trim().min(2, 'Enter at least 2 characters.').max(40, 'Keep it under 40 characters.');

const profile = z
  .strictObject({
    guide,
    grade: z.number().int().min(6).max(12),
    stream: z.enum(['science', 'management']).optional(),
    subjects: z.array(z.enum(SUBJECT_IDS)).max(16).transform((s) => [...new Set(s)]),
    examDate,
    examDateExact: z.boolean(),
    goal: z.enum(['keep-up', 'board-exam', 'catch-up']),
  })
  .superRefine((p, ctx) => {
    if (p.grade >= 11 && !p.stream) ctx.addIssue({ code: 'custom', path: ['stream'], message: 'Choose Science or Management.' });
  })
  .transform((p) => ({ ...p, stream: p.grade >= 11 ? (p.stream ?? null) : null }));

export const signupSchema = z
  .strictObject({
    name,
    email,
    phone: phone.optional().transform((v) => v ?? null),
    password,
    profile,
  })
  .superRefine((b, ctx) => {
    if (b.password.toLowerCase() === b.email) ctx.addIssue({ code: 'custom', path: ['password'], message: 'Your password can’t be your email.' });
  });

export const loginSchema = z.strictObject({ email, password: z.string().min(1, 'Enter your password.').max(128) });
export const emailOnlySchema = z.strictObject({ email });
export const verifyCodeSchema = z.strictObject({ email, code });
export const resetPasswordSchema = z.strictObject({
  resetToken: z.string().regex(/^[\w-]{43}$/, 'This reset link has expired. Start again.'),
  password,
});

const level = z.number().min(0).max(1);
/** What a student chose in the office (client/src/features/settings/prefs.ts). Anything left out stays as it was. */
const settings = z.strictObject({
  outfit: z.enum(['own', 'school', 'trek']),
  motion: z.enum(['auto', 'less']),
  lens: z.boolean(),
  text: z.enum(['normal', 'large']),
  speed: z.literal([0.75, 1, 1.25, 1.5]),
  stats: z.boolean(),
  /** false: classmates don't see this student on the board */
  board: z.boolean(),
  sound: z.strictObject({ music: z.boolean(), effects: z.boolean(), musicVolume: level, effectsVolume: level, voice: z.boolean().optional(), voiceVolume: level.optional() }),
}).partial();

export const updateMeSchema = z
  .strictObject({ name, phone, guide, examDate, settings })
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to change.');
export const changePasswordSchema = z.strictObject({ current: z.string().min(1, 'Enter your current password.').max(128), password });
export const passwordOnlySchema = z.strictObject({ password: z.string().min(1, 'Enter your password.').max(128) });
export const endSessionSchema = z.strictObject({ id: z.uuid().optional() });

export type SignupInput = z.output<typeof signupSchema>;
export type UpdateMe = z.output<typeof updateMeSchema>;
