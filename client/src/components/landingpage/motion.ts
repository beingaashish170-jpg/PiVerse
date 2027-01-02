import { prefs } from '../../features/settings/prefs';

/** Whether the visitor asked for less motion, on their device or in the office. Read at call time, so it follows the setting live. */
export const prefersReduced = () =>
  prefs.get().motion === 'less' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const INTRO_KEY = 'piverse:intro-done';
/** Whether the landing intro already played in this tab. */
export const introSeen = () => { try { return sessionStorage.getItem(INTRO_KEY) === '1'; } catch { return false; } };
/** Remembers, for this tab, that the landing intro played. */
export const rememberIntro = () => { try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* storage unavailable */ } };
