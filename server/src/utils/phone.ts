/**
 * Nepali mobile numbers (NTC 984-986/974-976, Ncell 980-982/970-972, etc.: all start 96, 97 or 98 with 10 digits).
 * Accepts spaces, dashes and a +977 / 00977 / 977 prefix. Returns E.164 (+9779XXXXXXXX) or null.
 */
export function normalizeNepalPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, '').replace(/^(\+|00)?977/, '');
  return /^9[678]\d{8}$/.test(digits) ? `+977${digits}` : null;
}
