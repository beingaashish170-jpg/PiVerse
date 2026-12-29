/** The places around the PiVerse square, where each one leads, and what the guide says about it. */
export type PlaceId = 'board' | 'medals' | 'tea' | 'tickets' | 'office';

export const PLACES: { id: PlaceId; en: string; ne: string; to: string; says: string }[] = [
  { id: 'tickets', en: 'Bus driver', ne: 'चालक दाइ', to: '/piverse/trek', says: 'Tell him where to go: straight up a mountain, or to the Training Centre to prepare first.' },
  { id: 'board', en: 'Leaderboard', ne: 'अंक बोर्ड', to: '/piverse/leaderboard', says: 'See who is highest in your grade, where you stand, and what to climb next.' },
  { id: 'tea', en: 'Chiya pasal', ne: 'चिया पसल', to: '/piverse/chiya-pasal', says: 'Over a glass of chiya, ask your doubts and join study groups.' },
  { id: 'medals', en: 'Medal pasal', ne: 'पदक पसल', to: '/piverse/medals', says: 'Your stamps, rewards and achievements are kept safe here.' },
  { id: 'office', en: 'Office', ne: 'कार्यालय', to: '/piverse/office', says: 'Change your profile and photo, see your plan, or log out.' },
];

export const placeOf = (id: PlaceId) => PLACES.find((p) => p.id === id)!;

/** The exit gate is not a place to visit: going through it logs the student out. */
export const GATE = { en: 'Exit gate', ne: 'निकास', says: 'Leaving for today? Walk out through the gate to log out.' };

/** Where the bus goes, in the driver's words. */
export type Destination = 'trek' | 'training';
export const DESTINATIONS: Record<Destination, { en: string; ne: string; ask: string; does: string }> = {
  trek: {
    en: 'Direct Trek', ne: 'सिधै पदयात्रा',
    ask: 'Feeling confident? Want to head straight to the mountain and test your knowledge?',
    does: 'Skip the preparation and challenge yourself through questions, quizzes and progressively difficult mountain levels.',
  },
  training: {
    en: 'Training Centre', ne: 'तालिम केन्द्र',
    ask: 'Want to prepare before the trek? Let’s visit the training centre first.',
    does: 'Watch lessons, understand concepts and master techniques before taking on the mountain.',
  },
};
