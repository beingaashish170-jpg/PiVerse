import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import TicketFan from '../../components/bus/TicketFan';
import { Flags } from '../../components/illustrations/Landmarks';
import { helperOf } from '../../components/illustrations/studentIds';
import { prefersReduced } from '../../components/landingpage/motion';
import { GuideFigure } from '../../components/learning/Trail';
import { Layers } from '../../components/learning/World';
import type { SubjectId } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import { learn } from '../../features/learning/content';
import { useScene, useWorld } from '../../world/stage';

/** The mountain gateway (/piverse/trek), where the Direct Trek bus stops: a pass for each of the student's subjects, and each opens its own mountain. */
export default function TrekPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [picked, setPicked] = useState<SubjectId | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set()); // subjects whose camps admins have published
  const timer = useRef(0);
  const world = useWorld();
  useScene(user ? { shot: 'gate', guide: user.profile.guide, subject: picked ?? undefined } : null);
  useEffect(() => {
    let live = true;
    learn.openSubjects().then((r) => { if (live) setOpen(new Set(r.open)); }, () => {}); // passes just say "coming soon" if this fails
    return () => { live = false; window.clearTimeout(timer.current); };
  }, []);
  if (!user) return null;
  const pick = (s: SubjectId) => {
    setPicked(s);
    timer.current = window.setTimeout(() => nav(`/piverse/climb/${s}`, { state: { arrive: true } }), prefersReduced() ? 0 : 1900); // the pass is stamped first (CSS)
  };
  return (
    <AppShell fill>
      <div className={`gt${world ? ' in-valley' : ''}`}>
        {!world && <><div className="gt-far" aria-hidden="true"><Layers place="summit" /></div>
        {/* the gate over the trail: two stone pillars, a timber beam, flags on the wind */}
        <svg className="gt-gate" viewBox="0 0 800 520" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
          <path d="M330 520q30-90 60-170h20q40 90 70 170z" fill="#D9CDB4" />
          {[96, 624].map((x) => <g key={x}><path d={`M${x} 170h80v350h-80z`} fill="#8C94A8" /><path d={`M${x} 170h80v16h-80z`} fill="#A3AABB" /><path d={`M${x} 226h80M${x} 276h80M${x} 330h80M${x} 388h80M${x} 450h80M${x + 34} 186v40M${x + 50} 226v50M${x + 26} 276v54M${x + 52} 330v58M${x + 30} 388v62M${x + 48} 450v70`} stroke="#737B90" strokeWidth="3" /></g>)}
          <path d="M60 128h680v42H60z" fill="#7A5238" /><path d="M60 128h680v9H60z" fill="#A9764F" /><path d="M40 96h720l-30 32H70z" fill="#5C3528" /><path d="M56 88h688v10H56z" fill="#4A3228" />
          <Flags d="M20 60Q400 210 780 60" />
        </svg></>}
        <div className="counter gt-counter" role="group" aria-label="Pick a subject to climb">
          <div className="counter-say gt-say">
            <h1>Mountain gateway <span lang="ne">हिमाल प्रवेशद्वार</span></h1>
            <p>Every subject is its own mountain. Take a Grade {user.profile.grade} trek pass and start climbing.</p>
          </div>
          <TicketFan subjects={user.profile.subjects} grade={user.profile.grade} open={open} picked={picked} onPick={pick} />
          {!picked && <button type="button" className="counter-back" onClick={() => nav('/piverse', { state: { back: 'tickets' } })}>Back to the bus</button>}
          <p className="sr-only" role="status">{picked ? 'Pass stamped. On to the mountain.' : ''}</p>
        </div>
        {!world && <span className="gt-guide" aria-hidden="true"><GuideFigure id={helperOf(user.profile.guide).id} mood="wave" /></span>}
      </div>
    </AppShell>
  );
}
