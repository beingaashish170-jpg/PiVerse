import type { AuthApi } from './authApi';
import { refreshInSequence } from './session';
import { ApiError, type ApiErrorCode, type Device, type User } from './types';

const OFFLINE = 'Could not reach PIVERSE. Check your connection and try again.';
const FALLBACK = 'Something went wrong. Please try again.';

type Retry = { csrf?: boolean; auth?: boolean };

/** Talks to the PIVERSE API with cookies, a CSRF token on every write, and one silent session refresh on 401. */
export function createHttpAuthApi(baseUrl: string): AuthApi {
  let csrf: Promise<string> | null = null;

  const csrfToken = () =>
    (csrf ??= (async () => {
      let r: Response;
      try {
        r = await fetch(`${baseUrl}/auth/csrf`, { credentials: 'include' });
      } catch {
        throw new ApiError('network', OFFLINE);
      }
      const body = (await r.json().catch(() => ({}))) as { csrfToken?: string; code?: ApiErrorCode; message?: string };
      if (!r.ok || !body.csrfToken) throw new ApiError(body.code ?? 'server', body.message ?? FALLBACK);
      return body.csrfToken;
    })().catch((e: unknown) => {
      csrf = null;
      throw e;
    }));

  async function request<T>(path: string, init: RequestInit = {}, retry: Retry = {}): Promise<T> {
    const startedAt = Date.now();
    const write = (init.method ?? 'GET') !== 'GET';
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init.body) headers['Content-Type'] = init.body instanceof Blob ? init.body.type : 'application/json';
    if (write) headers['X-CSRF-Token'] = await csrfToken();

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, { ...init, credentials: 'include', headers });
    } catch {
      throw new ApiError('network', OFFLINE);
    }
    if (res.status === 204) return undefined as T;
    const body = (await res.json().catch(() => ({}))) as { code?: ApiErrorCode; message?: string; field?: string };
    if (res.ok) return body as T;

    const code: ApiErrorCode = body.code ?? (res.status >= 500 ? 'server' : 'validation');
    // CSRF cookie expired or was cleared: fetch a fresh token once and retry
    if (code === 'csrf' && !retry.csrf) {
      csrf = null;
      return request<T>(path, init, { ...retry, csrf: true });
    }
    // access cookie expired: refresh once (coordinated across tabs) and retry
    if (code === 'unauthorized' && !retry.auth && !path.startsWith('/auth/refresh') && path !== '/auth/logout') {
      if (await refreshSession(startedAt)) return request<T>(path, init, { ...retry, auth: true });
    }
    throw new ApiError(code, body.message ?? FALLBACK, body.field);
  }

  const refreshSession = (since: number) =>
    refreshInSequence(since, () =>
      request('/auth/refresh', { method: 'POST' }, { auth: true }).then(() => true, () => false));

  const post = <T,>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

  return {
    signup: (p) => post<{ email: string }>('/auth/signup', p),
    verifyEmail: async (email, code) => (await post<{ user: User }>('/auth/verify-email', { email, code })).user,
    resendVerification: (email) => post<void>('/auth/resend-verification', { email }),
    login: async (p) => (await post<{ user: User }>('/auth/login', p)).user,
    logout: async () => {
      await post<void>('/auth/logout');
      csrf = null;
    },
    me: async () => {
      try {
        return (await request<{ user: User }>('/auth/me')).user;
      } catch (e) {
        if (e instanceof ApiError && e.code === 'unauthorized') return null;
        throw e;
      }
    },
    setPhoto: async (jpeg) => (await request<{ user: User }>('/auth/me/photo', { method: 'PUT', body: jpeg })).user,
    updateMe: async (p) => (await request<{ user: User }>('/auth/me', { method: 'PUT', body: JSON.stringify(p) })).user,
    changePassword: (current, password) => post<void>('/auth/me/password', { current, password }),
    devices: async () => (await request<{ devices: Device[] }>('/auth/me/devices')).devices,
    endDevices: (id) => post<void>('/auth/me/devices/end', { id }),
    deleteAccount: async (password) => {
      await post<void>('/auth/me/delete', { password });
      csrf = null;
    },
    forgotPassword: (email) => post<void>('/auth/forgot-password', { email }),
    verifyResetCode: async (email, code) => (await post<{ resetToken: string }>('/auth/verify-reset-code', { email, code })).resetToken,
    resetPassword: (resetToken, password) => post<void>('/auth/reset-password', { resetToken, password }),
    call: <T,>(path: string, body?: unknown) => (body === undefined ? request<T>(path) : post<T>(path, body)),
  };
}
