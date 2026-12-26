import { ApiError } from './api';

/** What to tell the person when a call fails. */
export const message = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
