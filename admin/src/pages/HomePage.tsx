import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api, count, ROLES, roleInSentence, type SubjectSummary } from '../api';
import { useSession } from '../useSession';

type Team = { members: number; pending: number };
/** Grade 10 Mathematics' fixed id from 004_curriculum.sql, so renaming it doesn't lose it. */
const MATHS_10 = '05a8cffe-fdf1-41fd-adc8-bcebfba652f7';
type Setup = { grades: number; subjects: number; maths10: SubjectSummary | null };

/** The front page after sign-in: who you are, what your role can do, and how far PiVerse is set up. */
export default function HomePage() {
  const session = useSession();
  const staff = session.status === 'in' ? session.staff : null;
  const isAdmin = staff?.role === 'admin';
  const [team, setTeam] = useState<Team | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);

  useEffect(() => {
    let live = true;
    // the checklist still works without the numbers, so failures here are quiet
    if (isAdmin) api.team().then(({ members, invites }) => { if (live) setTeam({ members: members.filter((m) => m.active).length, pending: invites.filter((i) => !i.expired).length }); }, () => {});
    api.curriculum().then(({ grades }) => {
      if (!live) return;
      const open = grades.filter((g) => !g.retired);
      const subjects = open.flatMap((g) => g.subjects.filter((s) => !s.retired));
      const maths10 = subjects.find((s) => s.id === MATHS_10) ?? null;
      setSetup({ grades: open.length, subjects: subjects.length, maths10 });
    }, () => {});
    return () => { live = false; };
  }, [isAdmin]);

  if (!staff) return null;
  const teamStarted = team !== null && team.members + team.pending > 1;
  const curriculumStarted = setup !== null && setup.subjects > 0;
  const m = setup?.maths10;
  const mathsStarted = !!m && m.counts.chapter > 0;

  return (
    <>
      <div className="page-head is-home">
        <div>
          <h1>Namaste, {staff.name.split(' ')[0]}</h1>
          <p>You’re signed in as {roleInSentence(staff.role)}. {ROLES[staff.role].does}</p>
        </div>
      </div>

      <section className="panel" aria-labelledby="setup-h">
        <div className="panel-head"><h2 id="setup-h">Setting up PiVerse</h2><span>The panel opens up in this order.</span></div>
        <ol className="steps">
          {isAdmin && (
            <Step done={teamStarted} title="Invite your team" action={<Link className="btn ghost small" to="/team" state={{ invite: true }}>{teamStarted ? 'Invite more' : 'Invite someone'}</Link>}>
              {team ? `${team.members} active ${team.members === 1 ? 'account' : 'accounts'}${team.pending ? `, ${team.pending} ${team.pending === 1 ? 'invitation' : 'invitations'} waiting` : ''}. ` : ''}
              Add the teachers and editors who will write and check lessons.
            </Step>
          )}
          <Step done={curriculumStarted} title="Grades and subjects" action={<Link className="btn ghost small" to="/curriculum">Open the curriculum</Link>}>
            {setup ? `${setup.grades} ${setup.grades === 1 ? 'grade' : 'grades'} and ${setup.subjects} ${setup.subjects === 1 ? 'subject' : 'subjects'} are set up. ` : ''}
            Check them against the CDC curriculum, and add or retire subjects when it changes.
          </Step>
          <Step done={mathsStarted} title="Chapters for Grade 10 Mathematics"
            action={m ? <Link className="btn ghost small" to={`/curriculum/subjects/${m.id}`}>Open the outline</Link> : <span className="later">Add the subject first</span>}>
            {m && mathsStarted ? `${count(m.counts.chapter, 'chapter')}, ${count(m.counts.topic, 'topic')} and ${count(m.counts.concept, 'concept')}. ` : ''}
            Units, chapters, topics and concepts, as in the Secondary Education Curriculum.
          </Step>
          <Step done={false} title="Lessons and questions" action={m ? <Link className="btn ghost small" to={`/curriculum/subjects/${m.id}`}>Open a chapter</Link> : <span className="later">Add the subject first</span>}>
            Each chapter has a Training Centre (videos, concepts and techniques) and its levels on the mountain (questions).
          </Step>
        </ol>
      </section>
    </>
  );
}

function Step(p: { done: boolean; title: string; action: ReactNode; children: ReactNode }) {
  return (
    <li className={p.done ? 'done' : undefined}>
      <div>
        <h3>{p.title}{p.done && <span className="sr-only"> (done)</span>}</h3>
        <p>{p.children}</p>
      </div>
      {p.action}
    </li>
  );
}
