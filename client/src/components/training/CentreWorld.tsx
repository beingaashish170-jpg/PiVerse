import { Cover } from './Book';
import { coverOf } from './covers';
import { Flags } from '../illustrations/Landmarks';
import { WOOD, WOOD_DK, WOOD_LT, ROOF, ROOF_DK, ROOF_LT, PLASTER, PLASTER_DK, STONE_DK } from '../town/palette';
import { Bush, Crown } from '../town/Trees';
import { useAuth } from '../../features/auth';
import { useScene, useWorld, type Scene } from '../../world/stage';
import { doorOf } from '../../pages/training/place';

/**
 * The Training Centre's courtyard, behind every one of its pages: a stone yard below terraced fields, a timber school
 * on each side, a pipal tree to sit under. Low, sheltered and still, where the mountain is high, cold and open.
 * In the 3D valley it is the camera that moves instead: up to the school, in through a classroom door, along the hall.
 * `dim` turns the lights down while a video plays.
 */
export default function CentreWorld({ shot, grade, rooms, room, near, subject, page, dim = false }: Pick<Scene, 'rooms' | 'room' | 'near' | 'page' | 'dim'> & { shot: Scene['shot']; /** the library: whose book is out */ subject?: { id: string; name: string; nameNe: string; appKey?: string | null }; /** the grade whose classroom door stands open */ grade?: number }) {
  const { user } = useAuth();
  const valley = useWorld();
  const book = subject && { id: subject.id, name: subject.name, ne: subject.nameNe, cloth: coverOf(subject).cloth };
  useScene(user ? { shot, guide: user.profile.guide, pick: grade === undefined ? undefined : doorOf(grade), level: grade, rooms, room, near, book, page, dim } : null);
  if (valley) return subject ? <span id="book-art" hidden><Cover s={subject} /></span> : null; // the world prints this picture on the book's cloth
  return (
    <div className="lw tw" data-dim={dim || undefined} aria-hidden="true">
      <svg className="tw-hills" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" focusable="false">
        <path d="M0 150Q200 60 420 120T820 90T1200 140V420H0z" fill="#C9CFA0" />
        {/* terraced fields: each step a lighter lip over a darker face */}
        {[[168, '#B4C082', '#98A767'], [206, '#A3B56F', '#879A57'], [250, '#93A95F', '#768D4A']].map(([y, a, b]) => (
          <g key={y}><path d={`M0 ${Number(y)}q150-26 330-6t360-8 510 10V420H0z`} fill={String(b)} /><path d={`M0 ${Number(y) - 8}q150-26 330-6t360-8 510 10v10q-330 4-510-10t-360 8-330 6z`} fill={String(a)} /></g>
        ))}
        <path d="M250 186l12-18 12 18zM262 168v26M930 150l12-18 12 18z" fill="#A8794E" />
      </svg>
      <svg className="tw-yard" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" focusable="false">
        <School x={-60} /><g transform="translate(1200 0) scale(-1 1)"><School x={-60} /></g>
        <path d="M0 232h1200v68H0z" fill="#D5C4A2" />
        <path d="M0 232h1200v5H0z" fill={STONE_DK} />
        <g stroke="#BBA780" strokeWidth="1.5" fill="none"><path d="M0 252h1200M0 276h1200M90 237v15M260 237v15M430 237v15M610 237v15M790 237v15M960 237v15M1110 237v15M30 252v24M190 252v24M350 252v24M530 252v24M700 252v24M870 252v24M1040 252v24M120 276v24M320 276v24M520 276v24M730 276v24M930 276v24" /></g>
        {/* the pipal tree on its round stone seat */}
        <path d="M588 236l6-62h12l8 62z" fill={WOOD_DK} /><Crown x={600} y={138} r={50} /><path d="M544 226h112v10h-112zM552 218h96v8h-96z" fill="#C9BFAE" />
        <Bush x={300} y={234} w={46} /><Bush x={884} y={234} w={52} />
        <Flags d="M228 96Q600 190 972 96" />
      </svg>
      <div className="lw-night"><i /></div>
    </div>
  );
}

/** One wing of the school: a deep tiled roof on timber struts, plastered walls, carved windows with their shutters open. */
function School({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M0 96h270v138H0z" fill={PLASTER} /><path d="M0 200h270v34H0z" fill={STONE_DK} /><path d="M0 96h270v16H0z" fill={PLASTER_DK} />
      {[84, 176].map((wx) => (
        <g key={wx}>
          <path d={`M${wx - 8} 126h66v52h-66z`} fill={WOOD_DK} /><path d={`M${wx} 132h50v40h-50z`} fill="#3B2A22" /><path d={`M${wx + 4} 136h42v32h-42z`} fill="#FFD36B" opacity=".55" />
          <path d={`M${wx + 25} 132v40M${wx} 152h50`} stroke={WOOD} strokeWidth="3" />
          <path d={`M${wx - 26} 128l18 4v44l-18 6zM${wx + 76} 128l-18 4v44l18 6z`} fill={WOOD_LT} />
          <path d={`M${wx - 14} 120h78v6h-78z`} fill={WOOD} />
        </g>
      ))}
      <path d="M52 112l-10-30M150 112l-8-30M250 112l14-30" stroke={WOOD_DK} strokeWidth="6" />
      <path d="M-10 34h250l70 62H-10z" fill={ROOF} /><path d="M-10 88h313l7 8H-10z" fill={ROOF_DK} />
      <g stroke={ROOF_LT} strokeWidth="2" opacity=".7"><path d="M-10 50h268M-10 64h284M-10 78h300" /></g>
      <path d="M-10 28h252v8H-10z" fill={ROOF_DK} />
    </g>
  );
}
