import { SUBJECTS, type SubjectId } from '../../../../data/curriculum';
import { Student } from '../../../illustrations/Students';
import Words from '../Words';
import { anchor, useWorld } from '../../../../world/stage';

/** SEE as a constellation: one star per compulsory subject, drawn as a peak. viewBox 0 0 520 300. */
const SEE: { id: SubjectId; x: number; y: number; lx: number; ly: number }[] = [
  { id: 'nepali', x: 40, y: 236, lx: 0, ly: 30 },
  { id: 'english', x: 150, y: 140, lx: -10, ly: -22 },
  { id: 'maths', x: 262, y: 40, lx: 0, ly: -24 },
  { id: 'science', x: 372, y: 124, lx: 10, ly: -22 },
  { id: 'social', x: 480, y: 222, lx: 0, ly: 30 },
];
const LATER = [
  { id: 'neb', name: 'NEB', grade: 'Grades 11–12', text: 'Science and Management routes for the +2 board exams.', stars: [[10, 40], [34, 20], [56, 46], [84, 26]] },
  { id: 'ble', name: 'BLE', grade: 'Grade 8', text: 'Basic level routes, run by local governments.', stars: [[12, 30], [38, 48], [62, 18], [88, 40]] },
];

/** Stop 5, night. The open board exam lights up star by star; the others wait in the dark. */
export default function Exams({ active }: { active: boolean }) {
  const world = useWorld(); // there the constellation hangs in the real sky, and only its names are written here
  return (
    <div className={`dk-pane ex${active ? ' on' : ''}`}>
      <div className="ex-copy">
        <h2 className="dk-h"><Words text="Board exams," /> <span><Words text="one star at a time." start={260} /></span></h2>
        <p className="dk-ne dk-in" lang="ne" style={{ '--d': '560ms' } as React.CSSProperties}>बोर्ड परीक्षाको तयारी</p>
        <p className="dk-lead dk-in" style={{ '--d': '680ms' } as React.CSSProperties}>
          Every SEE subject is mapped chapter by chapter, so you can see what is done and what is left. Missed a star? That is the chapter to revise.
        </p>
        <ul className="ex-later">
          {LATER.map((r, i) => (
            <li key={r.id} className="dk-in" style={{ '--d': `${2600 + i * 140}ms` } as React.CSSProperties}>
              <svg viewBox="0 0 100 60" aria-hidden="true">
                <polyline points={r.stars.map(([x, y]) => `${x},${y}`).join(' ')} />
                {r.stars.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="2.4" />)}
              </svg>
              <div>
                <p className="ex-name"><b>{r.name}</b> <span>{r.grade}</span> <em className="dk-pill is-dark">Coming soon</em></p>
                <p className="ex-text">{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <figure className="ex-sky dk-in" style={{ '--d': '150ms' } as React.CSSProperties}>
        <figcaption><b>SEE</b> Grade 10 <em className="dk-pill is-open">Open now</em></figcaption>
        {world ? <ul className="ex-names" aria-label="The five compulsory subjects">{SEE.map((s, i) => <li key={s.id} ref={anchor(`star:${i}`)} className="pt"><span style={{ '--k': i } as React.CSSProperties}>{SUBJECTS[s.id].en}</span></li>)}</ul> : <svg viewBox="0 0 520 300" role="img" aria-label="The SEE constellation: Nepali, English, Mathematics, Science and Technology, and Social Studies">
          <polyline className="ex-line" pathLength={1} points={SEE.map((s) => `${s.x},${s.y}`).join(' ')} />
          {SEE.map((s, i) => (
            <g key={s.id} className="ex-star" transform={`translate(${s.x} ${s.y})`} style={{ '--k': i } as React.CSSProperties}>
              <circle className="glow" r="18" />
              <path className="core" d="M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3Z" />
              <text x={s.lx} y={s.ly} textAnchor={i === 0 ? 'start' : i === SEE.length - 1 ? 'end' : 'middle'} dx={i === 0 ? -12 : i === SEE.length - 1 ? 12 : 0}>{SUBJECTS[s.id].en}</text>
            </g>
          ))}
          <line className="ex-shoot" x1="0" y1="0" x2="70" y2="0" />
        </svg>}
        <div className="ex-watch" aria-hidden="true"><Student id="madhesi" /></div>
      </figure>
    </div>
  );
}
