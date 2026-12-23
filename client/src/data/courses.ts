import type { SubjectId } from './curriculum';
import { GRADE11_MATHS, type UnitDef } from './grade11Maths';

/**
 * Which subject-and-grade routes have their chapters written up. Each one becomes a mountain whose camps are its
 * chapters; any other subject still gets its mountain and Base Camp, but no camps until its chapters are added here.
 */
const COURSES: Partial<Record<`${SubjectId}-${number}`, UnitDef[]>> = { 'maths-11': GRADE11_MATHS };

export const courseFor = (subject: SubjectId, grade: number): UnitDef[] | null => COURSES[`${subject}-${grade}`] ?? null;
