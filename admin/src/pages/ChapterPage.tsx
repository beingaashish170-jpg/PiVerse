import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, type LevelInfo, type Training, type TrainingSettings, type Video, type VideoFields } from '../api';
import { MediaFields } from '../components/BlockEditor';
import { Icon } from '../components/Icon';
import { NoticeBox } from '../components/ImportTools';
import { StudentPreview } from '../components/StudentPreview';
import { BLOCK_NAMES } from '../content/blocks';
import type { Notice } from '../useDraft';
import { useSave } from '../useSave';
import { useSession } from '../useSession';
import { message } from '../utils';
import { STATE_WORDS } from '../words';
import { clock, seconds } from '../content/clock';

/** One chapter: its Training Centre (videos, concepts, techniques) and, apart from it, its levels on the mountain. */
export default function ChapterPage() {
  const { id = '' } = useParams();
  return <Chapter key={id} id={id} />;
}

function Chapter({ id }: { id: string }) {
  const session = useSession();
  const role = session.status === 'in' ? session.staff.role : 'reviewer';
  const canEdit = role !== 'reviewer';
  const canPublish = role !== 'editor';
  const [t, setT] = useState<Training | null>(null);
  const [levels, setLevels] = useState<LevelInfo['levels']>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([api.training(id), api.level(id)]).then(([training, level]) => { if (live) { setT(training); setLevels(level.levels); } }, (e: unknown) => { if (live) setNotice({ kind: 'bad', text: message(e) }); });
    return () => { live = false; };
  }, [id]);

  /** Runs a change and shows the chapter as the server has it afterwards. */
  const run = async (work: Promise<Training>, done?: string) => {
    setBusy(true);
    setNotice(null);
    try { setT(await work); if (done) setNotice({ kind: 'good', text: done }); }
    catch (e) { setNotice({ kind: 'bad', text: message(e) }); }
    setBusy(false);
  };

  if (!t) return notice ? <p className="notice bad" role="alert">{notice.text} <Link to="/curriculum">Back to the curriculum</Link></p> : <p className="loading-line" role="status">Loading the chapter…</p>;
  const reading = [
    { session: 'concepts', name: 'Concepts', state: t.concepts.state, has: t.concepts.blocks ? `${t.concepts.blocks} ${t.concepts.blocks === 1 ? 'block' : 'blocks'}` : 'Nothing written yet', does: 'The textbook: definitions, explanations, formulas, examples and pictures.' },
    { session: 'techniques', name: 'Techniques', state: t.techniques.state, has: t.techniques.count ? `${t.techniques.count} ${t.techniques.count === 1 ? 'technique' : 'techniques'}` : 'Nothing written yet', does: 'How to solve the problems: steps, other methods, shortcuts and common mistakes.' },
  ];
  return (
    <div className="chapter-page">
      <nav className="crumbs" aria-label="You are here">
        <Link to="/curriculum">Curriculum</Link><span aria-hidden="true">/</span>
        <Link to={`/curriculum/subjects/${t.subject.id}`}>{t.subject.grade} {t.subject.name}</Link>
      </nav>
      <div className="page-head"><div><h1>{t.chapter.code} {t.chapter.title}</h1><p>Students learn this chapter in the Training Centre, and are tested on it on the mountain. The two are kept apart.</p></div></div>
      <NoticeBox notice={notice} />

      {t.reviews.length > 0 && (
        <section className="panel" aria-labelledby="rv-h">
          <div className="panel-head"><h2 id="rv-h">Check where these belong</h2><span>{t.reviews.length} to check</span></div>
          <p className="panel-note">These came from the old levels and are in the Concepts draft now. Publish the drafts you change when you’re done.</p>
          <ul className="reviews">
            {t.reviews.map((r) => (
              <li key={r.id}>
                <div>
                  <b>{BLOCK_NAMES[r.block.type]}, from “{r.from}”</b>
                  <p className="review-text">{'title' in r.block && r.block.title ? `${r.block.title}: ` : ''}{'text' in r.block ? r.block.text : 'alt' in r.block ? r.block.alt || 'A picture' : 'A file'}</p>
                  <p className="hint">{r.note}</p>
                </div>
                {canEdit && (
                  <div className="row-actions">
                    <button type="button" className="btn ghost small" disabled={busy} onClick={() => void run(api.settleReview(r.id, 'keep'))}>Keep in Concepts</button>
                    <button type="button" className="btn ghost small" disabled={busy} onClick={() => void run(api.settleReview(r.id, 'technique'), 'Moved to the Techniques draft. Give it a name and publish it there.')}>Move to Techniques</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Videos t={t} canEdit={canEdit} canPublish={canPublish} busy={busy} run={run} onChanged={setT} />

      <section className="panel" aria-labelledby="rd-h">
        <div className="panel-head"><h2 id="rd-h">Concepts and Techniques</h2></div>
        <ul className="parts">
          {reading.map((r) => (
            <li key={r.session}>
              <div><h3>{r.name}</h3><p>{r.does}</p><p className="quiet">{r.has}</p></div>
              <span className={`pill state-${r.state}`}>{STATE_WORDS[r.state]}</span>
              <Link className="btn ghost small" to={`/curriculum/chapters/${id}/${r.session}`}>{canEdit ? 'Write' : 'Read and publish'}<span className="sr-only"> {r.name}</span></Link>
            </li>
          ))}
        </ul>
      </section>

      <SettingsPanel key={`${t.settings.description}-${String(t.settings.anyOrder)}`} settings={t.settings} canChange={role === 'admin'} onSave={async (s) => { setT(await api.saveTrainingSettings(id, s)); setNotice({ kind: 'good', text: 'Saved. Students see this now.' }); }} />

      <section className="panel" aria-labelledby="mt-h">
        <div className="panel-head"><h2 id="mt-h">On the mountain</h2><span>Questions only</span></div>
        <ul className="parts">
          {levels.map((l) => (
            <li key={`${l.id}-${String(l.final)}`}>
              <div><h3>{l.code} {l.final ? 'Final level' : l.title}</h3>{l.final && <p>The chapter’s final assessment.</p>}</div>
              <span className={`pill state-${l.state}`}>{STATE_WORDS[l.state]}</span>
              <Link className="btn ghost small" to={`/curriculum/levels/${l.id}`}>Questions<span className="sr-only"> for {l.code}</span></Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SettingsPanel({ settings, canChange, onSave }: { settings: TrainingSettings; canChange: boolean; onSave: (s: TrainingSettings) => Promise<void> }) {
  const [s, setS] = useState(settings);
  const { error, busy, save } = useSave(onSave);
  return (
    <section className="panel" aria-labelledby="st-h">
      <div className="panel-head"><h2 id="st-h">In the Training Centre</h2><span>{canChange ? 'Students see changes as soon as you save' : 'Only an admin changes these'}</span></div>
      <form className="panel-body chapter-settings" onSubmit={(e: FormEvent) => void save(e, s)}>
        <div className="field">
          <label htmlFor="cs-d">What this chapter is about</label>
          <textarea id="cs-d" className="input area" rows={2} maxLength={600} disabled={!canChange} value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} />
          <span className="hint">One or two sentences, shown on the chapter’s card.</span>
        </div>
        <label className="check"><input type="checkbox" disabled={!canChange} checked={s.anyOrder} onChange={(e) => setS({ ...s, anyOrder: e.target.checked })} />Students may do the sessions in any order</label>
        <p className="hint">{s.anyOrder ? 'Videos, then Concepts, then Techniques is still what students are advised to do.' : 'Concepts opens after Videos, and Techniques after Concepts. A session with nothing in it is skipped.'}</p>
        {error && <p className="notice bad" role="alert">{error.message}</p>}
        {canChange && <div><button type="submit" className="btn" disabled={busy || JSON.stringify(s) === JSON.stringify(settings)}>{busy ? 'Saving…' : 'Save'}</button></div>}
      </form>
    </section>
  );
}

function Videos({ t, canEdit, canPublish, busy, run, onChanged }: { t: Training; canEdit: boolean; canPublish: boolean; busy: boolean; run: (w: Promise<Training>, done?: string) => Promise<void>; onChanged: (t: Training) => void }) {
  const [editing, setEditing] = useState<string | null>(null); // a video's id, or 'new'
  const [showing, setShowing] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const live = t.videos.filter((v) => !v.archived);
  const old = t.videos.filter((v) => v.archived);
  const save = async (v: VideoFields, id: string | null) => { onChanged(await (id ? api.updateVideo(id, v) : api.addVideo(t.chapter.id, v))); setEditing(null); };
  const row = (v: Video, i: number) => (
    <li key={v.id} className="video-row">
      <div className="video-top">
        <span className="blk-n">{v.archived ? '–' : i + 1}</span>
        <div className="video-what"><h3>{v.title}</h3><p className="quiet">{v.mediaId ? 'Uploaded' : v.url ? 'YouTube' : 'No video yet'}{v.duration ? ` · ${clock(v.duration)}` : ''}</p></div>
        <span className={`pill state-${v.state}`}>{v.archived ? 'Archived' : STATE_WORDS[v.state]}</span>
        <div className="row-actions">
          {canEdit && !v.archived && (
            <>
              <button type="button" className="icon-btn" aria-label={`Move ${v.title} up`} disabled={busy || i === 0} onClick={() => void run(api.moveVideo(v.id, 'up'))}><Icon name="up" /></button>
              <button type="button" className="icon-btn" aria-label={`Move ${v.title} down`} disabled={busy || i === live.length - 1} onClick={() => void run(api.moveVideo(v.id, 'down'))}><Icon name="down" /></button>
              <button type="button" className="btn ghost small" aria-expanded={editing === v.id} onClick={() => setEditing(editing === v.id ? null : v.id)}>Edit</button>
            </>
          )}
          {(v.mediaId || v.url) && <button type="button" className="btn ghost small" aria-expanded={showing === v.id} onClick={() => setShowing(showing === v.id ? null : v.id)}>Preview</button>}
          {canPublish && !v.archived && v.state !== 'published' && <button type="button" className="btn small" disabled={busy || !(v.mediaId || v.url)} onClick={() => void run(api.publishVideo(v.id, true, v.draftAt), `“${v.title}” is published.`)}>Publish</button>}
          {canPublish && v.state !== 'draft' && <button type="button" className="btn ghost small" disabled={busy} onClick={() => void run(api.publishVideo(v.id, false, v.draftAt), `“${v.title}” is hidden from students.`)}>Unpublish</button>}
          {canEdit && (v.archived || v.state === 'draft' || canPublish) && (
            <button type="button" className={`btn small ${v.archived ? 'ghost' : 'danger'}`} disabled={busy} onClick={() => {
              if (v.archived || v.state === 'draft' || window.confirm(`Archive “${v.title}”? Students won’t see it any more. You can restore it later.`)) void run(api.archiveVideo(v.id, !v.archived));
            }}>{v.archived ? 'Restore' : 'Archive'}</button>
          )}
        </div>
      </div>
      {editing === v.id && <VideoForm video={v} onSave={(x) => save(x, v.id)} onClose={() => setEditing(null)} />}
      {showing === v.id && <div className="video-preview"><StudentPreview message={{ view: 'video', title: v.title, description: v.description, mediaId: v.mediaId, url: v.url }} /></div>}
    </li>
  );
  return (
    <section className="panel" aria-labelledby="vd-h">
      <div className="panel-head"><h2 id="vd-h">Videos</h2><span>{live.length ? `${live.length} in this order` : 'None yet'}</span></div>
      {live.length > 0 && <ol className="videos">{live.map(row)}</ol>}
      <div className="panel-body row-actions">
        {canEdit && editing !== 'new' && <button type="button" className="btn ghost" onClick={() => setEditing('new')}><Icon name="plus" size={16} />Add a video</button>}
        {canPublish && live.some((v) => v.state === 'changed') && <button type="button" className="btn ghost" disabled={busy} onClick={() => void run(api.publishVideoOrder(t.chapter.id), 'Students see the videos in this order now.')}>Publish the order only</button>}
        {old.length > 0 && <button type="button" className="btn ghost" aria-expanded={archived} onClick={() => setArchived(!archived)}>{archived ? 'Hide' : 'Show'} archived ({old.length})</button>}
      </div>
      {editing === 'new' && <VideoForm onSave={(x) => save(x, null)} onClose={() => setEditing(null)} />}
      {archived && old.length > 0 && <ul className="videos">{old.map(row)}</ul>}
    </section>
  );
}

function VideoForm({ video, onSave, onClose }: { video?: Video; onSave: (v: VideoFields) => Promise<void>; onClose: () => void }) {
  const [v, setV] = useState<VideoFields>(video ? { title: video.title, description: video.description, mediaId: video.mediaId, url: video.url, duration: video.duration } : { title: '', description: '', mediaId: null, url: null, duration: null });
  const [length, setLength] = useState(video?.duration ? clock(video.duration) : '');
  const { error, busy, save, fieldError } = useSave(onSave);
  const uid = video?.id ?? 'new';
  const bad = length.trim() !== '' && seconds(length) === null;
  /** An upload's length is read from the file itself, so nobody has to type it. */
  const readLength = (file: File) => {
    const el = document.createElement('video');
    const src = URL.createObjectURL(file);
    el.preload = 'metadata';
    el.onloadedmetadata = () => { if (Number.isFinite(el.duration) && el.duration >= 1) setLength(clock(Math.round(el.duration))); URL.revokeObjectURL(src); };
    el.onerror = () => URL.revokeObjectURL(src);
    el.src = src;
  };
  return (
    <form className="video-form" onSubmit={(e) => void save(e, { ...v, duration: seconds(length) })}>
      <div className="field">
        <label htmlFor={`vf-t-${uid}`}>Title</label>
        <input id={`vf-t-${uid}`} className="input" required maxLength={160} autoFocus value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} aria-invalid={fieldError('title') ? true : undefined} />
      </div>
      <div className="field">
        <label htmlFor={`vf-d-${uid}`}>Description <span className="quiet">(optional)</span></label>
        <textarea id={`vf-d-${uid}`} className="input area" rows={3} maxLength={2000} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </div>
      <MediaFields source readOnly={false} block={{ id: uid, type: 'video', caption: '', ...(v.mediaId && { mediaId: v.mediaId }), ...(v.url && { url: v.url }) }}
        onChange={(b, file) => { if (b.type !== 'video') return; setV({ ...v, mediaId: b.mediaId ?? null, url: b.url ?? null }); if (file) readLength(file); }} />
      <div className="field">
        <label htmlFor={`vf-l-${uid}`}>Length <span className="quiet">(optional)</span></label>
        <input id={`vf-l-${uid}`} className="input narrow" placeholder="5:30" value={length} onChange={(e) => setLength(e.target.value)} aria-invalid={bad || undefined} aria-describedby={`vf-lh-${uid}`} />
        <span className="hint" id={`vf-lh-${uid}`}>{bad ? 'Write it as minutes and seconds, like 5:30.' : 'Minutes and seconds. Filled in for uploads.'}</span>
      </div>
      {error && <p className="notice bad" role="alert">{error.message}</p>}
      <div className="row-actions">
        <button type="submit" className="btn" disabled={busy || bad}>{busy ? 'Saving…' : video ? 'Save draft' : 'Add as a draft'}</button>
        <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
