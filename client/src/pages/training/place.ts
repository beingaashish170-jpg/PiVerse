/** Where the Training Centre sits in PiVerse: going back zooms out from the driver, who drives there. */
export const TRAINING_PLACE = { id: 'tickets', en: 'Training Centre', ne: 'तालिम केन्द्र' };

/** The 3D school has three classroom doors; grades 10, 11 and 12 have one each, and any other grade shares the nearest. */
export const doorOf = (grade: number) => Math.min(2, Math.max(0, grade - 10));
