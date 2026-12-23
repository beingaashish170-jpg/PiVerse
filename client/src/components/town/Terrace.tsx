import { Fit, GLOW, STONE, STONE_DK } from './palette';
import { Tree } from './Trees';

/**
 * The raised terrace across the back of the square: a stone retaining wall under a cap (its texture is
 * assets/town/stone-wall.svg, set in piverse.css), broad stairs down the middle from the temples to the plaza with
 * low walls at their sides, trees along the top, and Nepal's flag on a tall pole at the right.
 */
export default function Terrace() {
  const steps = 10;
  return (
    <div className="pv-terrace" aria-hidden="true">
      <svg className="pv-stairs" viewBox="0 0 440 170" preserveAspectRatio="xMidYMin meet">
        {Array.from({ length: steps }, (_, i) => {
          const y = i * 16, inset = 80 - i * 8;
          return (
            <g key={i}>
              <rect x={inset} y={y} width={440 - inset * 2} height="16" fill={i % 2 ? '#D8C7A8' : '#E2D3B6'} />
              <rect x={inset} y={y} width={440 - inset * 2} height="3" fill="#EFE4CF" />
              <path d={`M${inset} ${y + 16}h${440 - inset * 2}`} stroke="rgba(90,60,30,.25)" strokeWidth="2" />
            </g>
          );
        })}
        <path d="M80 0L8 164h18L94 0zM360 0l72 164h-18L346 0z" fill={STONE_DK} />
        <path d="M72 0L0 168M368 0l72 168" stroke={STONE} strokeWidth="6" />
      </svg>
      <Tree className="pv-tree tr-l" /><Tree className="pv-tree tr-ml" /><Tree className="pv-tree tr-mr" /><Tree className="pv-tree tr-r" />
      <svg className="pv-pole" viewBox="0 0 70 270" {...Fit}>
        <rect x="6" y="20" width="5" height="250" fill="#8C8C96" /><rect x="6" y="20" width="2" height="250" fill="#B4B4BE" /><circle cx="8.5" cy="18" r="4" fill={GLOW} />
        <path d="M11 24l46 30H26l34 36H11z" fill="#C8102E" stroke="#1E3F9B" strokeWidth="4" strokeLinejoin="round" />
        <path d="M22 46a7 7 0 0 0 14 0 7 4.5 0 0 1-14 0z" fill="#fff" /><circle cx="28" cy="72" r="5" fill="#fff" />
      </svg>
    </div>
  );
}
