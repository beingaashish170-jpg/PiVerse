import type { Pool, PoolClient } from 'pg';
import { tx, type Db } from '../database/pool.js';
import { findMedia, studentOf } from '../repositories/contentRepository.js';
import * as cur from '../repositories/curriculumRepository.js';
import { audit } from '../repositories/staffRepository.js';
import * as train from '../repositories/trainingRepository.js';
import type { Available, ReadingDoc, SessionRow, VideoRow, WatchRow } from '../repositories/trainingRepository.js';
import { AppError, forbidden } from '../utils/errors.js';
import type { ConceptsDoc, TechniquesDoc } from '../validators/contentSchemas.js';
import { SESSIONS, type ReadingSession, type Session, type VideoFields, type Watch } from '../validators/trainingSchemas.js';
import { mustEdit, mustPublish } from './contentService.js';
import { outline, type OutlineChapter, type OutlineUnit } from './levelOutline.js';
import type { Actor } from './staffService.js';

const invalid = (message: string, field?: string) => new AppError(400, 'validation', message, field);
const notFound = (message = 'Not found.') => new AppError(404, 'not_found', message);
const DEFAULTS = { description: '', anyOrder: true };
const EMPTY = { concepts: { blocks: [] }, techniques: { techniques: [] } } satisfies Record<ReadingSession, ReadingDoc>;
/** A video counts as watched at this share of its length: the credits don't matter. */
const WATCHED = 0.9;

/** Why this can't be published yet, or null when it can. */
function readingProblem(doc: ReadingDoc): string | null {
  const missing = (blocks: ConceptsDoc['blocks'], where = '') => {
    const i = blocks.findIndex((b) => (b.type === 'image' || b.type === 'file') && !b.mediaId && !('url' in b && b.url));
    return i < 0 ? null : `Block ${i + 1}${where} has no ${blocks[i]?.type === 'image' ? 'picture' : 'file'} yet. Upload one, or remove the block.`;
  };
  if ('blocks' in doc) return doc.blocks.length ? missing(doc.blocks) : 'Add something to Concepts before publishing it.';
  if (doc.techniques.length === 0) return 'Add a technique before publishing.';
  for (const t of doc.techniques) {
    const problem = t.blocks.length ? missing(t.blocks, ` of “${t.title}”`) : `“${t.title}” is empty. Explain how it works, or remove it.`;
    if (problem) return problem;
  }
  return null;
}

const fields = (v: VideoRow): VideoFields => ({ title: v.title, description: v.description, mediaId: v.media_id, url: v.url, duration: v.duration });
/** Compares by value: PostgreSQL gives a jsonb object's keys back in its own order. */
const sameVideo = (v: VideoRow) => {
  const now = { ...fields(v), position: v.position };
  return !!v.published && (Object.keys(now) as (keyof typeof now)[]).every((k) => (v.published?.[k] ?? null) === now[k]);
};
const adminVideo = (v: VideoRow) => ({
  id: v.id, ...fields(v), draftAt: v.draft_at.toISOString(), archived: v.archived_at !== null,
  state: !v.published ? 'draft' as const : sameVideo(v) ? 'published' as const : 'changed' as const,
});

/** A chapter's sessions for one student: what there is, what is finished, and what is still closed. */
function sessionsOf(has: Available, anyOrder: boolean, rows: SessionRow[], seen: Map<string, WatchRow>) {
  const counts: Record<Session, number> = { videos: has.videos.length, concepts: Number(has.concepts), techniques: has.techniques };
  let waiting: Session | null = null; // the first session not finished yet
  return SESSIONS.map((session) => {
    const completedAt = rows.find((r) => r.session === session)?.completed_at ?? null;
    const ready = counts[session] > 0;
    const after = !anyOrder && ready && !completedAt ? waiting : null;
    if (ready && !completedAt) waiting ??= session;
    return {
      session, ready, count: counts[session], completedAt: completedAt?.toISOString() ?? null, after,
      ...(session === 'videos' && { watched: has.videos.filter((id) => seen.get(id)?.completed_at).length }),
    };
  });
}

export function createTrainingService(deps: { pool: Pool }) {
  const { pool } = deps;

  /** A live chapter with its subject and grade. */
  async function chapterAt(db: Db, chapterId: string) {
    const node = await cur.findNode(db, chapterId);
    if (node?.kind !== 'chapter') throw notFound('That chapter isn’t here.');
    const subject = await cur.findSubject(db, node.subject_id);
    const grade = subject && (await cur.findGrade(db, subject.grade_id));
    if (!subject || !grade) throw notFound();
    const units = outline(await cur.listNodes(db, subject.id));
    const chapters = units.flatMap((u) => u.chapters);
    const i = chapters.findIndex((c) => c.id === chapterId);
    const chapter = chapters[i];
    if (!chapter || subject.retired_at || grade.retired_at) throw notFound('That chapter is retired, or sits under something retired.');
    return { chapter, chapters, subject, grade, after: chapters.slice(i + 1) };
  }

  function mustBeCurrent(now: Date | null | undefined, seen: string | null | undefined) {
    if (seen !== undefined && (now?.getTime() ?? null) !== (seen && new Date(seen).getTime())) {
      throw new AppError(409, 'conflict', 'Someone else changed this after you opened it. Copy your changes, reload the page, and add them again.');
    }
  }

  async function videoOf(c: PoolClient, id: string) {
    const v = await train.findVideo(c, id, true);
    if (!v) throw notFound('That video isn’t here any more. Reload the page.');
    return v;
  }

  /** A chapter as a student may use it, whatever their grade: the Training Centre is for preparing, the mountain keeps to their own. */
  async function studentChapter(userId: string, chapterId: string) {
    const at = await chapterAt(pool, chapterId);
    const [has, rows, settings] = await Promise.all([train.available(pool, [chapterId]), train.sessionsFor(pool, userId, [chapterId]), train.settings(pool, [chapterId])]);
    const now = has.get(chapterId);
    if (!now) throw notFound('Nothing is ready to learn in this chapter yet. Check back soon.');
    const { description, anyOrder } = settings.get(chapterId) ?? DEFAULTS;
    const seen = await train.watchFor(pool, userId, now.videos);
    return { ...at, description, anyOrder, rows, seen, has: now, sessions: sessionsOf(now, anyOrder, rows, seen) };
  }

  async function openSession(userId: string, chapterId: string, session: Session) {
    const at = await studentChapter(userId, chapterId);
    const s = at.sessions.find((x) => x.session === session);
    if (!s?.ready) throw notFound('This session isn’t ready yet. Check back soon.');
    if (s.after) throw new AppError(403, 'forbidden', `Finish the chapter’s ${s.after} first.`);
    return { ...at, state: s };
  }

  /** Marks a session finished, and the chapter prepared once every session it has is. */
  async function finish(c: PoolClient, userId: string, chapterId: string, session: Session) {
    await train.completeSession(c, userId, chapterId, session);
    const has = (await train.available(c, [chapterId])).get(chapterId);
    const done = new Set((await train.sessionsFor(c, userId, [chapterId])).filter((r) => r.completed_at).map((r) => r.session));
    if (has && (!has.videos.length || done.has('videos')) && (!has.concepts || done.has('concepts')) && (!has.techniques || done.has('techniques'))) {
      await train.markPrepared(c, userId, chapterId);
    }
  }

  /** Finishes the Videos session when this was the last published video still to watch. */
  async function finishVideos(c: PoolClient, userId: string, chapterId: string) {
    const ids = (await train.available(c, [chapterId])).get(chapterId)?.videos ?? [];
    const seen = await train.watchFor(c, userId, ids);
    if (ids.length && ids.every((id) => seen.get(id)?.completed_at)) await finish(c, userId, chapterId, 'videos');
  }

  /** A published video in a session that is open to this student. */
  async function studentVideo(userId: string, videoId: string) {
    const v = await train.findVideo(pool, videoId);
    if (!v?.published) throw notFound('That video isn’t here any more. Reload the page.');
    await openSession(userId, v.chapter_id, 'videos');
    return { chapterId: v.chapter_id, video: v.published };
  }

  /** Subject cards and chapter cards share this: how far along one chapter is. */
  function summary(c: OutlineChapter, has: Available | undefined, description: string, anyOrder: boolean, rows: SessionRow[], seen: Map<string, WatchRow>, prepared: Date | undefined) {
    const sessions = has ? sessionsOf(has, anyOrder, rows, seen) : [];
    const ready = sessions.filter((s) => s.ready);
    // each session is worth the same; Videos counts part way as they are watched
    const parts = ready.map((s) => (s.completedAt ? 1 : s.session === 'videos' && s.count ? (s.watched ?? 0) / s.count : 0));
    const last = [...rows].sort((a, b) => b.last_opened_at.getTime() - a.last_opened_at.getTime())[0];
    return {
      id: c.id, code: c.code, title: c.title, titleNe: c.titleNe, description, sessions,
      percent: prepared ? 100 : ready.length ? Math.round((parts.reduce((a, b) => a + b, 0) / ready.length) * 100) : 0,
      lastSession: last?.session ?? null, preparedAt: prepared?.toISOString() ?? null,
      status: !has ? 'soon' as const : prepared ? 'prepared' as const : last ? 'started' as const : 'new' as const,
    };
  }

  return {
    // ---- admin panel

    async overview(chapterId: string) {
      const { chapter, subject, grade } = await chapterAt(pool, chapterId);
      const [settings, videos, concepts, techniques, reviews] = await Promise.all([
        train.settings(pool, [chapterId]), train.listVideos(pool, chapterId),
        train.findReading(pool, chapterId, 'concepts'), train.findReading(pool, chapterId, 'techniques'), train.listReviews(pool, chapterId),
      ]);
      const state = (r: typeof concepts) => (!r ? 'empty' : !r.published ? 'draft' : JSON.stringify(r.draft) !== JSON.stringify(r.published) ? 'changed' : 'published');
      const blocks = (concepts?.draft as ConceptsDoc | undefined)?.blocks ?? [];
      return {
        chapter: { id: chapter.id, code: chapter.code, title: chapter.title },
        subject: { id: subject.id, name: subject.name, grade: grade.name },
        settings: settings.get(chapterId) ?? DEFAULTS,
        videos: videos.map(adminVideo),
        concepts: { state: state(concepts), blocks: blocks.length },
        techniques: { state: state(techniques), count: (techniques?.draft as TechniquesDoc | undefined)?.techniques.length ?? 0 },
        // a flagged block an editor has since deleted needs no decision
        reviews: reviews.flatMap((r) => {
          const block = blocks.find((b) => b.id === r.target_id);
          return block ? [{ id: r.id, from: r.source_title, note: r.review_note, block }] : [];
        }),
      };
    },

    async saveSettings(actor: Actor, chapterId: string, s: { description: string; anyOrder: boolean }, ip: string | null) {
      if (actor.role !== 'admin') throw forbidden(); // these reach students at once, so they need the role that may do both
      await chapterAt(pool, chapterId);
      await tx(pool, async (c) => {
        await train.saveSettings(c, chapterId, s, actor.id);
        await audit(c, { staffId: actor.id, action: 'training.settings', target: chapterId, detail: s, ip });
      });
      return this.overview(chapterId);
    },

    async reading(chapterId: string, session: ReadingSession) {
      const { chapter, subject, grade } = await chapterAt(pool, chapterId);
      const row = await train.findReading(pool, chapterId, session);
      return {
        session, chapter: { id: chapter.id, code: chapter.code, title: chapter.title }, subject: { id: subject.id, name: subject.name, grade: grade.name },
        draft: row?.draft ?? EMPTY[session], published: row?.published ?? null,
        changed: row ? JSON.stringify(row.draft) !== JSON.stringify(row.published) : false,
        draftAt: row?.draft_at.toISOString() ?? null, draftBy: row?.draft_by_name ?? null,
        publishedAt: row?.published_at?.toISOString() ?? null, publishedBy: row?.published_by_name ?? null,
      };
    },

    async saveReading(actor: Actor, chapterId: string, session: ReadingSession, doc: ReadingDoc, ip: string | null, seen?: string | null) {
      mustEdit(actor);
      await chapterAt(pool, chapterId);
      await tx(pool, async (c) => {
        mustBeCurrent((await train.findReading(c, chapterId, session, true))?.draft_at, seen);
        await train.saveReading(c, chapterId, session, doc, actor.id);
        await audit(c, { staffId: actor.id, action: 'training.save', target: chapterId, detail: { session }, ip });
      });
      return this.reading(chapterId, session);
    },

    async publishReading(actor: Actor, chapterId: string, session: ReadingSession, on: boolean, ip: string | null, seen?: string | null) {
      mustPublish(actor);
      await chapterAt(pool, chapterId);
      await tx(pool, async (c) => {
        const row = await train.findReading(c, chapterId, session, true);
        mustBeCurrent(row?.draft_at, seen);
        const problem = on ? readingProblem(row?.draft ?? EMPTY[session]) : null;
        if (problem) throw invalid(problem);
        await train.publishReading(c, chapterId, session, actor.id, on);
        await audit(c, { staffId: actor.id, action: on ? 'training.publish' : 'training.unpublish', target: chapterId, detail: { session }, ip });
      });
      return this.reading(chapterId, session);
    },

    async addVideo(actor: Actor, chapterId: string, v: VideoFields, ip: string | null) {
      mustEdit(actor);
      await chapterAt(pool, chapterId);
      await this.checkUpload(v.mediaId);
      await tx(pool, async (c) => {
        const id = await train.insertVideo(c, chapterId, v, actor.id);
        await audit(c, { staffId: actor.id, action: 'video.add', target: id, detail: { title: v.title }, ip });
      });
      return this.overview(chapterId);
    },

    async checkUpload(mediaId: string | null) {
      if (mediaId && (await findMedia(pool, mediaId))?.kind !== 'video') throw invalid('That upload isn’t a video.', 'mediaId');
    },

    async updateVideo(actor: Actor, id: string, v: VideoFields, ip: string | null) {
      mustEdit(actor);
      await this.checkUpload(v.mediaId);
      const chapterId = await tx(pool, async (c) => {
        const old = await videoOf(c, id);
        if (old.archived_at) throw invalid('This video is archived. Restore it first.');
        await train.updateVideo(c, id, v, actor.id);
        await audit(c, { staffId: actor.id, action: 'video.update', target: id, detail: { title: v.title }, ip });
        return old.chapter_id;
      });
      return this.overview(chapterId);
    },

    async moveVideo(actor: Actor, id: string, direction: 'up' | 'down', ip: string | null) {
      mustEdit(actor);
      const chapterId = await tx(pool, async (c) => {
        const { chapter_id } = await videoOf(c, id);
        const order = (await train.listVideos(c, chapter_id, true)).filter((v) => !v.archived_at).map((v) => v.id);
        const i = order.indexOf(id);
        const j = direction === 'up' ? i - 1 : i + 1;
        const other = order[j];
        if (i < 0) throw invalid('This video is archived. Restore it first.');
        if (other === undefined) return chapter_id;
        order[j] = id;
        order[i] = other;
        for (const [k, x] of order.entries()) await train.setVideoPosition(c, x, k + 1);
        await audit(c, { staffId: actor.id, action: 'video.move', target: id, detail: { direction }, ip });
        return chapter_id;
      });
      return this.overview(chapterId);
    },

    async publishVideo(actor: Actor, id: string, on: boolean, ip: string | null, seen?: string | null) {
      mustPublish(actor);
      const chapterId = await tx(pool, async (c) => {
        const v = await videoOf(c, id);
        mustBeCurrent(v.draft_at, seen);
        if (on && v.archived_at) throw invalid('This video is archived. Restore it first.');
        if (on && !v.media_id && !v.url) throw invalid(`“${v.title}” has no video yet. Upload one or add a link.`);
        await train.setVideoPublished(c, id, on ? { ...fields(v), position: v.position } : null, actor.id);
        await audit(c, { staffId: actor.id, action: on ? 'video.publish' : 'video.unpublish', target: id, detail: {}, ip });
        return v.chapter_id;
      });
      return this.overview(chapterId);
    },

    /** Publishes the order of the playlist: only the place of videos students already see changes. */
    async publishOrder(actor: Actor, chapterId: string, ip: string | null) {
      mustPublish(actor);
      await tx(pool, async (c) => {
        for (const v of await train.listVideos(c, chapterId, true)) {
          if (v.published) await train.setVideoPublished(c, v.id, { ...v.published, position: v.position }, actor.id);
        }
        await audit(c, { staffId: actor.id, action: 'video.order', target: chapterId, detail: {}, ip });
      });
      return this.overview(chapterId);
    },

    async archiveVideo(actor: Actor, id: string, archived: boolean, ip: string | null) {
      mustEdit(actor);
      const chapterId = await tx(pool, async (c) => {
        const v = await videoOf(c, id);
        if (archived && v.published) mustPublish(actor); // archiving also takes it away from students
        await train.setVideoArchived(c, id, archived);
        await audit(c, { staffId: actor.id, action: archived ? 'video.archive' : 'video.restore', target: id, detail: {}, ip });
        return v.chapter_id;
      });
      return this.overview(chapterId);
    },

    /** Settles a block the migration wasn't sure about: it stays in Concepts, or becomes a technique (in both drafts). */
    async review(actor: Actor, id: string, decision: 'keep' | 'technique', ip: string | null) {
      mustEdit(actor);
      const chapterId = await tx(pool, async (c) => {
        const r = await train.findReview(c, id);
        if (!r) throw notFound('Someone already settled this one. Reload the page.');
        if (decision === 'technique') {
          const concepts = (await train.findReading(c, r.chapter_id, 'concepts', true))?.draft as ConceptsDoc | undefined;
          const block = concepts?.blocks.find((b) => b.id === r.target_id);
          if (!concepts || !block) throw notFound('That block was removed from Concepts. Reload the page.');
          const { techniques } = ((await train.findReading(c, r.chapter_id, 'techniques', true))?.draft ?? EMPTY.techniques) as TechniquesDoc;
          const title = (block.type === 'example' && block.title.trim()) || r.source_title;
          await train.saveReading(c, r.chapter_id, 'techniques', { techniques: [...techniques, { id: `t${block.id.slice(-32)}`, title: title.slice(0, 160), when: '', blocks: [block] }] }, actor.id);
          await train.saveReading(c, r.chapter_id, 'concepts', { blocks: concepts.blocks.filter((b) => b !== block) }, actor.id);
        }
        await train.markReviewed(c, r.target_id, actor.id);
        await audit(c, { staffId: actor.id, action: 'training.review', target: r.chapter_id, detail: { block: r.target_id, decision }, ip });
        return r.chapter_id;
      });
      return this.overview(chapterId);
    },

    // ---- students

    async centre(userId: string) {
      const [me, grades, subjects, ready] = await Promise.all([studentOf(pool, userId), cur.listGrades(pool), cur.listSubjects(pool), train.readyChapters(pool)]);
      return {
        grade: me?.grade ?? null,
        grades: grades.filter((g) => !g.retired_at).map((g) => ({
          id: g.id, level: g.level, name: g.name, note: g.note,
          subjects: subjects.filter((s) => s.grade_id === g.id && !s.retired_at).map((s) => ({
            id: s.id, name: s.name, nameNe: s.name_ne, appKey: s.app_key, chapters: ready.get(s.id) ?? 0,
            mine: g.level === me?.grade && !!s.app_key && me.subjects.includes(s.app_key),
          })),
        })),
      };
    },

    async subject(userId: string, subjectId: string) {
      const subject = await cur.findSubject(pool, subjectId);
      const grade = subject && (await cur.findGrade(pool, subject.grade_id));
      if (!subject || !grade || subject.retired_at || grade.retired_at) throw notFound('That subject isn’t here.');
      const units: OutlineUnit[] = outline(await cur.listNodes(pool, subjectId));
      const ids = units.flatMap((u) => u.chapters.map((c) => c.id));
      const [has, rows, settings, prepared] = await Promise.all([train.available(pool, ids), train.sessionsFor(pool, userId, ids), train.settings(pool, ids), train.preparedAt(pool, userId, ids)]);
      const seen = await train.watchFor(pool, userId, [...has.values()].flatMap((h) => h.videos));
      return {
        subject: { id: subject.id, name: subject.name, nameNe: subject.name_ne, appKey: subject.app_key }, grade: { level: grade.level, name: grade.name },
        units: units.filter((u) => u.chapters.length).map((u) => ({
          id: u.id, title: u.title, titleNe: u.titleNe,
          chapters: u.chapters.map((c) => {
            const { description, anyOrder } = settings.get(c.id) ?? DEFAULTS;
            return summary(c, has.get(c.id), description, anyOrder, rows.filter((r) => r.chapter_id === c.id), seen, prepared.get(c.id));
          }),
        })),
      };
    },

    async chapter(userId: string, chapterId: string) {
      const at = await studentChapter(userId, chapterId);
      const [prepared, me, ready] = await Promise.all([train.preparedAt(pool, userId, [chapterId]), studentOf(pool, userId), train.available(pool, at.after.map((c) => c.id))]);
      const next = at.after.find((c) => ready.has(c.id));
      return {
        ...summary(at.chapter, at.has, at.description, at.anyOrder, at.rows, at.seen, prepared.get(chapterId)), anyOrder: at.anyOrder,
        subject: { id: at.subject.id, name: at.subject.name, nameNe: at.subject.name_ne, appKey: at.subject.app_key }, grade: { level: at.grade.level, name: at.grade.name },
        next: next ? { id: next.id, code: next.code, title: next.title } : null,
        // the subject's mountain, when it is one this student climbs
        mountain: me && me.grade === at.grade.level && at.subject.app_key && me.subjects.includes(at.subject.app_key) ? at.subject.app_key : null,
      };
    },

    async videos(userId: string, chapterId: string) {
      const at = await openSession(userId, chapterId, 'videos');
      await train.openSession(pool, userId, chapterId, 'videos');
      const rows = new Map((await train.listVideos(pool, chapterId)).map((v) => [v.id, v.published]));
      return {
        completedAt: at.state.completedAt,
        videos: at.has.videos.flatMap((id) => {
          const v = rows.get(id);
          const p = at.seen.get(id);
          return v ? [{
            id, title: v.title, description: v.description, mediaId: v.mediaId, url: v.url, duration: v.duration ?? p?.duration ?? null,
            position: p?.position ?? 0, watched: p?.watched ?? 0, completedAt: p?.completed_at?.toISOString() ?? null,
          }] : [];
        }),
      };
    },

    async read(userId: string, chapterId: string, session: ReadingSession) {
      const at = await openSession(userId, chapterId, session);
      await train.openSession(pool, userId, chapterId, session);
      return { completedAt: at.state.completedAt, doc: (await train.findReading(pool, chapterId, session))?.published ?? EMPTY[session] };
    },

    async finishReading(userId: string, chapterId: string, session: ReadingSession) {
      await openSession(userId, chapterId, session);
      await tx(pool, (c) => finish(c, userId, chapterId, session));
      return this.chapter(userId, chapterId);
    },

    // shortcut: trusts the player's own report of what was played; fine while videos earn no XP
    async watch(userId: string, videoId: string, w: Watch) {
      const { chapterId, video } = await studentVideo(userId, videoId);
      return tx(pool, async (c) => {
        const p = await train.addWatch(c, userId, videoId, w);
        // the player's own reading of the length beats a typed one; an uploaded or typed length still guards against a missing one
        const length = p.duration ?? video.duration;
        const done = !p.completed_at && length !== null && p.watched >= length * WATCHED;
        if (done) {
          await train.completeVideo(c, userId, videoId, 'watched');
          await finishVideos(c, userId, chapterId);
        }
        return { watched: p.watched, completed: done || p.completed_at !== null };
      });
    },

    /** "I've watched this", for links whose player may not report progress. Uploads are always followed. */
    async markWatched(userId: string, videoId: string) {
      const { chapterId, video } = await studentVideo(userId, videoId);
      if (!video.url) throw invalid('This video is marked as watched when you reach the end.');
      await tx(pool, async (c) => {
        await train.completeVideo(c, userId, videoId, 'marked');
        await finishVideos(c, userId, chapterId);
      });
      return { completed: true };
    },
  };
}

export type TrainingService = ReturnType<typeof createTrainingService>;
