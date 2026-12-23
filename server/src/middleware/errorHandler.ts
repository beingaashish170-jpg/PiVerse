import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

type Body = { code: string; message: string; field?: string; requestId?: string };

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'not_found', 'Not found.'));
};

/** One response shape for every error. Unknown errors are logged and shown as a generic message, never a stack. */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const requestId = typeof req.id === 'object' ? undefined : String(req.id);
  let status = 500;
  let body: Body = { code: 'server', message: 'Something went wrong on our side. Please try again.' };

  if (err instanceof AppError) {
    status = err.status;
    body = { code: err.code, message: err.message, ...(err.field ? { field: err.field } : {}) };
  } else if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = issue?.path.join('.');
    status = 400;
    body = {
      code: 'validation',
      message: issue?.code === 'unrecognized_keys' ? 'The request has fields we don’t accept.' : (issue?.message ?? 'Check your details.'),
      ...(field ? { field } : {}),
    };
  } else if (isBodyParserError(err)) {
    status = err.status;
    body = { code: 'validation', message: err.status === 413 ? 'The request is too large.' : 'The request body is not valid JSON.' };
  }

  if (status >= 500) req.log.error({ err }, 'unhandled error');
  res.status(status).json({ ...body, ...(requestId ? { requestId } : {}) });
};

function isBodyParserError(err: unknown): err is { status: number; type: string } {
  return typeof err === 'object' && err !== null && 'type' in err && 'status' in err && typeof err.status === 'number' && err.status < 500;
}
