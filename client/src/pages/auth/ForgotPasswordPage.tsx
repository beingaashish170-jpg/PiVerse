import { type FormEvent, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import StopScene from '../../components/illustrations/StopScene';
import { Arrow } from '../../components/landingpage/ui';
import { ApiError, CodeField, authApi, normalizeEmail, passwordChecks, validateCode, validateEmail, validatePassword } from '../../features/auth';
import { Field } from '../../features/onboarding/Steps';
import AuthShell from './AuthShell';

type Stage = 'email' | 'code' | 'password' | 'done';

/**
 * Reset in three short steps: email, the emailed code, a new password.
 * The first reply is the same whether or not the email has an account, so accounts can't be discovered here.
 */
export default function ForgotPasswordPage() {
  const eId = useId(), pId = useId();
  const [stage, setStage] = useState<Stage>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);

  const fail = (x: unknown) => setErrors(x instanceof ApiError && x.field ? { [x.field]: x.message } : { form: x instanceof ApiError ? x.message : 'Something went wrong. Please try again.' });

  async function run(fn: () => Promise<void>) {
    setBusy(true); setErrors({});
    try { await fn(); } catch (x) { fail(x); } finally { setBusy(false); }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (stage === 'email') {
      const err = validateEmail(email);
      if (err) return setErrors({ email: err });
      return run(async () => { await authApi.forgotPassword(normalizeEmail(email)); setCode(''); setStage('code'); });
    }
    if (stage === 'code') {
      const err = validateCode(code);
      if (err) return setErrors({ code: err });
      return run(async () => { setResetToken(await authApi.verifyResetCode(normalizeEmail(email), code.trim())); setStage('password'); });
    }
    if (stage === 'password') {
      const err = validatePassword(password) ?? (password.toLowerCase() === normalizeEmail(email) ? 'Your password can’t be your email.' : null);
      if (err) return setErrors({ password: err });
      return run(async () => {
        try { await authApi.resetPassword(resetToken, password); setPassword(''); setStage('done'); }
        catch (x) {
          // the reset expired: start over from the email step and say why
          if (x instanceof ApiError && x.field === 'resetToken') { setStage('email'); throw new ApiError(x.code, x.message); }
          throw x;
        }
      });
    }
  }

  const heading: Record<Stage, [string, string]> = {
    email: ['Missed your stop? Reset your password.', 'Enter the email on your account and we’ll send you a 6-digit code.'],
    code: ['Check your email.', `If an account uses ${normalizeEmail(email)}, a code is on its way. It can take a few minutes.`],
    password: ['Choose a new password.', 'This signs you out on every phone and laptop, so only you get back in.'],
    done: ['Password changed.', 'Log in with your new password to carry on from your last stop.'],
  };
  const button: Record<Stage, string> = { email: busy ? 'Sending…' : 'Send code', code: busy ? 'Checking…' : 'Continue', password: busy ? 'Saving…' : 'Save new password', done: '' };

  return (
    <AuthShell switchTo={{ text: 'Remembered it?', label: 'Log in', to: '/login' }} scene={<StopScene progress={0.55} rider="madhesi" />}>
      {stage === 'done' ? (
        <div className="flow solo" role="status">
          <h1 className="step-h">{heading.done[0]}</h1>
          <p className="step-p">{heading.done[1]}</p>
          <div className="flow-nav"><Link className="btn btn-night" to="/login">Log in <Arrow /></Link></div>
        </div>
      ) : (
        <form className="flow solo" onSubmit={onSubmit} noValidate>
          <h1 className="step-h">{heading[stage][0]}</h1>
          <p className="step-p">{heading[stage][1]}</p>
          <div className="step-content">
            {stage === 'email' && (
              <Field id={eId} label="Email" error={errors.email}>
                <input id={eId} type="email" name="username" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
              </Field>
            )}
            {stage === 'code' && (
              <CodeField email={normalizeEmail(email)} value={code} onChange={(v) => { setCode(v); setErrors({}); }} error={errors.code}
                onResend={() => authApi.forgotPassword(normalizeEmail(email))} />
            )}
            {stage === 'password' && (
              <Field id={pId} label="New password" error={errors.password}>
                <div className="pw">
                  <input id={pId} name="new-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={password}
                    onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} aria-describedby={`${pId}-checks`} />
                  <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
                </div>
                <ul className="pw-checks" id={`${pId}-checks`}>
                  {passwordChecks(password).map((c) => <li key={c.label} className={c.ok ? 'ok' : ''}><span aria-hidden="true"><i /></span>{c.label}<span className="sr-only">{c.ok ? ' (done)' : ' (needed)'}</span></li>)}
                </ul>
              </Field>
            )}
            {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
            {stage === 'code' && <p className="step-note"><button type="button" className="link-btn" onClick={() => { setStage('email'); setErrors({}); }}>Use a different email</button></p>}
          </div>
          <div className="flow-nav"><button type="submit" className="btn btn-night" disabled={busy} aria-busy={busy}>{button[stage]} <Arrow /></button></div>
        </form>
      )}
    </AuthShell>
  );
}
