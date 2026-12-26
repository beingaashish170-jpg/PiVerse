import type { RequestHandler } from 'express';
import { actorOf } from '../middleware/requireStaff.js';
import type { CurriculumService } from '../services/curriculumService.js';
import { idParam } from '../validators/adminSchemas.js';
import {
  gradeCreateSchema, gradeUpdateSchema, moveSchema, nodeCreateSchema, nodeUpdateSchema, subjectCreateSchema, subjectUpdateSchema,
} from '../validators/curriculumSchemas.js';

/** HTTP only for the curriculum pages: parse, call the service, respond. Every route needs a signed-in staff member. */
export function createCurriculumController(cur: CurriculumService) {
  const id = (p: Record<string, unknown>) => idParam.parse(p.id);
  const ip = (req: Parameters<RequestHandler>[0]) => req.ip ?? null;
  return {
    overview: async (_req, res) => {
      res.set('Cache-Control', 'no-store').json(await cur.overview());
    },
    createGrade: async (req, res) => {
      res.status(201).json(await cur.createGrade(actorOf(req), gradeCreateSchema.parse(req.body), ip(req)));
    },
    updateGrade: async (req, res) => {
      res.json(await cur.updateGrade(actorOf(req), id(req.params), gradeUpdateSchema.parse(req.body), ip(req)));
    },
    createSubject: async (req, res) => {
      const { gradeId, ...fields } = subjectCreateSchema.parse(req.body);
      res.status(201).json(await cur.createSubject(actorOf(req), gradeId, fields, ip(req)));
    },
    updateSubject: async (req, res) => {
      res.json(await cur.updateSubject(actorOf(req), id(req.params), subjectUpdateSchema.parse(req.body), ip(req)));
    },
    moveSubject: async (req, res) => {
      res.json(await cur.moveSubject(actorOf(req), id(req.params), moveSchema.parse(req.body).direction, ip(req)));
    },
    subject: async (req, res) => {
      res.set('Cache-Control', 'no-store').json(await cur.subject(id(req.params)));
    },
    createNode: async (req, res) => {
      res.status(201).json(await cur.createNode(actorOf(req), id(req.params), nodeCreateSchema.parse(req.body), ip(req)));
    },
    updateNode: async (req, res) => {
      res.json(await cur.updateNode(actorOf(req), id(req.params), nodeUpdateSchema.parse(req.body), ip(req)));
    },
    moveNode: async (req, res) => {
      res.json(await cur.moveNode(actorOf(req), id(req.params), moveSchema.parse(req.body).direction, ip(req)));
    },
  } satisfies Record<string, RequestHandler>;
}
