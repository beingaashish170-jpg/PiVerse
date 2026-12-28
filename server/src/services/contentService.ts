import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Pool, PoolClient } from 'pg';
import { tx } from '../database/pool.js';
import * as attempts from '../repositories/attemptRepository.js';
import * as content from '../repositories/contentRepository.js';
import type { ProgressRow } from '../repositories/contentRepository.js';
import * as cur from '../repositories/curriculumRepository.js';
import { audit } from '../repositories/staffRepository.js';
import type { Storage } from '../storage/storage.js';
import { AppError } from '../utils/errors.js';
import type { Answer, LevelDoc, Question } from '../validators/contentSchemas.js';
import { grade, publicDoc, reveal, score, settingsOf, starsFor } from './grading.js';
import { findLevel, outline, type OutlineChapter, type OutlineUnit } from './levelOutline.js';
import type { Actor } from './staffService.js';

const invalid = (message: string, field?: string) => new AppError(400, 'validation', message, field);
const notFound = (message = 'Not found.') => new AppError(404, 'not_found', message);
const EMPTY: LevelDoc = { blocks: [] };

export const mustEdit = (a: Actor) => {
  if (a.role === 'reviewer') throw new AppError(403, 'forbidden', 'Reviewers check and publish content; an admin or editor writes it.');
};
export const mustPublish = (a: Actor) => {
  if (a.role === 'editor') throw new AppError(403, 'forbidden', 'An admin or reviewer publishes content, after checking it.');
};

/** Accepted uploads: what kind each is and its size limit (videos use MEDIA_MAX_VIDEO_MB). */
const TYPES: Record<string, { kind: 'image' | 'video' | 'file'; ext: string }> = {
  'image/jpeg': { kind: 'image', ext: '.jpg' }, 'image/png': { kind: 'image', ext: '.png' },
  'image/webp': { kind: 'image', ext: '.webp' }, 'image/gif': { kind: 'image', ext: '.gif' },
  'video/mp4': { kind: 'video', ext: '.mp4' }, 'video/webm': { kind: 'video', ext: '.webm' },
  'application/pdf': { kind: 'file', ext: '.pdf' },
};
const MB = 1024 * 1024;
const tooBig = (limit: number) => new AppError(413, 'validation', `That file is too big. The limit is ${Math.round(limit / MB)} MB.`);

/** Why a level can't be published yet, or null when it can. */
function publishProblem(doc: LevelDoc, final: boolean): string | null {
  if (doc.blocks.length === 0) return 'Add a question to this level before publishing it.';
  const { passPercent } = settingsOf(doc, final);
  if (passPercent > 0 && doc.blocks.every((b) => b.question.kind === 'written')) {
    return 'Written answers aren’t marked automatically, so nobody could earn the pass mark. Add a question that can be marked, or set the pass mark to 0.';
  }
  return null;
}

/** What a level's row on the mountain says about it. */
const facts = (doc: LevelDoc, final: boolean) => {
  const { difficulty, passPercent, xp } = settingsOf(doc, final);
  return { difficulty, passPercent, xp, questions: doc.blocks.length, marks: doc.blocks.reduce((sum, b) => sum + b.question.marks, 0) };
};

type LevelStatus = 'done' | 'current' | 'locked' | 'soon';
type CampStatus = 'done' | 'current' | 'locked' | 'soon';

/**
 * Where a student is on the mountain. Camps open in order; inside an open camp, levels open in order. Levels with
 * nothing published are "soon" and skipped, and a camp with nothing published is "soon" and doesn't block the next one.
 * A level is done once passed (many topic levels have a pass mark of 0, so finishing them is enough). A level can be set to
 * open without the ones before it. A camp is passed when its final level is passed (or,
 * while it has no final level yet, when every level is done). A camp stays passed when levels are added to it later,
 * and so does any camp before one the student has already started, so new content never locks anyone out.
 * Inside a passed camp, the new levels still open one at a time.
 */
export function climb(units: OutlineUnit[], docs: Map<string, LevelDoc>, progress: Map<string, ProgressRow>) {
  const chapters = units.flatMap((u) => u.chapters);
  const reached = chapters.findLastIndex((c) => c.levels.some((l) => progress.has(l.id))); // the furthest camp started
  let open = true;
  let index = -1;
  return units.map((u) => ({
    ...u,
    chapters: u.chapters.map((c) => {
      index += 1;
      const levels = c.levels.map((l) => {
        const doc = docs.get(l.id);
        const p = progress.get(l.id);
        return { ...l, ready: !!doc, done: p?.passed ?? false, stars: p?.stars ?? 0, best: p?.percent ?? null, free: !settingsOf(doc, l.final).needsPrevious, ...(doc && { assessment: facts(doc, l.final) }) };
      });
      const live = levels.filter((l) => l.ready);
      const final = live.find((l) => l.final);
      const passed = (final ? final.done : live.every((l) => l.done)) || index < reached;
      let status: CampStatus;
      if (live.length === 0) status = 'soon';
      else if (!open) status = 'locked';
      else if (passed) status = 'done';
      else { status = 'current'; open = false; }
      let found = false;
      return {
        id: c.id, code: c.code, title: c.title, titleNe: c.titleNe, status,
        levels: levels.map(({ done, free, ...l }) => {
          let s: LevelStatus;
          if (!l.ready) s = 'soon';
          else if (status === 'locked') s = 'locked';
          else if (done) s = 'done';
          else if (!found) { s = 'current'; found = true; }
          else if (free) s = 'current';
          else s = 'locked';
          return { ...l, status: s };
        }),
      };
    }),
  }));
}

export function createContentService(deps: { pool: Pool; storage: Storage; maxVideoBytes: number }) {
  const { pool, storage, maxVideoBytes } = deps;

  /** The level a node stands for, in its subject's live outline: a topic, or a chapter's final level. */
  async function locate(nodeId: string) {
    const node = await cur.findNode(pool, nodeId);
    if (!node) throw notFound();
    if (node.kind !== 'topic' && node.kind !== 'chapter') throw invalid('Only topics and chapters have levels.');
    const units = outline(await cur.listNodes(pool, node.subject_id));
    const at = findLevel(units, nodeId, node.kind === 'chapter');
    return { node, units, at };
  }

  /** A student's own subject, checked against their grade and the subjects they chose. */
  async function studentSubject(userId: string, appKey: string) {
    const me = await content.studentOf(pool, userId);
    if (!me?.subjects.includes(appKey)) throw notFound('That subject isn’t one of yours. You can change your subjects in Settings.');
    const subject = await content.findStudentSubject(pool, appKey, me.grade);
    return { me, subject };
  }

  async function studentClimb(userId: string, subjectId: string) {
    const units = outline(await cur.listNodes(pool, subjectId));
    const ids = units.flatMap((u) => u.chapters.flatMap((c) => c.levels.map((l) => l.id)));
    const [docs, progress] = await Promise.all([content.publishedDocs(pool, ids), content.progressFor(pool, userId, ids)]);
    return { units: climb(units, docs, progress), docs, progress };
  }

  /** The level a student asked for, if it is published and open to them. */
  async function studentLevel(userId: string, nodeId: string) {
    const node = await cur.findNode(pool, nodeId);
    if (!node || (node.kind !== 'topic' && node.kind !== 'chapter')) throw notFound();
    const subject = await cur.findSubject(pool, node.subject_id);
    const me = await content.studentOf(pool, userId);
    const grade = subject && (await cur.findGrade(pool, subject.grade_id));
    if (!subject || !me || !grade || grade.level !== me.grade || !me.subjects.includes(subject.app_key) || subject.retired_at || grade.retired_at) throw notFound();
    const { units, docs, progress } = await studentClimb(userId, subject.id);
    for (const u of units) for (const c of u.chapters) {
      const i = c.levels.findIndex((l) => l.id === nodeId && l.final === (node.kind === 'chapter'));
      const level = c.levels[i];
      if (!level) continue;
      const doc = docs.get(nodeId);
      if (!doc) throw notFound('This level isn’t ready yet. Check back soon.');
      if (level.status === 'locked') throw new AppError(403, 'forbidden', 'This level opens after the ones before it.');
      const next = c.levels.slice(i + 1).find((l) => l.ready) ?? null;
      return { subject, chapter: c as Omit<OutlineChapter, 'levels'> & { status: string }, level, doc, next, progress: progress.get(nodeId) ?? null };
    }
    throw notFound();
  }

  /** Refuses a write based on a draft older than the one saved now. `seen` undefined: the caller didn't say (scripts, tests). */
  async function mustBeCurrent(c: PoolClient, nodeId: string, seen: string | null | undefined, message: string) {
    if (seen === undefined) return;
    const now = await content.lockDraft(c, nodeId);
    if ((now && new Date(now).getTime()) !== (seen && new Date(seen).getTime())) throw new AppError(409, 'conflict', message);
  }

  return {
    // ---- admin panel

    async level(nodeId: string) {
      const { node, at } = await locate(nodeId);
      if (!at) throw invalid('This level is retired, or sits under something retired. Restore it on the outline first.');
      const row = await content.findContent(pool, nodeId);
      const states = await content.contentStates(pool, at.chapter.levels.map((l) => l.id));
      const subject = await cur.findSubject(pool, node.subject_id);
      const g = subject && (await cur.findGrade(pool, subject.grade_id));
      return {
        nodeId, code: at.level.code, title: at.level.title, final: at.level.final, settings: settingsOf(row?.draft, at.level.final),
        chapter: { id: at.chapter.id, code: at.chapter.code, title: at.chapter.title },
        subject: { id: node.subject_id, name: subject?.name ?? '', grade: g?.name ?? '' },
        draft: row?.draft ?? EMPTY, published: row?.published ?? null,
        changed: row ? JSON.stringify(row.draft) !== JSON.stringify(row.published) : false,
        draftAt: row?.draft_at.toISOString() ?? null, draftBy: row?.draft_by_name ?? null,
        publishedAt: row?.published_at?.toISOString() ?? null, publishedBy: row?.published_by_name ?? null,
        levels: at.chapter.levels.map((l) => {
          const s = states.get(l.id);
          return { id: l.id, code: l.code, title: l.title, final: l.final, state: !s ? 'empty' : !s.published ? 'draft' : s.changed ? 'changed' : 'published' };
        }),
      };
    },

    async saveDraft(actor: Actor, nodeId: string, doc: LevelDoc, ip: string | null, seen?: string | null) {
      mustEdit(actor);
      const { at } = await locate(nodeId);
      if (!at) throw invalid('This level is retired. Restore it on the outline first.');
      await tx(pool, async (c) => {
        await mustBeCurrent(c, nodeId, seen, 'Someone else saved this level after you opened it. Copy your changes, reload the page, and add them again.');
        await content.saveDraft(c, nodeId, doc, actor.id);
        await audit(c, { staffId: actor.id, action: 'content.save', target: nodeId, detail: { blocks: doc.blocks.length }, ip });
      });
      return this.level(nodeId);
    },

    async publish(actor: Actor, nodeId: string, ip: string | null, seen?: string | null) {
      mustPublish(actor);
      const { at } = await locate(nodeId);
      if (!at) throw invalid('This level is retired. Restore it on the outline first.');
      await tx(pool, async (c) => {
        await mustBeCurrent(c, nodeId, seen, 'This level changed after you opened it. Reload the page to see the latest draft before publishing it.');
        const row = await content.findContent(c, nodeId);
        const problem = publishProblem(row?.draft ?? EMPTY, at.level.final);
        if (problem) throw invalid(problem);
        await content.publish(c, nodeId, actor.id);
        await audit(c, { staffId: actor.id, action: 'content.publish', target: nodeId, detail: {}, ip });
      });
      return this.level(nodeId);
    },

    /** Streams an upload to a temporary file (stopping at the size limit), then into storage. */
    async upload(actor: Actor, file: { name: string; mime: string; length: number | null; body: Readable }, ip: string | null) {
      mustEdit(actor);
      const type = TYPES[file.mime];
      if (!type) throw invalid('Upload a JPG, PNG, WebP or GIF picture, an MP4 or WebM video, or a PDF.');
      const limit = type.kind === 'video' ? maxVideoBytes : type.kind === 'image' ? 15 * MB : 50 * MB;
      if (file.length !== null && file.length > limit) throw tooBig(limit);
      const id = randomUUID();
      const temp = join(tmpdir(), `piverse-upload-${id}`);
      let size = 0;
      const count = new Transform({
        transform(chunk: Buffer, _enc, done) {
          size += chunk.length;
          done(size > limit ? tooBig(limit) : null, chunk);
        },
      });
      try {
        await pipeline(file.body, count, createWriteStream(temp));
      } catch (err) {
        await unlink(temp).catch(() => undefined);
        throw err;
      }
      if (size === 0) {
        await unlink(temp).catch(() => undefined);
        throw invalid('That file is empty.');
      }
      const now = new Date();
      const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${id}${type.ext}`;
      const filename = (file.name.replace(/[\\/\0]/g, '').trim() || `upload${type.ext}`).slice(0, 200);
      await storage.put(key, temp, file.mime, size);
      await tx(pool, async (c) => {
        await content.insertMedia(c, { id, kind: type.kind, filename, mime: file.mime, size, key, by: actor.id });
        await audit(c, { staffId: actor.id, action: 'media.upload', target: id, detail: { kind: type.kind, size }, ip });
      });
      return { media: { id, kind: type.kind, filename, mime: file.mime, size, url: `/media/${id}` } };
    },

    async media(id: string) {
      const m = await content.findMedia(pool, id);
      if (!m) throw notFound();
      return { key: m.storage_key, mime: m.mime, filename: m.filename, inline: m.kind !== 'file' };
    },

    // ---- students

    async openSubjects(userId: string) {
      const me = await content.studentOf(pool, userId);
      return { open: me ? await content.openSubjects(pool, me.grade, me.subjects) : [] };
    },

    async course(userId: string, appKey: string) {
      const { subject } = await studentSubject(userId, appKey);
      if (!subject) return { xp: await attempts.xpOf(pool, userId), subject: null, units: [] }; // their grade has no such subject set up yet
      const [{ units }, xp] = await Promise.all([studentClimb(userId, subject.id), attempts.xpOf(pool, userId)]);
      return { xp, subject: { id: subject.id, name: subject.name, nameNe: subject.name_ne }, units: units.filter((u) => u.chapters.length > 0) };
    },

    async studentLevelView(userId: string, nodeId: string) {
      const l = await studentLevel(userId, nodeId);
      const open = await attempts.openAnswers(pool, userId, nodeId);
      return {
        id: l.level.id, code: l.level.code, title: l.level.title, final: l.level.final, ...facts(l.doc, l.level.final),
        chapter: { id: l.chapter.id, code: l.chapter.code, title: l.chapter.title },
        subject: { name: l.subject.name, appKey: l.subject.app_key },
        doc: publicDoc(l.doc), next: l.next && { id: l.next.id, code: l.next.code, title: l.next.title },
        progress: l.progress && { percent: l.progress.percent, stars: l.progress.stars, passed: l.progress.passed },
        // an attempt they left part way: their answers, and on a topic level how each was marked
        attempt: Object.fromEntries(l.doc.blocks.flatMap((b) => {
          const answer = open.get(b.id);
          return answer === undefined ? [] : [[b.id, { answer, ...(l.level.final ? {} : { checked: checked(b.question, answer) }) }]];
        })),
      };
    },

    /** Marks one answer of a topic level. The first answer counts: once the right answer has been shown, it can't be changed. */
    async check(userId: string, nodeId: string, questionId: string, answer: Answer) {
      const { doc, level } = await studentLevel(userId, nodeId);
      if (level.final) throw invalid('The final level is marked when you finish it.');
      const q = questionIn(doc, questionId);
      const first = await tx(pool, async (c) => attempts.recordFirst(c, await attempts.openAttempt(c, userId, nodeId), questionId, answer));
      return checked(q, first);
    },

    /** Keeps a final level's answer, so leaving and coming back loses nothing. Says nothing about whether it is right. */
    async saveAnswer(userId: string, nodeId: string, questionId: string, answer: Answer) {
      const { doc, level } = await studentLevel(userId, nodeId);
      if (!level.final) throw invalid('This level marks each answer as you go.');
      questionIn(doc, questionId);
      await tx(pool, async (c) => attempts.recordLatest(c, await attempts.openAttempt(c, userId, nodeId), questionId, answer));
    },

    async complete(userId: string, nodeId: string, answers: Record<string, Answer>) {
      const { level, doc } = await studentLevel(userId, nodeId).catch((err: unknown) => {
        if (err instanceof AppError && err.status === 403) throw invalid('This level isn’t open yet. Finish the levels before it first.');
        throw err;
      });
      const { passPercent, xp } = settingsOf(doc, level.final);
      return tx(pool, async (c) => {
        const attempt = await attempts.openAttempt(c, userId, nodeId);
        const saved = Object.fromEntries(await attempts.answersOf(c, attempt));
        // topic levels: an answer already marked stands. The final level: the paper as handed in.
        const paper = level.final ? { ...saved, ...answers } : { ...answers, ...saved };
        const s = score(doc, paper);
        const passed = s.percent >= passPercent;
        const stars = passed ? starsFor(s.percent) : 0;
        await attempts.markAnswers(c, attempt, doc.blocks.flatMap((b) => {
          const answer = paper[b.id];
          return answer === undefined ? [] : [{ questionId: b.id, answer, correct: s.results[b.id]?.correct ?? null, earned: s.results[b.id]?.earned ?? 0 }];
        }));
        const xpAwarded = passed ? await attempts.awardXp(c, userId, nodeId, attempt, xp) : 0;
        await attempts.submit(c, attempt, { ...s, stars, passed, xpAwarded });
        const best = await content.recordProgress(c, userId, nodeId, { percent: s.percent, stars, passed });
        const results = Object.fromEntries(doc.blocks.map((b) =>
          // a failed level shows only which answers were wrong (and what was already shown), so it can’t be passed by copying them on the retry
          [b.id, { correct: s.results[b.id]?.correct ?? null, ...(passed || (!level.final && paper[b.id] !== undefined) ? reveal(b.question) : {}) }]));
        return { percent: s.percent, earned: s.earned, possible: s.possible, passed, stars, best, results, xpAwarded, xp: await attempts.xpOf(c, userId) };
      });
    },

    async history(userId: string, nodeId: string) {
      await studentLevel(userId, nodeId);
      return { attempts: await attempts.history(pool, userId, nodeId) };
    },

    async xp(userId: string) {
      return { xp: await attempts.xpOf(pool, userId), awards: await attempts.awards(pool, userId) };
    },
  };
}

function questionIn(doc: LevelDoc, id: string): Question {
  const b = doc.blocks.find((x) => x.id === id);
  if (!b) throw notFound('That question isn’t in this level any more. Reload the page.');
  return b.question;
}
const checked = (q: Question, answer: Answer) => ({ correct: grade(q, answer).correct, ...reveal(q) });

export type ContentService = ReturnType<typeof createContentService>;
