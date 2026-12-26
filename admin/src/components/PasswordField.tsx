import { useId, useState } from 'react';

/** A password box with a Show/Hide button, a hint and an error line wired to it for screen readers. */
export function PasswordField(p: { label: string; value: string; onChange: (v: string) => void; autoComplete: 'current-password' | 'new-password'; hint?: string; error?: string }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const describedBy = [p.hint && `${id}-hint`, p.error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{p.label}</label>
      <div className="pw">
        <input id={id} className="input" type={shown ? 'text' : 'password'} value={p.value} onChange={(e) => p.onChange(e.target.value)}
          autoComplete={p.autoComplete} required aria-invalid={p.error ? true : undefined} aria-describedby={describedBy} />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? 'Hide password' : 'Show password'}>{shown ? 'Hide' : 'Show'}</button>
      </div>
      {p.hint && <span className="hint" id={`${id}-hint`}>{p.hint}</span>}
      {p.error && <span className="err" id={`${id}-err`}>{p.error}</span>}
    </div>
  );
}
