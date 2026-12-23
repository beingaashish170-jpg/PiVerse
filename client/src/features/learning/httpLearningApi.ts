import { ApiError } from '../auth/types';
import type { LearningApi } from './learningApi';
import type { HomeData } from './types';

export function createHttpLearningApi(baseUrl: string): LearningApi {
  return {
    async getHome() {
      let res: Response;
      try { res = await fetch(`${baseUrl}/me/home`, { credentials: 'include' }); }
      catch { throw new ApiError('network', 'Could not reach PIVERSE. Check your connection and try again.'); }
      if (res.status === 401) throw new ApiError('unauthorized', 'Your session ended. Please log in again.');
      if (!res.ok) throw new ApiError('server', 'Your route didn’t load. Please try again.');
      return (await res.json()) as HomeData;
    },
  };
}
