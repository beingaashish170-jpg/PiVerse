/**
 * Sample chapter routes for the "Ride a chapter" demo. Illustrative content written for the landing page:
 * short, checkable examples in four subjects so the same route is shown across the curriculum.
 */
export type Stage = 'theory' | 'video' | 'example' | 'practice' | 'test' | 'progress';
export const STAGES: { id: Stage; en: string; ne: string }[] = [
  { id: 'theory', en: 'Theory', ne: 'सिद्धान्त' },
  { id: 'video', en: 'Video', ne: 'भिडियो' },
  { id: 'example', en: 'Example', ne: 'उदाहरण' },
  { id: 'practice', en: 'Practice', ne: 'अभ्यास' },
  { id: 'test', en: 'Test', ne: 'परीक्षण' },
  { id: 'progress', en: 'Progress', ne: 'प्रगति' },
];

export type Chapter = {
  id: string;
  subject: string;
  grade: string;
  lang?: 'ne';
  topic: string;
  theory: string;
  formula: string;
  example: { q: string; steps: string[] };
  practice: { q: string; options: string[]; answer: number; why: string };
  test: { q: string; ok: boolean }[];
  next: string;
};

export const CHAPTERS: Chapter[] = [
  {
    id: 'science', subject: 'Science', grade: 'Grade 10', topic: 'Force and acceleration',
    theory: 'The net force on an object equals its mass multiplied by its acceleration. Double the force and the acceleration doubles too.',
    formula: 'F = m × a',
    example: { q: 'A 2 kg trolley accelerates at 3 m/s². What is the net force on it?', steps: ['Write what you know: m = 2 kg, a = 3 m/s²', 'Use F = m × a', 'F = 2 × 3 = 6 N'] },
    practice: { q: 'A 5 kg box accelerates at 2 m/s². What is the net force?', options: ['2.5 N', '7 N', '10 N', '25 N'], answer: 2, why: 'F = m × a = 5 × 2 = 10 N.' },
    test: [{ q: 'Unit of force', ok: true }, { q: 'Force on a 4 kg mass at 5 m/s²', ok: true }, { q: 'Mass from force and acceleration', ok: false }],
    next: 'Next stop: Gravity',
  },
  {
    id: 'nepali', subject: 'नेपाली', grade: 'कक्षा ९', lang: 'ne', topic: 'पर्यायवाची शब्द',
    theory: 'उस्तै अर्थ दिने फरक-फरक शब्दलाई पर्यायवाची शब्द भनिन्छ।',
    formula: 'पानी = जल = नीर',
    example: { q: '"आकाश" का पर्यायवाची शब्द लेख।', steps: ['अर्थ सोच: माथि देखिने खुला भाग', 'उस्तै अर्थ दिने शब्द खोज', 'आकाश = गगन, नभ, आसमान'] },
    practice: { q: '"सूर्य" को पर्यायवाची शब्द कुन हो?', options: ['चन्द्रमा', 'रवि', 'तारा', 'बादल'], answer: 1, why: 'रवि, दिनकर र भानु सबैले सूर्यलाई जनाउँछन्।' },
    test: [{ q: '"पृथ्वी" का पर्यायवाची', ok: true }, { q: '"घर" का पर्यायवाची', ok: false }, { q: '"फूल" का पर्यायवाची', ok: true }],
    next: 'अर्को स्टप: विपरीतार्थी शब्द',
  },
  {
    id: 'accounts', subject: 'Accountancy', grade: 'Grade 11', topic: 'The accounting equation',
    theory: 'Everything a business owns is paid for by someone: either its owner or its lenders. So assets always equal liabilities plus capital.',
    formula: 'Assets = Liabilities + Capital',
    example: { q: 'Sita opens a shop with Rs 50,000 of her own money and a Rs 20,000 bank loan. What are the total assets?', steps: ['Capital = Rs 50,000, Liabilities = Rs 20,000', 'Assets = Liabilities + Capital', 'Assets = 20,000 + 50,000 = Rs 70,000'] },
    practice: { q: 'Assets are Rs 90,000 and liabilities are Rs 30,000. What is the capital?', options: ['Rs 30,000', 'Rs 60,000', 'Rs 90,000', 'Rs 1,20,000'], answer: 1, why: 'Capital = Assets − Liabilities = 90,000 − 30,000 = Rs 60,000.' },
    test: [{ q: 'Effect of a cash purchase', ok: true }, { q: 'Capital from assets and liabilities', ok: true }, { q: 'Effect of drawings', ok: false }],
    next: 'Next stop: Journal entries',
  },
  {
    id: 'maths', subject: 'Mathematics', grade: 'Grade 10', topic: 'Algebraic identities',
    theory: 'The square of a sum expands to three terms. Learn the pattern once and you can simplify long expressions in a line.',
    formula: '(a + b)² = a² + 2ab + b²',
    example: { q: 'Simplify (a + b)² − (a − b)².', steps: ['(a + b)² = a² + 2ab + b²', '(a − b)² = a² − 2ab + b²', 'Subtract: a² and b² cancel, leaving 4ab'] },
    practice: { q: 'Simplify (x + 3)² − (x − 3)².', options: ['6x', '12x', '18', '2x² + 18'], answer: 1, why: '(x² + 6x + 9) − (x² − 6x + 9) = 12x.' },
    test: [{ q: 'Expand (2x + 1)²', ok: true }, { q: 'Factorise x² − 9', ok: true }, { q: 'Simplify (a − b)² + 4ab', ok: true }],
    next: 'Next stop: Indices',
  },
];
