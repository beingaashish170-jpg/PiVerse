import { useEffect, useReducer } from 'react';
import { levelFor, type SubjectId } from '../../data/curriculum';
import type { GuideId, Goal, SignupPayload, Stream } from '../auth/types';

export const STEPS = [
  { id: 'rider', en: 'You', ne: 'तपाईं' },
  { id: 'grade', en: 'Grade', ne: 'कक्षा' },
  { id: 'subjects', en: 'Subjects', ne: 'विषय' },
  { id: 'pace', en: 'Pace', ne: 'गति' },
  { id: 'account', en: 'Account', ne: 'खाता' },
  { id: 'warmup', en: 'First stop', ne: 'पहिलो स्टप' },
  { id: 'ticket', en: 'Ticket', ne: 'टिकट' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];

export type Draft = {
  guide?: GuideId;
  /** square JPEG data URL, resized in the browser; uploaded once the account exists */
  photo?: string;
  name: string;
  grade?: number;
  stream?: Stream;
  subjects: SubjectId[];
  /** YYYY-MM-DD */
  examDate?: string;
  examDateExact?: boolean;
  /** which "about N months" choice is on, for the UI only */
  examMonths?: number;
  goal?: Goal;
  email: string;
  /** optional Nepali mobile, saved on the profile only */
  phone: string;
  /** set once the account exists and a code was emailed; survives a refresh so the student lands back on the code box */
  pendingEmail?: string;
  /** never persisted */
  password: string;
  agreed: boolean;
};
type State = { step: number; dir: 1 | -1; draft: Draft; accountCreated: boolean };

type Action =
  | { type: 'set'; patch: Partial<Draft> }
  | { type: 'grade'; grade: number }
  | { type: 'stream'; stream: Stream }
  | { type: 'toggleSubject'; id: SubjectId }
  | { type: 'go'; step: number }
  | { type: 'next' } | { type: 'back' }
  | { type: 'accountCreated' };

const KEY = 'piverse:signup-draft';
const empty: Draft = { name: '', subjects: [], email: '', phone: '', password: '', agreed: false };

/** Subjects for a grade (and stream at +2). Compulsory ones come pre-selected: a smart default the student can change. */
export function subjectGroups(grade: number, stream?: Stream) {
  const level = levelFor(grade);
  if (level.id !== 'plus2') return level.groups;
  const keep = stream === 'management' ? 'Management stream' : stream === 'science' ? 'Science stream' : null;
  return level.groups.filter((g) => g.title === 'Compulsory' || g.title === keep);
}
const defaultsFor = (grade: number, stream?: Stream): SubjectId[] => {
  const groups = subjectGroups(grade, stream);
  const first = groups[0];
  return levelFor(grade).id === 'basic' ? [...first.subjects] : first.title === 'Compulsory' ? [...first.subjects] : [];
};

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'set': return { ...s, draft: { ...s.draft, ...a.patch } };
    case 'grade': {
      if (s.draft.grade === a.grade) return s;
      const plus2 = levelFor(a.grade).id === 'plus2';
      const stream = plus2 ? s.draft.stream : undefined;
      return { ...s, draft: { ...s.draft, grade: a.grade, stream, subjects: defaultsFor(a.grade, stream) } };
    }
    case 'stream': return { ...s, draft: { ...s.draft, stream: a.stream, subjects: defaultsFor(s.draft.grade!, a.stream) } };
    case 'toggleSubject': {
      const has = s.draft.subjects.includes(a.id);
      return { ...s, draft: { ...s.draft, subjects: has ? s.draft.subjects.filter((x) => x !== a.id) : [...s.draft.subjects, a.id] } };
    }
    case 'go': return { ...s, dir: a.step < s.step ? -1 : 1, step: a.step };
    case 'next': return { ...s, dir: 1, step: Math.min(STEPS.length - 1, s.step + 1) };
    case 'back': return { ...s, dir: -1, step: Math.max(s.accountCreated ? 5 : 0, s.step - 1) };
    case 'accountCreated': return { ...s, accountCreated: true, draft: { ...s.draft, password: '' } };
  }
}

function load(): State {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved?.draft) return { step: Math.min(saved.step ?? 0, 4), dir: 1, accountCreated: false, draft: { ...empty, ...saved.draft, password: '' } };
  } catch { /* ignore */ }
  return { step: 0, dir: 1, accountCreated: false, draft: empty };
}

/** The sign-up flow's state. The draft survives a refresh (without the password) until the account exists. */
export function useSignupFlow() {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try {
      if (state.accountCreated) sessionStorage.removeItem(KEY);
      else sessionStorage.setItem(KEY, JSON.stringify({ step: state.step, draft: { ...state.draft, password: '' } }));
    } catch { /* storage unavailable */ }
  }, [state]);
  return [state, dispatch] as const;
}

/** What a step needs before Continue is allowed. Returns a message for the first missing thing, or null. */
export function blocker(id: StepId, d: Draft): string | null {
  if (id === 'rider') return !d.guide ? 'Choose your character.' : null;
  if (id === 'grade') return !d.grade ? 'Pick your grade.' : null;
  if (id === 'subjects') {
    if (d.grade && levelFor(d.grade).id === 'plus2' && !d.stream) return 'Pick your stream.';
    return d.subjects.length ? null : 'Pick at least one subject.';
  }
  if (id === 'pace') return !d.examDate ? `Tell us when ${examName(d.grade)} is.` : !d.goal ? 'Pick what you are aiming for.' : null;
  return null;
}

export const toProfile = (d: Draft): SignupPayload['profile'] => ({
  guide: d.guide!, grade: d.grade!, stream: d.stream, subjects: d.subjects, examDate: d.examDate!, examDateExact: !!d.examDateExact, goal: d.goal!,
});

/** The board exam a grade sits, or null when the year ends in a school final exam. */
export const boardExam = (grade?: number) =>
  grade === 8 ? 'the Grade 8 BLE' : grade === 9 || grade === 10 ? 'SEE' : grade === 11 || grade === 12 ? 'the Grade 12 board exams' : null;
/** "SEE" / "your final exam", for sentences like "How long until …?" */
export const examName = (grade?: number) => boardExam(grade) ?? 'your final exam';

/** YYYY-MM-DD in the student's own time zone, `months` from today. */
export function isoInMonths(months: number, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth() + months, from.getDate());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Whole days from today to an ISO date (negative when it has passed). */
export const daysUntil = (iso: string, from = new Date()) =>
  Math.round((Date.parse(`${iso}T00:00:00`) - new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()) / 864e5);

export function goalOptions(grade?: number): { id: Goal; en: string; note: string }[] {
  const exam = boardExam(grade);
  return [
    { id: 'keep-up', en: 'Keep up with class', note: 'Learn each chapter as your school covers it.' },
    ...(exam ? [{ id: 'board-exam' as Goal, en: `Prepare for ${exam}`, note: 'More model questions and mock tests on your route.' }] : []),
    { id: 'catch-up', en: 'Catch up on old chapters', note: 'Start with the chapters you missed or found hard.' },
  ];
}
