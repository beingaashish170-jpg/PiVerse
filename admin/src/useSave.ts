import { useState, type FormEvent } from 'react';
import { ApiError } from './api';
import { message } from './utils';

/** Runs a form's save: busy while it runs, and the server's error (with the field it belongs to) if it fails. */
export function useSave<T>(onSave: (v: T) => Promise<void>) {
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent, value: T) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    setBusy(true);
    setError(null);
    try {
      await onSave(value);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError('server', message(err)));
      setBusy(false);
      // the Save button was disabled while saving, which drops focus: put it on the field to fix
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"], input, select, textarea')?.focus());
    }
  }
  return { error, busy, save, fieldError: (f: string) => (error?.field === f ? error.message : undefined) };
}
