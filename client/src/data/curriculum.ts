/**
 * Grade-wise subjects for the landing page's grade explorer.
 *
 * Sources (checked December 2026):
 * - CDC specification grids list: https://moecdc.gov.np/en/specification-grid
 *   (grids for Grades 4–12, e.g. "Grade 6–8 Social Studies and Human Values Education",
 *   "Grade 9–10 Compulsory English / Nepali / Mathematics", "Grade 10 Economics", "Grade 9–10 Optional Mathematics").
 * - CDC curriculum and textbook pages: https://moecdc.gov.np/category/course--g-/ , https://moecdc.gov.np/category/textbook--g-/
 * - CDC Computer Science Grade 9–10 curriculum: https://moecdc.gov.np/storage/gallery/1726386456.pdf
 * - NEB: SEE (Grade 10) and Grade 11–12 examinations; BLE (Grade 8) is run by local governments
 *   (NEB "Assessment Framework for Basic Level Examination", updated January 2025).
 *
 * Optional subjects and +2 streams vary by school, so they are shown as examples, not complete lists.
 */
export type SubjectId =
  | 'nepali' | 'english' | 'maths' | 'science' | 'social' | 'socialHv' | 'hpca'
  | 'optMaths' | 'computer' | 'accounts' | 'economics'
  | 'physics' | 'chemistry' | 'biology' | 'business' | 'accountancy';

export const SUBJECTS: Record<SubjectId, { en: string; ne: string }> = {
  nepali: { en: 'Nepali', ne: 'नेपाली' },
  english: { en: 'English', ne: 'अङ्ग्रेजी' },
  maths: { en: 'Mathematics', ne: 'गणित' },
  science: { en: 'Science and Technology', ne: 'विज्ञान तथा प्रविधि' },
  social: { en: 'Social Studies', ne: 'सामाजिक अध्ययन' },
  socialHv: { en: 'Social Studies and Human Values Education', ne: 'सामाजिक अध्ययन तथा मानवमूल्य शिक्षा' },
  hpca: { en: 'Health, Physical and Creative Arts', ne: 'स्वास्थ्य, शारीरिक तथा सिर्जनात्मक कला' },
  optMaths: { en: 'Optional Mathematics', ne: 'ऐच्छिक गणित' },
  computer: { en: 'Computer Science', ne: 'कम्प्युटर विज्ञान' },
  accounts: { en: 'Office Management and Accountancy', ne: 'कार्यालय व्यवस्थापन तथा लेखा' },
  economics: { en: 'Economics', ne: 'अर्थशास्त्र' },
  physics: { en: 'Physics', ne: 'भौतिक विज्ञान' },
  chemistry: { en: 'Chemistry', ne: 'रसायन विज्ञान' },
  biology: { en: 'Biology', ne: 'जीवविज्ञान' },
  business: { en: 'Business Studies', ne: 'व्यवसाय अध्ययन' },
  accountancy: { en: 'Accountancy', ne: 'लेखा' },
};

export type Group = { title: string; note?: string; subjects: SubjectId[] };
export type Level = { id: 'basic' | 'secondary' | 'plus2'; grades: number[]; groups: Group[]; exam?: Record<number, string> };

export const LEVELS: Level[] = [
  {
    id: 'basic',
    grades: [6, 7, 8],
    groups: [{ title: 'Subjects', subjects: ['nepali', 'english', 'maths', 'science', 'socialHv', 'hpca'] }],
    exam: { 8: 'Grade 8 ends with the Basic Level Examination (BLE), run by local governments.' },
  },
  {
    id: 'secondary',
    grades: [9, 10],
    groups: [
      { title: 'Compulsory', subjects: ['nepali', 'english', 'maths', 'science', 'social'] },
      { title: 'Optional', note: 'Examples. Your school offers its own choice.', subjects: ['optMaths', 'computer', 'economics', 'accounts'] },
    ],
    exam: { 10: 'Grade 10 ends with the Secondary Education Examination (SEE), run by NEB.' },
  },
  {
    id: 'plus2',
    grades: [11, 12],
    groups: [
      { title: 'Compulsory', note: 'Includes these. The full list differs by grade.', subjects: ['english', 'nepali'] },
      { title: 'Science stream', note: 'Examples', subjects: ['physics', 'chemistry', 'biology', 'maths', 'computer'] },
      { title: 'Management stream', note: 'Examples', subjects: ['accountancy', 'economics', 'business'] },
    ],
    exam: { 11: 'Grades 11 and 12 are examined by NEB.', 12: 'Grades 11 and 12 are examined by NEB.' },
  },
];

export const levelFor = (grade: number) => LEVELS.find((l) => l.grades.includes(grade))!;

/** Devanagari numerals for grade labels (कक्षा १०). */
export const ne = (n: number | string) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)]);

export const OFFICIAL = {
  cdc: 'https://moecdc.gov.np/',
  cdcCurriculum: 'https://moecdc.gov.np/category/course--g-/',
  cdcTextbooks: 'https://moecdc.gov.np/category/textbook--g-/',
  cdcGrids: 'https://moecdc.gov.np/en/specification-grid',
  neb: 'https://neb.gov.np/',
  see: 'https://see.gov.np/',
};
