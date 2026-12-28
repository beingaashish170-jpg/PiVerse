import { z } from 'zod';
import { conceptsSchema, techniquesSchema, youtube } from './contentSchemas.js';

/** A chapter's three sessions, in the order they are recommended. */
export const SESSIONS = ['videos', 'concepts', 'techniques'] as const;
export type Session = (typeof SESSIONS)[number];

export const readingSession = z.enum(['concepts', 'techniques'], { error: 'Not found.' });
export type ReadingSession = z.output<typeof readingSession>;


const seconds = z.number().int().min(0).max(86_400);
const short = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

export const trainingSettingsSchema = z.strictObject({ description: short(600), anyOrder: z.boolean() });

export const videoSchema = z
  .strictObject({
    title: short(160).min(1, 'Give the video a title.'),
    description: short(2000).default(''),
    mediaId: z.uuid({ error: 'That video isn’t uploaded yet.' }).nullable().default(null),
    url: youtube.nullable().default(null),
    duration: seconds.min(1, 'Enter how long the video is.').nullable().default(null),
  })
  .refine((v) => !(v.mediaId && v.url), { error: 'Use an upload or a link, not both.', path: ['url'] });
export type VideoFields = z.output<typeof videoSchema>;

const draftAt = z.iso.datetime().nullable().optional();
export const saveReadingSchema = {
  concepts: z.strictObject({ doc: conceptsSchema, draftAt }),
  techniques: z.strictObject({ doc: techniquesSchema, draftAt }),
};
export const archiveSchema = z.strictObject({ archived: z.boolean() });
export const publishStateSchema = z.strictObject({ published: z.boolean(), draftAt });
export const reviewSchema = z.strictObject({ decision: z.enum(['keep', 'technique'], { error: 'Choose what to do with it.' }) });

/** What a player reports: where it is, and which seconds were played since the last report. */
export const watchSchema = z.strictObject({
  position: seconds,
  duration: seconds.min(1).nullable().default(null),
  watched: z.array(z.tuple([seconds, seconds]).refine(([a, b]) => a < b, 'Each stretch needs a start before its end.')).max(60).default([]),
});
export type Watch = z.output<typeof watchSchema>;
