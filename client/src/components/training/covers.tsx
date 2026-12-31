import type { ReactNode } from 'react';

/** What is printed on each subject's cover: one colour of cloth, and a picture of what the subject is about. */
const LINE = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const maths = <><g {...LINE}><path d="M18 78L62 14l44 64z" /><path d="M62 14v64M62 70h8v8" /><circle cx="62" cy="56" r="21" strokeDasharray="1 7" /></g><path d="M62 14l44 64H62z" fill="#FFB534" opacity=".85" /><circle cx="62" cy="14" r="5" fill="#fff" /></>;
const globe = <><circle cx="60" cy="46" r="34" fill="#8DB9F0" /><path d="M34 30q12-14 26-10 2 12-10 16-4 12-14 8zM66 44q18-6 24 4-2 16-16 22-10-8-8-26z" fill="#7FB069" /><g {...LINE} strokeWidth={2.5}><circle cx="60" cy="46" r="34" /><path d="M26 46h68M60 12q-20 34 0 68M60 12q20 34 0 68" opacity=".6" /></g></>;
const flask = <><path d="M50 14h20v22l20 38a8 8 0 0 1-7 12H37a8 8 0 0 1-7-12l20-38z" fill="#fff" opacity=".22" /><path d="M39 58h42l9 17a8 8 0 0 1-7 11H37a8 8 0 0 1-7-11z" fill="#8FE0B0" /><circle cx="52" cy="70" r="4" fill="#fff" /><circle cx="66" cy="76" r="3" fill="#fff" /><path d="M50 14v22L30 74a8 8 0 0 0 7 12h46a8 8 0 0 0 7-12L70 36V14M46 14h28" {...LINE} /></>;
const money = <><g fill="#FFB534">{[0, 1, 2, 3].map((i) => <ellipse key={i} cx="40" cy={76 - i * 9} rx="20" ry="7" stroke="#7A4E08" strokeWidth="1.500" />)}</g><path d="M66 76V54M82 76V40M98 76V22" stroke="currentColor" strokeWidth="9" /><path d="M60 40l18-14 8 4 16-18" {...LINE} /></>;
const ART: Record<string, { cloth: string; art: ReactNode }> = {
  maths: { cloth: '#A92730', art: maths },
  optMaths: { cloth: '#7D2A5C', art: <g {...LINE}><path d="M20 80V12M12 72h96" opacity=".7" /><path d="M22 66q22-74 42-26t40-26" stroke="#FFB534" strokeWidth="4" /><path d="M64 40v32M20 40h44" strokeDasharray="2 6" /></g> },
  science: { cloth: '#1C6B5A', art: <><g {...LINE}><ellipse cx="60" cy="46" rx="44" ry="15" transform="rotate(28 60 46)" /><ellipse cx="60" cy="46" rx="44" ry="15" transform="rotate(-28 60 46)" /><ellipse cx="60" cy="46" rx="15" ry="42" /></g><circle cx="60" cy="46" r="8" fill="#FFB534" /><circle cx="22" cy="25" r="5" fill="#fff" /><circle cx="98" cy="25" r="5" fill="#fff" /><circle cx="60" cy="88" r="5" fill="#fff" /></> },
  english: { cloth: '#2A4F9E', art: <><path d="M20 20h54a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H44L28 72V58h-8a8 8 0 0 1-8-8V28a8 8 0 0 1 8-8z" fill="#fff" /><text x="47" y="49" textAnchor="middle" fontSize="28" fontWeight="700" fill="#2A4F9E" fontFamily="var(--display)">Aa</text><path d="M108 16q-34 18-38 66 34-14 38-66zM70 82l22-38" fill="#FFB534" stroke="#17205A" strokeWidth="2" /></> },
  nepali: { cloth: '#B5472A', art: <><text x="60" y="70" textAnchor="middle" fontSize="66" fontWeight="700" fill="#fff" fontFamily="var(--deva)">क</text><path d="M14 82q46-14 92 0" {...LINE} stroke="#FFB534" /></> },
  social: { cloth: '#74551C', art: <>{globe}</> }, socialHv: { cloth: '#74551C', art: globe },
  hpca: { cloth: '#6B3F7D', art: <><path d="M58 12c-26 0-44 16-44 36s18 34 38 34c9 0 10-7 6-12-5-7 0-13 8-13h16c12 0 20-8 20-18 0-17-20-27-44-27z" fill="#F7EBD3" />{[['#D32F37', 34, 44], ['#FFB534', 46, 27], ['#2F9A5B', 66, 24], ['#3D6FC4', 84, 33]].map(([c, x, y]) => <circle key={c} cx={x} cy={y} r="6.500" fill={String(c)} />)}<path d="M108 20L76 74l-6 12 11-8 30-54z" fill="#FFB534" stroke="#3B1F48" strokeWidth="2" /></> },
  computer: { cloth: '#25405F', art: <><path d="M16 16h88v54H16z" {...LINE} fill="#0D0F1A" /><g {...LINE} stroke="#8FE0B0"><path d="M36 32l-10 11 10 11M54 32l10 11-10 11" /><path d="M74 54h18" stroke="#FFB534" /></g><path d="M44 84h32" {...LINE} /></> },
  chemistry: { cloth: '#1C6B5A', art: flask },
  biology: { cloth: '#3C6B2C', art: <><path d="M20 78Q14 18 100 12 104 82 40 78z" fill="#A6D382" /><path d="M14 88Q44 52 84 28M44 62V38M60 48V28M52 56h24" {...LINE} /></> },
  physics: { cloth: '#3A3F8F', art: <><g {...LINE}><path d="M26 12h68M42 12L30 62M60 12v52M78 12l22 44" /></g><circle cx="29" cy="68" r="10" fill="#C9D2F4" /><circle cx="60" cy="72" r="10" fill="#C9D2F4" /><circle cx="103" cy="62" r="10" fill="#FFB534" /></> },
  economics: { cloth: '#17706F', art: money }, business: { cloth: '#8A4B12', art: money }, accounts: { cloth: '#8A4B12', art: money }, accountancy: { cloth: '#8A4B12', art: money },
};
const CLOTHS = ['#2A4F9E', '#1C6B5A', '#7D2A5C', '#8A4B12', '#3A3F8F', '#A92730'];
/** The cover of a subject the app has no picture for: a mountain, on a cloth that is always the same for that name. */
export const coverOf = (s: { name: string; appKey?: string | null }) => ART[s.appKey ?? ''] ?? { cloth: CLOTHS[[...s.name].reduce((a, c) => a + c.charCodeAt(0), 0) % CLOTHS.length]!, art: <><path d="M8 82l34-52 16 22 18-34 38 64z" fill="#fff" opacity=".9" /><path d="M76 18l18 30-10-3-8 8-7-8-8 3z" fill="#FFB534" /><path d="M8 82h106" {...LINE} /></> };
