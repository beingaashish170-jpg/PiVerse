import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, ROLES, roleInSentence, type Role } from '../api';
import { AuthFrame } from '../components/AuthFrame';
import { PasswordField } from '../components/PasswordField';
import { useSession } from '../useSession';

type Invite = { email: string; role: Role; invitedBy: string | null };

/**
 * Where an invitation link lands: /invite#<token>. The token sits after #, so it never reaches a server log.
 * It is read once and cleared from the address bar, then the person picks a name and password.
 */
export default function AcceptInvitePage() {
  const session = useSession();
  const navigate = useNavigate();
  const [token] = useState(() => window.location.hash.slice(1));
  const [invite, setInvite] = useState<Invite | null>(null);
  const [problem, setProblem] = useState<string | null>(token ? null : 'This invite link is incomplete. Open the link from your email again.');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    history.replaceState(null, '', window.location.pathname); // keep the token out of history and screenshots
    let live = true;
    api.checkInvite(token).then(
      (i) => { if (live) setInvite(i); },
      (err: unknown) => { if (live) setProblem(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'); },
    );
    return () => { live = false; };
  }, [token]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { staff } = await api.acceptInvite(token, name, password);
      session.signedIn(staff);
      navigate('/', { replace: true });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError('server', 'Something went wrong. Please try again.');
      if (apiErr.code === 'invalid_invite') setProblem(apiErr.message);
      else setError(apiErr);
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      {problem ? (
        <div className="auth-form">
          <h2>This link doesn’t work</h2>
          <p className="notice bad" role="alert">{problem}</p>
          <Link className="btn ghost wide" to="/login">Go to sign in</Link>
        </div>
      ) : !invite ? (
        <p role="status">Checking your invitation…</p>
      ) : (
        <form className="auth-form" onSubmit={submit} noValidate>
          <div>
            <h2>Join the PiVerse team</h2>
            <p className="sub">{invite.invitedBy ? `${invite.invitedBy} invited you` : 'You’re invited'} as <b>{roleInSentence(invite.role)}</b>. {ROLES[invite.role].does}</p>
          </div>
          {error && !error.field && <p className="notice bad" role="alert">{error.message}</p>}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" className="input" value={invite.email} readOnly autoComplete="username" />
          </div>
          <div className="field">
            <label htmlFor="name">Your name</label>
            <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={60}
              aria-invalid={error?.field === 'name' ? true : undefined} aria-describedby={error?.field === 'name' ? 'name-err' : undefined} />
            {error?.field === 'name' && <span className="err" id="name-err">{error.message}</span>}
          </div>
          <PasswordField label="Choose a password" value={password} onChange={setPassword} autoComplete="new-password"
            hint="At least 8 characters, with letters and a number." error={error?.field === 'password' ? error.message : undefined} />
          <button className="btn wide" disabled={busy}>{busy ? 'Creating your account…' : 'Create my account'}</button>
        </form>
      )}
    </AuthFrame>
  );
}
