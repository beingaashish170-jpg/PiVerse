import { useState, type CSSProperties } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import { guideOf } from '../../components/illustrations/studentIds';
import SubjectMark from '../../components/landingpage/SubjectMark';
import { prefersReduced } from '../../components/landingpage/motion';
import { GuideFigure } from '../../components/learning/Trail';
import CentreWorld from '../../components/training/CentreWorld';
import House from '../../components/training/House';
import { ne, SUBJECTS, type SubjectId } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import { training, type Centre } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { anchor, useWorld } from '../../world/stage';
import { doorOf, TRAINING_PLACE } from './place';

type Subject = Centre['grades'][number]['subjects'][number];
const COVERS = ['#B3222A', '#2F5BB7', '#2B7A4B', '#8A4B12', '#6B3F7D', '#17706F', '#17205A', '#7A4A36'];

/** The Training Centre (/piverse/training): a classroom door for each grade, and that grade's subjects as books on the shelf. */
export default function CentrePage() {
  const { user } = useAuth();
  const centre = useLoad('centre', training.centre, 'The Training Centre didn’t open. Please try again.');
  const [arrived] = useState(Boolean((useLocation().state as { arrive?: boolean } | null)?.arrive) && !prefersReduced());
  const [query, setQuery] = useSearchParams(); // the open door is in the address, so Back from a subject returns to it
  const world = useWorld();
  if (!user) return null;
  const grades = centre.data?.grades ?? [];
  const wanted = Number(query.get('grade')) || centre.data?.grade || 0;
  const grade = grades.find((g) => g.level === wanted) ?? grades.find((g) => g.level === centre.data?.grade) ?? grades[0];
  const has = (g: Centre['grades'][number]) => g.subjects.some((s) => s.chapters > 0);
  // the student's own subjects first, then what else is ready, then what is still being written
  const subjects = [...(grade?.subjects ?? [])].sort((a, b) => Number(b.mine) - Number(a.mine) || Number(b.chapters > 0) - Number(a.chapters > 0));
  // in the 3D valley the school stands above the page: each grade's sign is at its own classroom there, so no second school is drawn
  const onDoors = world && new Set(grades.map((g) => doorOf(g.level))).size === grades.length;
  const guide = guideOf(user.profile.guide), first = user.name.split(' ')[0];

  const doors = (
    <fieldset className={onDoors ? 'tr-signs' : 'tr-doors-row'} onFocus={onDoors ? () => window.scrollTo({ top: 0 }) : undefined /* the page may be scrolled over the signs */}>
      <legend className="sr-only">Choose a grade</legend>
      {grades.map((g) => (
        <label key={g.id} className={`dr${g.id === grade?.id ? ' is-open' : ''}${has(g) ? '' : ' is-empty'}${onDoors ? ' pin' : ''}`} ref={onDoors ? anchor(`door:${doorOf(g.level)}`) : undefined}>
          <input type="radio" name="grade" className="sr-only" checked={g.id === grade?.id} onChange={() => setQuery({ grade: String(g.level) }, { replace: true, state: null })} />
          {!onDoors && (
            <span className="dr-frame" aria-hidden="true">
              <span className="dr-in"><b>{ne(g.level)}</b><i /><i /></span>
              <span className="dr-leaf" /><span className="dr-leaf is-r" />
            </span>
          )}
          <span className="dr-sign"><b>{g.name}</b><small>{g.level === centre.data?.grade ? 'Your class' : has(g) ? g.note || 'Open' : 'Not ready yet'}</small></span>
        </label>
      ))}
    </fieldset>
  );

  return (
    <AppShell place={TRAINING_PLACE}>
      {onDoors && doors}
      <div className="lp tr is-centre">
        <CentreWorld shot="centre" grade={grade?.level} />
        {arrived && !world && <div className="tr-doors" aria-hidden="true"><i /><i /></div>}
        <header className="tr-head">
          <div>
            <h1 className="tr-h1">Training Centre <span lang="ne">तालिम केन्द्र</span></h1>
            <p className="tr-sub">Watch, read and practise the method here. Climb when you feel ready.</p>
          </div>
          <div className="tr-guide">
            <p className="gd-bubble"><b>{guide.title}</b> {!grade ? 'One moment, I’m opening the doors.' : has(grade) ? `Pick a book from the ${grade.name} shelf, ${first}.` : `The ${grade.name} classroom is still being set up.`}</p>
            <GuideFigure id={user.profile.guide} mood="wave" />
          </div>
        </header>

        {centre.status === 'error' && <p className="lp-err" role="alert">{centre.error} <button type="button" className="btn btn-line sm" onClick={centre.reload}>Try again</button></p>}
        {centre.status === 'loading' && !centre.data && <p className="lp-wait" role="status">Opening the Training Centre…</p>}
        {centre.data && !grade && <p className="lp-wait">No classrooms are open yet. Check back soon.</p>}

        {grade && (
          <>
            {!onDoors && <House className="tr-hall">{doors}</House>}

            <section className="tr-shelf" aria-labelledby="tr-shelf-h">
              <h2 id="tr-shelf-h" className="tr-h2">{grade.name} subjects</h2>
              {subjects.length === 0 && <p className="lp-wait">No subjects here yet.</p>}
              <ul className="sb-shelf" key={grade.id}>
                {subjects.map((s, i) => <li key={s.id} style={{ '--cover': COVERS[i % COVERS.length], '--i': Math.min(i, 5) } as CSSProperties}><Book s={s} /></li>)}
              </ul>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Book({ s }: { s: Subject }) {
  const inside = (
    <>
      {s.appKey && s.appKey in SUBJECTS ? <SubjectMark id={s.appKey as SubjectId} /> : <span className="smark" aria-hidden="true"><span>{[...s.name][0]}</span></span>}
      <b>{s.name}</b>
      {s.nameNe && <span className="sb-ne" lang="ne">{s.nameNe}</span>}
      <small>{s.chapters ? `${s.chapters} ${s.chapters === 1 ? 'chapter' : 'chapters'} ready` : 'Being written'}</small>
      {s.mine && <span className="sb-mark">Yours</span>}
    </>
  );
  return s.chapters ? <Link className="sb" to={`/piverse/training/subjects/${s.id}`}>{inside}</Link> : <div className="sb is-blank">{inside}</div>;
}
