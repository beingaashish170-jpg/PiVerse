import type { AuthApi } from './authApi';
import { createHttpAuthApi } from './httpAuthApi';

/**
 * The PIVERSE API base URL. Set VITE_API_URL in client/.env.local (see client/.env.example).
 * In development it falls back to the local server on port 4000.
 */
export const apiBase = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '')).replace(/\/$/, '');
if (!apiBase) console.error('VITE_API_URL is not set: PIVERSE cannot reach its server.');

export const authApi: AuthApi = createHttpAuthApi(apiBase);

/** An uploaded picture, video or PDF. */
export const mediaUrl = (id: string) => `${apiBase}/media/${id}`;
