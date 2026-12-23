import { type FormEvent, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import StopScene from '../../components/illustrations/StopScene';
import { Arrow } from '../../components/landingpage/ui';
import { ApiError, CodeField, authApi, normalizeEmail, useAuth, validateCode, validateEmail } from '../../features/auth';
import { Field } from '../../features/onboarding/Steps';
import AuthShell from './AuthShell';

/** Log in. The microbus is already at the stop, door open. An unconfirmed email gets the code box here. */
export default function LoginPage() {
  const { login, verifyEmail } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const eId = useId(), pId = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [verifyFor, setVerifyFor] = useState<string | null>(null);
  const [code, setCode] = useState('');

  const enter = () => nav(loc.state?.from ?? '/piverse', { replace: true, state: { ride: true } });
  const fail = (err: unknown) => setErrors(err instanceof ApiError && err.field ? { [err.field]: err.message } : { form: err instanceof ApiError ? err.message : 'Something went wrong. Please try again.' });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (verifyFor) {
      const err = validateCode(code);
      if (err) return setErrors({ code: err });
      setBusy(true); setErrors({});
      try { await verifyEmail(verifyFor, code.trim()); enter(); } catch (x) { fail(x); } finally { setBusy(false); }
      return;
    }
    const errs = { email: validateEmail(email), password: password ? null : 'Enter your password.' };
    if (errs.email || errs.password) return setErrors(errs);
    setBusy(true); setErrors({});
    try {
      await login({ email: normalizeEmail(email), password });
      enter();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'email_not_verified') { setVerifyFor(normalizeEmail(email)); setPassword(''); setCode(''); }
      else fail(err);
    } finally { setBusy(false); }
  }

  return (
    <AuthShell switchTo={{ text: 'New here?', label: 'Get your route pass', to: '/signup' }} scene={<StopScene progress={1} rider="newar" />}>
      <form className="flow solo" onSubmit={onSubmit} noValidate>
        {verifyFor ? (
          <>
            <h1 className="step-h">Confirm your email first.</h1>
            <p className="step-p">Your account is saved. Enter the code we emailed to finish setting it up.</p>
            <div className="step-content">
              <CodeField email={verifyFor} value={code} onChange={(v) => { setCode(v); setErrors({}); }} error={errors.code}
                onResend={() => authApi.resendVerification(verifyFor)} />
              {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
              <p className="step-note"><button type="button" className="link-btn" onClick={() => { setVerifyFor(null); setErrors({}); }}>Back to log in</button></p>
            </div>
            <div className="flow-nav"><button type="submit" className="btn btn-night" disabled={busy} aria-busy={busy}>{busy ? 'Checking…' : 'Confirm and log in'} <Arrow /></button></div>
          </>
        ) : (
          <>
            <p className="step-ne" lang="ne">फेरि स्वागत छ!</p>
            <h1 className="step-h">Welcome back. Your seat is saved.</h1>
            <p className="step-p">Log in to carry on from your last stop.</p>
            <div className="step-content">
              <Field id={eId} label="Email" error={errors.email}>
                <input id={eId} type="email" name="username" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
              </Field>
              <Field id={pId} label="Password" error={errors.password}>
                <div className="pw">
                  <input id={pId} name="current-password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
                  <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
                </div>
              </Field>
              <p className="forgot"><Link to="/forgot-password">Forgot your password?</Link></p>
              {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
            </div>
            <div className="flow-nav"><button type="submit" className="btn btn-night" disabled={busy} aria-busy={busy}>{busy ? 'Logging in…' : 'Log in'} <Arrow /></button></div>
          </>
        )}
      </form>
    </AuthShell>
  );
}
