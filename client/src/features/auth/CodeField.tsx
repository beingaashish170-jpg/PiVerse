import { useEffect, useId, useState } from 'react';
import { Field } from '../onboarding/Steps';
import { ApiError } from './types';

const COOLDOWN = 60;

/**
 * The 6-digit code box with a resend button. A code was just sent when this appears, so the button starts
 * on a 60-second countdown (the server enforces the same cooldown).
 */
export default function CodeField({ email, value, onChange, error, onResend }: {
  email: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  onResend: () => Promise<void>;
}) {
  const id = useId();
  const [wait, setWait] = useState(COOLDOWN);
  const [note, setNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function resend() {
    setSending(true); setNote(null);
    try { await onResend(); setWait(COOLDOWN); setNote('A new code is on its way. Codes from earlier emails no longer work.'); }
    catch (e) { setNote(e instanceof ApiError ? e.message : 'Couldn’t send a new code. Please try again.'); }
    finally { setSending(false); }
  }

  return (
    <>
      <Field id={id} label="6-digit code" hint={`We sent it to ${email}. It works for 10 minutes. Check your spam folder too.`} error={error}>
        <input id={id} className="code-input" name="one-time-code" autoComplete="one-time-code" inputMode="numeric" maxLength={6}
          value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
          aria-invalid={!!error} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`} />
      </Field>
      <p className="step-note">
        Didn’t get it?{' '}
        <button type="button" className="link-btn" onClick={resend} disabled={wait > 0 || sending}>
          {sending ? 'Sending…' : wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </button>
      </p>
      {note && <p className="step-note" role="status">{note}</p>}
    </>
  );
}
