import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SESSION, training, type Chapter, type ChapterSummary, type Session } from '../../features/learning/training';
import { useLoad } from '../../features/learning/useLoad';

const openIn = (c: ChapterSummary, s: Session) => c.sessions.some((x) => x.session === s && x.ready && !x.after);
/** The chapter to open when a student changes subject in this room: the one they are in the middle of, else the first not finished, else the first. */
function firstIn(chapters: ChapterSummary[], s: Session) {
  const open = chapters.filter((c) => openIn(c, s)); return open.find((c) => c.status === 'started') ?? open.find((c) => c.status === 'new') ?? open[0];
}

/** Another subject or chapter of the same grade, without leaving the room. */
export default function Switcher({ c, session }: { c: Chapter; session: Session }) {
  const id = useId(), nav = useNavigate();
  const centre = useLoad('centre', training.centre, 'The subjects didn’t load.'), outline = useLoad(c.subject.id, training.subject, 'The chapters didn’t load.');
  const [going, setGoing] = useState<string | null>(null), [note, setNote] = useState<string | null>(null);
  const subjects = centre.data?.grades.find((g) => g.level === c.grade.level)?.subjects ?? [], units = outline.data?.units ?? [], room = SESSION[session].name.toLowerCase();
  const to = (chapterId: string) => nav(`/piverse/training/chapters/${chapterId}/${session}`, { replace: true });
  const change = (subjectId: string) => {
    const s = subjects.find((x) => x.id === subjectId); if (!s) return;
    setGoing(subjectId); setNote(null);
    training.subject(subjectId).then((o) => { const next = firstIn(o.units.flatMap((u) => u.chapters), session); if (next) to(next.id); else setNote(`${s.name} has no ${room} yet.`); }, () => setNote(`${s.name} didn’t open. Please try again.`)).finally(() => setGoing(null));
  };
  return (
    <div className="sw">
      <label htmlFor={`${id}s`}>Subject</label>
      <select id={`${id}s`} value={going ?? c.subject.id} disabled={going !== null || !subjects.length} onChange={(e) => change(e.target.value)}>
        {subjects.length ? subjects.map((s) => <option key={s.id} value={s.id} disabled={!s.chapters}>{s.name}{s.chapters ? '' : ' (being written)'}</option>) : <option value={c.subject.id}>{c.subject.name}</option>}
      </select>
      <label htmlFor={`${id}c`}>Chapter</label>
      <select id={`${id}c`} value={c.id} disabled={going !== null || !units.length} onChange={(e) => to(e.target.value)}>
        {units.length ? units.map((u) => <optgroup key={u.id} label={u.title}>{u.chapters.map((x) => <option key={x.id} value={x.id} disabled={!openIn(x, session)}>{x.code} {x.title}{openIn(x, session) ? '' : x.sessions.some((y) => y.session === session && y.ready) ? ' (locked)' : ` (no ${room} yet)`}</option>)}</optgroup>) : <option value={c.id}>{c.code} {c.title}</option>}
      </select>
      <p className="sw-note" role="status">{note ?? (centre.error || outline.error ? centre.error ?? outline.error : '')}</p>
    </div>
  );
}
