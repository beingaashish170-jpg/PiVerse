import type { LevelState } from './api';

/** Where a piece of content stands, in the words the panel uses everywhere. */
export const STATE_WORDS: Record<LevelState, string> = { empty: 'Empty', draft: 'Draft, not published', changed: 'Changes not published', published: 'Published' };
