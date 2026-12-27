import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import { ASKS, answer, type Ask } from '../../features/learning/guideTalk';
import Icon from '../app/Icon';
import { Flags } from '../illustrations/Landmarks';
import { Student } from '../illustrations/Students';
import { guideOf } from '../illustrations/studentIds';

/**
 * The world of the mountain, carried inside camps and levels: the same sky, ridges, pines and prayer flags as the
 * mountain page, and the student's own guide (picked at sign-up) walking the trail with them.
 */

export type Mood = 'idle' | 'wave' | 'cheer' | 'think' | 'walk';

/** The guide, full height. Moods are CSS: a wave of the arm, a hop of joy, a tilt to think, a step while walking. */
export function GuideFigure({ id, mood = 'idle', className = '' }: { id: GuideId; mood?: Mood; className?: string }) {
  return <span className={`gd gd-${mood} ${className}`} aria-hidden="true"><Student id={id} /></span>;
}

/** The guide's face in a circle, beside something they say. */
export function GuideHead({ id, className = '' }: { id: GuideId; className?: string }) {
  return <span className={`gd-head ${className}`} aria-hidden="true"><Student id={id} head /></span>;
}

/** One thing the guide says, with their face: at the top of Watch and Read. */
export function GuideLine({ id, children }: { id: GuideId; children: ReactNode }) {
  return (
    <div className="gd-line">
      <GuideHead id={id} />
      <p className="gd-bubble"><b>{guideOf(id).title}</b> {children}</p>
    </div>
  );
}

type Facts = { code: string; final: boolean; videos: number; minutes: number; questions: number; passMark: number };

/**
 * A level's banner: its stretch of mountain, with the title on the sky and the guide standing on the ridge. The guide
 * greets the student; a tap on the guide asks them about the level, as on the mountain page.
 */
export function LevelScene({ guide, title, code, sub, greeting, facts, high }: {
  guide: GuideId; title: string; code: string; sub: ReactNode; greeting: string; facts: Facts;
  /** true for a final level: the scene is near the snow line */
  high: boolean;
}) {
  const g = guideOf(guide);
  const [talk, setTalk] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [hello, setHello] = useState(true);
  const me = useRef<HTMLButtonElement>(null);
  const close = () => { setTalk(false); setHello(false); setAsk(null); me.current?.focus(); };
  const say = talk ? (ask ? answer(ask, facts) : `Ask me anything about level ${code}.`) : greeting;
  return (
    <header className={`ls${high ? ' is-high' : ''}`}>
      <Ridges high={high} />
      <div className="ls-text">
        <p className="ls-code"><span>{code}</span></p>
        <h1 className="ls-h1">{title}</h1>
        <p className="ls-sub">{sub}</p>
      </div>
      <div className="ls-guide">
        {(hello || talk) && (
          // the bubble stays mounted while the student asks, so focus stays on the question they tapped
          <div className="ls-say">
            <button type="button" className="ls-say-x" aria-label={`Close ${g.title}’s message`} onClick={close}><Icon name="cross" size={16} /></button>
            <p className="ls-say-t" key={`${talk}${ask ?? ''}`}>{!talk && <b><span lang="ne">नमस्ते</span>! </b>}{say}</p>
            {talk && (
              <div className="ls-asks">
                {(Object.keys(ASKS) as Ask[]).map((a) => (
                  <button key={a} type="button" className={`ls-ask${ask === a ? ' is-on' : ''}`} aria-pressed={ask === a} onClick={() => setAsk(a)}>{ASKS[a]}</button>
                ))}
              </div>
            )}
          </div>
        )}
        {/* always in the page, so screen readers hear each answer */}
        <p className="sr-only" role="status">{talk && ask ? say : ''}</p>
        <button type="button" className="ls-me" ref={me} onClick={() => { setTalk((t) => !t); setHello(false); setAsk(null); }} aria-expanded={talk} aria-label={`Talk to your guide, ${g.title}`}>
          <GuideFigure id={guide} mood={talk ? 'think' : 'wave'} />
          <span className="ls-me-tag">{g.title}</span>
        </button>
      </div>
    </header>
  );
}

/** The scenery behind a camp or level, drawn like the mountain page: sky, far peaks with snow, ridges, pines, prayer flags. */
export function Ridges({ high }: { high: boolean }) {
  return (
    <svg className="ls-art" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ls-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={high ? '#3F7CC8' : '#5E97D6'} /><stop offset=".75" stopColor={high ? '#B6D3F0' : '#CFE6F7'} />
        </linearGradient>
        <radialGradient id="ls-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#FFF4D6" stopOpacity=".95" /><stop offset="1" stopColor="#FFF4D6" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1200" height="260" fill="url(#ls-sky)" />
      <circle cx="930" cy="58" r="120" fill="url(#ls-sun)" />
      <g className="ls-clouds" fill="#fff" opacity=".85">
        <path d="M120 70q14-22 38-12 14-16 34 0 22-4 22 16H112q-6-4 8-4z" /><path d="M640 44q10-16 28-9 10-12 26 0 16-3 16 12h-76q-4-3 6-3z" />
      </g>
      <path d="M0 170L90 92l60 40 110-86 90 70 80-44 120 84 100-64 120 80 90-56 110 74 110-62 120 70V260H0z" fill={high ? '#AEB8D8' : '#B9C1DE'} />
      <path d="M260 46l-46 40 26-8 20 16 22-12 20 6zM570 64l-36 30 22-6 14 10 18-10 18 4zM890 90l-40 34 24-6 16 12 18-10 20 4z" fill="#F7F9FC" />
      {high ? (
        <>
          <path d="M0 196Q170 128 380 168T780 150T1200 164V260H0z" fill="#E6ECF6" />
          <path d="M0 226Q260 182 520 212T1200 200V260H0z" fill="#F7F9FC" />
          <path d="M520 212Q700 190 860 204T1200 200V260H600z" fill="#D7E0EE" />
        </>
      ) : (
        <>
          <path d="M0 192Q170 136 380 172T780 156T1200 170V260H0z" fill="#A9BC93" />
          <path d="M0 226Q260 186 520 214T1200 206V260H0z" fill="#7E9F5A" />
          <g fill="#3F6E4A">{[[1010, 206], [1046, 212], [1140, 208]].map(([x, y]) => <path key={x} d={`M${x} ${y! - 34}l-13 34h26z`} />)}</g>
        </>
      )}
      <path d="M40 232V150M1160 226V146" stroke="#5A5A66" strokeWidth="3" />
      <g className="ls-flags"><Flags d="M40 152Q600 236 1160 148" /></g>
    </svg>
  );
}

type Sign = { part: 'watch' | 'read'; title: string; detail: string; preview: ReactNode };

/** Where to start, as a fork in the trail: two wooden signposts, and the guide standing where the paths split. */
export function TrailFork({ guide, line, signs, onPick, skip }: { guide: GuideId; line: string; signs: [Sign, Sign]; onPick: (p: 'watch' | 'read') => void; skip?: ReactNode }) {
  return (
    <section className="tf" aria-labelledby="tf-h">
      <h2 id="tf-h" className="sr-only">How do you want to start?</h2>
      <svg className="tf-path" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M200 300C200 250 170 236 110 226S70 190 70 150" className="tf-trail" />
        <path d="M200 300C200 250 230 236 290 226S330 190 330 150" className="tf-trail" />
      </svg>
      <div className="tf-signs">
        {[signs[0], null, signs[1]].map((s, i) => s ? (
          <button key={s.part} type="button" className={`tf-sign is-${s.part}`} style={{ animationDelay: `${0.12 + i * 0.06}s` }} onClick={() => onPick(s.part)}>
            <span className="tf-board">
              <span className="tf-arrow" aria-hidden="true"><Icon name={s.part} size={22} /></span>
              <b>{s.title}</b>
              <span className="tf-detail">{s.detail}</span>
              <span className="tf-preview">{s.preview}</span>
            </span>
            <span className="tf-post" aria-hidden="true" />
          </button>
        ) : (
          // the guide stands where the trail splits
          <div key="guide" className="tf-guide">
            <p className="gd-bubble tf-say"><b>{guideOf(guide).title}</b> {line}</p>
            <GuideFigure id={guide} mood="idle" />
          </div>
        ))}
      </div>
      {skip}
    </section>
  );
}

/**
 * Beside the reading: a trail with a stone for each heading, and the guide's face climbing it as the student reads.
 * Positions come from the page itself, so it fits any number of headings and any length of text.
 */
export function ReadTrail({ guide, body, active }: { guide: GuideId; body: React.RefObject<HTMLElement | null>; active: boolean }) {
  const [stones, setStones] = useState<{ id: string; at: number; label: string }[]>([]);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const el = body.current;
    if (!el || !active) return;
    let raf = 0;
    const measure = () => {
      const h = el.offsetHeight || 1;
      setStones([...el.querySelectorAll<HTMLElement>('.lv-h')].map((x) => ({ id: x.id, at: x.offsetTop / h, label: x.textContent ?? '' })));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        // the reader's eye: 40% down the screen
        setAt(Math.min(1, Math.max(0, (window.innerHeight * 0.4 - r.top) / (r.height || 1))));
      });
    };
    measure(); onScroll();
    const ro = new ResizeObserver(() => { measure(); onScroll(); });
    ro.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [body, active]);
  return (
    <div className="rt" aria-hidden="true">
      <span className="rt-done" style={{ transform: `scaleY(${at})` }} />
      {stones.map((s) => <span key={s.id} className={`rt-stone${at >= s.at ? ' is-past' : ''}`} style={{ top: `${s.at * 100}%` }} title={s.label} />)}
      <span className="rt-me" style={{ top: `${at * 100}%` }}><GuideHead id={guide} /></span>
    </div>
  );
}
