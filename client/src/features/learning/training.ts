import { authApi } from '../auth';
import { CLOSED, withShut } from './closed';
import type { Block } from './content';
import type { Stretch } from './watch';

/** The Training Centre as the server sends it (server/src/services/trainingService.ts). */
export const SESSIONS = ['videos', 'concepts', 'techniques'] as const;
export type Session = (typeof SESSIONS)[number];
export const SESSION: Record<Session, { name: string; ne: string; does: string }> = {
  videos: { name: 'Videos', ne: 'भिडियो', does: 'Watch the chapter taught.' },
  concepts: { name: 'Concepts', ne: 'अवधारणा', does: 'Read what it means and why it works.' },
  techniques: { name: 'Techniques', ne: 'तरिका', does: 'Learn how to solve the problems.' },
};

export type SessionState = { session: Session; ready: boolean; count: number; completedAt: string | null; /** the session to finish before this one opens */ after: Session | null; watched?: number };
export type ChapterSummary = {
  id: string; code: string; title: string; titleNe: string; description: string; sessions: SessionState[]; percent: number;
  lastSession: Session | null; preparedAt: string | null; status: 'soon' | 'new' | 'started' | 'prepared';
};
export type Chapter = ChapterSummary & {
  anyOrder: boolean; subject: { id: string; name: string; nameNe: string; appKey: string | null }; grade: { level: number; name: string };
  next: { id: string; code: string; title: string } | null;
  /** the subject's mountain, when this student climbs it */
  mountain: string | null;
};
export type Centre = { grade: number | null; grades: { id: string; level: number; name: string; note: string; subjects: { id: string; name: string; nameNe: string; appKey: string | null; chapters: number; mine: boolean }[] }[] };
export type SubjectOutline = { subject: { id: string; name: string; nameNe: string; appKey: string | null }; grade: { level: number; name: string }; units: { id: string; title: string; titleNe: string; chapters: ChapterSummary[] }[] };
export type Video = { id: string; title: string; description: string; mediaId: string | null; url: string | null; duration: number | null; position: number; watched: number; completedAt: string | null };
export type Technique = { id: string; title: string; when: string; blocks: Block[] };
export type Lesson = { concepts: { completedAt: string | null; doc: { blocks: Block[] } }; techniques: { completedAt: string | null; doc: { techniques: Technique[] } } };
export type WatchReport = { position: number; duration: number | null; watched: Stretch[] };

export { CLOSED };

const at = (id: string) => encodeURIComponent(id);
export const training = {
  centre: () => authApi.call<Centre>('/learn/training'),
  subject: (id: string) => authApi.call<SubjectOutline>(`/learn/training/subjects/${at(id)}`).then((o) => ({ ...o, units: o.units.map((u) => ({ ...u, chapters: u.chapters.map((c) => withShut(c)) })) })),
  chapter: (id: string) => authApi.call<Chapter>(`/learn/training/chapters/${at(id)}`).then((c) => withShut(c)),
  videos: (id: string) => authApi.call<{ completedAt: string | null; videos: Video[] }>(`/learn/training/chapters/${at(id)}/videos`),
  lesson: <S extends keyof Lesson>(id: string, s: S) => authApi.call<Lesson[S]>(`/learn/training/chapters/${at(id)}/${s}`),
  finish: (id: string, s: keyof Lesson) => authApi.call<Chapter>(`/learn/training/chapters/${at(id)}/${s}/complete`, {}).then((c) => withShut(c)),
  watch: (videoId: string, r: WatchReport) => authApi.call<{ watched: number; completed: boolean }>(`/learn/training/videos/${at(videoId)}/progress`, r),
  markWatched: (videoId: string) => authApi.call<unknown>(`/learn/training/videos/${at(videoId)}/complete`, {}),
};
