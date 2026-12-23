/** Pure checks shared by every form. Each returns an error message, or null when the value is fine. The server checks again. */
export const validateName = (v: string) =>
  v.trim().length < 2 ? 'Enter the name you want on your route pass.' : v.trim().length > 40 ? 'Keep it under 40 characters.' : null;

export const normalizeEmail = (v: string) => v.trim().toLowerCase();

export const validateEmail = (v: string) =>
  !v.trim() ? 'Enter your email.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'Enter a valid email, like you@example.com.';

/** Optional Nepali mobile: empty is fine; otherwise 98/97/96 + 8 digits, with or without +977. */
export function validatePhone(v: string) {
  if (!v.trim()) return null;
  const digits = v.replace(/[\s\-()]/g, '').replace(/^(\+|00)?977/, '');
  return /^9[678]\d{8}$/.test(digits) ? null : 'Use a Nepali mobile number, like 98XXXXXXXX.';
}

export function passwordChecks(v: string) {
  return [
    { ok: v.length >= 8, label: 'At least 8 characters' },
    { ok: /[A-Za-z]/.test(v) && /\d/.test(v), label: 'Letters and a number' },
  ];
}
export const validatePassword = (v: string) =>
  v.length > 128 ? 'Use at most 128 characters.' : passwordChecks(v).every((c) => c.ok) ? null : 'Use at least 8 characters with letters and a number.';

export const validateCode = (v: string) => (/^\d{6}$/.test(v.trim()) ? null : 'Enter the 6-digit code from your email.');
