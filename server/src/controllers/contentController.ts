import type { Request, RequestHandler } from 'express';
import { authOf } from '../middleware/requireAuth.js';
import { actorOf } from '../middleware/requireStaff.js';
import type { ContentService } from '../services/contentService.js';
import type { Storage } from '../storage/storage.js';
import { idParam } from '../validators/adminSchemas.js';
import { checkSchema, completeSchema, publishSchema, saveDraftSchema } from '../validators/contentSchemas.js';

const id = (req: Request) => idParam.parse(req.params.id);
const ip = (req: Request) => req.ip ?? null;

/** The admin panel's level editor and uploads. */
export function createContentController(content: ContentService) {
  return {
    level: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await content.level(id(req)));
    },
    saveDraft: async (req, res) => {
      const body = saveDraftSchema.parse(req.body);
      res.json(await content.saveDraft(actorOf(req), id(req), body.doc, ip(req), body.draftAt));
    },
    publish: async (req, res) => {
      res.json(await content.publish(actorOf(req), id(req), ip(req), publishSchema.parse(req.body ?? {}).draftAt));
    },
    // the file arrives as the raw request body: Content-Type says what it is, ?name= what it was called
    upload: async (req, res) => {
      const length = Number(req.get('content-length'));
      const name = typeof req.query.name === 'string' ? req.query.name : '';
      const mime = (req.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
      res.status(201).json(await content.upload(actorOf(req), { name, mime, length: Number.isFinite(length) ? length : null, body: req }, ip(req)));
    },
  } satisfies Record<string, RequestHandler>;
}

/** Students: their subject's camps and levels, a level to learn from, answer checks and finishing a level. */
export function createLearnController(content: ContentService) {
  return {
    openSubjects: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await content.openSubjects(authOf(req).userId));
    },
    course: async (req, res) => {
      const key = typeof req.params.key === 'string' ? req.params.key : '';
      res.set('Cache-Control', 'no-store').json(await content.course(authOf(req).userId, key));
    },
    level: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await content.studentLevelView(authOf(req).userId, id(req)));
    },
    check: async (req, res) => {
      const { questionId, answer } = checkSchema.parse(req.body);
      res.json(await content.check(authOf(req).userId, id(req), questionId, answer));
    },
    saveAnswer: async (req, res) => {
      const { questionId, answer } = checkSchema.parse(req.body);
      await content.saveAnswer(authOf(req).userId, id(req), questionId, answer);
      res.status(204).end();
    },
    history: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await content.history(authOf(req).userId, id(req)));
    },
    xp: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await content.xp(authOf(req).userId));
    },
    complete: async (req, res) => {
      res.json(await content.complete(authOf(req).userId, id(req), completeSchema.parse(req.body).answers));
    },
  } satisfies Record<string, RequestHandler>;
}

/** Uploaded files, for the student app and the admin preview. Ids are random, so links can't be guessed. */
export function mediaHandler(content: ContentService, storage: Storage): RequestHandler {
  return async (req, res) => {
    const file = await content.media(id(req));
    res.set('Cross-Origin-Resource-Policy', 'cross-origin'); // shown on the student app's origin, not the API's
    await storage.serve(res, file.key, file);
  };
}
