/** The four students from the landing page, west to east on the map. In the app they are the guides. */
export type StudentId = 'gurung' | 'bahun' | 'newar' | 'madhesi';
export const STUDENTS: StudentId[] = ['gurung', 'bahun', 'newar', 'madhesi'];

/** Each guide is a big sister or brother on the route: PI Didi or PI Daju. */
export const GUIDES: { id: StudentId; title: 'PI Didi' | 'PI Daju'; ne: string }[] = [
  { id: 'gurung', title: 'PI Didi', ne: 'पाइ दिदी' },
  { id: 'bahun', title: 'PI Daju', ne: 'पाइ दाजु' },
  { id: 'newar', title: 'PI Didi', ne: 'पाइ दिदी' },
  { id: 'madhesi', title: 'PI Daju', ne: 'पाइ दाजु' },
];
export const guideOf = (id: StudentId) => GUIDES.find((g) => g.id === id)!;
