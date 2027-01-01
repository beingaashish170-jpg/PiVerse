import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Arrow } from '../../components/landingpage/ui';
import {
  ApiError, CodeField, authApi, normalizeEmail, useAuth, validateCode, validateEmail, validateName, validatePassword, validatePhone,
} from '../../features/auth';
import RouteProgress from '../../features/onboarding/RouteProgress';
import { Riders, StepAccount, StepGrade, StepPace, StepRider, StepSubjects, StepWarmup } from '../../features/onboarding/Steps';
import TicketPreview from '../../features/onboarding/TicketPreview';
import { toBlob } from '../../features/onboarding/photo';
import { STEPS, blocker, toProfile, useSignupFlow } from '../../features/onboarding/flow';
import { useWorld } from '../../world/stage';
import AuthShell from './AuthShell';

const COPY: Record<string, { h: string; p: string; ne?: string }> = {
  rider: { h: 'Who are you on the road?', p: 'This is you in PiVerse. You walk, ride and climb as them.', ne: 'नमस्ते!' },
  grade: { h: 'Which class are you in?', p: 'Your grade sets your subjects.' },
  subjects: { h: 'Pick your subjects.', p: 'Compulsory ones are already ticked.' },
  pace: { h: 'Set your pace.', p: 'Tell us when your exam is.', ne: 'अब सिकाइ आफ्नै गतिमा।' },
  account: { h: 'Save your seat.', p: 'So your progress is saved.' },
  verify: { h: 'Check your email.', p: 'Enter the code we sent you.', ne: 'इमेल हेर्नुहोस्।' },
  warmup: { h: 'Your first stop.', p: 'Answer one question for your first XP.' },
  ticket: { h: 'Your route pass is ready.', p: 'Your first chapter is waiting.', ne: 'आफ्नो अर्को Level सुरु गर।' },
};

/**
 * Sign up and onboarding as one journey. Answers fill the route ticket live; the microbus pulls in as the steps
 * are completed. The account is created at step 5, then the student answers one warm-up question for real XP.
 */
export default function SignupPage() {
  const [{ step, dir, draft: d, accountCreated }, dispatch] = useSignupFlow();
  const { signup, verifyEmail, addXp, setPhoto, status } = useAuth();
  const nav = useNavigate();
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [xp, setXp] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const id = STEPS[step].id;
  // the account step has two phases: the form, then the emailed code (the account exists but isn't verified yet)
  const world = useWorld(), picking = id === 'rider', done = id === 'ticket';
  const verifying = id === 'account' && !!d.pendingEmail;
  const c = COPY[verifying ? 'verify' : id];

  // move focus to the new step's heading, so keyboard and screen-reader users land on it
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [step, verifying]);
  // signed-in visitors who never started this flow belong on their route
  useEffect(() => { if (status === 'signed-in' && !accountCreated && !d.pendingEmail && step < 5) nav('/piverse', { replace: true }); }, [status, accountCreated, d.pendingEmail, step, nav]);

  const act = (a: Parameters<typeof dispatch>[0]) => { setErrors({}); dispatch(a); };

  const fail = (err: unknown) => {
    if (err instanceof ApiError && err.field) setErrors({ [err.field]: err.message });
    else setErrors({ form: err instanceof ApiError ? err.message : 'Something went wrong. Please try again.' });
  };

  async function createAccount() {
    const e = {
      email: validateEmail(d.email),
      phone: validatePhone(d.phone),
      password: validatePassword(d.password) ?? (d.password.toLowerCase() === normalizeEmail(d.email) ? 'Your password can’t be your email.' : null),
      agreed: d.agreed ? null : 'Tick the box to agree before you continue.',
    };
    if (Object.values(e).some(Boolean)) { setErrors(e); return; }
    setBusy(true);
    try {
      const { email } = await signup({ name: (d.name.trim() || 'Student'), email: normalizeEmail(d.email), phone: d.phone.trim() || undefined, password: d.password, profile: toProfile(d) });
      setCode('');
      dispatch({ type: 'set', patch: { pendingEmail: email, password: '' } });
    } catch (err) { fail(err); } finally { setBusy(false); }
  }

  async function confirmEmail() {
    const email = d.pendingEmail ?? '';
    const err = validateCode(code);
    if (err) { setErrors({ code: err }); return; }
    setBusy(true);
    try {
      await verifyEmail(email, code.trim());
      // the photo needs a signed-in session, so it goes up now; it is optional, so a failure doesn't stop the ride
      if (d.photo) await toBlob(d.photo).then(setPhoto).catch(() => undefined);
      dispatch({ type: 'accountCreated' });
      dispatch({ type: 'next' });
    } catch (e) { fail(e); } finally { setBusy(false); }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (id === 'rider') {
      const b = blocker(id, d) ?? (d.name.trim() ? validateName(d.name) : null);
      if (b) return setErrors({ step: b });
    } else if (id !== 'account' && id !== 'warmup' && id !== 'ticket') {
      const b = blocker(id, d);
      if (b) return setErrors({ step: b });
    }
    if (verifying) return confirmEmail();
    if (id === 'account') return createAccount();
    if (id === 'ticket') return nav('/piverse', { state: { ride: true } });
    dispatch({ type: 'next' });
  }

  async function onAnswer(correct: boolean) {
    setAnswer(correct ? 1 : 0);
    if (!correct) return;
    try { await addXp(20, 'onboarding-warmup'); setXp(20); } catch { setXp(20); }
  }

  const progress = Math.min(1, step / 4);
  const canGo = (i: number) => (accountCreated ? i >= 5 && i <= step : i < step);
  const label = verifying ? (busy ? 'Checking…' : 'Confirm email') : id === 'account' ? (busy ? 'Creating your pass…' : 'Create account') : id === 'warmup' ? (answer === null ? 'Skip for now' : 'Print my ticket') : id === 'ticket' ? 'Board the bus' : 'Continue';

  return (
    <AuthShell
      switchTo={{ text: 'Already riding?', label: 'Log in', to: '/login' }}
      progress={progress} rider={d.guide} choose={picking ? d.guide ?? '' : undefined}
      ticket={done && d.grade ? { name: d.name.trim() || 'Student', grade: d.grade } : undefined}
      over={world && picking ? <Riders d={d} act={act} world /> : undefined}
      aside={world ? undefined : <TicketPreview d={d} xp={xp} printed={done} />}
    >
      <RouteProgress step={step} canGo={canGo} onGo={(i) => act({ type: 'go', step: i })} />
      <form className="flow" onSubmit={onSubmit} noValidate>
        <div className={`step-body dir-${dir > 0 ? 'fwd' : 'back'}`} key={step}>
          {c.ne && <p className="step-ne" lang="ne">{c.ne}</p>}
          <h1 className="step-h" tabIndex={-1} ref={heading}>{c.h}</h1>
          <p className="step-p">{c.p}</p>
          <div className="step-content">
            {id === 'rider' && <StepRider d={d} act={act} error={errors.step} />}
            {id === 'grade' && <StepGrade d={d} act={act} error={errors.step} />}
            {id === 'subjects' && <StepSubjects d={d} act={act} error={errors.step} />}
            {id === 'pace' && <StepPace d={d} act={act} error={errors.step} />}
            {id === 'account' && !verifying && <StepAccount d={d} act={act} errors={errors} />}
            {verifying && (
              <>
                <CodeField email={d.pendingEmail ?? ''} value={code} onChange={(v) => { setCode(v); setErrors({}); }} error={errors.code}
                  onResend={() => authApi.resendVerification(d.pendingEmail ?? '')} />
                {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
                <p className="step-note">Wrong email?{' '}
                  <button type="button" className="link-btn" onClick={() => act({ type: 'set', patch: { pendingEmail: undefined } })}>Use a different one</button>
                </p>
              </>
            )}
            {id === 'warmup' && <StepWarmup d={d} onAnswer={onAnswer} answered={null} />}
            {id === 'ticket' && <div className="ticket-final"><TicketPreview d={d} xp={xp} printed /></div>}
          </div>
        </div>
        <div className="flow-nav">
          {step > 0 && !(accountCreated && step <= 5) && !verifying && id !== 'ticket' && (
            <button type="button" className="btn btn-line" onClick={() => act({ type: 'back' })}>Back</button>
          )}
          <button type="submit" className={`btn ${id === 'ticket' ? 'btn-glow' : 'btn-night'}`} disabled={busy} aria-busy={busy}>{label} <Arrow /></button>
        </div>
      </form>
    </AuthShell>
  );
}
