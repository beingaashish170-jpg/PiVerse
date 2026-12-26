/** A labelled text box with its hint and error wired up for screen readers. */
export function Field(p: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; lang?: string; required?: boolean; maxLength: number }) {
  const describedBy = [p.hint && `${p.id}-hint`, p.error && `${p.id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={p.id}>{p.label}{!p.required && <span className="quiet"> (optional)</span>}</label>
      <input id={p.id} className="input" value={p.value} lang={p.lang} maxLength={p.maxLength} required={p.required} onChange={(e) => p.onChange(e.target.value)}
        aria-invalid={p.error ? true : undefined} aria-describedby={describedBy} />
      {p.hint && <span className="hint" id={`${p.id}-hint`}>{p.hint}</span>}
      {p.error && <span className="err" id={`${p.id}-err`}>{p.error}</span>}
    </div>
  );
}
