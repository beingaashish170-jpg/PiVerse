import { useCallback, useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError, ROLES, roleInSentence, type Invite, type Role, type Staff } from '../api';
import { useSession } from '../useSession';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const message = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');

/** Who can use the admin panel: members, waiting invitations, and inviting someone new. Admins only. */
export default function TeamPage() {
  const session = useSession();
  const me = session.status === 'in' ? session.staff : null;
  const [data, setData] = useState<{ members: Staff[]; invites: Invite[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);
  // Home's "Invite someone" opens the invite box straight away
  const navigate = useNavigate();
  const askedToInvite = (useLocation().state as { invite?: boolean } | null)?.invite === true;
  const [inviting, setInviting] = useState<{ email: string; role: Role } | null>(askedToInvite ? { email: '', role: 'editor' } : null);
  const [turnOff, setTurnOff] = useState<Staff | null>(null);
  const [roleChange, setRoleChange] = useState<{ member: Staff; role: Role } | null>(null);
  const busy = useRef(false); // one change at a time; buttons stay enabled so keyboard focus is never dropped

  const load = useCallback(() => api.team().then(setData, (err: unknown) => setLoadError(message(err))), []);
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

  if (!me) return null;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Team</h1>
          <p>Everyone who can sign in to this panel. People join by invitation; there is no public sign-up.</p>
        </div>
        <button type="button" className="btn" onClick={() => setInviting({ email: '', role: 'editor' })}>Invite someone</button>
      </div>

      {notice && <p className={`notice ${notice.kind}`} role={notice.kind === 'bad' ? 'alert' : 'status'}>{notice.text}</p>}
      {loadError && <p className="notice bad" role="alert">{loadError}</p>}

      {data && (
        <>
          <section className="panel" aria-labelledby="members-h">
            <div className="panel-head"><h2 id="members-h">Members</h2><span>{data.members.length} {data.members.length === 1 ? 'person' : 'people'}</span></div>
            <table>
              <thead><tr><th>Name</th><th>Role</th><th>Last signed in</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.members.map((m) => {
                  const self = m.id === me.id;
                  return (
                    <tr key={m.id}>
                      <td>{m.name}{self && ' (you)'}<span className="sub">{m.email}</span></td>
                      <td data-l="Role">
                        {self ? ROLES[m.role].label : (
                          <select className="role-select" value={m.role} aria-label={`Role for ${m.name}`}
                            onChange={(e) => setRoleChange({ member: m, role: e.target.value as Role })}>
                            {(Object.keys(ROLES) as Role[]).map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
                          </select>
                        )}
                      </td>
                      <td data-l="Last signed in">{m.lastLoginAt ? fmtDate(m.lastLoginAt) : 'Not yet'}</td>
                      <td data-l="Status"><span className={`pill ${m.active ? 'on' : 'off'}`}>{m.active ? 'Active' : 'Turned off'}</span></td>
                      <td className="actions">
                        {!self && (m.active
                          ? <button type="button" className="btn danger small" onClick={() => setTurnOff(m)}>Turn off</button>
                          : <button type="button" className="btn ghost small" onClick={() => void act(() => api.changeMember(m.id, { active: true }), `${m.name} can sign in again.`)}>Turn on</button>)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="panel" aria-labelledby="invites-h">
            <div className="panel-head"><h2 id="invites-h">Waiting invitations</h2><span>Links work for 7 days and only once.</span></div>
            {data.invites.length === 0 ? <p className="empty">No invitations waiting.</p> : (
              <table>
                <thead><tr><th>Email</th><th>Role</th><th>Invited by</th><th>Link works until</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {data.invites.map((i) => (
                    <tr key={i.id}>
                      <td>{i.email}</td>
                      <td data-l="Role">{ROLES[i.role].label}</td>
                      <td data-l="Invited by">{i.invitedBy ?? 'Set up from the server'}</td>
                      <td data-l="Link works until">{i.expired ? <span className="pill late">Expired</span> : fmtDate(i.expiresAt)}</td>
                      <td className="actions">
                        <button type="button" className="btn ghost small" onClick={() => setInviting({ email: i.email, role: i.role })}>Send again</button>
                        <button type="button" className="btn danger small" onClick={() => void act(() => api.revokeInvite(i.id), `The invitation for ${i.email} is cancelled.`)}>Cancel</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

      {inviting && <InviteDialog start={inviting} onClose={() => { setInviting(null); if (askedToInvite) navigate('.', { replace: true, state: null }); }} onSent={() => void load()} />}
      {roleChange && (
        <ConfirmDialog
          title={`Make ${roleChange.member.name} ${roleInSentence(roleChange.role)}?`}
          body={`As ${roleInSentence(roleChange.role)}, ${roleChange.member.name} ${ROLES[roleChange.role].does.charAt(0).toLowerCase()}${ROLES[roleChange.role].does.slice(1)} The change applies straight away.`}
          keep="Keep as it is"
          confirm="Change role"
          tone="primary"
          onClose={() => setRoleChange(null)}
          onConfirm={() => { const { member, role } = roleChange; setRoleChange(null); void act(() => api.changeMember(member.id, { role }), `${member.name} is now ${roleInSentence(role)}.`); }}
        />
      )}
      {turnOff && (
        <ConfirmDialog
          title={`Turn off ${turnOff.name}’s account?`}
          body={`${turnOff.name} is signed out straight away and can’t sign in until an admin turns the account on again. Nothing they made is deleted.`}
          keep="Keep it on"
          confirm="Turn off account"
          onClose={() => setTurnOff(null)}
          onConfirm={() => { const m = turnOff; setTurnOff(null); void act(() => api.changeMember(m.id, { active: false }), `${m.name}’s account is turned off.`); }}
        />
      )}
    </>
  );
}

/** A native <dialog>: Escape closes it, focus is trapped and returns to the button that opened it. */
function useModal(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  // read during the first render, before the dialog takes focus (an effect runs twice in StrictMode and would see the dialog)
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
      if (opener?.isConnected) opener.focus(); // the dialog unmounts, so the browser can't restore focus itself
    };
  }, [opener]);
  return { ref, onClose, onCancel: (e: SyntheticEvent) => { e.preventDefault(); onClose(); } };
}

function ConfirmDialog(p: { title: string; body: string; keep: string; confirm: string; tone?: 'danger' | 'primary'; onClose: () => void; onConfirm: () => void }) {
  const { ref, onCancel } = useModal(p.onClose);
  return (
    <dialog ref={ref} onCancel={onCancel} aria-labelledby="confirm-h">
      <div className="dialog-body">
        <h2 id="confirm-h">{p.title}</h2>
        <p>{p.body}</p>
        <div className="dialog-foot">
          <button type="button" className="btn ghost" onClick={p.onClose} autoFocus>{p.keep}</button>
          <button type="button" className={p.tone === 'primary' ? 'btn' : 'btn danger'} onClick={p.onConfirm}>{p.confirm}</button>
        </div>
      </div>
    </dialog>
  );
}

function InviteDialog({ start, onClose, onSent }: { start: { email: string; role: Role }; onClose: () => void; onSent: () => void }) {
  const { ref, onCancel } = useModal(onClose);
  const [email, setEmail] = useState(start.email);
  const [role, setRole] = useState<Role>(start.role);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ link: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.invite(email, role);
      setSent(r);
      onSent();
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError('server', 'Something went wrong. Please try again.'));
    }
    setBusy(false);
  }

  async function copy() {
    if (!sent) return;
    try {
      await navigator.clipboard.writeText(sent.link);
      setCopied(true);
    } catch {
      (document.getElementById('invite-link') as HTMLInputElement | null)?.select(); // let them copy it by hand
    }
  }

  return (
    <dialog ref={ref} onCancel={onCancel} aria-labelledby="invite-h">
      {sent ? (
        <div className="dialog-body">
          <h2 id="invite-h">Invitation ready</h2>
          <p>{sent.emailed ? `We emailed the link to ${email}.` : `The email to ${email} didn’t go out.`} You can also send the link yourself, for example on WhatsApp. It works once, for 7 days.</p>
          <div className="linkbox">
            <label className="sr-only" htmlFor="invite-link">Invite link</label>
            <input id="invite-link" className="input" value={sent.link} readOnly onFocus={(e) => e.target.select()} />
            <button type="button" className="btn ghost" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
          <div className="dialog-foot"><button type="button" className="btn" onClick={onClose} autoFocus>Done</button></div>
        </div>
      ) : (
        <form className="dialog-body" onSubmit={submit} noValidate>
          <h2 id="invite-h">Invite someone</h2>
          {error && !error.field && <p className="notice bad" role="alert">{error.message}</p>}
          <div className="field">
            <label htmlFor="invite-email">Their email</label>
            <input id="invite-email" className="input" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email}
              onChange={(e) => setEmail(e.target.value)} required autoFocus aria-invalid={error?.field === 'email' ? true : undefined}
              aria-describedby={error?.field === 'email' ? 'invite-email-err' : undefined} />
            {error?.field === 'email' && <span className="err" id="invite-email-err">{error.message}</span>}
          </div>
          <fieldset className="roles">
            <legend>What they can do</legend>
            {(Object.keys(ROLES) as Role[]).map((r) => (
              <label key={r}>
                <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} />
                <b>{ROLES[r].label}</b>
                <span>{ROLES[r].does}</span>
              </label>
            ))}
          </fieldset>
          <div className="dialog-foot">
            <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
            <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send invitation'}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
