import { useState } from 'react';
import { LEVELS, OFFICIAL, SUBJECTS, levelFor, ne } from '../../../../data/curriculum';
import SubjectMark from '../../SubjectMark';
import { prefersReduced } from '../../motion';
import Words from '../Words';
import { anchor, useWorld } from '../../../../world/stage';

const GRADES = LEVELS.flatMap((l) => l.grades);
/** What is open today (owner, Dec 2026): Grade 10 compulsory subjects. Everything else is labelled Coming soon. */
const OPEN_GRADE = 10;
const isOpen = (grade: number, group: string) => grade === OPEN_GRADE && group === 'Compulsory';
/** Same query as the one-page book in deck.css. */
const phone = () => window.matchMedia('(max-width: 760px), (max-width: 1024px) and (orientation: portrait), (orientation: landscape) and (max-height: 500px)').matches;

const Status = ({ grade }: { grade: number }) =>
  grade === OPEN_GRADE ? <span className="dk-pill is-open">Open now</span> : <span className="dk-pill">Coming soon</span>;

/** Left page: which grade this is, its board exam, and where the syllabus comes from. */
function LeftPage({ grade }: { grade: number }) {
  const exam = levelFor(grade).exam?.[grade];
  return (
    <div className="bk-in">
      <b className="bk-num" lang="ne" aria-hidden="true">{ne(grade)}</b>
      <p className="bk-title">Grade {grade}</p>
      <Status grade={grade} />
      {exam && <p className="bk-exam">{exam}</p>}
      <p className="bk-src">Subjects follow the <a href={OFFICIAL.cdcGrids} target="_blank" rel="noreferrer">CDC curriculum</a>.</p>
    </div>
  );
}

/** Right page: the grade's subjects, like a contents page. Further groups follow, or fold into one line on small screens. */
function RightPage({ grade }: { grade: number }) {
  const [first, ...rest] = levelFor(grade).groups;
  return (
    <div className="bk-in">
      <p className="bk-mini"><b>Grade {grade}</b> <Status grade={grade} /></p>
      {first && (
        <>
          <p className="bk-gt">{first.title}</p>
          <ol className="bk-list">
            {first.subjects.map((s) => (
              <li key={s} className={isOpen(grade, first.title) ? 'is-open' : ''}>
                <SubjectMark id={s} />
                <span><b>{SUBJECTS[s].en}</b><i lang="ne">{SUBJECTS[s].ne}</i></span>
                <em>{isOpen(grade, first.title) ? 'Open' : 'Soon'}</em>
              </li>
            ))}
          </ol>
        </>
      )}
      {rest.map((grp) => (
        <p key={grp.title} className="bk-more"><b>{grp.title}</b>{grp.note && <span> ({grp.note.replace(/\.$/, '')})</span>}: {grp.subjects.map((s) => SUBJECTS[s].en).join(', ')}</p>
      ))}
      {rest.length > 0 && <p className="bk-sum">+{rest.reduce((n, g) => n + g.subjects.length, 0)} more in {rest.map((g) => g.title.toLowerCase()).join(' and ')} · Coming soon</p>}
    </div>
  );
}

type Flip = { from: number; to: number; dir: 'fwd' | 'back' };

/** Stop 2, morning. Grades 6–12 as a range that grows taller; the syllabus is a book whose page turns with the grade. */
export default function Universe({ active }: { active: boolean }) {
  const world = useWorld(); // there the pages lie on the library's big book (valley.ts, onBook)
  const [grade, setGrade] = useState(OPEN_GRADE);
  const [flip, setFlip] = useState<Flip | null>(null);
  const [turns, setTurns] = useState(0); // restarts the turn when grades change quickly

  const choose = (g: number) => {
    if (g === grade) return;
    setGrade(g);
    if (prefersReduced()) { setFlip(null); return; }
    // a phone shows one page, so every change turns that page forward
    setFlip({ from: grade, to: g, dir: g > grade || phone() ? 'fwd' : 'back' });
    setTurns((n) => n + 1);
  };

  const pick = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const k = (i + d + GRADES.length) % GRADES.length;
    choose(GRADES[k]!);
    e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('.uni-g')[k]?.focus();
  };

  // while a page turns, the pages underneath show what the turn reveals
  const left = flip?.dir === 'fwd' ? flip.from : grade;
  const right = flip?.dir === 'back' ? flip.from : grade;

  return (
    <div className={`dk-pane uni${active ? ' on' : ''}`}>
      <div className="uni-left">
        <h2 className="dk-h"><Words text="Your syllabus," /> <span><Words text="peak by peak." start={300} /></span></h2>
        <p className="dk-ne dk-in" lang="ne" style={{ '--d': '600ms' } as React.CSSProperties}>कक्षा ६ देखि १२ सम्म, पाठ्यक्रम अनुसार।</p>

        <div className="uni-range" role="radiogroup" aria-label="Pick a grade">
          {GRADES.map((g, i) => (
            <button key={g} type="button" role="radio" aria-checked={g === grade}
              className={`uni-g${g === grade ? ' is-on' : ''}${g === OPEN_GRADE ? ' is-open' : ''}`}
              style={{ '--h': `${46 + i * 9}%`, '--d': `${700 + Math.round(110 * Math.sqrt(i))}ms` } as React.CSSProperties}
              onClick={() => choose(g)} onKeyDown={(e) => pick(e, i)} tabIndex={g === grade ? 0 : -1}
              aria-label={`Grade ${g}${g === OPEN_GRADE ? ', open now' : ''}`}>
              <span className="uni-peak" aria-hidden="true">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path className="uni-rock" d="M0 100 L50 0 L100 100Z" />
                  <path className="uni-face" d="M50 0 L100 100 L62 100Z" />
                  <path className="uni-snow" d="M50 0 L37 26 L45 22 L51 30 L57 21 L63 26Z" />
                </svg>
                <span className="uni-flag" />
              </span>
              <b lang="ne">{ne(g)}</b>
              <small>Grade {g}</small>
            </button>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">Grade {grade}: {grade === OPEN_GRADE ? 'open now' : 'coming soon'}.</p>
      <div ref={world ? anchor('book') : undefined} className="bk dk-in" style={{ '--d': '700ms' } as React.CSSProperties}>
        <div className="bk-page bk-left bk-static"><LeftPage grade={left} /></div>
        <div className="bk-page bk-right bk-static"><RightPage grade={right} /></div>
        {flip && (
          <div key={turns} className={`bk-leaf is-${flip.dir}`} aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) setFlip(null); }}>
            <div className={`bk-page bk-face bk-front ${flip.dir === 'fwd' ? 'bk-right' : 'bk-left'}`}>
              {flip.dir === 'fwd' ? <RightPage grade={flip.from} /> : <LeftPage grade={flip.from} />}
            </div>
            <div className={`bk-page bk-face bk-back ${flip.dir === 'fwd' ? 'bk-left' : 'bk-right'}`}>
              {flip.dir === 'fwd' ? <LeftPage grade={flip.to} /> : <RightPage grade={flip.to} />}
            </div>
          </div>
        )}
        <div className="bk-cover" aria-hidden="true"><img src="/images/PiVerseLogo.png" alt="" width="374" height="427" /><b lang="ne">कक्षा ६–१२</b></div>
        <span className="bk-spine" aria-hidden="true" />
      </div>
    </div>
  );
}
