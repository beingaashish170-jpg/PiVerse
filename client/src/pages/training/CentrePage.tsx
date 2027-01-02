import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon from '../../components/app/Icon';
import { helperOf } from '../../components/illustrations/studentIds';
import { prefersReduced } from '../../components/landingpage/motion';
import Book, { type Subject } from '../../components/training/Book';
import CentreWorld from '../../components/training/CentreWorld';
import Guide from '../../components/training/Guide';
import House from '../../components/training/House';
import { ne } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import { training, type Centre } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';
import { anchor, useWorld } from '../../world/stage';
import { doorOf, TRAINING_PLACE } from './place';

type Grade = Centre['grades'][number];
const has = (g: Grade) => g.subjects.some((s) => s.chapters > 0);

/**
 * The Training Centre. /piverse/training is the courtyard, with a classroom door for each grade; ?grade=10 is inside that
 * classroom, where its subjects stand on the shelf. Both are one page, so the browser's Back walks out of the classroom.
 */
export default function CentrePage() {
  const { user } = useAuth();
  const centre = useLoad('centre', training.centre, 'The Training Centre didn’t open. Please try again.');
  const [query] = useSearchParams();
  if (!user) return null;
  const grades = centre.data?.grades ?? [], level = Number(query.get('grade')), grade = grades.find((g) => g.level === level);
  const within = query.has('grade') && (!centre.data || grade); // a grade nobody has heard of: the courtyard
  const trouble = (
    <>
      {centre.status === 'error' && <p className="lp-err" role="alert">{centre.error} <button type="button" className="btn btn-line sm" onClick={centre.reload}>Try again</button></p>}
      {centre.status === 'loading' && !centre.data && <p className="lp-wait" role="status">Opening the Training Centre…</p>}
      {centre.data && !grades.length && <p className="lp-wait">No classrooms are open yet. Check back soon.</p>}
    </>
  );
  return (
    <AppShell place={TRAINING_PLACE}>
      {within ? <Classroom grade={grade} level={level} mine={centre.data?.grade === level}>{trouble}</Classroom> : <Courtyard grades={grades} mine={centre.data?.grade ?? null}>{trouble}</Courtyard>}
    </AppShell>
  );
}

/** Outside the school: which classroom? */
function Courtyard({ grades, mine, children }: { grades: Grade[]; mine: number | null; children: React.ReactNode }) {
  const { user } = useAuth();
  const [look, setLook] = useState<number | null>(null);
  const [arrived] = useState(Boolean((useLocation().state as { arrive?: boolean } | null)?.arrive) && !prefersReduced());
  const world = useWorld();
  // each grade's sign hangs at its own classroom in the 3D school, unless two grades would share a door
  const onDoors = world && new Set(grades.map((g) => doorOf(g.level))).size === grades.length;
  const at = grades.find((g) => g.level === (look ?? mine)), guide = helperOf(user!.profile.guide), first = user!.name.split(' ')[0];
  const doors = grades.length > 0 && (
    <nav className={onDoors ? 'tr-signs' : 'tr-doors-row'} aria-label="Choose a classroom">
      {grades.map((g) => (
        <Link key={g.id} to={`/piverse/training?grade=${g.level}`} state={{ walkin: true }} className={`dr${g.level === at?.level ? ' is-near' : ''}${g.level === mine ? ' is-mine' : ''}${has(g) ? '' : ' is-empty'}${onDoors ? ' pin' : ''}`} ref={onDoors ? anchor(`door:${doorOf(g.level)}`) : undefined}
          onPointerEnter={() => setLook(g.level)} onPointerLeave={() => setLook(null)} onFocus={() => setLook(g.level)} onBlur={() => setLook(null)}>
          {!onDoors && (
            <span className="dr-frame" aria-hidden="true">
              <span className="dr-in"><b>{ne(g.level)}</b><i /><i /></span>
              <span className="dr-leaf" /><span className="dr-leaf is-r" />
            </span>
          )}
          <span className="dr-sign"><b>{g.name}</b><small>{g.level === mine ? 'Your class' : has(g) ? g.note || 'Open' : 'Not ready yet'}</small></span>
        </Link>
      ))}
    </nav>
  );
  const ready = look !== null && at ? at.subjects.filter((s) => s.chapters > 0) : [];
  return (
    <div className="sc is-yard">
      <CentreWorld shot="centre" grade={at?.level} />
      {arrived && !world && <div className="tr-doors" aria-hidden="true"><i /><i /></div>}
      <header className="sc-head">
        <h1>Training Centre <span lang="ne">तालिम केन्द्र</span></h1>
        <p>Watch, read and practise the method here. Climb when you feel ready.</p>
      </header>
      {children}
      {doors && (onDoors ? doors : <House className="tr-hall">{doors}</House>)}
      {grades.length > 0 && (
        <Guide id={user!.profile.guide} name={first} mood="wave" say={look === null || !at ? <><b><span lang="ne">स्वागत छ</span>, {first}!</b> {mine ? 'Your classroom is the one with the light on. Go on in.' : 'Every door is a grade. Which class shall we visit?'}</>
          : ready.length ? <><b>{at.name}{at.level === mine && ', your class'}.</b> {ready.length === 1 ? `${ready[0]!.name} is on the shelf.` : `${ready.length} books are ready on the shelf.`}</>
          : <><b>{at.name}.</b> {guide.title} is still setting this room up. You can look around.</>} />
      )}
    </div>
  );
}

/** Inside a classroom: its subjects are the books on the shelf. */
function Classroom({ grade, level, mine, children }: { grade: Grade | undefined; level: number; mine: boolean; children: React.ReactNode }) {
  const { user } = useAuth();
  const [look, setLook] = useState<Subject | null>(null);
  const [out, setOut] = useState<Subject | null>(null);
  const [walkin] = useState(Boolean((useLocation().state as { walkin?: boolean } | null)?.walkin));
  const world = useWorld();
  // the student's own subjects first, then what else is ready, then what is still being written
  const subjects = [...(grade?.subjects ?? [])].sort((a, b) => Number(b.chapters > 0) - Number(a.chapters > 0) || Number(b.mine) - Number(a.mine));
  const ready = subjects.filter((s) => s.chapters > 0);
  return (
    <div className={`sc is-class${walkin && world ? ' is-walkin' : ''}`}>
      <CentreWorld shot="class" grade={level} />
      <Link className="sc-back" to="/piverse/training"><Icon name="chevron" size={18} className="flip" />Other classrooms</Link>
      {children}
      {grade && (
        <>
          <Guide id={user!.profile.guide} say={out ? <><b>{out.name}!</b> Let’s open it.</>
            : look ? (look.chapters ? <><b>{look.name}.</b> {look.chapters} {look.chapters === 1 ? 'chapter is' : 'chapters are'} ready to study.</> : <><b>{look.name}</b> is still being written. We’ll put it here when it’s done.</>)
            : ready.length ? <><b>{mine ? 'This is your class.' : `This is ${grade.name}.`}</b> {ready.length === 1 ? `${ready[0]!.name} is ready to read. The others are being written.` : 'Take a book from the shelf.'}</>
            : <><b>{grade.name}</b> has no finished books yet. Try another classroom for now.</>} />
          <section className="shelf" aria-labelledby="tr-shelf-h">
            <h1 id="tr-shelf-h" className="shelf-tag">{grade.name} <span>library</span></h1>
            {subjects.length === 0 && <p className="lp-wait">No subjects here yet.</p>}
            <ul className={`sb-shelf${out ? ' has-out' : ''}`} key={grade.id}>
              {subjects.map((s, i) => <li key={s.id}><Book s={s} i={i} onLook={setLook} onOpen={setOut} opening={out?.id} /></li>)}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
