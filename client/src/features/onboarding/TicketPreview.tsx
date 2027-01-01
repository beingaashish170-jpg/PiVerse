import type React from 'react';
import { SUBJECTS, ne } from '../../data/curriculum';
import { Student } from '../../components/illustrations/Students';
import { characterOf } from '../../components/illustrations/studentIds';
import { daysUntil, goalOptions, type Draft } from './flow';

const Blank = () => <span className="tk-blank" />;
/** Re-mounts (and so re-inks) whenever its text changes. */
const Ink = ({ k, children }: { k: string; children: React.ReactNode }) => <span className="tk-ink" key={k}>{children}</span>;

const when = (d: Draft) => {
  if (!d.examDate) return null;
  if (!d.examDateExact) return d.examMonths === 12 ? 'In about a year' : `In about ${d.examMonths ?? Math.max(1, Math.round(daysUntil(d.examDate) / 30))} month${d.examMonths === 1 ? '' : 's'}`;
  return new Date(`${d.examDate}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * The route ticket, filling in live as the student answers (the "afterimage" of the form).
 * The student's photo sits in the face box; their character rides along on the right edge.
 * Empty fields show a dashed blank; a field that changes re-inks.
 */
export default function TicketPreview({ d, xp, printed = false }: { d: Draft; xp?: number; printed?: boolean }) {
  const guide = d.guide ? characterOf(d.guide) : null;
  const goal = goalOptions(d.grade).find((g) => g.id === d.goal);
  const exam = when(d);
  const name = d.name.trim();
  return (
    <div className={`tpass${printed ? ' printed' : ''}`} aria-label="Your route ticket so far">
      <div className="tp-top">
        <span className="tp-brand">PIVERSE <span lang="ne">यात्रा टिकट</span></span>
        <span className="tp-no">Route {d.grade ? ne(d.grade) : '—'}</span>
      </div>
      <div className="tp-body">
        <div className="tp-face">
          {d.photo ? <img key={d.photo.length} className="tk-ink" src={d.photo} alt="" />
            : name ? <span className="tp-initial" aria-hidden="true">{[...name][0].toUpperCase()}</span>
            : <span className="tp-face-empty" />}
        </div>
        <dl className="tp-fields">
          <div><dt>Rider</dt><dd>{name ? <Ink k={name}>{name}</Ink> : <Blank />}</dd></div>
          <div><dt>Grade</dt><dd>{d.grade ? <Ink k={`g${d.grade}`}><span lang="ne">कक्षा {ne(d.grade)}</span>{d.stream && <span className="tp-stream"> · {d.stream === 'science' ? 'Science' : 'Management'}</span>}</Ink> : <Blank />}</dd></div>
          <div><dt>Exam</dt><dd>{exam ? <Ink k={exam}>{exam}</Ink> : <Blank />}</dd></div>
          <div><dt>Aim</dt><dd>{goal ? <Ink k={goal.id}>{goal.en}</Ink> : <Blank />}</dd></div>
          <div><dt>Character</dt><dd>{guide ? <Ink k={guide.id}>{guide.en}</Ink> : <Blank />}</dd></div>
        </dl>
        {guide && <span className="tp-guide" key={guide.id} aria-hidden="true"><Student id={guide.id} /></span>}
      </div>
      <div className="tp-subjects">
        {d.subjects.length ? d.subjects.map((s) => <span key={s} className="tp-chip">{SUBJECTS[s].en}</span>) : <><Blank /><Blank /><Blank /></>}
      </div>
      <div className="tp-foot">
        <span className="tp-perf" aria-hidden="true" />
        <span>{xp ? <b>{xp} XP</b> : 'Ready to board'}</span>
        {printed && <span className="tp-stamp">First ride</span>}
      </div>
    </div>
  );
}
