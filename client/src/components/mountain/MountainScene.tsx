import { useMemo } from 'react';
import { Student } from '../illustrations/Students';
import type { GuideId } from '../../features/auth';
import type { ChapterStatus } from '../../features/learning';
import { baseCamp, campScale, campSpots, type Frame, type Pt, radius, road, runs, surf } from './path';

export type Camp = { id: string; code: string; title: string; status: ChapterStatus; unit: string; sample?: boolean; soon?: boolean };

/** A repeatable pseudo-random number in [0, 1) for seed i, so trees and rocks stay put between renders. */
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pts2d = (ps: Pt[]) => ps.map((p) => p.join(' ')).join('L');

/**
 * One chapter's camp beside the road. Each unit has its own kind of camp, so the climb changes as you go up: a
 * timber hut, an A-frame lodge, a stone chorten checkpoint, a tent camp. Its state shows on it: passed camps fly a
 * flag and wear a green tick, your current camp glows with a lit window, a locked camp is grey with a padlock.
 * A number plate under it gives the chapter; hovering or focusing shows its title.
 */
function CampMark({ c, at, k, pk, kind, on, onPick, onPoint }: { c: Camp; at: Pt; k: number; pk: number; kind: number; on: boolean; onPick: () => void; onPoint: (on: boolean) => void }) {
  const locked = c.status === 'locked', done = c.status === 'done', cur = c.status === 'current';
  const wall = locked ? '#B9B4AA' : '#E9D2A8', roof = locked ? '#8E8A82' : done ? '#2F9A5B' : cur ? '#D3283A' : '#7A4A36';
  const win = cur ? '#FFE29A' : '#9BC7E8', door = locked ? '#6E6A62' : '#4A2E26';
  const state = c.soon ? 'coming soon' : locked ? 'locked' : done ? 'passed' : cur ? 'your current camp' : 'open';
  return (
    <a href={`#camp-${c.code}`} className={`camp is-${c.status}${on ? ' is-on' : ''}`} data-camp={c.id}
      aria-label={`${c.sample ? 'Sample camp' : 'Camp'} ${c.code}, ${c.title}: ${state}`}
      onClick={(e) => { e.preventDefault(); onPick(); }} onPointerEnter={() => onPoint(true)} onPointerLeave={() => onPoint(false)} onFocus={() => onPoint(true)} onBlur={() => onPoint(false)}>
      <g transform={`translate(${at[0]} ${at[1] - 6 * k})`}>
        {/* a generous invisible target, so small camps high up are still easy to tap */}
        <circle r={Math.max(46 * k, 34 * pk)} cy={-20 * k} fill="transparent" />
        <g transform={`scale(${k})`}>
          {cur && <circle className="camp-glow" r="66" cy="-26" fill="#FFD58A" opacity=".6" />}
          <ellipse cx="0" cy="4" rx="44" ry="9" fill="rgba(40,30,20,.28)" />
          {kind === 0 && <g>{/* timber hut */}
            <rect x="-28" y="-36" width="56" height="40" fill={wall} /><rect x="-28" y="-36" width="56" height="40" fill="url(#mt-wallshade)" />
            <path d="M-36 -34l36 -30 36 30z" fill={roof} /><path d="M0 -64l36 30h-9z" fill="rgba(0,0,0,.16)" />
            <rect x="-8" y="-18" width="16" height="22" fill={door} />{!locked && <rect x="13" y="-27" width="10" height="10" fill={win} />}
          </g>}
          {kind === 1 && <g>{/* A-frame lodge */}
            <path d="M-40 4L0 -66L40 4z" fill={roof} /><path d="M0 -66L40 4H26z" fill="rgba(0,0,0,.18)" />
            <path d="M-24 4L0 -38L24 4z" fill={wall} /><rect x="-7" y="-16" width="14" height="20" fill={door} />
            {!locked && <circle cx="0" cy="-26" r="5" fill={win} />}<path d="M-44 4h88" stroke="#6B4A33" strokeWidth="5" />
          </g>}
          {kind === 2 && <g>{/* stone chorten checkpoint, whitewashed, with a painted band */}
            <rect x="-26" y="-14" width="52" height="18" fill={locked ? '#A9A59D' : '#F1EEE6'} /><rect x="-20" y="-28" width="40" height="14" fill={locked ? '#B9B4AA' : '#FBF9F3'} />
            <path d="M-18 -28q18 -34 36 0z" fill={locked ? '#C4C0B8' : '#FFFFFF'} /><rect x="-4" y="-56" width="8" height="16" fill={locked ? '#8E8A82' : '#E0A82E'} />
            <path d="M-4 -56l4 -10 4 10z" fill={locked ? '#8E8A82' : '#E0A82E'} /><rect x="-26" y="-16" width="52" height="5" fill={roof} />
            <rect x="-6" y="-6" width="12" height="10" fill={door} />
          </g>}
          {kind === 3 && <g>{/* tent camp: two tents and a pole */}
            <path d="M-44 4L-18 -40L8 4z" fill={locked ? '#9E9A92' : roof} /><path d="M-18 -40L8 4H-4z" fill="rgba(0,0,0,.18)" />
            <path d="M-4 4L20 -30L44 4z" fill={locked ? '#B9B4AA' : '#E08A1E'} /><path d="M20 -30L44 4H34z" fill="rgba(0,0,0,.16)" />
            <path d="M-24 4l6 -16 6 16z" fill="#2B1E18" />{!locked && <circle cx="20" cy="-12" r="4" fill={win} />}
          </g>}
          {done && <g><path d="M28 -62v-42" stroke="#5A5A66" strokeWidth="3" /><path d="M30 -104l24 8-24 8z" fill="#FFB534" />
            <circle cx="-24" cy="-50" r="12" fill="#2F9A5B" /><path d="M-30 -50l4 4 9 -9" stroke="#fff" strokeWidth="3" fill="none" /></g>}
          {locked && <g><rect x="-11" y="-62" width="22" height="17" rx="3" fill="#5A5650" /><path d="M-6 -62v-6a6 6 0 0 1 12 0v6" stroke="#5A5650" strokeWidth="3.5" fill="none" /></g>}
        </g>
        <g transform={`scale(${pk})`}>
          <rect x={-(10 + c.code.length * 5.4)} y="8" width={20 + c.code.length * 10.8} height="28" rx="9" className="camp-plate" />
          <text y="28" textAnchor="middle" className="camp-num">{c.code}</text>
        </g>
        {on && (
          <g className="camp-label" transform={`translate(0 ${-92 * k}) scale(${pk})`}>
            <rect x={-Math.max(90, c.title.length * 6.6)} y="-26" width={Math.max(180, c.title.length * 13.2)} height="40" rx="12" />
            <text y="1" textAnchor="middle">{c.title}</text>
          </g>
        )}
      </g>
    </a>
  );
}

/** The bus that brought you, parked at Base Camp: a little Nepali local bus with its roof rack and a name board. */
function ParkedBus() {
  return (
    <g>
      <ellipse cx="0" cy="44" rx="170" ry="14" fill="rgba(40,30,20,.28)" />
      <rect x="-150" y="-80" width="300" height="112" rx="20" fill="#F7F2EA" stroke="#17205A" strokeWidth="6" />
      <rect x="-150" y="-6" width="300" height="12" fill="#2F5BB7" /><rect x="-150" y="8" width="300" height="5" fill="#D3283A" />
      {[-128, -72, -16].map((x) => <rect key={x} x={x} y="-64" width="46" height="40" rx="6" fill="#A9D2EE" stroke="#17205A" strokeWidth="4" />)}
      <rect x="44" y="-64" width="40" height="88" rx="5" fill="#7FA9CC" stroke="#17205A" strokeWidth="4" />
      <rect x="96" y="-64" width="48" height="44" rx="6" fill="#A9D2EE" stroke="#17205A" strokeWidth="4" />
      {/* roof rack with a sack and a bag tied on */}
      <path d="M-130 -84v-14M-60 -84v-14M10 -84v-14M80 -84v-14M-136 -98h222" stroke="#17205A" strokeWidth="5" strokeLinecap="round" />
      <rect x="-118" y="-124" width="70" height="26" rx="10" fill="#F1EEE6" stroke="#3F78B5" strokeWidth="4" /><rect x="-30" y="-120" width="52" height="22" rx="8" fill="#3E8E6A" />
      <rect x="-132" y="-4" width="164" height="26" rx="5" fill="#D32F37" /><text x="-50" y="15" textAnchor="middle" className="mt-busboard">पाइभर्स यातायात</text>
      {[-92, 92].map((x) => <g key={x}><circle cx={x} cy="34" r="24" fill="#2B2B33" /><circle cx={x} cy="34" r="10" fill="#9A9AA6" /></g>)}
      <circle cx="150" cy="10" r="7" fill="#FFE29A" />
    </g>
  );
}

/**
 * The subject's mountain, drawn as a solid you could walk round: lit and shaded faces split by gullies running to the
 * summit, faint strata, a snow cap, forest on the lower slopes, mist where the road goes round the shoulders, and
 * the one road spiralling up from Base Camp, narrowing as it climbs and getting smaller with distance. Camps stand on
 * the stretches that face you. At its foot, Base Camp: your guide, the bus that brought you beside them, the
 * signboard, tents, prayer flags and a campfire; a nearer hill in the corner for depth.
 */
export default function MountainScene({ f, unit, subject, subjectNe, grade, list, picked, pointed, guide, asking, onGuide, onBus, onPick, onPoint }: {
  /** screen pixels per unit of the drawing, so number plates and labels keep a readable size on every screen */
  f: Frame; unit: number; subject: string; subjectNe: string; grade: number; list: Camp[]; picked: string | null; pointed: string | null;
  guide: GuideId; asking: boolean; onGuide: () => void; onBus: () => void; onPick: (id: string) => void; onPoint: (id: string | null) => void;
}) {
  const wide = f.kind === 'landscape', { w: W, h: H, cx, R } = f;
  const geo = useMemo(() => {
    const pts = road(f), front = runs(pts);
    const { spots, fit } = campSpots(f, list.length);
    const Y = (h: number) => f.base - h * (f.base - f.peak);
    // the silhouette: rocky above the tree line (outward only, so the road always turns inside it)
    const rock = (h: number, side: number) => (h > 0.35 ? 0.035 * Math.abs(Math.sin(h * 41 + side * 1.7)) * h : 0);
    const edge = (side: -1 | 1, h: number): Pt => [cx + side * R * radius(f, h) * (1 + rock(h, side)), Y(h)];
    const hs = Array.from({ length: 51 }, (_, i) => i / 50);
    const footArc = (a: number, b: number) => Array.from({ length: 41 }, (_, i) => surf(f, a + ((b - a) * i) / 40, 0));
    const meridian = (th: number, h0 = 0, h1 = 1) => hs.filter((h) => h >= h0 && h <= h1).map((h) => surf(f, th + 0.05 * Math.sin(h * 19 + th * 3), h));
    const body = 'M' + pts2d([...hs.map((h) => edge(-1, h)), ...[...hs].reverse().map((h) => edge(1, h)), ...footArc(Math.PI / 2, -Math.PI / 2)]) + 'z';
    const face = (th: number) => 'M' + pts2d([...meridian(th, 0, 1), ...[...hs].reverse().map((h) => edge(1, h)), ...footArc(Math.PI / 2, th)]) + 'z';
    // the snow: the cap above a ragged snow line, and its shaded east side
    const snowH = (th: number) => 0.68 + 0.05 * Math.sin(th * 5 + 1) + 0.03 * Math.sin(th * 13);
    const ths = Array.from({ length: 61 }, (_, i) => -Math.PI / 2 + (Math.PI * i) / 60);
    const capTop = hs.filter((h) => h > snowH(Math.PI / 2));
    const snow = 'M' + pts2d([...ths.map((th) => surf(f, th, snowH(th))), ...capTop.map((h) => edge(1, h)), ...[...hs].reverse().filter((h) => h > snowH(-Math.PI / 2)).map((h) => edge(-1, h))]) + 'z';
    const snowShade = 'M' + pts2d([...ths.filter((th) => th >= 0.35).map((th) => surf(f, th, snowH(th))), ...capTop.map((h) => edge(1, h)), ...[...meridian(0.35, snowH(0.35), 1)].reverse()]) + 'z';
    const ring = (h: number, a = -1.45, b = 1.45) => 'M' + pts2d(Array.from({ length: 41 }, (_, i) => surf(f, a + ((b - a) * i) / 40, h)));
    // trees on the lower slopes, kept off the road, smaller with height and distance, far ones first
    const road2d = front.flat().map((q) => q.p);
    const trees = Array.from({ length: wide ? 150 : 120 }, (_, i) => {
      const th = -1.45 + 2.9 * rnd(i), h = 0.015 + 0.34 * rnd(i + 999) ** 1.4, [x, y] = surf(f, th, h);
      const s = (R / 660) * (1.15 - h * 1.5) * (0.5 + 0.5 * Math.cos(th)) * (wide ? 1 : 1.25);
      const clear = road2d.every(([rx, ry]) => Math.hypot(rx - x, ry - y) > 30 * s + 14);
      return clear && y < (wide ? H : f.base + 60) ? { x, y, s, d: rnd(i + 7) } : null;
    }).filter((t): t is { x: number; y: number; s: number; d: number } => t !== null).sort((a, b) => a.y - b.y);
    // the road drawn in short pieces, each as wide as its height and its angle to you allow
    const pieces = front.flatMap((run) => {
      const out: { d: string; w: number; c: number }[] = [];
      for (let i = 0; i < run.length - 1; i += 4) {
        const seg = run.slice(i, Math.min(run.length, i + 5)), q = seg[Math.floor(seg.length / 2)];
        out.push({ d: 'M' + pts2d(seg.map((s) => s.p)), w: (wide ? 34 : 40) * (R / 660) * 1.25 * (1 - 0.6 * q.h) * (0.3 + 0.7 * q.c), c: q.c });
      }
      return out;
    });
    return { spots, fit, body, face1: face(0.35), face2: face(1.05), lit: face(-1.25), snow, snowShade, trees, pieces, ring, meridian, Y, end: pts[pts.length - 1] };
  }, [f, wide, H, cx, R, list.length]);

  // a camp style per unit, in the order the units come
  const units = [...new Set(list.map((c) => c.unit))];
  const camp = (h: number) => campScale(f, h) * geo.fit;
  const [px, py] = [cx, f.peak];

  const B = baseCamp(f);
  const [gx, gy, gw] = B.guide, gh = gw * 1.92;
  const signW = B.signW;
  // a long subject name is squeezed to fit the board rather than spilling off it
  const fit = (text: string, perChar: number) => (text.length * perChar > signW - 24 ? { textLength: signW - 24, lengthAdjust: 'spacingAndGlyphs' as const } : {});

  return (
    <svg className="mt-scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="group" aria-label={`${subject} Grade ${grade}: the mountain`}>
      <defs>
        <linearGradient id="mt-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5E97D6" /><stop offset=".55" stopColor="#BFDCF3" /><stop offset="1" stopColor="#F6E9CF" /></linearGradient>
        <radialGradient id="mt-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#FFF4D6" stopOpacity=".9" /><stop offset="1" stopColor="#FFF4D6" stopOpacity="0" /></radialGradient>
        <linearGradient id="mt-body" gradientUnits="userSpaceOnUse" x1="0" y1={f.peak} x2="0" y2={f.base + R * f.tilt}>
          <stop offset="0" stopColor="#A39B8C" /><stop offset=".42" stopColor="#9A9478" /><stop offset=".62" stopColor="#7E9F5A" /><stop offset="1" stopColor="#5C8E44" />
        </linearGradient>
        <linearGradient id="mt-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#DCEAF6" stopOpacity="0" /><stop offset="1" stopColor="#DCEAF6" stopOpacity=".55" /></linearGradient>
        <linearGradient id="mt-wallshade" x1="0" y1="0" x2="1" y2="0"><stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".18" /></linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#mt-sky)" />
      <circle cx={wide ? W * 0.16 : W * 0.15} cy={wide ? 150 : f.peak + 40} r={wide ? 260 : 220} fill="url(#mt-sun)" />

      {/* distant ranges, two layers, hazier the further they are */}
      <path d={`M0 ${f.base - 260}L${W * 0.08} ${f.base - 420}L${W * 0.17} ${f.base - 330}L${W * 0.27} ${f.base - 470}L${W * 0.4} ${f.base - 300}L${W * 0.55} ${f.base - 430}L${W * 0.7} ${f.base - 320}L${W * 0.86} ${f.base - 480}L${W} ${f.base - 350}V${H}H0z`} fill="#C3CFE6" />
      <path d={`M${W * 0.27} ${f.base - 470}l-40 52 30 -10 18 14zM${W * 0.86} ${f.base - 480}l-44 56 32 -10 20 14zM${W * 0.08} ${f.base - 420}l-30 40 22 -6 12 10z`} fill="#fff" opacity=".9" />
      <path d={`M0 ${f.base - 150}Q${W * 0.2} ${f.base - 260} ${W * 0.38} ${f.base - 170}T${W * 0.74} ${f.base - 190}T${W} ${f.base - 160}V${H}H0z`} fill="#A9BC93" />
      <rect y={f.base - 320} width={W} height="330" fill="url(#mt-haze)" />
      {/* a cloud bank behind the mountain */}
      <g fill="#fff" opacity=".85">
        {([[cx - R * 0.98, geo.Y(0.5), 1], [cx + R * 0.92, geo.Y(0.4), 1.2]] as const).map(([x, y, k], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${k * (R / 660)})`}>
            <circle cx="-120" cy="8" r="34" /><circle cx="-70" cy="-12" r="48" /><circle cx="-8" cy="-26" r="58" /><circle cx="60" cy="-8" r="46" /><circle cx="118" cy="10" r="32" />
            <rect x="-150" y="0" width="300" height="42" rx="21" />
          </g>
        ))}
      </g>

      {/* the mountain: its body, the sunlit west face, two shaded east faces, strata, gullies, the snow cap */}
      <path d={geo.body} fill="url(#mt-body)" />
      <path d={geo.lit} fill="#FFF8E6" opacity=".1" />
      <path d={geo.face1} fill="#1E2A3A" opacity=".13" />
      <path d={geo.face2} fill="#1E2A3A" opacity=".13" />
      <g stroke="rgba(70,58,44,.16)" strokeWidth="3" fill="none">{[0.42, 0.5, 0.58].map((h) => <path key={h} d={geo.ring(h)} strokeDasharray="40 22" />)}</g>
      <g stroke="rgba(55,45,35,.2)" strokeWidth="4" fill="none" strokeLinecap="round">
        {[-0.85, 0.1, 0.72].map((th) => <path key={th} d={'M' + pts2d(geo.meridian(th, 0.3, 0.96))} />)}
      </g>
      <path d={geo.snow} fill="#F7F9FC" />
      <path d={geo.snowShade} fill="#C9D6E8" />
      <g fill="#3F6E4A">{geo.trees.map((t, i) => (
        <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
          <path d="M0 -44l-17 44h34z" fill={t.d > 0.5 ? '#3F6E4A' : '#4C7D50'} /><path d="M0 -44l17 44h-8z" fill="rgba(0,0,0,.14)" />
        </g>
      ))}</g>

      {/* the road: its cut edge in shadow, the worn surface, a dashed centre where it faces you */}
      <g fill="none" strokeLinecap="round">
        {geo.pieces.map((p, i) => <path key={`e${i}`} d={p.d} stroke="#7E6A4C" strokeWidth={p.w * 1.3} transform={`translate(0 ${p.w * 0.28})`} />)}
        {geo.pieces.map((p, i) => <path key={`r${i}`} d={p.d} stroke="#DCC496" strokeWidth={p.w} />)}
        {geo.pieces.filter((p) => p.c > 0.45 && p.w > 14).map((p, i) => <path key={`c${i}`} d={p.d} stroke="#F6EBD0" strokeWidth={Math.max(2, p.w * 0.1)} strokeDasharray={`${p.w * 0.4} ${p.w * 0.55}`} />)}
      </g>
      {/* mist drifting over the shoulders, where the road goes round out of sight */}
      <g className="mt-clouds" fill="#fff" opacity=".88">
        <path d={`M${cx + R * radius(f, 0.3) - 40} ${geo.Y(0.3)}a46 28 0 0 1 84 -10a40 26 0 0 1 72 14a30 20 0 0 1 -10 26h-140a28 22 0 0 1 -6 -30z`} />
        <path d={`M${cx - R * radius(f, 0.55) - 110} ${geo.Y(0.55)}a40 24 0 0 1 72 -10a34 22 0 0 1 62 12a26 18 0 0 1 -8 24h-122a24 18 0 0 1 -4 -26z`} />
      </g>

      {/* the summit: a cairn of stones and a flag */}
      <g transform={`translate(${px} ${py})`}>
        <path d="M-16 4q16 -18 32 0z" fill="#8E8A82" /><path d="M0 -2v-62" stroke="#5A5A66" strokeWidth="4" />
        <path d="M2 -64l46 14-46 14z" fill="#FFB534" /><circle cx="0" cy="-66" r="4" fill="#FFB534" />
        <text y="-80" textAnchor="middle" className="mt-summit">Summit</text>
      </g>

      {/* the camps, highest first so nearer ones overlap them */}
      {list.map((c, i) => ({ c, i, at: geo.spots[i] })).filter((o) => o.at).reverse().map(({ c, i, at }) => (
        <CampMark key={c.id} c={c} at={at.p} k={camp(at.h)} pk={Math.min(1.7, Math.max(0.7, 11.5 / (17 * unit)))} kind={c.sample ? i % 4 : units.indexOf(c.unit) % 4}
          on={picked === c.id || pointed === c.id} onPick={() => onPick(c.id)} onPoint={(on) => onPoint(on ? c.id : null)} />
      ))}

      {/* a nearer hill in the corner, darker, with a few big pines: the foreground */}
      <path d={`M${W * (wide ? 0.66 : 0.58)} ${H}Q${W * 0.8} ${H - (wide ? 120 : 150)} ${W} ${H - (wide ? 150 : 190)}V${H}z`} fill="#4E7E3E" />
      {(wide ? [[0.86, 46], [0.93, 30], [0.98, 52]] : [[0.84, 70], [0.95, 40]]).map(([x, dy], i) => (
        <g key={i} transform={`translate(${W * x} ${H - dy}) scale(${wide ? 1.5 : 1.8})`}><path d="M0 -60l-22 60h44z" fill="#2F5A3A" /><path d="M0 -60l22 60h-10z" fill="rgba(0,0,0,.18)" /></g>
      ))}

      {/* Base Camp, drawn to one scale (see baseCamp): the meadow, tents with prayer flags between them, a campfire, the signboard, the bus behind your guide */}
      <g className="basecamp">
        <path d={wide ? `M0 ${H}V${H - 190}Q${W * 0.2} ${H - 175} ${B.sign.x + signW * B.sign.k + 60} ${H - 100}L${B.sign.x + signW * B.sign.k + 160} ${H}z`
          : `M0 ${H}V${f.base + 60}Q${W * 0.5} ${f.base + 20} ${W} ${f.base + 80}V${H}z`} fill="#8FB26A" />
        {B.tents.map((t, i) => (
          <g key={i} transform={`translate(${t.x} ${t.y - 30 * t.k}) scale(${t.k})`}>
            <ellipse cy="30" rx="52" ry="7" fill="rgba(40,30,20,.22)" />
            <path d="M-46 30L0 -36L46 30z" fill={t.c} /><path d="M0 -36L46 30H18z" fill="rgba(0,0,0,.18)" /><path d="M-10 30L0 6L10 30z" fill="#2B1E18" />
            <path d="M0 -36v-14" stroke="#5A5A66" strokeWidth="3" />
          </g>
        ))}
        {(() => { // prayer flags strung between the two tents' poles, sagging in the middle
          const [t0, t1] = B.tents, a: Pt = [t0.x, t0.y - 80 * t0.k], z: Pt = [t1.x, t1.y - 80 * t1.k], m: Pt = [(a[0] + z[0]) / 2, Math.max(a[1], z[1]) + 26];
          const fk = (t0.k + t1.k) / 2;
          return (
            <g>
              <path d={`M${a.join(' ')}Q${m.join(' ')} ${z.join(' ')}`} stroke="#3A3440" strokeWidth={1.2 * fk} fill="none" />
              {Array.from({ length: 7 }, (_, i) => { const t = (i + 0.5) / 7, x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * m[0] + t * t * z[0], y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * m[1] + t * t * z[1];
                return <rect key={i} className="mt-flag" style={{ animationDelay: `${-i * 0.37}s` }} x={x - 6 * fk} y={y} width={12 * fk} height={15 * fk} fill={['#3F6FD8', '#F7F6FB', '#D32F37', '#2F9A5B', '#FFB534'][i % 5]} />; })}
            </g>
          );
        })()}
        <g transform={`translate(${B.fire.x} ${B.fire.y}) scale(${B.fire.k})`}>
          <ellipse rx="30" ry="7" fill="rgba(40,30,20,.25)" /><circle cx="-24" cy="-2" r="7" fill="#8E8A82" /><circle cx="24" cy="-2" r="7" fill="#8E8A82" />
          <path d="M-18 2l36 -8M-18 -6l36 8" stroke="#6B4A33" strokeWidth="6" strokeLinecap="round" />
          <path className="mt-fire" d="M0 -4c-12 -10 -6 -22 0 -34c6 12 14 20 0 34z" fill="#F59A1C" /><path d="M0 -6c-6 -6 -2 -12 0 -18c3 6 7 10 0 18z" fill="#FFE29A" />
        </g>
        {/* the signboard on its two posts: subject and grade, in Nepali and English */}
        <g transform={`translate(${B.sign.x} ${B.sign.y - 74 * B.sign.k}) scale(${B.sign.k})`}>
          <rect x="18" y="-10" width="12" height="84" fill="#6B4A33" /><rect x={signW - 30} y="-10" width="12" height="84" fill="#6B4A33" />
          <rect x="0" y="-96" width={signW} height="96" rx="8" fill="#8A5A3C" /><rect x="8" y="-88" width={signW - 16} height="80" rx="6" fill="#F3E3C0" />
          <text x={signW / 2} y="-62" textAnchor="middle" className="mt-sign-ne" {...fit(`${subjectNe} · कक्षा ${grade}`, 10)}>{subjectNe} · कक्षा {grade}</text>
          <text x={signW / 2} y="-38" textAnchor="middle" className="mt-sign-en" {...fit(`${subject} · Grade ${grade}`, 10.5)}>{subject} · Grade {grade}</text>
          <text x={signW / 2} y="-16" textAnchor="middle" className="mt-sign-sm">BASE CAMP</text>
        </g>
        {/* the bus that brought you, parked just behind your guide: nearly twice their height, as a real bus is; it takes you back */}
        <a href="#bus" className="mt-bus" aria-label="Ride the bus back" onClick={(e) => { e.preventDefault(); onBus(); }}>
          <g transform={`translate(${B.bus.x} ${B.bus.y - 58 * B.bus.k}) scale(${B.bus.k})`}><ParkedBus /></g>
        </a>
        {/* your guide, at the foot of the mountain; a little speech mark asks you to talk */}
        <a href="#guide" className={`mt-guide${asking ? ' is-on' : ''}`} aria-label="Talk to your guide" aria-expanded={asking} onClick={(e) => { e.preventDefault(); onGuide(); }}>
          {/* an invisible target round the guide, at least 44px across on any screen */}
          <rect x={gx + gw / 2 - Math.max(gw, 44 / unit) / 2 - 10} y={gy - gh - 30} width={Math.max(gw, 44 / unit) + 20} height={gh + 40} fill="transparent" />
          <ellipse cx={gx + gw / 2} cy={gy} rx={gw * 0.42} ry="10" fill="rgba(40,30,20,.3)" />
          <svg x={gx} y={gy - gh} width={gw} height={gh} viewBox="0 0 120 230" overflow="visible"><Student id={guide} className="mt-guide-fig" /></svg>
          {!asking && <g transform={`translate(${gx + gw * 0.86} ${gy - gh * 0.98})`}><g className="mt-guide-ask">
            <path d="M-26 -22h52a10 10 0 0 1 10 10v20a10 10 0 0 1 -10 10h-30l-12 12v-12h-10a10 10 0 0 1 -10 -10v-20a10 10 0 0 1 10 -10z" fill="#fff" />
            <circle cx="-12" cy="-2" r="4" fill="#17205A" /><circle cx="0" cy="-2" r="4" fill="#17205A" /><circle cx="12" cy="-2" r="4" fill="#17205A" />
          </g></g>}
        </a>
      </g>
    </svg>
  );
}
