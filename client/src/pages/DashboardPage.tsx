import { useNavigate } from 'react-router-dom';
import { Student } from '../components/illustrations/Students';
import { Logo } from '../components/landingpage/Logo';
import { SUBJECTS, ne } from '../data/curriculum';
import { useAuth } from '../features/auth';

/**
 * Temporary landing spot after sign-up and log-in. It shows the saved profile so the whole flow can be tested
 * end to end. Replace it with the real student dashboard (the route map) next.
 */
export default function DashboardPage() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  if (!user) return null;
  const p = user.profile;
  return (
    <div className="dash">
      <header className="dash-top"><Logo /><button className="btn btn-line sm" onClick={async () => { await logout(); nav('/'); }}>Log out</button></header>
      <main className="dash-main">
        <Student id={p.guide} className="dash-char" />
        <div>
          <p className="step-ne" lang="ne">नमस्ते, {user.name}!</p>
          <h1 className="step-h">Your route map is the next page we’re building.</h1>
          <p className="step-p">Your account and choices are saved:</p>
          <ul className="dash-facts">
            <li><span lang="ne">कक्षा {ne(p.grade)}</span>{p.stream && ` · ${p.stream === 'science' ? 'Science' : 'Management'}`}</li>
            <li>{p.subjects.map((s) => SUBJECTS[s].en).join(', ')}</li>
            <li>{p.examDate ? `Exam on ${p.examDate}${p.examDateExact ? '' : ' (about)'}` : 'Exam date not set'} · {user.xp} XP</li>
          </ul>
        </div>
      </main>
    </div>
  );
}
