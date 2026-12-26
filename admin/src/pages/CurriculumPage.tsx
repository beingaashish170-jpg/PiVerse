import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, count, STUDENT_SUBJECTS, type Grade, type SubjectFields, type SubjectSummary } from '../api';
import { ConfirmDialog } from '../components/Dialog';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { useModal } from '../useModal';
import { useSave } from '../useSave';
import { useSession } from '../useSession';
import { message } from '../utils';

type GradeWithSubjects = Grade & { subjects: SubjectSummary[] };
type Confirm = { title: string; body: string; confirm: string; run: () => Promise<unknown>; done: string };

const NO_SUBJECT: SubjectFields = { name: '', nameNe: '', kind: 'compulsory', code: '', choiceGroup: '', marks: '', note: '', appKey: '' };

/** What each grade teaches: its compulsory and optional subjects, with a link to each subject's outline. */
export default function CurriculumPage() {
  const session = useSession();
  const isAdmin = session.status === 'in' && session.staff.role === 'admin';
  const [grades, setGrades] = useState<GradeWithSubjects[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);
  const [showRetired, setShowRetired] = useState(false);
  const [params, setParams] = useSearchParams();
  const [subjectForm, setSubjectForm] = useState<{ id: string | null; fields: SubjectFields } | null>(null);
  const [gradeForm, setGradeForm] = useState<Grade | 'new' | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const busy = useRef(false);

  const load = useCallback(() => api.curriculum().then(({ grades }) => setGrades(grades), (err: unknown) => setLoadError(message(err))), []);
  useEffect(() => { void load(); }, [load]);

  async function act(run: () => Promise<unknown>, done: string) {
    if (busy.current) return;
    busy.current = true;
    setNotice(null);
    try {
      await run();
      setNotice({ kind: 'good', text: done });
    } catch (err) {
      setNotice({ kind: 'bad', text: message(err) });
    }
    await load();
    busy.current = false;
  }

  if (loadError) return <p className="notice bad" role="alert">{loadError}</p>;
  if (!grades) return <p className="loading-line" role="status">Loading the curriculum…</p>;

  const wanted = Number(params.get('grade'));
  // a link to a retired grade (from its subject's page) still opens that grade
  const visible = grades.filter((g) => showRetired || !g.retired || g.level === wanted);
  const grade = visible.find((g) => g.level === wanted) ?? visible.find((g) => !g.retired) ?? visible[0];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Curriculum</h1>
          <p>The grades PiVerse teaches, their subjects, and each subject’s chapters. Nothing is deleted: retired items are hidden from students and can be restored.</p>
        </div>
        {isAdmin && <button type="button" className="btn ghost" onClick={() => setGradeForm('new')}>Add a grade</button>}
      </div>

      {notice && <p className={`notice ${notice.kind}`} role={notice.kind === 'bad' ? 'alert' : 'status'}>{notice.text}</p>}

      <div className="toolbar">
        <nav className="seg" aria-label="Grades">
          {visible.map((g) => (
            <Link key={g.id} to={`?grade=${g.level}`} replace className={g.id === grade?.id ? 'on' : undefined} aria-current={g.id === grade?.id ? 'page' : undefined}
              onClick={() => setNotice(null)}>
              {g.name}{g.retired && <span className="sub"> · retired</span>}
            </Link>
          ))}
        </nav>
        <label className="check">
          <input type="checkbox" checked={showRetired} onChange={(e) => { setShowRetired(e.target.checked); if (!e.target.checked) setParams({}, { replace: true }); }} />
          Show retired
        </label>
      </div>

      {!grade ? <p className="empty">No grades yet.</p> : (
        <>
          <div className="grade-head">
            <div>
              <h2>{grade.name}{grade.note && <span className="quiet"> · {grade.note}</span>}</h2>
              {grade.retired && <p className="quiet">This grade is retired, so students don’t see it.</p>}
            </div>
            {isAdmin && (
              <div className="row-actions">
                {!grade.retired && <button type="button" className="btn" onClick={() => setSubjectForm({ id: null, fields: NO_SUBJECT })}><Icon name="plus" />Add a subject</button>}
                <button type="button" className="btn ghost" onClick={() => setGradeForm(grade)}>Edit grade</button>
                {grade.retired
                  ? <button type="button" className="btn ghost" onClick={() => void act(() => api.updateGrade(grade.id, { retired: false }), `${grade.name} is back.`)}>Restore grade</button>
                  : <button type="button" className="btn danger" onClick={() => setConfirm({
                    title: `Retire ${grade.name}?`, confirm: 'Retire grade', done: `${grade.name} is retired.`,
                    body: `Students won’t see ${grade.name} or any of its subjects. Everything stays saved, and you can restore it at any time.`,
                    run: () => api.updateGrade(grade.id, { retired: true }),
                  })}>Retire grade</button>}
              </div>
            )}
          </div>

          {(['compulsory', 'optional'] as const).map((kind) => (
            <SubjectList key={kind} kind={kind} isAdmin={isAdmin && !grade.retired}
              subjects={grade.subjects.filter((s) => s.kind === kind && (showRetired || !s.retired))}
              onEdit={(s) => setSubjectForm({ id: s.id, fields: s })}
              onMove={(s, d) => void act(() => api.moveSubject(s.id, d), `${s.name} moved ${d}.`)}
              onRestore={(s) => void act(() => api.updateSubject(s.id, { retired: false }), `${s.name} is back.`)}
              onRetire={(s) => setConfirm({
                title: `Retire ${s.name}?`, confirm: 'Retire subject', done: `${s.name} is retired.`,
                body: `Students won’t see ${s.name} in ${grade.name}. Its chapters and content stay saved, and you can restore it at any time.`,
                run: () => api.updateSubject(s.id, { retired: true }),
              })}
            />
          ))}
        </>
      )}

      {subjectForm && grade && (
        <SubjectDialog gradeName={grade.name} start={subjectForm} onClose={() => setSubjectForm(null)}
          onSave={async (fields) => {
            const r = subjectForm.id ? await api.updateSubject(subjectForm.id, fields) : await api.createSubject(grade.id, fields);
            setNotice({ kind: 'good', text: subjectForm.id ? `${r.subject.name} is saved.` : `${r.subject.name} is added to ${grade.name}.` });
            setSubjectForm(null);
            await load();
          }} />
      )}
      {gradeForm && (
        <GradeDialog start={gradeForm === 'new' ? null : gradeForm} onClose={() => setGradeForm(null)}
          onSave={async (g) => {
            const r = gradeForm === 'new' ? await api.createGrade(g) : await api.updateGrade(gradeForm.id, { name: g.name, note: g.note });
            setNotice({ kind: 'good', text: `${r.grade.name} is saved.` });
            setGradeForm(null);
            await load();
            if (gradeForm === 'new') setParams({ grade: String(r.grade.level) }, { replace: true });
          }} />
      )}
      {confirm && (
        <ConfirmDialog title={confirm.title} body={confirm.body} keep="Keep it" confirm={confirm.confirm} onClose={() => setConfirm(null)}
          onConfirm={() => { const c = confirm; setConfirm(null); void act(c.run, c.done); }} />
      )}
    </>
  );
}

function outlineSummary(s: SubjectSummary) {
  if (s.counts.chapter === 0) return 'No chapters yet';
  return [count(s.counts.chapter, 'chapter'), count(s.counts.topic, 'topic'), count(s.counts.concept, 'concept')].join(', ');
}

function SubjectList(p: {
  kind: 'compulsory' | 'optional'; subjects: SubjectSummary[]; isAdmin: boolean;
  onEdit: (s: SubjectSummary) => void; onMove: (s: SubjectSummary, d: 'up' | 'down') => void;
  onRetire: (s: SubjectSummary) => void; onRestore: (s: SubjectSummary) => void;
}) {
  const live = p.subjects.filter((s) => !s.retired);
  const title = p.kind === 'compulsory' ? 'Compulsory subjects' : 'Optional subjects';
  return (
    <section className="panel" aria-labelledby={`${p.kind}-h`}>
      <div className="panel-head"><h2 id={`${p.kind}-h`}>{title}</h2><span>{live.length} {live.length === 1 ? 'subject' : 'subjects'}</span></div>
      {p.subjects.length === 0 ? <p className="empty">No {p.kind} subjects yet.{p.isAdmin && ' Use “Add a subject” to add one.'}</p> : (
        <table className="fixed">
          <colgroup><col style={{ width: '32%' }} /><col style={{ width: '11%' }} /><col style={{ width: '11%' }} /><col /><col style={{ width: '264px' }} /></colgroup>
          <thead><tr><th>Subject</th><th>Code</th><th>Full marks</th><th>Outline</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {p.subjects.map((s) => {
              const i = live.indexOf(s);
              return (
                <tr key={s.id} className={s.retired ? 'is-retired' : undefined}>
                  <td>
                    <Link className="strong-link" to={`/curriculum/subjects/${s.id}`}>{s.name}</Link>
                    {s.retired && <span className="pill off">Retired</span>}
                    {(s.nameNe || s.choiceGroup || s.note) && (
                      <span className="sub">{[s.nameNe && <span lang="ne" key="ne">{s.nameNe}</span>, s.choiceGroup && `Choose one: ${s.choiceGroup}`, s.note].filter(Boolean).reduce<ReactNode[]>((acc, x, k) => (k ? [...acc, ' · ', x] : [x]), [])}</span>
                    )}
                  </td>
                  <td data-l="Code" className={s.code ? undefined : 'is-blank'}>{s.code || <span className="quiet" aria-label="none">–</span>}</td>
                  <td data-l="Full marks" className={s.marks ? undefined : 'is-blank'}>{s.marks || <span className="quiet" aria-label="none">–</span>}</td>
                  <td data-l="Outline">{outlineSummary(s)}</td>
                  <td className="actions">
                    {p.isAdmin && !s.retired && (
                      <>
                        <button type="button" className="icon-btn" aria-label={`Move ${s.name} up`} disabled={i === 0} onClick={() => p.onMove(s, 'up')}><Icon name="up" /></button>
                        <button type="button" className="icon-btn" aria-label={`Move ${s.name} down`} disabled={i === live.length - 1} onClick={() => p.onMove(s, 'down')}><Icon name="down" /></button>
                        <button type="button" className="btn ghost small" onClick={() => p.onEdit(s)}>Edit</button>
                        <button type="button" className="btn danger small" onClick={() => p.onRetire(s)}>Retire</button>
                      </>
                    )}
                    {p.isAdmin && s.retired && <button type="button" className="btn ghost small" onClick={() => p.onRestore(s)}>Restore</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function SubjectDialog(p: { gradeName: string; start: { id: string | null; fields: SubjectFields }; onClose: () => void; onSave: (f: SubjectFields) => Promise<void> }) {
  const { ref, onCancel } = useModal(p.onClose);
  const [f, setF] = useState<SubjectFields>({ ...NO_SUBJECT, ...p.start.fields });
  const { error, busy, save, fieldError } = useSave(p.onSave);
  const set = (k: keyof SubjectFields) => (v: string) => setF({ ...f, [k]: v });
  const pick = (({ name, nameNe, kind, code, choiceGroup, marks, note, appKey }: SubjectFields): SubjectFields => ({ name, nameNe, kind, code, choiceGroup, marks, note, appKey }));
  return (
    <dialog ref={ref} onCancel={onCancel} aria-labelledby="subject-h" className="wide">
      <form className="dialog-body" onSubmit={(e) => void save(e, pick(f))} noValidate>
        <h2 id="subject-h">{p.start.id ? `Edit ${p.start.fields.name}` : `Add a subject to ${p.gradeName}`}</h2>
        {error && !error.field && <p className="notice bad" role="alert">{error.message}</p>}
        <div className="grid-2">
          <Field id="s-name" label="Name" value={f.name} onChange={set('name')} error={fieldError('name')} required maxLength={80} />
          <Field id="s-ne" label="Name in Nepali" value={f.nameNe} onChange={set('nameNe')} error={fieldError('nameNe')} lang="ne" maxLength={80} hint="Shown to students next to the English name." />
        </div>
        <fieldset className="roles">
          <legend>Students must take it?</legend>
          {(['compulsory', 'optional'] as const).map((k) => (
            <label key={k}>
              <input type="radio" name="kind" value={k} checked={f.kind === k} onChange={() => setF({ ...f, kind: k })} />
              <b>{k === 'compulsory' ? 'Compulsory' : 'Optional'}</b>
              <span>{k === 'compulsory' ? 'Every student in this grade takes it.' : 'Students choose it.'}</span>
            </label>
          ))}
        </fieldset>
        <div className="grid-2">
          <Field id="s-code" label="Subject code" value={f.code} onChange={set('code')} error={fieldError('code')} maxLength={20} hint="As NEB writes it, for example Nep. 001." />
          <Field id="s-marks" label="Full marks" value={f.marks} onChange={set('marks')} error={fieldError('marks')} maxLength={20} />
        </div>
        <Field id="s-choice" label="Choose-one group" value={f.choiceGroup} onChange={set('choiceGroup')} error={fieldError('choiceGroup')} maxLength={80}
          hint="Subjects with the same words here are a choice: students take one of them. For example: Social Studies or Mathematics." />
        <div className="field">
          <label htmlFor="s-app">Subject in the student app <span className="quiet">(optional)</span></label>
          <select id="s-app" className="input" value={f.appKey} onChange={(e) => setF({ ...f, appKey: e.target.value })}
            aria-invalid={fieldError('appKey') ? true : undefined} aria-describedby={fieldError('appKey') ? 's-app-err' : 's-app-hint'}>
            <option value="">Not linked: students don’t see it yet</option>
            {Object.entries(STUDENT_SUBJECTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <span className="hint" id="s-app-hint">Students who chose this subject at sign-up see this subject’s chapters on their mountain.</span>
          {fieldError('appKey') && <span className="err" id="s-app-err">{fieldError('appKey')}</span>}
        </div>
        <Field id="s-note" label="Note" value={f.note} onChange={set('note')} error={fieldError('note')} maxLength={120} hint="For example: Curriculum 2082." />
        <div className="dialog-foot">
          <button type="button" className="btn ghost" onClick={p.onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : p.start.id ? 'Save changes' : 'Add subject'}</button>
        </div>
      </form>
    </dialog>
  );
}

function GradeDialog(p: { start: Grade | null; onClose: () => void; onSave: (g: { level: number; name: string; note: string }) => Promise<void> }) {
  const { ref, onCancel } = useModal(p.onClose);
  const [level, setLevel] = useState(p.start ? String(p.start.level) : '');
  const [name, setName] = useState(p.start?.name ?? '');
  const [note, setNote] = useState(p.start?.note ?? '');
  const { error, busy, save, fieldError } = useSave(p.onSave);
  return (
    <dialog ref={ref} onCancel={onCancel} aria-labelledby="grade-h">
      <form className="dialog-body" onSubmit={(e) => void save(e, { level: Number(level), name, note })} noValidate>
        <h2 id="grade-h">{p.start ? `Edit ${p.start.name}` : 'Add a grade'}</h2>
        {error && !error.field && <p className="notice bad" role="alert">{error.message}</p>}
        {!p.start && (
          <div className="field">
            <label htmlFor="g-level">Grade number</label>
            <input id="g-level" className="input narrow" inputMode="numeric" value={level} required
              onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 2); setLevel(v); if (!name || /^Grade \d*$/.test(name)) setName(v ? `Grade ${v}` : ''); }}
              aria-invalid={fieldError('level') ? true : undefined} aria-describedby={fieldError('level') ? 'g-level-err' : 'g-level-hint'} />
            <span className="hint" id="g-level-hint">1 to 12. Grades are listed in this order.</span>
            {fieldError('level') && <span className="err" id="g-level-err">{fieldError('level')}</span>}
          </div>
        )}
        <Field id="g-name" label="Name" value={name} onChange={setName} error={fieldError('name')} required maxLength={40} />
        <Field id="g-note" label="Note" value={note} onChange={setNote} error={fieldError('note')} maxLength={80} hint="For example: SEE, or NEB." />
        <div className="dialog-foot">
          <button type="button" className="btn ghost" onClick={p.onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : p.start ? 'Save changes' : 'Add grade'}</button>
        </div>
      </form>
    </dialog>
  );
}
