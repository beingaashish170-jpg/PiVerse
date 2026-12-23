import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon, { type IconName } from '../../components/app/Icon';
import { Student } from '../../components/illustrations/Students';
import { guideOf } from '../../components/illustrations/studentIds';
import { ne } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import { useHome } from '../../features/learning';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import { squareJpeg, toBlob } from '../../features/onboarding/photo';
import PlaceArt from '../../components/town/PlaceArt';
import { type PlaceId, placeOf } from './placeList';

/** The frame every place page shares: the place's drawing and name, then its content. */
function PlacePage({ id, lead, children }: { id: PlaceId; lead: string; children: React.ReactNode }) {
  const home = useHome();
  const p = placeOf(id);
  return (
    <AppShell streak={home.data?.stats.streakDays} xp={home.data?.stats.xp} place={p}>
      <div className="pp">
        <header className="pp-head">
          <PlaceArt id={id} />
          <div><h1 className="pp-h">{p.en} <span lang="ne">{p.ne}</span></h1><p className="pp-lead">{lead}</p></div>
        </header>
        {children}
      </div>
    </AppShell>
  );
}

const Soon = () => <span className="pp-soon"><Icon name="clock" size={14} />Opening soon</span>;

export function LeaderboardPage() {
  const { user } = useAuth();
  const s = useHome().data?.stats;
  if (!user) return null;
  return (
    <PlacePage id="board" lead="Points come from levels and boss tests. Your class fills this board as classmates join.">
      <ol className="lb">
        <li className="lb-row is-you">
          <span className="lb-rank">1</span>
          <span className="lb-face">{user.photo ? <img src={user.photo} alt="" /> : [...user.name][0]?.toUpperCase()}</span>
          <span className="lb-name"><b>{user.name}</b><span>You · <span lang="ne">कक्षा {ne(user.profile.grade)}</span></span></span>
          <span className="lb-xp"><b>{s?.xp ?? '–'}</b> XP</span>
        </li>
        {[2, 3, 4].map((n) => <li key={n} className="lb-row is-empty" aria-hidden="true"><span className="lb-rank">{n}</span><span className="lb-face" /><span className="lb-gap" /></li>)}
      </ol>
      <dl className="pp-stats">
        <div><dt>Today</dt><dd>{s?.xpToday ?? '–'} XP</dd></div>
        <div><dt>Streak</dt><dd>{s?.streakDays ?? '–'} days</dd></div>
        <div><dt>Chapters done</dt><dd>{s ? `${s.chaptersDone} of ${s.chaptersTotal}` : '–'}</dd></div>
      </dl>
    </PlacePage>
  );
}

const TEA: { icon: IconName; t: string; d: string }[] = [
  { icon: 'info', t: 'Doubt sessions', d: 'Ask about a problem you’re stuck on and get it explained.' },
  { icon: 'activity', t: 'Community', d: 'Talk with students from Himal, Pahad and Terai.' },
  { icon: 'courses', t: 'Study groups', d: 'Make a group with friends for the subjects you share.' },
];
export function TeaShopPage() {
  return (
    <PlacePage id="tea" lead="Sit down, have a chiya, and learn together. These open soon.">
      <ul className="pp-tiles">
        {TEA.map((x) => <li key={x.t}><Icon name={x.icon} size={22} /><b>{x.t}</b><p>{x.d}</p><Soon /></li>)}
      </ul>
    </PlacePage>
  );
}

export function MedalsPage() {
  const d = useHome().data;
  if (!d) return <PlacePage id="medals" lead="Loading your medals…"><span /></PlacePage>;
  const s = d.stats;
  const done = d.units.flatMap((u) => u.chapters).filter((c) => c.status === 'done');
  const boss = d.units.some((u) => u.chapters.some((c) => c.boss === 'passed'));
  const wins = [
    { t: 'First ride', d: 'Earn your first XP', on: s.xp > 0 },
    { t: 'First chapter', d: 'Finish a whole chapter', on: s.chaptersDone >= 1 },
    { t: 'Boss beaten', d: 'Pass a chapter’s boss test', on: boss },
    { t: 'Three in a row', d: 'Learn three days running', on: s.streakDays >= 3 },
    { t: 'Week strong', d: 'Learn seven days running', on: s.streakDays >= 7 },
    { t: 'Halfway up', d: 'Finish half your route', on: s.chaptersDone * 2 >= s.chaptersTotal && s.chaptersTotal > 0 },
  ];
  return (
    <PlacePage id="medals" lead="Every chapter you finish earns a stamp. Achievements unlock as you ride.">
      <section className="pp-sec" aria-labelledby="stamps-h">
        <h2 id="stamps-h" className="pp-sh">Stamps</h2>
        {done.length
          ? <ul className="stamps">{done.map((c) => <li key={c.id} className="stamp"><b>{c.code}</b><span>{c.title}</span></li>)}</ul>
          : <p className="pp-empty">Finish your first chapter to earn its stamp.</p>}
      </section>
      <section className="pp-sec" aria-labelledby="wins-h">
        <h2 id="wins-h" className="pp-sh">Achievements</h2>
        <ul className="wins">
          {wins.map((w) => (
            <li key={w.t} className={`win${w.on ? ' is-on' : ''}`}>
              <span className="win-ico" aria-hidden="true"><Icon name={w.on ? 'trophy' : 'lock'} size={20} /></span>
              <b>{w.t}</b><span>{w.d}</span><span className="sr-only">{w.on ? '(unlocked)' : '(locked)'}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="pp-sec" aria-labelledby="rewards-h">
        <h2 id="rewards-h" className="pp-sh">Rewards</h2>
        <p className="pp-empty">You have <b>{s.xp} XP</b>. Rewards to spend it on are coming. <Soon /></p>
      </section>
    </PlacePage>
  );
}

export function OfficePage() {
  const { user, logout, setPhoto } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState<string | null>(null);
  if (!user) return null;
  const p = user.profile;
  const g = guideOf(p.guide);
  const days = p.examDate ? daysUntil(p.examDate) : null;
  const exam = boardExam(p.grade) ?? 'Final exam';
  async function change(file?: File) {
    if (!file) return;
    setMsg(null);
    try { await setPhoto(await toBlob(await squareJpeg(file))); setMsg('Photo updated.'); } catch { setMsg('That photo didn’t upload. Try a JPG or PNG.'); }
  }
  return (
    <PlacePage id="office" lead="Your details, your plan and your settings, in one place.">
      <section className="pp-card office-me" aria-labelledby="me-h">
        <label className="om-photo">
          {user.photo ? <img src={user.photo} alt="Your photo" /> : <span aria-hidden="true">{[...user.name][0]?.toUpperCase()}</span>}
          <input type="file" accept="image/*" aria-label="Change your photo" onChange={(e) => { void change(e.target.files?.[0]); e.target.value = ''; }} />
          <i>Change</i>
        </label>
        <div>
          <h2 id="me-h" className="pp-sh">{user.name}</h2>
          <p className="om-mail">{user.email}</p>
          {msg && <p className="om-msg" role="status">{msg}</p>}
        </div>
      </section>
      <dl className="pp-card om-facts">
        <div><dt>Grade</dt><dd lang="ne">कक्षा {ne(p.grade)}</dd></div>
        <div><dt>{exam.replace(/^the /, '')}</dt><dd>{p.examDate ? `${new Date(`${p.examDate}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}${days !== null && days >= 0 ? `, ${days} days` : ''}` : 'Not set'}</dd></div>
        <div><dt>Guide</dt><dd className="om-guide"><span aria-hidden="true"><Student id={p.guide} /></span>{g.title}</dd></div>
        <div><dt>Mobile</dt><dd>{user.phone ?? 'Not added'}</dd></div>
      </dl>
      <div className="pp-two">
        <section className="pp-card" aria-labelledby="plan-h">
          <h2 id="plan-h" className="pp-sh">Plan</h2>
          <p><b>Free</b> while PiVerse is being built. Every open subject is included.</p>
        </section>
        <section className="pp-card" aria-labelledby="pay-h">
          <h2 id="pay-h" className="pp-sh">Payment</h2>
          <p>Nothing to pay yet. Your payments will show here.</p>
        </section>
      </div>
      <section className="pp-card" aria-labelledby="set-h">
        <h2 id="set-h" className="pp-sh">Settings</h2>
        <button className="btn btn-line sm" onClick={async () => { await logout(); nav('/'); }}><Icon name="logout" size={18} />Log out</button>
      </section>
    </PlacePage>
  );
}
