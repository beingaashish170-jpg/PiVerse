import { createContext, useContext } from 'react';
import type { LoginPayload, SignupPayload, UpdateMe, User } from './types';

export type Status = 'loading' | 'signed-in' | 'signed-out';

export type AuthValue = {
  user: User | null;
  status: Status;
  /** Creates the account and sends a code. The student is signed in by verifyEmail. */
  signup: (p: SignupPayload) => Promise<{ email: string }>;
  verifyEmail: (email: string, code: string) => Promise<User>;
  login: (p: LoginPayload) => Promise<User>;
  logout: () => Promise<void>;
  addXp: (amount: number, reason: string) => Promise<void>;
  setPhoto: (jpeg: Blob) => Promise<void>;
  updateMe: (p: UpdateMe) => Promise<void>;
  /** Deletes the account for good and signs out. */
  deleteAccount: (password: string) => Promise<void>;
};

export const Ctx = createContext<AuthValue | null>(null);

/** The signed-in student and the auth actions; only inside <AuthProvider>. */
export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
}
