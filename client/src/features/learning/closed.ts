import type { ChapterSummary, Session } from './training';

/** Rooms kept shut for now, whatever is published for them. Take a name out and its room opens. */
export const CLOSED: readonly Session[] = ['techniques'];
/** A chapter as it is with those rooms shut: they can't be entered, and being prepared doesn't wait for them. */
export function withShut<T extends ChapterSummary>(c: T, shut = CLOSED): T {
  if (!c.sessions.some((s) => s.ready && shut.includes(s.session))) return c;
  const sessions = c.sessions.map((s) => ({ ...s, ...(shut.includes(s.session) && { ready: false }), after: s.after && shut.includes(s.after) ? null : s.after })), open = sessions.filter((s) => s.ready);
  const preparedAt = c.preparedAt ?? (open.length && open.every((s) => s.completedAt) ? open.map((s) => s.completedAt!).sort().at(-1)! : null);
  const percent = preparedAt ? 100 : open.length ? Math.round((open.reduce((a, s) => a + (s.completedAt ? 1 : s.count ? (s.watched ?? 0) / s.count : 0), 0) / open.length) * 100) : 0;
  return { ...c, sessions, preparedAt, percent, status: !open.length ? 'soon' : preparedAt ? 'prepared' : c.status };
}
