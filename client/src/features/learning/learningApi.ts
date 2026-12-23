import type { HomeData } from './types';

/**
 * Contract for learning data. Suggested endpoints:
 *   GET /me/home   -> HomeData   (course structure with this student's progress, continue point, stats, recent activity)
 * More (chapters, levels, boss tests) will join this interface as those pages are built.
 */
/** Who the data is for. The real API knows this from the session cookie; the beta mock keys its local progress by it. */
export type Learner = { id: string; dailyMinutes: number };

export interface LearningApi {
  getHome(learner: Learner): Promise<HomeData>;
}
