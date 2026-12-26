import { createContext, useContext } from 'react';
import type { Staff } from './api';

export type Session =
  | { status: 'loading' }
  | { status: 'out' }
  | { status: 'in'; staff: Staff };

export type SessionValue = Session & {
  /** After a successful login or invite acceptance. */
  signedIn: (staff: Staff) => void;
  signOut: () => Promise<void>;
};

export const Ctx = createContext<SessionValue | null>(null);

/** The signed-in staff member and the sign-in/out actions; only inside <SessionProvider>. */
export function useSession(): SessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside <SessionProvider>');
  return v;
}
