/**
 * Shared auth and profile types. These mirror the JSON the backend (server/) sends and receives.
 */
import type { SubjectId } from '../../data/curriculum';
import type { Settings } from '../settings/settle';
import type { StudentId } from '../../components/illustrations/studentIds';

/** The four characters a student can be. The one they choose is saved as `guide` (the column's first name) and is who they are everywhere. */
export type GuideId = StudentId;
export type Stream = 'science' | 'management';
export type Goal = 'keep-up' | 'board-exam' | 'catch-up';

export type Profile = {
  guide: GuideId;
  grade: number;
  stream?: Stream;
  subjects: SubjectId[];
  /** The daily goal on Home. No longer asked at sign-up; the server defaults it to 30. */
  dailyMinutes?: number;
  /** YYYY-MM-DD of the student's board or final exam. null only for accounts made before it was asked. */
  examDate: string | null;
  /** true when the student typed the date, false when they picked "about N months" */
  examDateExact: boolean;
  goal: Goal;
};

export type User = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  /** Optional Nepali mobile, stored as +9779XXXXXXXX. Contact only: not used to log in and not verified. */
  phone: string | null;
  /** data:image/jpeg;base64,… or null when the student added no photo */
  photo: string | null;
  profile: Profile;
  xp: number;
  /** what they chose in the office; only what they ever changed */
  settings?: Partial<Settings>;
  createdAt: string;
};

/** phone: empty or omitted means none. */
export type SignupPayload = { name: string; email: string; phone?: string; password: string; profile: Omit<Profile, 'dailyMinutes' | 'examDate'> & { examDate: string } };
/** What the office can change; anything left out stays. phone '': none. */
export type UpdateMe = { name?: string; phone?: string; guide?: GuideId; examDate?: string; settings?: Partial<Settings> };
/** A place the student is signed in. */
export type Device = { id: string; userAgent: string | null; lastUsed: string; since: string; current: boolean };
export type LoginPayload = { email: string; password: string };

/** Error codes the server sends (server/src/utils/errors.ts) plus 'network' for when it can't be reached. */
export type ApiErrorCode =
  | 'email_taken' | 'invalid_credentials' | 'email_not_verified' | 'invalid_code' | 'validation'
  | 'unauthorized' | 'rate_limited' | 'csrf' | 'not_found' | 'forbidden' | 'network' | 'server';

export class ApiError extends Error {
  code: ApiErrorCode;
  field?: string;
  constructor(code: ApiErrorCode, message: string, field?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.field = field;
  }
}
