import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, whenSessionEnds, type Staff } from './api';
import { Ctx, type Session } from './useSession';

/** Who is signed in to the admin panel. Checked once on load; the API client renews expired access quietly. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ status: 'loading' });

  useEffect(() => whenSessionEnds(() => setS({ status: 'out' })), []);

  useEffect(() => {
    let live = true;
    api.me().then(
      ({ staff }) => { if (live) setS({ status: 'in', staff }); },
      (err: unknown) => {
        if (!live) return;
        if (!(err instanceof ApiError) || err.code !== 'unauthorized') console.error(err);
        setS({ status: 'out' });
      },
    );
    return () => { live = false; };
  }, []);

  const signedIn = useCallback((staff: Staff) => setS({ status: 'in', staff }), []);
  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined); // signing out locally must work even if the server can't be reached
    setS({ status: 'out' });
  }, []);

  const value = useMemo(() => ({ ...s, signedIn, signOut }), [s, signedIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
