import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api';
import { AuthFrame } from '../components/AuthFrame';
import { PasswordField } from '../components/PasswordField';
import { useSession } from '../useSession';

/** Sign-in for staff. There is no sign-up: people join by invitation. */
export default function LoginPage() {
  const session = useSession();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  if (session.status === 'in') return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { staff } = await api.login(email, password);
      session.signedIn(staff);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError('server', 'Something went wrong. Please try again.'));
      setBusy(false);
    }
  }

  const fieldError = (f: string) => (error?.field === f ? error.message : undefined);
  return (
    <AuthFrame>
      <form className="auth-form" onSubmit={submit} noValidate>
        <div>
          <h2>Sign in</h2>
          <p className="sub">Use the email your invitation was sent to.</p>
        </div>
        {error && !error.field && <p className="notice bad" role="alert">{error.message}</p>}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
            value={email} onChange={(e) => setEmail(e.target.value)} required aria-invalid={fieldError('email') ? true : undefined} aria-describedby={fieldError('email') ? 'email-err' : undefined} />
          {fieldError('email') && <span className="err" id="email-err">{fieldError('email')}</span>}
        </div>
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" error={fieldError('password')} />
        <button className="btn wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="foot">Forgot your password, or don’t have an account yet? Ask an admin on your team.</p>
      </form>
    </AuthFrame>
  );
}
