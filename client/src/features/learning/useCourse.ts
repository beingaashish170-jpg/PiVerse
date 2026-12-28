import { learn } from './content';
import { useLoad } from './useLoad';

/** A subject's camps and levels for the signed-in student, from the server. */
export const useCourse = (subject: string | undefined) => useLoad(subject, learn.course, 'Your camps didn’t load. Please try again.');
