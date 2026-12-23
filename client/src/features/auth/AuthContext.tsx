import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authApi } from './client';
import { broadcast, onAuthMessage } from './session';
import type { LoginPayload, SignupPayload, User } from './types';

type Status = 'loading' | 'signed-in' | 'signed-out';
type AuthValue = {
  user: User | null;
  status: Status;
  /** Creates the account and sends a code. The student is signed in by verifyEmail. */
  signup: (p: SignupPayload) => Promise<{ email: string }>;
  verifyEmail: (email: string, code: string) => Promise<User>;
  login: (p: LoginPayload) => Promise<User>;
  logout: () => Promise<void>;
  addXp: (amount: number, reason: string) => Promise<void>;
  setPhoto: (jpeg: Blob) => Promise<void>;
};

const Ctx = createContext<AuthValue | null>(null);

/*
 * Beta XP: XP earned in the app (like the sign-up warm-up) is kept in this browser per student until a progress API exists.
 * shortcut: XP from this browser only; move to POST /progress/xp when the learning backend is built.
 */
const xpKey = (id: string) => `piverse:beta-xp:${id}`;
const betaXp = (id: string) => { try { return Number(localStorage.getItem(xpKey(id))) || 0; } catch { return 0; } };
const withBetaXp = (u: User | null): User | null => (u ? { ...u, xp: u.xp + betaXp(u.id) } : u);

/** Holds the signed-in student for the whole app. Screens call these methods; they never call the API directly. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>('loading');

  const load = useCallback(() => {
    let alive = true;
    authApi.me()
      .then((u) => { if (!alive) return; setUser(withBetaXp(u)); setStatus(u ? 'signed-in' : 'signed-out'); })
      .catch(() => { if (alive) setStatus('signed-out'); });
    return () => { alive = false; };
  }, []);

  useEffect(load, [load]);

  // another tab logged in or out: follow it
  useEffect(() => onAuthMessage((m) => {
    if (m.type === 'signed-out') { setUser(null); setStatus('signed-out'); }
    if (m.type === 'signed-in') load();
  }), [load]);

  const signedIn = useCallback((u: User) => {
    const full = withBetaXp(u) as User;
    setUser(full); setStatus('signed-in'); broadcast({ type: 'signed-in' });
    return full;
  }, []);

  const signup = useCallback((p: SignupPayload) => authApi.signup(p), []);
  const verifyEmail = useCallback(async (email: string, code: string) => signedIn(await authApi.verifyEmail(email, code)), [signedIn]);
  const login = useCallback(async (p: LoginPayload) => signedIn(await authApi.login(p)), [signedIn]);
  const logout = useCallback(async () => {
    try { await authApi.logout(); } finally { setUser(null); setStatus('signed-out'); broadcast({ type: 'signed-out' }); }
  }, []);
  const userId = user?.id;
  const addXp = useCallback(async (amount: number) => {
    if (!userId) return;
    // stored outside the state updater: React may run updaters twice in development
    try { localStorage.setItem(xpKey(userId), String(betaXp(userId) + amount)); } catch { /* storage blocked: XP shows for this visit only */ }
    setUser((u) => (u ? { ...u, xp: u.xp + amount } : u));
  }, [userId]);

  const setPhoto = useCallback(async (jpeg: Blob) => {
    const { photo } = await authApi.setPhoto(jpeg);
    setUser((u) => (u ? { ...u, photo } : u));
  }, []);

  const value = useMemo(() => ({ user, status, signup, verifyEmail, login, logout, addXp, setPhoto }), [user, status, signup, verifyEmail, login, logout, addXp, setPhoto]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
}

/** Wrap a page that needs an account. Signed-out visitors go to /login and come back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <div className="auth-loading" role="status">Loading your route…</div>;
  if (status === 'signed-out') return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}
