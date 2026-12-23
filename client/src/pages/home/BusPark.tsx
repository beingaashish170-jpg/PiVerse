import { type KeyboardEvent, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import SubjectMark from '../../components/landingpage/SubjectMark';
import { LEVELS, SUBJECTS, levelFor, ne, type SubjectId } from '../../data/curriculum';

const GRADES = LEVELS.flatMap((l) => l.grades);
/** Only Grade 11 Mathematics is open in this release. */
export const isOpen = (grade: number, s: SubjectId) => grade === 11 && s === 'maths';

/**
 * The bus park: every grade's subjects as routes. Only Grade 11 Mathematics runs today; the rest are marked
 * "Coming soon" so students can see what PIVERSE is growing into.
 */
export default function BusPark({ grade: initial }: { grade: number }) {
  const [grade, setGrade] = useState(GRADES.includes(initial) ? initial : 11);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const i = (GRADES.indexOf(grade) + d + GRADES.length) % GRADES.length;
    setGrade(GRADES[i]); btns.current[i]?.focus();
  };
  const level = levelFor(grade);
  const subjects = [...new Set(level.groups.flatMap((g) => g.subjects))];
  return (
    <section className="park" aria-labelledby="park-h">
      <div className="park-head">
        <h2 id="park-h" className="h2">All routes</h2>
        <p className="park-p">Subjects for every grade, from the national curriculum. <b>Grade 11 Mathematics</b> is open now; more routes open one by one.</p>
      </div>
      <div className="tickets park-tickets" role="radiogroup" aria-label="Grade" onKeyDown={onKey}>
        {GRADES.map((g, i) => (
          <button key={g} ref={(el) => { btns.current[i] = el; }} type="button" role="radio" aria-checked={g === grade} tabIndex={g === grade ? 0 : -1} className="ticket" onClick={() => setGrade(g)}>
            <span className="tk-ne" lang="ne">कक्षा {ne(g)}</span><span className="tk-en">Grade {g}{g === 11 && <span className="tk-open"> · open</span>}</span>
          </button>
        ))}
      </div>
      <ul className="park-grid" key={grade}>
        {subjects.map((s, i) => {
          const open = isOpen(grade, s);
          const inner = (
            <>
              <SubjectMark id={s} />
              <span className="tile-txt"><b>{SUBJECTS[s].en}</b><span lang="ne">{SUBJECTS[s].ne}</span></span>
              <span className={`park-st${open ? ' is-open' : ''}`}>{open ? 'Open' : 'Coming soon'}</span>
            </>
          );
          return (
            <li key={s} style={{ animationDelay: `${i * 30}ms` }} className={open ? 'open' : 'soon'}>
              {open ? <Link to="/subjects/math" className="park-tile">{inner}</Link> : <div className="park-tile" aria-disabled="true">{inner}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
