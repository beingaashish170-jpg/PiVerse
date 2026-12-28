import type { Request, RequestHandler } from 'express';
import { authOf } from '../middleware/requireAuth.js';
import { actorOf } from '../middleware/requireStaff.js';
import type { TrainingService } from '../services/trainingService.js';
import { idParam } from '../validators/adminSchemas.js';
import { moveSchema } from '../validators/curriculumSchemas.js';
import {
  archiveSchema, publishStateSchema, readingSession, reviewSchema, saveReadingSchema, trainingSettingsSchema, videoSchema, watchSchema,
} from '../validators/trainingSchemas.js';

const id = (req: Request) => idParam.parse(req.params.id);
const session = (req: Request) => readingSession.parse(req.params.session);
const ip = (req: Request) => req.ip ?? null;
const me = (req: Request) => authOf(req).userId;

/** The admin panel's Training Centre manager. */
export function createTrainingAdminController(t: TrainingService) {
  return {
    overview: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await t.overview(id(req)));
    },
    settings: async (req, res) => {
      res.json(await t.saveSettings(actorOf(req), id(req), trainingSettingsSchema.parse(req.body), ip(req)));
    },
    reading: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await t.reading(id(req), session(req)));
    },
    saveReading: async (req, res) => {
      const { doc, draftAt } = saveReadingSchema[session(req)].parse(req.body);
      res.json(await t.saveReading(actorOf(req), id(req), session(req), doc, ip(req), draftAt));
    },
    publishReading: async (req, res) => {
      const { published, draftAt } = publishStateSchema.parse(req.body);
      res.json(await t.publishReading(actorOf(req), id(req), session(req), published, ip(req), draftAt));
    },
    addVideo: async (req, res) => {
      res.status(201).json(await t.addVideo(actorOf(req), id(req), videoSchema.parse(req.body), ip(req)));
    },
    updateVideo: async (req, res) => {
      res.json(await t.updateVideo(actorOf(req), id(req), videoSchema.parse(req.body), ip(req)));
    },
    moveVideo: async (req, res) => {
      res.json(await t.moveVideo(actorOf(req), id(req), moveSchema.parse(req.body).direction, ip(req)));
    },
    publishVideo: async (req, res) => {
      const { published, draftAt } = publishStateSchema.parse(req.body);
      res.json(await t.publishVideo(actorOf(req), id(req), published, ip(req), draftAt));
    },
    publishOrder: async (req, res) => {
      res.json(await t.publishOrder(actorOf(req), id(req), ip(req)));
    },
    archiveVideo: async (req, res) => {
      res.json(await t.archiveVideo(actorOf(req), id(req), archiveSchema.parse(req.body).archived, ip(req)));
    },
    review: async (req, res) => {
      const reviewId = typeof req.params.id === 'string' && /^\d{1,18}$/.test(req.params.id) ? req.params.id : '0';
      res.json(await t.review(actorOf(req), reviewId, reviewSchema.parse(req.body).decision, ip(req)));
    },
  } satisfies Record<string, RequestHandler>;
}

/** Students in the Training Centre: grades and subjects, a chapter's sessions, and their progress through them. */
export function createTrainingController(t: TrainingService) {
  return {
    centre: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await t.centre(me(req)));
    },
    subject: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await t.subject(me(req), id(req)));
    },
    chapter: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await t.chapter(me(req), id(req)));
    },
    videos: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await t.videos(me(req), id(req)));
    },
    read: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await t.read(me(req), id(req), session(req)));
    },
    finishReading: async (req, res) => {
      res.json(await t.finishReading(me(req), id(req), session(req)));
    },
    watch: async (req, res) => {
      res.json(await t.watch(me(req), id(req), watchSchema.parse(req.body)));
    },
    markWatched: async (req, res) => {
      res.json(await t.markWatched(me(req), id(req)));
    },
  } satisfies Record<string, RequestHandler>;
}
