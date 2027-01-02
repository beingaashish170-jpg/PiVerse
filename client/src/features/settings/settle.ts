import type { SoundPrefs } from '../sound/sound';

/** What a student chooses in the office, beside their details. server/src/validators/authSchemas.ts checks the same shape. */
export type Outfit = 'own' | 'school' | 'trek';
export type Prefs = {
  outfit: Outfit;
  motion: 'auto' | 'less';
  /** soft focus and glow in the 3D valley */
  lens: boolean;
  text: 'normal' | 'large';
  /** how fast videos begin */
  speed: 0.75 | 1 | 1.25 | 1.5;
  /** streak and XP in the corner of every page */
  stats: boolean;
  /** classmates may see them on the board */
  board: boolean;
};
export type Settings = Prefs & { sound: SoundPrefs };
export const PREFS: Prefs = { outfit: 'own', motion: 'auto', lens: true, text: 'normal', speed: 1, stats: true, board: true };

const one = <T,>(x: unknown, of: readonly T[], d: T) => (of.includes(x as T) ? (x as T) : d);
/** Whatever was kept, as preferences: a missing or broken value is the usual one. */
export function readPrefs(raw: unknown): Prefs {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    outfit: one(o.outfit, ['own', 'school', 'trek'], PREFS.outfit), motion: one(o.motion, ['auto', 'less'], PREFS.motion), lens: o.lens !== false,
    text: one(o.text, ['normal', 'large'], PREFS.text), speed: one(o.speed, [0.75, 1, 1.25, 1.5], PREFS.speed), stats: o.stats !== false, board: o.board !== false,
  };
}

/**
 * What holds once a student is signed in: what they changed on this device and the account doesn't know yet comes first (sound
 * turned off before logging in stays off), then the account, then this device. Of somebody else's
 * device only the sound counts: it may have been turned off just before logging in.
 */
export function settle(here: Settings, account: Partial<Settings>, unsaved: readonly string[], sameStudent: boolean, usual: Settings): Settings {
  const mine = Object.fromEntries(Object.entries(here).filter(([k]) => unsaved.includes(k) && (sameStudent || k === 'sound')));
  return { ...(sameStudent ? here : usual), ...account, ...mine };
}
