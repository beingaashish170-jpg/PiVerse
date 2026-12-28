import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../auth/types';

/** Loads something from the server for `key`, with loading, error and ready states. A new key starts again. */
export function useLoad<T>(key: string | undefined, load: (key: string) => Promise<T>, fallback: string) {
  const [state, setState] = useState<{ key?: string; status: 'loading' | 'ready' | 'error'; data?: T; error?: string }>({ status: 'loading' });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!key) return;
    let live = true;
    load(key).then(
      (data) => { if (live) setState({ key, status: 'ready', data }); },
      (e: unknown) => { if (live) setState((s) => ({ key, status: 'error', error: e instanceof ApiError ? e.message : fallback, ...(s.key === key && { data: s.data }) })); },
    );
    return () => { live = false; };
  }, [key, tries]); // eslint-disable-line react-hooks/exhaustive-deps -- load and fallback are the same for the same key
  const reload = useCallback(() => { setState((s) => ({ ...s, status: 'loading' })); setTries((n) => n + 1); }, []);
  const set = useCallback((data: T) => setState((s) => ({ ...s, status: 'ready', data })), []);
  return { ...(state.key === key ? state : { status: 'loading' as const, data: undefined, error: undefined }), reload, set };
}
