import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../auth/types';
import { learningApi } from './client';
import type { HomeData } from './types';

/** Loads the Home data for the signed-in student, with explicit loading, error and ready states. */
export function useHome() {
  const { user } = useAuth();
  const id = user?.id;
  const dailyMinutes = user?.profile.dailyMinutes ?? 30;
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; data?: HomeData; error?: string }>({ status: 'loading' });
  const load = useCallback(() => {
    if (!id) return;
    setState((s) => ({ ...s, status: 'loading' }));
    learningApi.getHome({ id, dailyMinutes })
      .then((data) => setState({ status: 'ready', data }))
      .catch((e) => setState({ status: 'error', error: e instanceof ApiError ? e.message : 'Your route didn’t load. Please try again.' }));
  }, [id, dailyMinutes]);
  useEffect(load, [load]);
  return { ...state, reload: load };
}
