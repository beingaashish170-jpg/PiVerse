/** Error codes the frontends understand. Keep in sync with client/src/features/auth/types.ts and admin/src/api.ts. */
export type ErrorCode =
  | 'email_taken'
  | 'invalid_credentials'
  | 'email_not_verified'
  | 'invalid_code'
  | 'validation'
  | 'unauthorized'
  | 'rate_limited'
  | 'csrf'
  | 'not_found'
  | 'forbidden'
  | 'account_disabled'
  | 'invalid_invite'
  | 'conflict'
  | 'server';

/** An error that is safe to show the client. Anything else becomes a generic 500. */
export class AppError extends Error {
  status: number;
  code: ErrorCode;
  field?: string;
  constructor(status: number, code: ErrorCode, message: string, field?: string) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export const invalidCode = () => new AppError(400, 'invalid_code', 'That code is wrong or has expired. Ask for a new one.', 'code');
export const unauthorized = () => new AppError(401, 'unauthorized', 'Please log in again.');
export const forbidden = () => new AppError(403, 'forbidden', 'Only an admin can do that.');
