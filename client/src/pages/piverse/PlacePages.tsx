import { useEffect, useState } from 'react';
import AppShell from '../../components/app/AppShell';
import Icon, { type IconName } from '../../components/app/Icon';
import { useAuth } from '../../features/auth';
import { MEDALS, useProgress, type Progress } from '../../features/learning/progress';
import Sheet from '../../components/app/Sheet';
import SubjectMark from '../../components/landingpage/SubjectMark';
import { SUBJECTS } from '../../data/curriculum';
import { useScene, useTravelling, useWorld, type Scene } from '../../world/stage';
import PlaceArt from '../../components/town/PlaceArt';
import { type PlaceId, placeOf } from './placeList';

/** The frame every place page shares: the place itself (in 3D, or its drawing), its name, then its content. */
export function PlacePage({ id, lead, scene, children }: { id: PlaceId; lead: string; scene: Omit<Scene, 'shot'> | null; children: React.ReactNode }) {
  const { user } = useAuth();
  const world = useWorld(), p = placeOf(id);
  useScene(user && scene ? { shot: id as 'tea' | 'medals' | 'office', guide: user.profile.guide, ...scene } : null); // the office may dress them as someone else for a moment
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
