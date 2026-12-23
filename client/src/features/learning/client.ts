import type { LearningApi } from './learningApi';
import { createMockLearningApi } from './mockLearningApi';

/**
 * shortcut: the learning backend (GET /me/home) is not built yet, so Home keeps its beta data in this browser,
 * per signed-in student, even though accounts are real. Switch to createHttpLearningApi(base) when the server has it.
 */
export const learningApi: LearningApi = createMockLearningApi();
