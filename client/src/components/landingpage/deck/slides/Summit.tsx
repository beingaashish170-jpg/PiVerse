import { Link } from 'react-router-dom';
import { OFFICIAL } from '../../../../data/curriculum';
import { Student } from '../../../illustrations/Students';
import { STUDENTS } from '../../../illustrations/studentIds';
import Words from '../Words';

/** Stop 6, sunrise on the summit. One centred column (no overlapping layers), the crew cheering on either side. */
export default function Summit({ active }: { active: boolean }) {
  return (
    <div className={`dk-pane sum${active ? ' on' : ''}`}>
      <div className="sum-col">
        <div className="sum-emblem" aria-hidden="true">
          <span className="sum-rays">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--k': i } as React.CSSProperties} />)}</span>
          <img src="/images/PiVerseLogo.png" alt="" width="374" height="427" />
        </div>
        <h2 className="sum-h"><Words text="Top of the world." start={350} /> <span><Words text="Top of the class." start={700} /></span></h2>
        <p className="sum-ne dk-in" lang="ne" style={{ '--d': '1050ms' } as React.CSSProperties}>संसारको शिखर, कक्षाको शिखर।</p>
        <div className="sum-actions dk-in" style={{ '--d': '1200ms' } as React.CSSProperties}>
          <Link to="/signup" className="sum-go">Start learning<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></Link>
          <Link to="/login" className="sum-login">I have an account</Link>
        </div>
        <p className="sum-catch dk-in" style={{ '--d': '1450ms' } as React.CSSProperties}>Your first chapter is one click away.</p>
        <p className="sum-foot dk-in" style={{ '--d': '1600ms' } as React.CSSProperties}>
          PIVERSE by Pi Educations · Curriculum by <a href={OFFICIAL.cdc} target="_blank" rel="noreferrer">CDC</a> · Board exams by <a href={OFFICIAL.neb} target="_blank" rel="noreferrer">NEB</a>
        </p>
      </div>

      <ul className="sum-crew" aria-hidden="true">
        {STUDENTS.map((id, i) => <li key={id} style={{ '--d': `${900 + [0, 140, 60, 200][i]!}ms` } as React.CSSProperties}><Student id={id} /></li>)}
      </ul>

    </div>
  );
}
