import type { SubjectId } from '../../data/curriculum';

/** One-colour monogram per subject. Letters where a letter says it best, small drawings otherwise. */
const SVG: Partial<Record<SubjectId, string>> = {
  science: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M12 4c4.4 0 8 3.6 8 8s-3.6 8-8 8-8-3.6-8-8M5 7.5c3-1.5 9.5 3 11.5 7.5M19 7.5c-3-1.5-9.5 3-11.5 7.5',
  social: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3',
  socialHv: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3',
  hpca: 'M12 3a9 9 0 0 0 0 18c1.2 0 2-.8 2-1.8 0-1.3-1-1.7-1-3 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6 17 3 12 3M7.5 11.5h.01M10 7.5h.01M15 7.5h.01',
  chemistry: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7 15h10',
  biology: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l8-8',
  economics: 'M4 20h16M7 16v-4M12 16V8M17 16V5',
  business: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  physics: 'M12 3v4M12 17v4M4.5 7.5l3 2M16.5 14.5l3 2M4.5 16.5l3-2M16.5 9.5l3-2M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
};
const TEXT: Partial<Record<SubjectId, { t: string; ne?: boolean }>> = {
  nepali: { t: 'क', ne: true }, english: { t: 'Aa' }, maths: { t: '÷×' }, optMaths: { t: 'f(x)' },
  computer: { t: '</>' }, accounts: { t: 'रु', ne: true }, accountancy: { t: 'रु', ne: true },
};

export default function SubjectMark({ id }: { id: SubjectId }) {
  const d = SVG[id];
  const t = TEXT[id];
  return (
    <span className={`smark sm-${id}`} aria-hidden="true">
      {d ? <svg viewBox="0 0 24 24"><path d={d} /></svg> : <span className={t?.ne ? 'sm-ne' : undefined}>{t?.t}</span>}
    </span>
  );
}
