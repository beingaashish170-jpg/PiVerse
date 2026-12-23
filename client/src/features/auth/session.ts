/**
 * Keeps every open PIVERSE tab in step.
 *
 * The refresh token is single-use and shared by all tabs (it is one cookie). If two tabs refreshed with it at the
 * same moment, the server would see a replay and sign the student out everywhere. So refreshes are serialised:
 * within a tab by sharing one promise, across tabs with the Web Locks API. A tab that waited for the lock and finds
 * another tab already refreshed skips its own refresh and simply retries its request with the new cookie.
 *
 * BroadcastChannel also tells other tabs about log in / log out, so they don't keep showing a stale state.
 */
export type AuthMessage = { type: 'refreshed'; at: number } | { type: 'signed-in' } | { type: 'signed-out' };

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('piverse-auth');
const listeners = new Set<(m: AuthMessage) => void>();
let lastRefreshAt = 0;
let inFlight: Promise<boolean> | null = null;

channel?.addEventListener('message', (e: MessageEvent<AuthMessage>) => {
  if (e.data.type === 'refreshed') lastRefreshAt = Math.max(lastRefreshAt, e.data.at);
  listeners.forEach((fn) => fn(e.data));
});

export const broadcast = (m: AuthMessage) => channel?.postMessage(m);

export function onAuthMessage(fn: (m: AuthMessage) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

// shortcut: without Web Locks (very old browsers) two tabs can still race into a replay; the student then logs in again.
const withLock = <T,>(fn: () => Promise<T>): Promise<T> =>
  'locks' in navigator ? navigator.locks.request('piverse-auth-refresh', fn) : fn();

/**
 * Runs `refresh` unless some tab already refreshed after `since` (the time the failed request started).
 * Resolves true when the session is usable again.
 */
export function refreshInSequence(since: number, refresh: () => Promise<boolean>): Promise<boolean> {
  if (lastRefreshAt > since) return Promise.resolve(true);
  inFlight ??= withLock(async () => {
    if (lastRefreshAt > since) return true;
    const ok = await refresh();
    if (ok) {
      lastRefreshAt = Date.now();
      broadcast({ type: 'refreshed', at: lastRefreshAt });
    }
    return ok;
  }).finally(() => { inFlight = null; });
  return inFlight;
}
