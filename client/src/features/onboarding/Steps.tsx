import { type Dispatch, type ReactNode, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { CHAPTERS } from '../../data/journey';
import { LEVELS, SUBJECTS, levelFor, ne } from '../../data/curriculum';
import { Student } from '../../components/illustrations/Students';
import { CHARACTERS, characterOf } from '../../components/illustrations/studentIds';
import { anchor, stage, useWorld } from '../../world/stage';
import SubjectMark from '../../components/landingpage/SubjectMark';
import { Check } from '../../components/landingpage/ui';
import { passwordChecks } from '../auth/validation';
import { daysUntil, examName, goalOptions, isoInMonths, subjectGroups, type Draft } from './flow';
import { squareJpeg } from './photo';

type Act = Dispatch<{ type: 'set'; patch: Partial<Draft> } | { type: 'grade'; grade: number } | { type: 'stream'; stream: 'science' | 'management' } | { type: 'toggleSubject'; id: Draft['subjects'][number] }>;

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string | null; children: ReactNode; id: string }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {children}
      {error && <p className="field-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

/* ---------- 1 You, and how you look ---------- */
/** The four to choose from. In the valley they stand before the ticket counter, and each button lies over its person. */
export function Riders({ d, act, world }: { d: Draft; act: Act; world: boolean }) {
  return (
    <div className={`riders${world ? ' is-world' : ''}`} role="radiogroup" aria-label="Choose your character">
      {CHARACTERS.map((c, i) => (
        <button key={c.id} ref={world ? anchor(`who:${i}`) : undefined} type="button" role="radio" aria-checked={d.guide === c.id} aria-label={c.en} className={world ? 'who' : 'rider-card'} onClick={() => act({ type: 'set', patch: { guide: c.id } })}>
          {world ? <span lang="ne">{c.ne}</span> : <><Student id={c.id} /><span className="rc-name">{c.en}</span><span className="rc-ne" lang="ne">{c.ne}</span></>}
        </button>
      ))}
    </div>
  );
}

export function StepRider({ d, act, error }: { d: Draft; act: Act; error?: string | null }) {
  const nameId = useId(), world = useWorld(), me = d.guide && characterOf(d.guide);
  const turn = (by: number) => () => stage.get().world?.spin(by);
  return (
    <>
      {world ? (
        <div className="who-now" role="status">
          {me ? <p><b>{me.en}</b><span lang="ne">{me.ne}</span></p> : <p>Tap someone at the ticket counter.</p>}
          <div>
            <button type="button" disabled={!me} onClick={turn(-0.9)} aria-label="Turn left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2M7 2v4h4" /></svg></button>
            <button type="button" disabled={!me} onClick={turn(0.9)} aria-label="Turn right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-3-6.2M17 2v4h-4" /></svg></button>
          </div>
        </div>
      ) : <Riders d={d} act={act} world={false} />}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="you">
        <PhotoPick photo={d.photo} onChange={(photo) => act({ type: 'set', patch: { photo } })} />
        <Field id={nameId} label="Your name">
          <input id={nameId} name="name" autoComplete="given-name" value={d.name} maxLength={40} placeholder="Name or nickname"
            onChange={(e) => act({ type: 'set', patch: { name: e.target.value } })} />
        </Field>
      </div>
    </>
  );
}

/** Optional photo for the route pass: picked from the gallery or camera, cropped to a square JPEG in the browser. */
function PhotoPick({ photo, onChange }: { photo?: string; onChange: (photo: string | undefined) => void }) {
  const id = useId();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function pick(file?: File) {
    if (!file) return;
    setErr(null); setBusy(true);
    try { onChange(await squareJpeg(file)); } catch { setErr('We couldn’t read that photo. Try a JPG or PNG.'); } finally { setBusy(false); }
  }
  return (
    <div className={`photo-pick${err ? ' has-error' : ''}`}>
      <label className="pp-slot" htmlFor={id} aria-busy={busy}>
        {photo ? <img src={photo} alt="Your photo" /> : <span className="pp-empty" aria-hidden="true"><Camera /></span>}
        <input id={id} type="file" accept="image/*" aria-label={photo ? 'Change your photo' : 'Add your photo (optional)'}
          onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {photo
        ? <button type="button" className="link-btn pp-act" onClick={() => onChange(undefined)}>Remove</button>
        : <span className="pp-act" aria-hidden="true">Photo <i>(optional)</i></span>}
      {err && <p className="field-error" role="alert">{err}</p>}
    </div>
  );
}
const Camera = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    <path d="M4 8h3.2L9 5.5h6L16.8 8H20v11H4z" /><circle cx="12" cy="13.2" r="3.6" />
  </svg>
);

/* ---------- 2 Grade ---------- */
export function StepGrade({ d, act, error }: { d: Draft; act: Act; error?: string | null }) {
  const grades = LEVELS.flatMap((l) => l.grades);
  return (
    <>
      <div className="tickets big" role="radiogroup" aria-label="Grade">
        {grades.map((g) => (
          <button key={g} type="button" role="radio" aria-checked={d.grade === g} className="ticket" onClick={() => act({ type: 'grade', grade: g })}>
            <span className="tk-ne" lang="ne">कक्षा {ne(g)}</span><span className="tk-en">Grade {g}</span>
          </button>
        ))}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {d.grade && levelFor(d.grade).exam?.[d.grade] && <p className="step-note">{levelFor(d.grade).exam![d.grade]}</p>}
    </>
  );
}

/* ---------- 3 Subjects ---------- */
export function StepSubjects({ d, act, error }: { d: Draft; act: Act; error?: string | null }) {
  const plus2 = d.grade ? levelFor(d.grade).id === 'plus2' : false;
  return (
    <>
      {plus2 && (
        <div className="stream-pick" role="radiogroup" aria-label="Stream">
          {(['science', 'management'] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={d.stream === s} className="choice" onClick={() => act({ type: 'stream', stream: s })}>
              <b>{s === 'science' ? 'Science' : 'Management'}</b><span lang="ne">{s === 'science' ? 'विज्ञान' : 'व्यवस्थापन'}</span>
            </button>
          ))}
        </div>
      )}
      {(!plus2 || d.stream) && d.grade && subjectGroups(d.grade, d.stream).map((g) => (
        <fieldset key={g.title} className="sgroup">
          <legend className="sg-title">{g.title}{g.note && <span> · {g.note}</span>}</legend>
          <div className="pick-tiles">
            {g.subjects.map((s) => {
              const on = d.subjects.includes(s);
              return (
                <label key={s} className={`pick-tile${on ? ' on' : ''}`}>
                  <input type="checkbox" checked={on} onChange={() => act({ type: 'toggleSubject', id: s })} />
                  <SubjectMark id={s} />
                  <span className="tile-txt"><b>{SUBJECTS[s].en}</b><span lang="ne">{SUBJECTS[s].ne}</span></span>
                  <span className="pick-check" aria-hidden="true"><Check /></span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {error && <p className="field-error" role="alert">{error}</p>}
      <p className="step-note">You can change these later.</p>
    </>
  );
}

/* ---------- 4 Exam countdown and aim ---------- */
const AROUND = [1, 3, 6, 12] as const;
export function StepPace({ d, act, error }: { d: Draft; act: Act; error?: string | null }) {
  const dateId = useId();
  const today = isoInMonths(0), latest = isoInMonths(36);
  const days = d.examDate ? daysUntil(d.examDate) : null;
  return (
    <>
      <fieldset className="pace">
        <legend className="sg-title">How long until {examName(d.grade)}?</legend>
        <div className="departures">
          {AROUND.map((m) => (
            <label key={m} className={`departure${!d.examDateExact && d.examMonths === m ? ' on' : ''}`}>
              <input type="radio" name="exam" checked={!d.examDateExact && d.examMonths === m}
                onChange={() => act({ type: 'set', patch: { examMonths: m, examDate: isoInMonths(m), examDateExact: false } })} />
              <b>{m === 12 ? 1 : m}</b><span>{m === 12 ? 'year' : m === 1 ? 'month' : 'months'}</span>
              <span lang="ne">{m === 12 ? '१ वर्ष' : `${ne(m)} महिना`}</span>
            </label>
          ))}
        </div>
        <div className="exam-exact">
          <label htmlFor={dateId}>Know the exact date?</label>
          <input id={dateId} type="date" min={today} max={latest} value={d.examDateExact ? d.examDate : ''}
            onChange={(e) => act({ type: 'set', patch: e.target.value
              ? { examDate: e.target.value, examDateExact: true, examMonths: undefined }
              : { examDate: undefined, examDateExact: false } })} />
        </div>
        {days !== null && days >= 0 && (
          <p className="exam-count" role="status"><b>{d.examDateExact ? '' : 'About '}{days} days</b> to go</p>
        )}
      </fieldset>
      <fieldset className="aims">
        <legend className="sg-title">What are you aiming for?</legend>
        {goalOptions(d.grade).map((g) => (
          <label key={g.id} className={`choice wide${d.goal === g.id ? ' on' : ''}`}>
            <input type="radio" name="goal" checked={d.goal === g.id} onChange={() => act({ type: 'set', patch: { goal: g.id } })} />
            <b>{g.en}</b><span>{g.note}</span>
          </label>
        ))}
      </fieldset>
      {error && <p className="field-error" role="alert">{error}</p>}
    </>
  );
}

/* ---------- 5 Account ---------- */
export function StepAccount({ d, act, errors }: { d: Draft; act: Act; errors: Record<string, string | null> }) {
  const eId = useId(), mId = useId(), pId = useId();
  const [show, setShow] = useState(false);
  const checks = passwordChecks(d.password);
  return (
    <>
      <Field id={eId} label="Email" hint="We’ll send a code to confirm it." error={errors.email}>
        <input id={eId} type="email" name="username" autoComplete="email" inputMode="email" value={d.email} placeholder="you@example.com"
          onChange={(e) => act({ type: 'set', patch: { email: e.target.value } })} aria-invalid={!!errors.email} aria-describedby={`${eId}-hint${errors.email ? ` ${eId}-error` : ''}`} />
      </Field>
      {errors.email?.includes('Log in') && <p className="step-note"><Link to="/login">Go to log in</Link></p>}
      <Field id={mId} label="Mobile number (optional)" hint="Like 98XXXXXXXX" error={errors.phone}>
        <input id={mId} type="tel" name="tel" autoComplete="tel-national" inputMode="tel" value={d.phone} placeholder="98XXXXXXXX"
          onChange={(e) => act({ type: 'set', patch: { phone: e.target.value } })} aria-invalid={!!errors.phone} aria-describedby={`${mId}-hint${errors.phone ? ` ${mId}-error` : ''}`} />
      </Field>
      <Field id={pId} label="Create a password" error={errors.password}>
        <div className="pw">
          <input id={pId} name="new-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={d.password}
            onChange={(e) => act({ type: 'set', patch: { password: e.target.value } })} aria-invalid={!!errors.password} aria-describedby={`${pId}-checks`} />
          <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
        </div>
        <ul className="pw-checks" id={`${pId}-checks`}>
          {checks.map((c) => <li key={c.label} className={c.ok ? 'ok' : ''}><span aria-hidden="true">{c.ok ? <Check /> : <i />}</span>{c.label}<span className="sr-only">{c.ok ? ' (done)' : ' (needed)'}</span></li>)}
        </ul>
      </Field>
      <label className={`agree${errors.agreed ? ' has-error' : ''}`}>
        <input type="checkbox" checked={d.agreed} onChange={(e) => act({ type: 'set', patch: { agreed: e.target.checked } })} />
        <span>I agree to the <a href="/terms" target="_blank" rel="noreferrer">Terms</a> and <a href="/privacy" target="_blank" rel="noreferrer">Privacy policy</a>.</span>
      </label>
      {errors.agreed && <p className="field-error" role="alert">{errors.agreed}</p>}
      {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
    </>
  );
}

/* ---------- 6 First stop: one warm-up question from a chosen subject ---------- */
const CHAPTER_FOR: Partial<Record<Draft['subjects'][number], string>> = { science: 'science', physics: 'science', nepali: 'nepali', accountancy: 'accounts', accounts: 'accounts', maths: 'maths', optMaths: 'maths' };
function pickWarmup(d: Draft) {
  const id = d.subjects.map((s) => CHAPTER_FOR[s]).find(Boolean) ?? 'science';
  return CHAPTERS.find((c) => c.id === id)!;
}
export function StepWarmup({ d, onAnswer, answered }: { d: Draft; onAnswer: (correct: boolean) => void; answered: number | null }) {
  const c = pickWarmup(d);
  const [sel, setSel] = useState<number | null>(answered);
  const done = sel !== null, ok = sel === c.practice.answer;
  return (
    <div className="warmup">
      <p className="wu-where" lang={c.lang}>{c.subject} · {c.grade} · {c.topic}</p>
      <p className="kq" lang={c.lang}>{c.practice.q}</p>
      <div className="opts" role="group" aria-label="Answer choices">
        {c.practice.options.map((o, i) => {
          const st = !done ? '' : i === c.practice.answer ? 'right' : i === sel ? 'wrong' : 'dim';
          return <button key={o} type="button" className={`opt ${st}`} aria-disabled={done} lang={c.lang} onClick={() => { if (done) return; setSel(i); onAnswer(i === c.practice.answer); }}>{o}{st === 'right' && <Check />}</button>;
        })}
      </div>
      <div className="feedback" role="status">
        {done && <p className={ok ? 'fb-ok' : 'fb-no'}>{ok ? 'Correct. That clicked.' : 'Not quite.'} <span lang={c.lang}>{c.practice.why}</span></p>}
        {done && ok && <span className="xp-pop">+20 XP</span>}
        {done && !ok && <button type="button" className="btn btn-line sm" onClick={() => setSel(null)}>Try again</button>}
      </div>
    </div>
  );
}
