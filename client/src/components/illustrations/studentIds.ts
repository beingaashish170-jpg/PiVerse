/** The four students from the landing page, west to east on the map. In the app each is a character: the student is the one they chose. */
export type StudentId = 'gurung' | 'bahun' | 'newar' | 'madhesi';
export const STUDENTS: StudentId[] = ['gurung', 'bahun', 'newar', 'madhesi'];

/** Who the student can be, told apart by what they wear. */
export const CHARACTERS: { id: StudentId; en: string; ne: string }[] = [
  { id: 'gurung', en: 'Velvet cholo and beads', ne: 'मखमली चोलो' },
  { id: 'bahun', en: 'Daura suruwal and topi', ne: 'दौरा सुरुवाल' },
  { id: 'newar', en: 'Haku patasi', ne: 'हाकु पटासी' },
  { id: 'madhesi', en: 'Kurta and gamchha', ne: 'कुर्ता र गम्छा' },
];
export const characterOf = (id: StudentId) => CHARACTERS.find((c) => c.id === id)!;

/** Who helps them along the way: a big sister or brother of the route, never the student's own character. */
export const helperOf = (me: StudentId): { id: StudentId; title: 'PI Didi' | 'PI Daju'; /** whose recordings speak for them */ voice: 'didi' | 'daju' } => (me === 'gurung' || me === 'newar' ? { id: 'bahun', title: 'PI Daju', voice: 'daju' } : { id: 'newar', title: 'PI Didi', voice: 'didi' });
