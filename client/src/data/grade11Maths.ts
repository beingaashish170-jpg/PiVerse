/**
 * Grade 11 Mathematics (Mat. 401), chapters in the official order.
 * Source: CDC, Secondary Education Curriculum 2078, Mathematics, Grade 11 scope and sequence
 * https://www.moecdc.gov.np/storage/gallery/1672286726.pdf  (checked December 2026)
 * Unit 7 is a choice: Computational Methods or Mechanics.
 *
 * Levels per chapter are a product decision, not part of the curriculum; LEVELS_PER_CHAPTER is a starting value.
 */
export const LEVELS_PER_CHAPTER = 4;

export type UnitDef = { id: string; n: number; en: string; ne: string; hours: number; option?: string; chapters: { code: string; title: string }[] };

export const GRADE11_MATHS: UnitDef[] = [
  { id: 'algebra', n: 1, en: 'Algebra', ne: 'बीजगणित', hours: 44, chapters: [
    { code: '1.1', title: 'Logic and Set' }, { code: '1.2', title: 'Real numbers' }, { code: '1.3', title: 'Function' },
    { code: '1.4', title: 'Curve sketching' }, { code: '1.5', title: 'Sequence and series' }, { code: '1.6', title: 'Matrices and determinants' },
    { code: '1.7', title: 'Quadratic equation' }, { code: '1.8', title: 'Complex number' },
  ] },
  { id: 'trigonometry', n: 2, en: 'Trigonometry', ne: 'त्रिकोणमिति', hours: 12, chapters: [
    { code: '2.1', title: 'Inverse circular functions' }, { code: '2.2', title: 'Trigonometric equations and general values' },
  ] },
  { id: 'geometry', n: 3, en: 'Analytic Geometry', ne: 'विश्लेषणात्मक ज्यामिति', hours: 20, chapters: [
    { code: '3.1', title: 'Straight line' }, { code: '3.2', title: 'Pair of straight lines' }, { code: '3.3', title: 'Coordinates in space' },
  ] },
  { id: 'vectors', n: 4, en: 'Vectors', ne: 'भेक्टर', hours: 12, chapters: [{ code: '4.1', title: 'Vectors' }] },
  { id: 'statistics', n: 5, en: 'Statistics and Probability', ne: 'तथ्याङ्क र सम्भाव्यता', hours: 12, chapters: [
    { code: '5.1', title: 'Measure of dispersion' }, { code: '5.2', title: 'Probability' },
  ] },
  { id: 'calculus', n: 6, en: 'Calculus', ne: 'कलन', hours: 48, chapters: [
    { code: '6.1', title: 'Limits and continuity' }, { code: '6.2', title: 'Derivatives' }, { code: '6.3', title: 'Anti-derivatives' },
  ] },
  { id: 'computational', n: 7, en: 'Computational Methods', ne: 'गणनात्मक विधि', hours: 12, option: 'mechanics', chapters: [
    { code: '7.1', title: 'Numerical computation' }, { code: '7.2', title: 'Numerical integration' },
  ] },
  { id: 'mechanics', n: 7, en: 'Mechanics', ne: 'यान्त्रिकी', hours: 12, option: 'computational', chapters: [
    { code: '7.1', title: 'Statics' }, { code: '7.2', title: 'Dynamics' },
  ] },
];

/** The five steps inside every level (design document, Level player). */
export const LEVEL_STEPS = ['Theory', 'Video', 'Worked example', 'Practice', 'References'] as const;
export const BOSS_PASS_MARK = 70;
