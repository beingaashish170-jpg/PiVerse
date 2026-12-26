/** The PIVERSE API. Set VITE_API_URL in admin/.env.local for anything but local development (see .env.example). */
const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '')).replace(/\/$/, '');
if (!base) console.error('VITE_API_URL is not set: the admin panel cannot reach the PIVERSE server.');

export type Role = 'admin' | 'editor' | 'reviewer';
export type Staff = { id: string; email: string; name: string; role: Role; active: boolean; lastLoginAt: string | null; createdAt: string };
export type Invite = { id: string; email: string; role: Role; invitedBy: string | null; expiresAt: string; expired: boolean };

/** Error codes the server sends (server/src/utils/errors.ts). */
export type ErrorCode =
  | 'email_taken' | 'invalid_credentials' | 'validation' | 'unauthorized' | 'rate_limited' | 'csrf'
  | 'not_found' | 'forbidden' | 'account_disabled' | 'invalid_invite' | 'server' | 'network';

export class ApiError extends Error {
  code: ErrorCode;
  field?: string;
  constructor(code: ErrorCode, message: string, field?: string) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

let csrf: Promise<string> | null = null;
const csrfToken = () =>
  (csrf ??= fetch(`${base}/admin/auth/csrf`, { credentials: 'include' })
    .then((r) => r.json() as Promise<{ csrfToken: string }>)
    .then((b) => b.csrfToken)
    .catch((err: unknown) => {
      csrf = null;
      throw err;
    }));

async function send<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (init.method && init.method !== 'GET') headers.set('X-CSRF-Token', await csrfToken());
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, { ...init, headers, credentials: 'include' });
  } catch {
    throw new ApiError('network', 'Can’t reach PiVerse. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => ({}))) as { code?: ErrorCode; message?: string; field?: string };
  if (!res.ok) {
    if (body.code === 'csrf') csrf = null; // a stale token: the next call fetches a fresh one
    throw new ApiError(body.code ?? 'server', body.message ?? 'Something went wrong on our side. Please try again.', body.field);
  }
  return body as T;
}

let refreshing: Promise<unknown> | null = null;
let sessionEnded = () => {};
/** The session provider registers here, so an ended session (account turned off, sign-in expired) signs the screen out. */
export const whenSessionEnds = (fn: () => void) => { sessionEnded = fn; };

/**
 * Calls the API as the signed-in staff member. An expired access cookie is renewed once, quietly, and the call
 * repeated; if that fails too, the session really has ended and the caller sees 'unauthorized'.
 */
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await send<T>(path, init);
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== 'unauthorized') throw err;
    try {
      refreshing ??= send('/admin/auth/refresh', { method: 'POST' }).finally(() => { refreshing = null; });
      await refreshing;
      return await send<T>(path, init);
    } catch (again) {
      if (again instanceof ApiError && again.code === 'unauthorized') sessionEnded();
      throw again;
    }
  }
}

const post = (body?: unknown): RequestInit => ({ method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  login: (email: string, password: string) => send<{ staff: Staff }>('/admin/auth/login', post({ email, password })),
  logout: () => send<void>('/admin/auth/logout', post()),
  me: () => call<{ staff: Staff }>('/admin/auth/me'),
  checkInvite: (token: string) => send<{ email: string; role: Role; invitedBy: string | null }>('/admin/auth/invite/check', post({ token })),
  acceptInvite: (token: string, name: string, password: string) => send<{ staff: Staff }>('/admin/auth/invite/accept', post({ token, name, password })),
  team: () => call<{ members: Staff[]; invites: Invite[] }>('/admin/team'),
  invite: (email: string, role: Role) => call<{ id: string; link: string; emailed: boolean }>('/admin/team/invites', post({ email, role })),
  revokeInvite: (id: string) => call<void>(`/admin/team/invites/${encodeURIComponent(id)}/revoke`, post()),
  changeMember: (id: string, change: { role?: Role; active?: boolean }) =>
    call<{ member: Staff }>(`/admin/team/members/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(change) }),
};

/** How each role is described everywhere in the panel. */
export const ROLES: Record<Role, { label: string; does: string }> = {
  admin: { label: 'Admin', does: 'Runs the panel: the curriculum, every piece of content and the team.' },
  editor: { label: 'Editor', does: 'Adds and edits content: chapters, notes, videos and questions.' },
  reviewer: { label: 'Reviewer', does: 'Checks content before students see it, and publishes it.' },
};

/** "an admin", "a reviewer": the role in a sentence. */
export const roleInSentence = (r: Role) => `${/^[aeiou]/.test(r) ? 'an' : 'a'} ${ROLES[r].label.toLowerCase()}`;
