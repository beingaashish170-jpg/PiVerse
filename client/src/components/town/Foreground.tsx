import { Bush } from './Trees';
import { Marigolds } from './StreetElements';

/**
 * The nearest layer of the scene, in front of the office: a cluster of shrubs and a stone planter of marigolds at
 * each bottom corner. Only to look at, drawn larger than the bushes further back, so the square has a foreground.
 */
function Corner({ flip = false }: { flip?: boolean }) {
  return (
    <svg className={`pv-fore ${flip ? 'fore-r' : 'fore-l'}`} viewBox="0 0 220 110" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
      <g transform={flip ? 'translate(220 0) scale(-1 1)' : undefined}>
        <ellipse cx="96" cy="106" rx="100" ry="6" fill="rgba(70,35,15,.25)" />
        <path d="M70 108V78h120v30z" fill="#BBA787" /><path d="M64 78h132v8H64z" fill="#D9C8A8" /><path d="M64 78h132" stroke="#EFE4CF" strokeWidth="2" />
        <path d="M70 92h120M110 86v22M150 86v22" stroke="#9E8A6B" strokeWidth="1.4" />
        <Bush x={92} y={80} w={46} /><Bush x={130} y={80} w={40} /><Bush x={168} y={80} w={44} />
        <Marigolds x={74} y={66} n={13} step={9} />
        <Bush x={30} y={110} w={74} /><Bush x={4} y={110} w={56} flowers={false} />
      </g>
    </svg>
  );
}

export default function Foreground() {
  return <><Corner /><Corner flip /></>;
}
