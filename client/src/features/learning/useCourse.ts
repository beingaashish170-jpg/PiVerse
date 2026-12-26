import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../auth/types';
import { learn, type Course } from './content';

/** A subject's camps and levels for the signed-in student, from the server, with loading and error states. */
export function useCourse(subject: string | undefined) {
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; data?: Course; error?: string }>({ status: 'loading' });
  const fetchCourse = useCallback(() => {
    if (!subject) return;
    learn.course(subject)
      .then((data) => setState({ status: 'ready', data }))
      .catch((e: unknown) => setState({ status: 'error', error: e instanceof ApiError ? e.message : 'Your camps didn’t load. Please try again.' }));
  }, [subject]);
  useEffect(fetchCourse, [fetchCourse]);
  const reload = useCallback(() => { setState((s) => ({ ...s, status: 'loading' })); fetchCourse(); }, [fetchCourse]);
  return { ...state, reload };
}
