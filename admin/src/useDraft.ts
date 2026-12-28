import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from './api';
import { message } from './utils';

export type Notice = { kind: 'good' | 'bad'; text: string; list?: string[] };
type Saved<D> = { draft: D; published: D | null; changed: boolean; draftAt: string | null };
type Calls<I, D> = { load: () => Promise<I>; save: (doc: D, draftAt: string | null) => Promise<I>; publish: (draftAt: string | null) => Promise<I> };

/** One document being written: loading it, saving its draft (Ctrl+S too), publishing it, and warning before unsaved work is lost. */
export function useDraft<D, I extends Saved<D>>(calls: Calls<I, D>, canEdit: boolean, onLoad?: (info: I) => void) {
  const api = useRef(calls); // the page is remounted for another document, so its calls never change
  const loaded = useRef(onLoad);
  const [info, setInfo] = useState<I | null>(null);
  const [doc, setDoc] = useState<D | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    let live = true;
    api.current.load().then((i) => { if (live) { setInfo(i); setDoc(i.draft); loaded.current?.(i); } }, (e: unknown) => { if (live) setNotice({ kind: 'bad', text: message(e) }); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = useCallback((next: D) => { setDoc(next); setDirty(true); }, []);

  /** Saves the draft; gives the saved document back (or null if it failed), so publish can use its new version. */
  const save = useCallback(async (): Promise<I | null> => {
    if (!canEdit || !doc) return info;
    setBusy('save');
    setError(null);
    setNotice(null);
    try {
      const i = await api.current.save(doc, info?.draftAt ?? null);
      setInfo(i);
      setDirty(false);
      setBusy(null);
      return i;
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError('server', message(e)));
      setBusy(null);
      return null;
    }
  }, [canEdit, doc, info]);

  async function publish() {
    const current = dirty ? await save() : info;
    if (!current) return;
    setBusy('publish');
    setNotice(null);
    try {
      setInfo(await api.current.publish(current.draftAt));
      setNotice({ kind: 'good', text: 'Published. Students see this version now.' });
    } catch (e) {
      setNotice({ kind: 'bad', text: message(e) });
    }
    setBusy(null);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void save().then((ok) => ok && setNotice({ kind: 'good', text: 'Draft saved.' })); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  return { info, setInfo, doc, change, dirty, busy, setBusy, error, notice, setNotice, save, publish };
}
