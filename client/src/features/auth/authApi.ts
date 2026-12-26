import type { LoginPayload, SignupPayload, User } from './types';

/**
 * The contract between the app and the backend (server/, see server/README.md for request and response details).
 *   GET  /auth/csrf                                         -> { csrfToken }
 *   POST /auth/signup             SignupPayload             -> 201 { email }      (emails a 6-digit code)
 *   POST /auth/verify-email       { email, code }           -> { user } + cookies
 *   POST /auth/resend-verification { email }                -> 204
 *   POST /auth/login              LoginPayload              -> { user } + cookies | 401 invalid_credentials | 403 email_not_verified
 *   POST /auth/refresh                                      -> { user } + new cookies | 401
 *   POST /auth/logout                                       -> 204
 *   GET  /auth/me                                           -> { user } | 401
 *   PUT  /auth/me/photo           image/jpeg body (≤ 64 KB) -> { user }
 *   POST /auth/forgot-password    { email }                 -> 204 (always)
 *   POST /auth/verify-reset-code  { email, code }           -> { resetToken }
 *   POST /auth/reset-password     { resetToken, password }  -> 204 (signs out every device)
 * Tokens live in HttpOnly cookies; this app never sees or stores them.
 */
export interface AuthApi {
  signup(p: SignupPayload): Promise<{ email: string }>;
  verifyEmail(email: string, code: string): Promise<User>;
  resendVerification(email: string): Promise<void>;
  login(p: LoginPayload): Promise<User>;
  logout(): Promise<void>;
  me(): Promise<User | null>;
  setPhoto(jpeg: Blob): Promise<User>;
  forgotPassword(email: string): Promise<void>;
  verifyResetCode(email: string, code: string): Promise<string>;
  resetPassword(resetToken: string, password: string): Promise<void>;
  /** Any other API call, with the same cookies, CSRF token and session refresh (used by the learning pages). */
  call<T>(path: string, body?: unknown): Promise<T>;
}
