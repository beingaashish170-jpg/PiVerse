import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { ApiError } from '../auth/types';
import { learningApi } from './client';
import type { HomeData } from './types';

/** Loads the Home data for the signed-in student, with explicit loading, error and ready states. */
export function useHome() {
  const { user } = useAuth();
  const id = user?.id;
  const dailyMinutes = user?.profile.dailyMinutes ?? 30;
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; data?: HomeData; error?: string }>({ status: 'loading' });
  const fetchHome = useCallback(() => {
    if (!id) return;
    learningApi.getHome({ id, dailyMinutes })
      .then((data) => setState({ status: 'ready', data }))
      .catch((e) => setState({ status: 'error', error: e instanceof ApiError ? e.message : 'Your route didn’t load. Please try again.' }));
  }, [id, dailyMinutes]);
  useEffect(fetchHome, [fetchHome]); // the state starts as 'loading', so the first load needs no setState of its own
  const reload = useCallback(() => { setState((s) => ({ ...s, status: 'loading' })); fetchHome(); }, [fetchHome]);
  return { ...state, reload };
}
