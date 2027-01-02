import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon, { type IconName } from '../../components/app/Icon';
import { CHARACTERS, characterOf } from '../../components/illustrations/studentIds';
import { ne } from '../../data/curriculum';
import { ApiError, authApi, passwordChecks, useAuth, validateName, validatePassword, validatePhone, type Device, type User } from '../../features/auth';
import { deviceName } from '../../features/auth/deviceName';
import { useProgress } from '../../features/learning/progress';
import { boardExam, daysUntil } from '../../features/onboarding/flow';
import { squareJpeg, toBlob } from '../../features/onboarding/photo';
import { Field } from '../../features/onboarding/Steps';
import { prefs, usePrefs } from '../../features/settings/prefs';
import type { Outfit, Prefs } from '../../features/settings/settle';
import { helperOf } from '../../components/illustrations/studentIds';
import { say, sound, useSound } from '../../features/sound/sound';
import { setWorldPref, useWorld, worldPref, type WorldPref } from '../../world/stage';
import { PlacePage } from './PlacePages';

/** The office's counters (फाँट): each keeps one kind of paper. The address says which is open, so a link or Back leads to it. */
const DESKS = [
  { id: 'file', en: 'My file', ne: 'मेरो फाइल', icon: 'profile' },
  { id: 'character', en: 'Character', ne: 'पात्र', icon: 'star' },
  { id: 'sound', en: 'Sound', ne: 'ध्वनि', icon: 'sound' },
  { id: 'look', en: 'Look', ne: 'रूप', icon: 'peak' },
  { id: 'learning', en: 'Learning', ne: 'पढाइ', icon: 'read' },
  { id: 'security', en: 'Security', ne: 'सुरक्षा', icon: 'lock' },
] as const satisfies { id: string; en: string; ne: string; icon: IconName }[];
type Desk = (typeof DESKS)[number]['id'];

const said = (x: unknown) => (x instanceof ApiError ? x.message : 'Something went wrong. Please try again.');
type Note = { ok: boolean; text: string } | null;
const Said = ({ note }: { note: Note }) => <p className={note && !note.ok ? 'form-error' : 'om-msg'} role={note && !note.ok ? 'alert' : 'status'}>{note?.text}</p>;

export default function OfficePage() {
  const { user } = useAuth();
  const [q, setQ] = useSearchParams(), desk = DESKS.find((d) => d.id === q.get('desk'))?.id ?? 'file';
  const [trying, setTrying] = useState<{ guide: User['profile']['guide']; outfit: Outfit } | null>(null); // tried on, not saved yet: the student outside wears it
  const tabs = useRef<HTMLDivElement>(null);
  if (!user) return null;
  const open = (id: Desk) => { setTrying(null); setQ(id === 'file' ? {} : { desk: id }, { replace: true }); };
  const onKey = (e: React.KeyboardEvent) => {
    const i = DESKS.findIndex((d) => d.id === desk), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: DESKS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); const n = (to + DESKS.length) % DESKS.length; open(DESKS[n]!.id);
    tabs.current?.querySelectorAll('button')[n]?.focus();
  };
  return (
    <PlacePage id="office" scene={trying ?? {}} lead="Your details, your character and your settings. Each counter keeps one kind of paper.">
      <div className="of-tabs" role="tablist" aria-label="Office counters" ref={tabs} onKeyDown={onKey}>
        {DESKS.map((d) => (
          <button key={d.id} type="button" role="tab" id={`of-${d.id}`} aria-selected={d.id === desk} aria-controls="of-desk" tabIndex={d.id === desk ? 0 : -1} onClick={() => open(d.id)}>
            <Icon name={d.icon} size={18} /><span><b>{d.en}</b><i lang="ne">{d.ne}</i></span>
          </button>
        ))}
      </div>
      <div className="of-desk" id="of-desk" role="tabpanel" aria-labelledby={`of-${desk}`} key={desk}>
        {desk === 'file' ? <MyFile user={user} /> : desk === 'character' ? <Character user={user} onTry={setTrying} /> : desk === 'sound' ? <Sound voice={helperOf(user.profile.guide).voice} /> : desk === 'look' ? <Look /> : desk === 'learning' ? <Learning user={user} /> : <Security user={user} />}
      </div>
    </PlacePage>
  );
}

const Card = ({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) => {
  const id = useId();
  return <section className={`pp-card ${className}`} aria-labelledby={id}><h2 id={id} className="pp-sh">{title}</h2>{children}</section>;
};
const Switch = ({ on, set, title, children }: { on: boolean; set: (on: boolean) => void; title: string; children: ReactNode }) => {
  const id = useId();
  return <label className="of-switch"><span><b>{title}</b><span id={id}>{children}</span></span><input type="checkbox" role="switch" checked={on} aria-label={title} aria-describedby={id} onChange={(e) => set(e.target.checked)} /></label>;
};
/** One of a few. Saved as it is chosen. */
function Choice<T extends string | number>({ legend, value, set, of }: { legend: string; value: T; set: (v: T) => void; of: { v: T; t: string; d?: string }[] }) {
  const name = useId();
  return (
    <fieldset className="om-pref">
      <legend>{legend}</legend>
      {of.map((o) => <label key={o.v}><input type="radio" name={name} checked={value === o.v} onChange={() => set(o.v)} /><span><b>{o.t}</b>{o.d}</span></label>)}
    </fieldset>
  );
}

/* ---------- My file ---------- */
function MyFile({ user }: { user: User }) {
  const { setPhoto, updateMe } = useAuth();
  const [name, setName] = useState(user.name), [phone, setPhone] = useState(user.phone ?? ''), [busy, setBusy] = useState(false);
  const [photoNote, setPhotoNote] = useState<Note>(null), [note, setNote] = useState<Note>(null), [errors, setErrors] = useState<{ name?: string | null; phone?: string | null }>({});
  const nameId = useId(), phoneId = useId(), p = user.profile, dirty = name.trim() !== user.name || phone.trim() !== (user.phone ?? '');
  async function change(file?: File) {
    if (!file) return;
    setPhotoNote(null);
    try { await setPhoto(await toBlob(await squareJpeg(file))); setPhotoNote({ ok: true, text: 'Photo updated.' }); } catch { setPhotoNote({ ok: false, text: 'That photo didn’t upload. Try a JPG or PNG.' }); }
  }
  async function save(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    const bad = { name: validateName(name), phone: validatePhone(phone) }; setErrors(bad); setNote(null);
    if (bad.name || bad.phone) return;
    setBusy(true);
    try { await updateMe({ name: name.trim(), phone: phone.trim() }); setNote({ ok: true, text: 'Saved.' }); }
    catch (x) { if (x instanceof ApiError && (x.field === 'name' || x.field === 'phone')) setErrors({ [x.field]: x.message }); else setNote({ ok: false, text: said(x) }); }
    finally { setBusy(false); }
  }
  return (
    <>
      <section className="pp-card office-me" aria-labelledby="me-h">
        <label className="om-photo">
          {user.photo ? <img src={user.photo} alt="Your photo" /> : <span aria-hidden="true">{[...user.name][0]?.toUpperCase()}</span>}
          <input type="file" accept="image/*" aria-label="Change your photo" onChange={(e) => { void change(e.target.files?.[0]); e.target.value = ''; }} />
          <i>Change</i>
        </label>
        <div>
          <h2 id="me-h" className="pp-sh">{user.name}</h2>
          <p className="om-mail">{user.email}</p>
          <p className="om-mail"><span lang="ne">कक्षा {ne(p.grade)}</span> · {characterOf(p.guide).en}</p>
          <Said note={photoNote} />
        </div>
      </section>
      <MyProgress />
      <Card title="Your details">
        <form className="of-form" onSubmit={(e) => void save(e)} noValidate>
          <Field id={nameId} label="Name" error={errors.name}><input id={nameId} autoComplete="name" maxLength={40} value={name} aria-invalid={Boolean(errors.name)} onChange={(e) => setName(e.target.value)} /></Field>
          <Field id={phoneId} label="Mobile (optional)" error={errors.phone}><input id={phoneId} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="98XXXXXXXX" value={phone} aria-invalid={Boolean(errors.phone)} onChange={(e) => setPhone(e.target.value)} /></Field>
          <p className="of-note">You log in with your email, {user.email}. It can’t be changed here yet.</p>
          <div className="of-row"><button className="btn btn-night sm" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save details'}</button><Said note={note} /></div>
        </form>
      </Card>
      <Card title="Plan"><p><b>Free</b> while PiVerse is being built. Every open subject is included, and there is nothing to pay.</p></Card>
    </>
  );
}

/* ---------- Character ---------- */
const OUTFITS: { v: Outfit; t: string; d: string }[] = [
  { v: 'own', t: 'Own clothes', d: 'As their people dress' },
  { v: 'school', t: 'School uniform', d: 'Sky-blue shirt and tie' },
  { v: 'trek', t: 'Trekking gear', d: 'Warm jacket and boots' },
];
function Character({ user, onTry }: { user: User; onTry: (c: { guide: User['profile']['guide']; outfit: Outfit }) => void }) {
  const { updateMe } = useAuth(), { outfit: worn } = usePrefs(), world = useWorld();
  const [guide, setGuide] = useState(user.profile.guide), [outfit, setOutfit] = useState(worn), [busy, setBusy] = useState(false), [note, setNote] = useState<Note>(null);
  const changed = guide !== user.profile.guide || outfit !== worn;
  const put = (g: typeof guide, o: Outfit) => { setGuide(g); setOutfit(o); setNote(null); onTry({ guide: g, outfit: o }); };
  async function save() {
    setBusy(true); setNote(null);
    try { if (guide !== user.profile.guide) await updateMe({ guide }); prefs.set({ outfit }); setNote({ ok: true, text: 'Saved. This is you everywhere in PiVerse.' }); }
    catch (x) { setNote({ ok: false, text: said(x) }); } finally { setBusy(false); }
  }
  return (
    <Card title="Who you are in PiVerse">
      <p>{world ? 'Try someone on: they stand in front of the office as you choose.' : 'The clothes are seen in the 3D village.'}</p>
      <div className="riders of-riders" role="radiogroup" aria-label="Character">
        {CHARACTERS.map((c) => (
          <label key={c.id} className="of-rider">
            <input type="radio" name="character" checked={guide === c.id} onChange={() => put(c.id, outfit)} />
            <img src={`/images/characters/${c.id}_${outfit}.webp`} alt="" width={260} height={440} />
            <span className="rc-name">{c.en}</span><span className="rc-ne" lang="ne">{c.ne}</span>
          </label>
        ))}
      </div>
      <Choice legend="Clothes" value={outfit} set={(o) => put(guide, o)} of={OUTFITS} />
      <div className="of-row"><button type="button" className="btn btn-night sm" disabled={busy || !changed} onClick={() => void save()}>{busy ? 'Saving…' : 'Save character'}</button><Said note={note} /></div>
    </Card>
  );
}

/* ---------- Sound ---------- */
function Volume({ label, value, off, set, done }: { label: string; value: number; off: boolean; set: (v: number) => void; done: () => void }) {
  const id = useId(), shown = Math.round(value * 100);
  return (
    <div className="of-volume">
      <label htmlFor={id}>{label}</label><output htmlFor={id}>{shown}%</output>
      <input id={id} type="range" min={0} max={100} step={5} value={shown} disabled={off} style={{ ['--at' as string]: `${shown}%` }} onChange={(e) => set(Number(e.target.value) / 100)} onPointerUp={done} onKeyUp={done} />
    </div>
  );
}
function Sound({ voice: who }: { voice: 'didi' | 'daju' }) {
  const s = useSound();
  return (
    <Card title="What you hear" className="of-stack">
      <p>Music plays in the village and on the road. It stays quiet here, while you read, in videos and in tests.</p>
      <Switch title="Music" on={s.music} set={(music) => { sound.set({ music }); if (music) sound.sample(); }}>The tune of the valley, and the one of the opening story.</Switch>
      <Volume label="Music volume" value={s.musicVolume} off={!s.music} set={(musicVolume) => sound.set({ musicVolume })} done={() => sound.sample()} />
      <Switch title="Sound effects" on={s.effects} set={(effects) => { sound.set({ effects }); if (effects) sound.play('right'); }}>Steps, doors, the bus, birds and wind, page turns and answers.</Switch>
      <Volume label="Effects volume" value={s.effectsVolume} off={!s.effects} set={(effectsVolume) => sound.set({ effectsVolume })} done={() => sound.play('right')} />
      <Switch title="Voices" on={s.voice} set={(voice) => { sound.set({ voice }); if (voice) say(who, ['namaste']); }}>What your guide, the bus driver and the student in the opening story say.</Switch>
      <Volume label="Voices volume" value={s.voiceVolume} off={!s.voice} set={(voiceVolume) => sound.set({ voiceVolume })} done={() => say(who, ['namaste'])} />
      <p className="of-note">You hear a few seconds as you change the music. The speaker button at the top of every page turns music on and off.</p>
    </Card>
  );
}

/* ---------- Look ---------- */
const VIEWS: { v: WorldPref; t: string; d: string }[] = [
  { v: 'auto', t: 'Automatic', d: '3D where the device can do it well' },
  { v: '3d', t: '3D village', d: 'Always, even on a slow device' },
  { v: 'light', t: 'Light', d: 'Drawn pages: less battery and data' },
];
function Look() {
  const p = usePrefs(), world = useWorld();
  return (
    <Card title="How PiVerse looks" className="of-stack">
      <Choice legend="On this device (the page reloads)" value={worldPref()} set={setWorldPref} of={VIEWS} />
      <Choice<Prefs['motion']> legend="Movement" value={p.motion} set={(motion) => prefs.set({ motion })} of={[{ v: 'auto', t: 'As the device says', d: 'Follows your phone or computer’s own setting' }, { v: 'less', t: 'Less movement', d: 'No rides, flights or animations' }]} />
      {world && <Switch title="Soft focus and glow" on={p.lens} set={(lens) => prefs.set({ lens })}>What lies far away blurs a little, like in a film. Shown on larger screens; turn it off for a sharper, faster picture.</Switch>}
      <Switch title="Streak and XP at the top" on={p.stats} set={(stats) => prefs.set({ stats })}>Hide them if the numbers distract you. They go on counting.</Switch>
    </Card>
  );
}

/* ---------- Learning ---------- */
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
function Learning({ user }: { user: User }) {
  const { updateMe } = useAuth(), p = usePrefs(), id = useId(), { examDate, grade } = user.profile;
  const [date, setDate] = useState(examDate ?? ''), [note, setNote] = useState<Note>(null), [busy, setBusy] = useState(false);
  const days = examDate ? daysUntil(examDate) : null, exam = (boardExam(grade) ?? 'Final exam').replace(/^the /, '');
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setNote(null);
    try { await updateMe({ examDate: date }); setNote({ ok: true, text: 'Saved.' }); } catch (x) { setNote({ ok: false, text: said(x) }); } finally { setBusy(false); }
  }
  return (
    <>
      <Card title="Reading and watching" className="of-stack">
        <Choice<Prefs['text']> legend="Size of the text in lessons and books" value={p.text} set={(text) => prefs.set({ text })} of={[{ v: 'normal', t: 'Normal' }, { v: 'large', t: 'Large' }]} />
        <p className={`of-sample${p.text === 'large' ? ' is-large' : ''}`}>A set is a well-defined collection of objects.</p>
        <Choice<Prefs['speed']> legend="Your pace: how fast videos play" value={p.speed} set={(speed) => prefs.set({ speed })} of={[{ v: 0.75, t: 'Slower', d: '0.75×' }, { v: 1, t: 'Normal', d: '1×' }, { v: 1.25, t: 'Faster', d: '1.25×' }, { v: 1.5, t: 'Fastest', d: '1.5×' }]} />
      </Card>
      <Card title={exam}>
        <p>{days === null ? 'No date yet.' : days < 0 ? 'This date has passed. Set the next one.' : days === 0 ? 'It is today. All the best!' : `${days} ${days === 1 ? 'day' : 'days'} to go.`}</p>
        <form className="of-form" onSubmit={(e) => void save(e)}>
          <Field id={id} label="Exam date"><input id={id} type="date" required min={inDays(0)} max={inDays(3 * 365)} value={date} onChange={(e) => { setDate(e.target.value); setNote(null); }} /></Field>
          <div className="of-row"><button className="btn btn-night sm" disabled={busy || !date || date === examDate}>{busy ? 'Saving…' : 'Save date'}</button><Said note={note} /></div>
        </form>
      </Card>
    </>
  );
}

/* ---------- Security ---------- */
function Security({ user }: { user: User }) {
  const { logout } = useAuth(), nav = useNavigate(), p = usePrefs(), [round, setRound] = useState(0);
  return (
    <>
      <Password email={user.email} onDone={() => setRound((n) => n + 1)} />
      <Devices key={round} />
      <Card title="Who sees you" className="of-stack"><Switch title="Show me on the leaderboard" on={p.board} set={(board) => prefs.set({ board })}>Classmates in your grade see your name, photo and results. Off: only you see your own line.</Switch></Card>
      <Card title="Log out"><p>Your work is saved on your account.</p><div className="of-row"><button type="button" className="btn btn-line sm" onClick={async () => { await logout(); nav('/'); }}><Icon name="logout" size={18} />Log out</button></div></Card>
      <Leave />
    </>
  );
}

function Password({ email, onDone }: { email: string; onDone: () => void }) {
  const [v, setV] = useState({ current: '', password: '', again: '' }), [errors, setErrors] = useState<Record<string, string | null>>({}), [note, setNote] = useState<Note>(null), [busy, setBusy] = useState(false), [see, setSee] = useState(false);
  const base = useId();
  async function save(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    const bad = { current: v.current ? null : 'Enter your current password.', password: validatePassword(v.password) ?? (v.password.toLowerCase() === email ? 'Your password can’t be your email.' : null), again: v.again === v.password ? null : 'The two new passwords don’t match.' };
    setErrors(bad); setNote(null); if (Object.values(bad).some(Boolean)) return;
    setBusy(true);
    try { await authApi.changePassword(v.current, v.password); setV({ current: '', password: '', again: '' }); setNote({ ok: true, text: 'Password changed. Your other devices were signed out.' }); onDone(); }
    catch (x) { if (x instanceof ApiError && x.field) setErrors({ [x.field]: x.message }); else setNote({ ok: false, text: said(x) }); }
    finally { setBusy(false); }
  }
  const field = (k: keyof typeof v, label: string, auto: string) => (
    <Field id={`${base}${k}`} label={label} error={errors[k]}>
      <input id={`${base}${k}`} type={see ? 'text' : 'password'} autoComplete={auto} maxLength={128} value={v[k]} aria-invalid={Boolean(errors[k])} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </Field>
  );
  return (
    <Card title="Password">
      <form className="of-form" onSubmit={(e) => void save(e)} noValidate>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        {field('current', 'Current password', 'current-password')}
        {field('password', 'New password', 'new-password')}
        <ul className="of-checks">{passwordChecks(v.password).map((c) => <li key={c.label} className={c.ok ? 'is-ok' : ''}><Icon name={c.ok ? 'check' : 'boss'} size={14} />{c.label}</li>)}</ul>
        {field('again', 'New password again', 'new-password')}
        <label className="of-tick"><input type="checkbox" checked={see} onChange={(e) => setSee(e.target.checked)} />Show passwords</label>
        <div className="of-row"><button className="btn btn-night sm" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button><Said note={note} /></div>
      </form>
    </Card>
  );
}

function Devices() {
  const [list, setList] = useState<Device[] | null>(null), [note, setNote] = useState<Note>(null), [round, setRound] = useState(0), [busy, setBusy] = useState(false);
  useEffect(() => { let alive = true; authApi.devices().then((d) => { if (alive) setList(d); }, (x: unknown) => { if (alive) setNote({ ok: false, text: said(x) }); }); return () => { alive = false; }; }, [round]);
  async function end(id?: string) {
    setBusy(true); setNote(null);
    try { await authApi.endDevices(id); setNote({ ok: true, text: id ? 'Signed out there.' : 'Signed out everywhere else.' }); setRound((n) => n + 1); } catch (x) { setNote({ ok: false, text: said(x) }); } finally { setBusy(false); }
  }
  const when = (d: string) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <Card title="Where you are signed in">
      {list ? <ul className="of-devices">
        {list.map((d) => <li key={d.id}><span><b>{deviceName(d.userAgent)}</b>{d.current ? 'This device' : `Last used ${when(d.lastUsed)}`}</span>{!d.current && <button type="button" className="btn btn-line sm" disabled={busy} onClick={() => void end(d.id)} aria-label={`Sign out ${deviceName(d.userAgent)}`}>Sign out</button>}</li>)}
      </ul> : !note && <p role="status">Looking…</p>}
      <div className="of-row">{list && list.length > 2 && <button type="button" className="btn btn-line sm" disabled={busy} onClick={() => void end()}>Sign out everywhere else</button>}<Said note={note} /></div>
    </Card>
  );
}

function Leave() {
  const { deleteAccount } = useAuth(), nav = useNavigate(), id = useId();
  const [asked, setAsked] = useState(false), [password, setPassword] = useState(''), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  async function go(e: FormEvent) {
    e.preventDefault(); if (busy) return; if (!password) { setError('Enter your password.'); return; }
    setBusy(true); setError(null);
    try { await deleteAccount(password); nav('/'); } catch (x) { setError(said(x)); setBusy(false); }
  }
  return (
    <Card title="Delete account" className="of-leave">
      <p>Removes your name, photo, progress, medals and results for good. Nobody can bring them back.</p>
      {asked ? (
        <form className="of-form" onSubmit={(e) => void go(e)} noValidate>
          <Field id={id} label="Your password, to be sure it is you" error={error}><input id={id} type="password" autoComplete="current-password" autoFocus maxLength={128} value={password} aria-invalid={Boolean(error)} onChange={(e) => setPassword(e.target.value)} /></Field>
          <div className="of-row"><button className="btn sm of-danger" disabled={busy}>{busy ? 'Deleting…' : 'Delete my account for good'}</button><button type="button" className="btn btn-line sm" disabled={busy} onClick={() => { setAsked(false); setPassword(''); setError(null); }}>Keep my account</button></div>
        </form>
      ) : <div className="of-row"><button type="button" className="btn btn-line sm" onClick={() => setAsked(true)}>Delete my account…</button></div>}
    </Card>
  );
}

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
