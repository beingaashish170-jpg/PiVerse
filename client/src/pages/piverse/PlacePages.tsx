import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import Icon, { type IconName } from '../../components/app/Icon';
import { Student } from '../../components/illustrations/Students';
import { characterOf } from '../../components/illustrations/studentIds';
import { ne } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import { MEDALS, useProgress, type Progress } from '../../features/learning/progress';
import Sheet from '../../components/app/Sheet';
import SubjectMark from '../../components/landingpage/SubjectMark';
import { SUBJECTS } from '../../data/curriculum';
import { setWorldPref, useScene, useTravelling, useWorld, worldPref, type Scene, type WorldPref } from '../../world/stage';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import { squareJpeg, toBlob } from '../../features/onboarding/photo';
import PlaceArt from '../../components/town/PlaceArt';
import { type PlaceId, placeOf } from './placeList';

/** The frame every place page shares: the place itself (in 3D, or its drawing), its name, then its content. */
function PlacePage({ id, lead, scene, children }: { id: PlaceId; lead: string; scene: Omit<Scene, 'guide' | 'shot'> | null; children: React.ReactNode }) {
  const { user } = useAuth();
  const world = useWorld(), p = placeOf(id);
  useScene(user && scene ? { shot: id as 'tea' | 'medals' | 'office', guide: user.profile.guide, ...scene } : null);
  const inside = (
    <>
      <header className="pp-head">
        {!world && <PlaceArt id={id} />}
        <div><h1 className="pp-h">{p.en} <span lang="ne">{p.ne}</span></h1><p className="pp-lead">{lead}</p></div>
      </header>
      {children}
    </>
  );
  return <AppShell place={p}>{world ? <Sheet peek="56svh" className="pp">{inside}</Sheet> : <div className="pp">{inside}</div>}</AppShell>;
}

const Soon = () => <span className="pp-soon"><Icon name="clock" size={14} />Opening soon</span>;

const TEA: { icon: IconName; t: string; d: string }[] = [
  { icon: 'info', t: 'Doubt sessions', d: 'Ask about a problem you’re stuck on and get it explained.' },
  { icon: 'activity', t: 'Community', d: 'Talk with students from Himal, Pahad and Terai.' },
  { icon: 'courses', t: 'Study groups', d: 'Make a group with friends for the subjects you share.' },
];
export function TeaShopPage() {
  return (
    <PlacePage id="tea" scene={{}} lead="Sit down, have a chiya, and learn together. These open soon.">
      <ul className="pp-tiles">
        {TEA.map((x) => <li key={x.t}><Icon name={x.icon} size={22} /><b>{x.t}</b><p>{x.d}</p><Soon /></li>)}
      </ul>
    </PlacePage>
  );
}

const seenKey = (id: string) => `piverse:medals-seen:${id}`;
const seenMedals = (id: string) => { try { return new Set(JSON.parse(localStorage.getItem(seenKey(id)) ?? '[]') as string[]); } catch { return new Set<string>(); } };

export function MedalsPage() {
  const { user } = useAuth();
  const { data, status, error, reload } = useProgress();
  const [look, setLook] = useState<number | undefined>(); // the medal being looked at: it leans out of its niche
  if (data && user) return <Medals key={user.id} id={user.id} p={data} look={look} setLook={setLook} />;
  return (
    <PlacePage id="medals" scene={{ wins: MEDALS.map(() => false) }} lead="Medals are earned by real work on PiVerse.">
      {status === 'error' ? <p className="lp-err" role="alert">{error} <button type="button" className="btn btn-line sm" onClick={reload}>Try again</button></p> : <p className="pp-empty" role="status">Unlocking the shelf…</p>}
    </PlacePage>
  );
}

function Medals({ id, p, look, setLook }: { id: string; p: Progress; look: number | undefined; setLook: (i: number | undefined) => void }) {
  const won = MEDALS.map((m) => m.got(p) >= m.of), count = won.filter(Boolean).length;
  // medals won since the last visit get their moment: they are handed over once
  const [fresh] = useState(() => { const seen = seenMedals(id); return MEDALS.findIndex((m, i) => won[i] && !seen.has(m.t)); });
  const [show, setShow] = useState(fresh >= 0);
  const travelling = useTravelling(); // the new medal waits until the bus is here
  useEffect(() => {
    if (travelling) return;
    try { localStorage.setItem(seenKey(id), JSON.stringify(MEDALS.filter((_, i) => won[i]).map((m) => m.t))); } catch { /* private mode: shown again next time */ }
    if (fresh < 0) return;
    const t = window.setTimeout(() => setShow(false), 4200);
    return () => window.clearTimeout(t);
  }, [travelling]); // eslint-disable-line react-hooks/exhaustive-deps -- once per visit
  const next = MEDALS.map((m, i) => ({ m, i, left: m.of - m.got(p) })).filter((x) => x.left > 0).sort((a, b) => a.left / a.m.of - b.left / b.m.of)[0];
  return (
    <PlacePage id="medals" scene={{ wins: won, pick: look ?? (show ? fresh : undefined) }} lead={count === MEDALS.length ? 'Every medal on the shelf is yours.' : `${count} of ${MEDALS.length} medals on the shelf are yours.${next ? ` Next: ${next.m.t.toLowerCase()}.` : ''}`}>
      <section className="pp-sec" aria-labelledby="wins-h">
        <h2 id="wins-h" className="pp-sh">Medals</h2>
        <ul className="wins">
          {MEDALS.map((m, i) => {
            const on = won[i], got = Math.min(m.got(p), m.of);
            return (
              <li key={m.t} className={`win${on ? ' is-on' : ''}${show && i === fresh ? ' is-new' : ''}`} onPointerEnter={() => setLook(i)} onPointerLeave={() => setLook(undefined)}>
                <span className="win-ico" aria-hidden="true"><Icon name={on ? 'medal' : 'lock'} size={22} /></span>
                <b>{m.t} <span lang="ne">{m.ne}</span></b>
                <span>{show && i === fresh ? 'New! You just earned this.' : m.d}</span>
                {!on && m.of > 1 && <span className="win-bar"><progress value={got} max={m.of} aria-label={`${got} of ${m.of}`} /> {got} of {m.of}</span>}
                <span className="sr-only">{on ? '(yours)' : '(not yet)'}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="pp-sec" aria-labelledby="stamps-h">
        <h2 id="stamps-h" className="pp-sh">Camp stamps</h2>
        {p.camps.length
          ? <ul className="stamps">{p.camps.map((c) => <li key={c.id} className="stamp">{c.appKey && c.appKey in SUBJECTS && <SubjectMark id={c.appKey} />}<b title={c.title}>{c.title}</b><span>{c.subject}</span></li>)}</ul>
          : <p className="pp-empty">Pass a camp’s final level and its stamp goes here.</p>}
      </section>
      <section className="pp-sec" aria-labelledby="rewards-h">
        <h2 id="rewards-h" className="pp-sh">Rewards</h2>
        <p className="pp-empty">You have <b>{p.xp} XP</b>. Rewards to spend it on are coming. <Soon /></p>
      </section>
    </PlacePage>
  );
}

const VIEWS: { id: WorldPref; t: string; d: string }[] = [
  { id: 'auto', t: 'Automatic', d: '3D where the device can do it well' },
  { id: '3d', t: '3D village', d: 'Always, even on a slow device' },
  { id: 'light', t: 'Light', d: 'Drawn pages: less battery and data' },
];
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What the student has done: the totals, and the last four weeks day by day (darker: more finished that day). */
function MyProgress() {
  const { data: p, status, error, reload } = useProgress();
  if (!p) return <section className="pp-card" aria-label="Your progress">{status === 'error' ? <p className="lp-err" role="alert">{error} <button type="button" className="btn btn-line sm" onClick={reload}>Try again</button></p> : <p role="status">Opening your file…</p>}</section>;
  const done = new Map(p.days.map((d) => [d.day, d]));
  const month = Array.from({ length: 28 }, (_, i) => new Date(Date.parse(p.today) - (27 - i) * 86_400_000).toISOString().slice(0, 10));
  const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <section className="pp-card om-prog" aria-labelledby="prog-h">
      <h2 id="prog-h" className="pp-sh">Your progress</h2>
      <dl className="om-nums">
        {([['XP', p.xp], ['Levels passed', p.levels], ['Stars', p.stars], ['Camps passed', p.camps.length], ['Chapters prepared', p.prepared], ['Day streak', p.streak.now]] as const).map(([t, n]) => <div key={t}><dt>{t}</dt><dd>{n.toLocaleString('en-IN')}</dd></div>)}
      </dl>
      <div>
        <h3 className="om-h3">Last four weeks</h3>
        <ol className="om-days">
          {month.map((d) => {
            const x = done.get(d), n = x ? x.levels + x.rooms + x.videos : 0;
            const what = x ? [x.levels && plural(x.levels, 'level'), x.rooms && plural(x.rooms, 'room'), x.videos && plural(x.videos, 'video')].filter(Boolean).join(', ') : 'nothing finished';
            return <li key={d} data-n={n === 0 ? 0 : n < 2 ? 1 : n < 5 ? 2 : 3} tabIndex={0} data-tip={`${day(d)}: ${what}`}><span className="sr-only">{day(d)}: {what}</span></li>;
          })}
        </ol>
        <p className="om-key">{p.days.length ? `Active on ${plural(p.days.length, 'day')}. Longest streak: ${plural(p.streak.best, 'day')}.` : 'A day fills in when you finish a level, a room or a video.'}</p>
      </div>
    </section>
  );
}

export function OfficePage() {
  const { user, logout, setPhoto } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState<string | null>(null);
  if (!user) return null;
  const p = user.profile;
  const g = characterOf(p.guide);
  const days = p.examDate ? daysUntil(p.examDate) : null;
  const exam = boardExam(p.grade) ?? 'Final exam';
  async function change(file?: File) {
    if (!file) return;
    setMsg(null);
    try { await setPhoto(await toBlob(await squareJpeg(file))); setMsg('Photo updated.'); } catch { setMsg('That photo didn’t upload. Try a JPG or PNG.'); }
  }
  return (
    <PlacePage id="office" scene={{}} lead="Your details, your plan and your settings, in one place.">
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
      <MyProgress />
      <dl className="pp-card om-facts">
        <div><dt>Grade</dt><dd lang="ne">कक्षा {ne(p.grade)}</dd></div>
        <div><dt>{exam.replace(/^the /, '')}</dt><dd>{p.examDate ? `${new Date(`${p.examDate}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}${days !== null && days >= 0 ? `, ${days} days` : ''}` : 'Not set'}</dd></div>
        <div><dt>Character</dt><dd className="om-guide"><span aria-hidden="true"><Student id={p.guide} /></span>{g.en}</dd></div>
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
        <fieldset className="om-pref">
          <legend>How PiVerse is drawn on this device</legend>
          {VIEWS.map((v) => <label key={v.id}><input type="radio" name="world" checked={worldPref() === v.id} onChange={() => setWorldPref(v.id)} /><span><b>{v.t}</b>{v.d}</span></label>)}
        </fieldset>
        <button className="btn btn-line sm" onClick={async () => { await logout(); nav('/'); }}><Icon name="logout" size={18} />Log out</button>
      </section>
    </PlacePage>
  );
}
