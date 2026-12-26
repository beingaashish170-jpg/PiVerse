import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ROLES, roleInSentence } from '../api';
import { useSession } from '../useSession';

type Counts = { members: number; pending: number };

/** The front page after sign-in: who you are, what your role can do, and the order PiVerse gets set up in. */
export default function HomePage() {
  const session = useSession();
  const staff = session.status === 'in' ? session.staff : null;
  const isAdmin = staff?.role === 'admin';
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    let live = true;
    api.team().then(
      ({ members, invites }) => { if (live) setCounts({ members: members.filter((m) => m.active).length, pending: invites.filter((i) => !i.expired).length }); },
      () => {}, // the checklist still works without the numbers
    );
    return () => { live = false; };
  }, [isAdmin]);

  if (!staff) return null;
  const teamStarted = counts !== null && counts.members + counts.pending > 1;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Namaste, {staff.name.split(' ')[0]}</h1>
          <p>You’re signed in as {roleInSentence(staff.role)}. {ROLES[staff.role].does}</p>
        </div>
      </div>

      {isAdmin && (
        <section className="panel" aria-labelledby="team-h">
          <div className="panel-head"><h2 id="team-h">Your team</h2><Link to="/team">Manage the team</Link></div>
          <div className="facts">
            <div><b>{counts?.members ?? '–'}</b><span>active {counts?.members === 1 ? 'account' : 'accounts'}</span></div>
            <div><b>{counts?.pending ?? '–'}</b><span>{counts?.pending === 1 ? 'invitation' : 'invitations'} waiting</span></div>
          </div>
        </section>
      )}

      <section className="panel" aria-labelledby="setup-h">
        <div className="panel-head"><h2 id="setup-h">Setting up PiVerse</h2><span>The panel opens up in this order.</span></div>
        <ol className="steps">
          {isAdmin && (
            <li className={teamStarted ? 'done' : undefined}>
              <div>
                <h3>Invite your team</h3>
                <p>Add the teachers and editors who will write and check lessons.</p>
              </div>
              <Link className="btn ghost small" to="/team" state={{ invite: true }}>{teamStarted ? 'Invite more' : 'Invite someone'}</Link>
            </li>
          )}
          <li>
            <div>
              <h3>Grades, streams and subjects</h3>
              <p>Set up Grade 10, 11 and 12 with their compulsory and optional subjects.</p>
            </div>
            <span className="later">Coming next</span>
          </li>
          <li>
            <div>
              <h3>Chapters for Grade 10 Mathematics</h3>
              <p>Units, chapters and topics, following the Secondary Education Curriculum.</p>
            </div>
            <span className="later">Coming next</span>
          </li>
          <li>
            <div>
              <h3>Videos, notes and quizzes</h3>
              <p>Upload lesson videos, notes from the teacher templates, and question files.</p>
            </div>
            <span className="later">Later</span>
          </li>
        </ol>
      </section>
    </>
  );
}
