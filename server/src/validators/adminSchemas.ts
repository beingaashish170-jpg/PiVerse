import { z } from 'zod';
import { email, password } from './authSchemas.js';

export const ROLES = ['admin', 'editor', 'reviewer'] as const;

const role = z.enum(ROLES, { error: 'Choose a role.' });
/** The invite token from the link: 32 random bytes, base64url (43 characters). */
const token = z.string({ error: 'This invite link is incomplete.' }).regex(/^[A-Za-z0-9_-]{43}$/, 'This invite link is incomplete.');

export const adminLoginSchema = z.strictObject({
  email,
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.').max(128),
});

export const inviteSchema = z.strictObject({ email, role });

export const inviteTokenSchema = z.strictObject({ token });

export const acceptInviteSchema = z.strictObject({
  token,
  name: z.string({ error: 'Enter your name.' }).trim().min(2, 'Enter your name (at least 2 letters).').max(60, 'Use at most 60 characters.'),
  password,
});

export const memberChangeSchema = z
  .strictObject({ role: role.optional(), active: z.boolean().optional() })
  .refine((v) => v.role !== undefined || v.active !== undefined, 'Nothing to change.');

export const idParam = z.uuid({ error: 'Not found.' });
