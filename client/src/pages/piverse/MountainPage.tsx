import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../../components/app/AppShell';
import { helperOf } from '../../components/illustrations/studentIds';
import { prefersReduced } from '../../components/landingpage/motion';
import { GuideHead } from '../../components/learning/Trail';
import MountainScene, { type Camp } from '../../components/mountain/MountainScene';
import CampPins from '../../components/mountain/CampPins';
import { baseCamp, campSpots, frameFor } from '../../components/mountain/path';
import { SUBJECTS, type SubjectId } from '../../data/curriculum';
import { useAuth } from '../../features/auth';
import { useCourse } from '../../features/learning/useCourse';
import { useVoice } from '../../features/sound/sound';
import { useScene, useWorld } from '../../world/stage';

const size = () => `${window.innerWidth}x${window.innerHeight}`; // a string, so the snapshot is stable
const onResize = (cb: () => void) => { window.addEventListener('resize', cb); return () => window.removeEventListener('resize', cb); };
const introKey = (uid: string, s: string) => `piverse:camp-intro:${uid}:${s}`;
type Ask = 'start' | 'climb' | 'flags' | 'xp';
/** Shown on a mountain whose chapters aren't written up yet, so the climb can be seen; marked as samples everywhere. */
const SAMPLES: Camp[] = (['done', 'done', 'current', 'locked', 'locked'] as const).map((status, i) => ({
  id: `sample-${i + 1}`, code: `S${i + 1}`, title: ['Foothill hut', 'Forest lodge', 'Chorten pass', 'High tents', 'Ridge shelter'][i], status, unit: 'Sample camps', sample: true,
}));

/**
 * A subject's mountain (/piverse/climb/:subject), for the student's grade: one mountain, one road spiralling up it, a camp for each
 * chapter in the curriculum's order, Base Camp at the bottom with the guide. Chapter states, XP and counts come from
 * the learning API (useCourse); a subject whose chapters are not written up yet gets its mountain and Base Camp with no
 * camps, and the guide says so. Arriving from the bus (state.arrive) pulls back from Base Camp to the whole mountain;
 * "Back to the bus" zooms into the parked bus and rides home.
 */
export default function MountainPage() {
  const { subject } = useParams<{ subject: SubjectId }>();
  const { user } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [vw, vh] = useSyncExternalStore(onResize, size, () => '1440x900').split('x').map(Number);
  const ratio = Math.round((vw / vh) * 100) / 100, tall = ratio <= 1;
  const f = useMemo(() => frameFor(ratio), [ratio]);
  const unit = tall ? vw / f.w : vh / f.h; // screen pixels per unit of the drawing
  const home = useCourse(subject);
  const world = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [step, setStep] = useState<number | null>(null); // the guide's first-visit explanation, step by step
  const [ask, setAsk] = useState<Ask | null>(null);
  const [talk, setTalk] = useState(false); // the guide's questions, open after a tap on the guide
  const arrive = Boolean((loc.state as { arrive?: boolean } | null)?.arrive);

  const grade = user?.profile.grade ?? 0;
  // the camps: every chapter the admin set up for this subject and grade, in order, with this student's progress.
  // Until the subject has chapters, sample camps show how the climb will look.
  const chapters = useMemo(() => home.data?.units.flatMap((u) => u.chapters.map((c) => ({ ...c, unit: u.title }))) ?? [], [home.data]);
  const course = home.status !== 'ready' || chapters.length > 0;
  const list: Camp[] = useMemo(() => {
    if (home.status === 'ready' && chapters.length === 0) return SAMPLES;
    // a camp with nothing published yet is drawn locked but marked "soon": it never blocks the camps above it
    return chapters.map((c) => ({ id: c.id, code: c.code, title: c.title, status: c.status === 'soon' ? 'locked' : c.status, unit: c.unit, soon: c.status === 'soon' }));
  }, [home.status, chapters]);
  const stars = chapters.reduce((n, c) => n + c.levels.reduce((m, l) => m + l.stars, 0), 0);
  const xp = home.data?.xp ?? 0;
  const stats = course && home.data ? { stars } : undefined;
  const spots = useMemo(() => campSpots(f, list.length).spots, [f, list.length]);
  const current = list.find((c) => c.status === 'current') ?? list.find((c) => c.status === 'open');
  const done = list.filter((c) => c.status === 'done').length;

  const in3d = useWorld();
  useScene(user && subject && home.status !== 'loading' ? { shot: 'mountain', guide: user.profile.guide, subject, camps: list.map((c) => (c.soon ? 'soon' : c.status)) } : null);

  // the first visit to this mountain starts the guide's explanation
  useEffect(() => {
    if (!user || !subject) return;
    if (localStorage.getItem(introKey(user.id, subject))) return;
    const t = window.setTimeout(() => setStep(0), arrive && !prefersReduced() ? 1700 : 300);
    return () => window.clearTimeout(t);
  }, [user, subject, arrive]);

  // arriving: the camera pulls back from Base Camp to show the whole mountain
  useLayoutEffect(() => {
    if (!arrive || prefersReduced()) return;
    const w = world.current;
    if (!w) return;
    if (in3d) { nav(loc.pathname, { replace: true, state: null }); return; } // the valley's own camera makes the trip
    const b = baseCamp(f);
    w.style.transformOrigin = `${(b.bus.x / f.w) * 100}% ${((b.bus.y - 90 * b.bus.k) / f.h) * 100}%`;
    const a = w.animate([{ transform: 'scale(3.2)', opacity: 0 }, { offset: 0.2, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 1600, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    nav(loc.pathname, { replace: true, state: null });
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const words = useRef<HTMLDivElement>(null);
  useVoice(words, user ? helperOf(user.profile.guide).voice : 'didi', { name: user?.name.split(' ')[0] });

  if (!user) return null;
  if (!subject || !user.profile.subjects.includes(subject)) return <Navigate to="/piverse" replace />;
  const sub = SUBJECTS[subject], g = helperOf(user.profile.guide), first = user.name.split(' ')[0];
  const endIntro = () => { setStep(null); localStorage.setItem(introKey(user.id, subject), '1'); };
  const sample = !course;
  const toBus = () => {
    const w = world.current, go = () => nav('/piverse', { state: { from: subject } });
    if (!w || in3d || prefersReduced()) { go(); return; }
    const b = baseCamp(f);
    w.style.transformOrigin = `${(b.bus.x / f.w) * 100}% ${((b.bus.y - 90 * b.bus.k) / f.h) * 100}%`; // the parked bus
    w.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(3)', opacity: 0 }], { duration: 800, easing: 'cubic-bezier(.55, 0, .7, .3)', fill: 'forwards' }).finished.then(go, go);
  };

  // what the guide says: the explanation on a first visit, then answers to the questions below the bubble
  const intro: string[] = course ? [
    `This whole mountain is ${sub.en} for Grade ${grade}. The road from here winds round the mountain to the summit, past a camp for every chapter, in the order your course follows: ${list.length || 'all its'} camps.`,
    `Follow the road up. Tap any camp to see its chapter; the open ones let you walk in. ${current ? `Your camp now is ${current.code}, ${current.title}.` : ''}`,
    `Inside each camp there's a level of questions for every topic, from easy to steep. The last one is the final level: pass it, and the next camp up the road opens. If you'd rather prepare first, the bus also goes to the Training Centre.`,
    `Every level you finish earns up to three stars${stats ? `; you have ${stats.stars} so far` : ''}. Passed camps fly a flag, the camp you're on glows, and locked camps wait behind a padlock until the one below is passed.`,
  ] : [
    `This mountain is ${sub.en} for Grade ${grade}. Its chapters aren't ready yet, so the camps you see are samples: they show how the climb will look, round the mountain from here to the summit.`,
    `When the chapters arrive, each becomes a real camp on this road. Until then the bus can take you to any of your other subjects, or to the Training Centre.`,
  ];
  const answers: Record<Ask, string> = course ? {
    start: current ? `Start at Camp ${current.code}, ${current.title}. It's the one glowing on the road.` : `Every camp is passed. You've reached the summit of ${sub.en}!`,
    climb: `Finish each level in a camp, then pass its final level. Each level shows the score it needs. The final one opens the next camp up the road.`,
    flags: `A flag means passed. A glow is the camp you're on. A padlock is locked until the camp below it is passed. ${done} of ${list.length} camps passed so far.`,
    xp: stats ? `You have ${stats.stars} stars and ${xp} XP. A level earns up to three stars, for how well you did, and its XP once: the first time you pass.` : `Your stars show here once your progress loads.`,
  } : {
    start: `${sub.en}'s real camps aren't built yet; the ones on the road are samples. The bus can take you to another subject.`,
    climb: `When this route opens, you'll climb camp by camp: levels first, then a final level to reach the next camp.`,
    flags: `On the sample camps: a flag means passed, the glow is the camp you'd be on, and a padlock is a camp still locked.`,
    xp: `Stars come from levels. You'll earn them here once ${sub.en}'s camps open.`,
  };
  const pick = list.find((c) => c.id === picked);

  // the guide's bubble sits over Base Camp, by the guide: above them on wide screens, beside them on tall ones
  const b = baseCamp(f), [gx, gy, gw] = b.guide;
  const sayAt = in3d ? undefined : tall
    ? { left: `${((gx + gw * 0.9) / f.w) * 100}%`, right: '10px', bottom: '12px' }
    : { left: `max(12px, ${(gx / f.w) * 100}%)`, bottom: `${((f.h - gy + gw * 1.92 + 30) / f.h) * 100}%`, width: 'min(440px, calc(100% - 24px))' };
  const open = step !== null || talk;
  const bubble = open && (
    <div ref={words} className={`pv-say mt-say${tall ? ' is-tall' : ''}${in3d ? ' in-valley' : ''}`} style={sayAt} role="status" aria-live="polite" key={step !== null ? `s${step}` : ask ?? 'idle'}>
      {step !== null ? (
        <>
          {step === 0 ? <p><b><span lang="ne">नमस्ते</span>, {first}!</b> Welcome to <b>{sub.en} Grade {grade}</b> Base Camp. I'm your {g.title}, and I'll be right here at the bottom of the mountain.</p>
            : <p>{intro[step - 1]}</p>}
          <div className="say-acts">
            <button type="button" className="say-skip" onClick={endIntro}>Skip</button>
            <span className="say-dots" aria-hidden="true">{[0, ...intro.map((_, i) => i + 1)].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</span>
            <button type="button" className="btn btn-night sm" onClick={() => (step < intro.length ? setStep(step + 1) : endIntro())}>{step < intro.length ? 'Next' : 'Let’s climb'}</button>
          </div>
        </>
      ) : (
        <>
          <button type="button" className="mt-say-x" aria-label="Close" onClick={() => setTalk(false)}>×</button>
          <p>{ask ? answers[ask] : sample
            ? <><b>{sub.en}'s camps are on the way.</b> These are samples. Ask me anything about the climb.</>
            : <><b>{done} of {list.length} camps passed.</b> Ask me anything, or tap a camp on the road.</>}</p>
          {ask === 'start' && current && !sample && (
            <button type="button" className="btn btn-night sm mt-go" onClick={() => { setTalk(false); setPicked(current.id); }}>Take me there</button>
          )}
          <div className="mt-asks">
            {(['start', 'climb', 'flags', 'xp'] as Ask[]).map((q) => (
              <button key={q} type="button" className={`mt-ask${ask === q ? ' is-on' : ''}`} onClick={() => setAsk(q)}>
                {{ start: 'Where do I start?', climb: 'How do I climb?', flags: 'What do the flags mean?', xp: 'My stars and XP' }[q]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );

  // the altitude gauge: Base Camp at the bottom, the summit at the top, a tick for each camp at its real height
  const at = (id: string) => spots[list.findIndex((c) => c.id === id)];
  const lastDone = [...list].reverse().find((c) => c.status === 'done');
  const climbed = lastDone && at(lastDone.id) ? at(lastDone.id).h : 0;
  const here = current && at(current.id);
  const spot = pick ? at(pick.id) : undefined;
  const cardAt = spot && ({ '--cx': `${(spot.p[0] / f.w) * 100}%`, '--cy': `${(spot.p[1] / f.h) * 100}%` } as CSSProperties);
  const below = spot ? spot.p[1] / f.h < 0.42 : false; // camps high up get their card underneath

  return (
    <AppShell fill>
      <div className={`mt${in3d ? ' in-valley' : ''}${step !== null ? ' is-intro' : ''}`} ref={world}>
        {in3d ? <CampPins list={list} picked={picked} onBus={toBus} onPick={(id) => { setPicked(id === picked ? null : id); setStep(null); setTalk(false); }} /> : <MountainScene f={f} unit={unit} subject={sub.en} subjectNe={sub.ne} grade={grade} list={list} picked={picked} pointed={pointed} guide={user.profile.guide} asking={open}
          onGuide={() => { if (step === null) { setAsk(null); setTalk(!talk); } }} onBus={toBus}
          onPick={(id) => { setPicked(id === picked ? null : id); setStep(null); setTalk(false); }} onPoint={setPointed} />}
        {bubble}
        {in3d && !open && !pick && <button type="button" className="vl-face mt-face" onClick={() => { setAsk(null); setTalk(true); }} aria-label={`Ask ${g.title} about the climb`}><GuideHead id={g.id} /></button>}
        <div className="mt-hud">
          <button type="button" className="mt-back" onClick={toBus}>Back to the bus</button>
        </div>
        <div className="mt-gauge" role="img" aria-label={`${sub.en} Grade ${grade}${sample ? ', sample camps' : ''}: ${done} of ${list.length} camps passed, ${stats?.stars ?? 0} stars, ${xp} XP`}>
          <b>{sub.en} {grade}</b>
          <span className="mt-gauge-n">{done}/{list.length || '…'}{!sample && <> · {stats?.stars ?? 0} stars · {xp} XP</>}{sample && ' · sample'}</span>
          <span className="mt-gauge-track">
            <i className="mt-gauge-fill" style={{ transform: `scaleY(${climbed})` }} />
            {list.map((c, i) => spots[i] && <i key={c.id} className={`mt-gauge-tick is-${c.status}`} style={{ bottom: `${spots[i].h * 100}%` }} />)}
            {here && <i className="mt-gauge-you" style={{ bottom: `${here.h * 100}%` }}><span>{current!.code}</span></i>}
          </span>
        </div>
        {course && home.status === 'error' && <p className="mt-err" role="alert">{home.error} <button type="button" onClick={home.reload}>Try again</button></p>}
        {pick && (
          <div className={`mt-card${below && !in3d ? ' is-below' : ''}${tall ? ' is-tall' : ''}`} style={tall || in3d ? undefined : cardAt} role="dialog" aria-label={`Camp ${pick.code}: ${pick.title}`}>
            <button type="button" className="mt-card-x" aria-label="Close" onClick={() => setPicked(null)}>×</button>
            <span className="mt-card-k">{pick.sample ? `Sample camp ${pick.code}` : `Camp ${pick.code} · ${pick.unit}`}</span>
            <b className="mt-card-h">{pick.title}</b>
            {(() => {
              if (pick.sample) return <p className="mt-card-p">A sample camp, to show how the climb will look. {sub.en}'s chapters aren't ready yet, so there's nothing to enter here.</p>;
              const ch = chapters.find((c) => c.id === pick.id);
              if (pick.soon) return <p className="mt-card-p">Coming soon. Its levels aren’t ready yet, so you can climb on past it.</p>;
              if (pick.status === 'locked') {
                const i = list.findIndex((c) => c.id === pick.id), prev = list[i - 1];
                return <p className="mt-card-p">Locked. {prev ? `Pass the final level of Camp ${prev.code} to open this camp.` : 'This camp opens soon.'}</p>;
              }
              return (
                <>
                  <p className="mt-card-p">{pick.status === 'done' ? 'Passed. Come back any time to practise.' : pick.status === 'current' ? 'Your current camp.' : 'Open.'}
                    {ch ? ` ${ch.levels.filter((l) => l.status === 'done').length} of ${ch.levels.length} levels done · ${ch.levels.reduce((n, l) => n + l.stars, 0)} of ${ch.levels.length * 3} stars.` : ''}</p>
                  <button type="button" className="btn btn-night" onClick={() => nav(`/piverse/climb/${subject}/camp/${pick.id}`)}>{pick.status === 'done' ? 'Revisit camp' : 'Enter camp'}</button>
                </>
              );
            })()}
          </div>
        )}
      </div>
    </AppShell>
  );
}
