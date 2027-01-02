import { useSyncExternalStore } from 'react';
import { sound, SOUND_DEFAULT } from '../sound/sound';
import { PREFS, readPrefs, settle, type Prefs, type Settings } from './settle';

/** The student's preferences: kept on this device at once, and on their account by KeepSettings. Sound keeps its own (sound.ts). */
const KEY = 'piverse:prefs';
type Kept = { prefs: Prefs; /** the student last signed in here */ of: string | null; /** changed here, not on the account yet */ unsaved: string[] };
const load = (): Kept => {
  try { const k = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>; return { prefs: readPrefs(k.prefs), of: k.of ?? null, unsaved: Array.isArray(k.unsaved) ? k.unsaved : [] }; } catch { return { prefs: PREFS, of: null, unsaved: [] }; }
};
let kept = load(), taking = false;
const subs = new Set<() => void>();
const all = (): Settings => ({ ...kept.prefs, sound: sound.get() });

function keep(next: Partial<Kept>) {
  kept = { ...kept, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode: for this visit */ }
  const page = document.documentElement.dataset; page.motion = kept.prefs.motion; page.text = kept.prefs.text;
  subs.forEach((f) => f());
}
const changed = (keys: string[]) => [...new Set([...kept.unsaved, ...keys])];
keep({});
sound.on(() => { if (!taking) keep({ unsaved: changed(['sound']) }); });

export const prefs = {
  get: () => kept.prefs,
  on(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  set(p: Partial<Prefs>) { keep({ prefs: { ...kept.prefs, ...p }, unsaved: changed(Object.keys(p)) }); },
  /** Someone signed in: what their account says holds here now. */
  take(id: string, account: Partial<Settings>) {
    const { sound: heard, ...rest } = settle(all(), account, kept.unsaved, kept.of === null || kept.of === id, { ...PREFS, sound: SOUND_DEFAULT });
    taking = true; if (JSON.stringify(heard) !== JSON.stringify(sound.get())) sound.set(heard); taking = false;
    keep({ prefs: readPrefs(rest), of: id });
  },
  /** What the account has still to hear of, and how to say that it has. */
  unsaved() {
    if (!kept.unsaved.length) return null;
    const now = all(), patch = Object.fromEntries(kept.unsaved.map((k) => [k, now[k as keyof Settings]])) as Partial<Settings>;
    return { patch, saved() { const later = all(); keep({ unsaved: kept.unsaved.filter((k) => JSON.stringify(later[k as keyof Settings]) !== JSON.stringify(patch[k as keyof Settings])) }); } };
  },
};
export const usePrefs = () => useSyncExternalStore(prefs.on, prefs.get, prefs.get);
