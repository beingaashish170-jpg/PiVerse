import type { CSSProperties } from 'react';
import { SUBJECTS, type SubjectId, ne } from '../../data/curriculum';
import SubjectMark from '../landingpage/SubjectMark';

/** Each subject's ticket gets its own colour band, so the fan reads at a glance. */
const BAND = ['#D3283A', '#2F5BB7', '#2F9A5B', '#E08A1E', '#7A4A8E', '#1F8A8A', '#B3222A', '#4A6FA5'];

/**
 * The driver's fan of bus tickets: one for each subject the student picked at sign-up, for their grade. Paper
 * tickets with a perforated stub, a "पाइभर्स यातायात" header, the subject's mark and name, the grade and the
 * destination. Routes whose camps are ready say so; the others say their camps are still being built.
 * Picking one plays the handover (see .tk-fan.has-pick in piverse.css) and then calls onPick.
 */
export default function TicketFan({ subjects, grade, open: openSet, picked, onPick }: { subjects: SubjectId[]; grade: number; open: ReadonlySet<string>; picked: SubjectId | null; onPick: (s: SubjectId) => void }) {
  const n = subjects.length, mid = (n - 1) / 2, step = Math.min(9, 54 / Math.max(1, n - 1));
  return (
    // on narrow screens a ticket is about 30vw wide; the fan's spread shrinks so all n fit inside the screen
    <div className={`tk-fan${picked ? ' has-pick' : ''}`} style={{ '--n': n, '--spread-tall': `${Math.min(18.6, 52 / Math.max(1, n - 1)).toFixed(2)}vw` } as CSSProperties}>
      {/* the driver's hand, holding the fan at its pivot */}
      <svg className="tk-hand" viewBox="0 0 120 90" aria-hidden="true">
        <path d="M-10 90q20-40 60-46l30-6q14-2 16 8t-12 14l-18 6q30 4 34 14t-10 12l-40-2z" fill="#B07448" />
        <path d="M-20 90l10-30q20-14 40-10l-10 40z" fill="#B8863A" />
        <path d="M58 58q14 0 22 6M56 70q16 0 26 6" stroke="#8A5530" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
      {subjects.map((s, i) => {
        const open = openSet.has(s); // the subject has at least one published level (GET /learn/subjects)
        return (
          <button key={s} type="button" className={`tk${picked === s ? ' is-picked' : ''}`} disabled={!!picked} onClick={() => onPick(s)}
            style={{ '--a': `${(i - mid) * step}deg`, '--k': i - mid, '--band': BAND[i % BAND.length], '--i': i } as CSSProperties}
            aria-label={`${SUBJECTS[s].en}, Grade ${grade}${open ? '' : ', camps coming soon'}`}>
            <span className="tk-head"><span lang="ne">पाइभर्स यातायात</span><span>No. {String(grade).padStart(2, '0')}{String(i + 1).padStart(2, '0')}</span></span>
            <span className="tk-body">
              <SubjectMark id={s} />
              <b>{SUBJECTS[s].en}</b>
              <span lang="ne" className="tk-ne">{SUBJECTS[s].ne}</span>
              <span className="tk-meta"><span lang="ne">कक्षा {ne(grade)}</span> · Base Camp</span>
              <span className={`tk-state${open ? ' is-open' : ''}`}>{open ? 'Camps open' : 'Camps coming soon'}</span>
            </span>
            <span className="tk-stub" aria-hidden="true"><span>Rs. 0</span><i className="tk-hole" /></span>
            <span className="tk-stamp" aria-hidden="true"><span lang="ne">टिकट काटियो</span> ✓</span>
          </button>
        );
      })}
    </div>
  );
}
