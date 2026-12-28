import type { ReactNode } from 'react';
import { ROOF, ROOF_DK, ROOF_LT, WOOD, WOOD_DK } from '../town/palette';
import { Marigolds } from '../town/StreetElements';

/** The centre's building: one tiled roof on carved struts, whatever is inside, and the stone it stands on. A garland hangs from the eave for a chapter that is prepared. */
export default function House({ garland = false, className = '', children }: { garland?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`hs ${className}`}>
      <svg className="hs-roof" viewBox="0 0 1000 96" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M70 12h860l70 66H0z" fill={ROOF} /><path d="M60 4h880v10H60z" fill={ROOF_DK} />
        <g stroke={ROOF_LT} strokeWidth="2" opacity=".6"><path d="M56 26h888M42 40h916M27 54h946M12 67h976" /></g>
        <path d="M0 76h1000v8H0z" fill={ROOF_DK} /><path d="M24 84h952v12H24z" fill={WOOD_DK} /><path d="M24 84h952v4H24z" fill={WOOD} />
      </svg>
      {garland && <svg className="hs-garland" viewBox="0 0 1000 40" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">{[0, 1, 2, 3, 4].map((i) => <g key={i} transform={`translate(${i * 200} 0)`}><path d="M6 4Q100 52 194 4" stroke="#4E7A3E" strokeWidth="4" fill="none" />{[...Array(15).keys()].map((k) => { const t = (k + 0.5) / 15; return <circle key={k} cx={6 + 188 * t} cy={4 + 96 * t * (1 - t)} r="6" fill={k % 3 ? '#F59A1C' : '#FFCB2E'} />; })}</g>)}</svg>}
      <div className="hs-in">{children}</div>
      <div className="hs-base" aria-hidden="true"><svg viewBox="0 0 1000 26" preserveAspectRatio="xMidYMid slice"><path d="M0 0h1000v26H0z" fill="#B9A584" /><path d="M0 0h1000v5H0z" fill="#D9C8A8" /><path d="M0 15h1000M70 5v10M190 5v10M330 5v10M470 5v10M610 5v10M740 5v10M880 5v10M130 15v11M270 15v11M400 15v11M540 15v11M680 15v11M810 15v11M940 15v11" stroke="#9A8763" strokeWidth="1.5" /><Marigolds x={20} y={2} n={4} /><Marigolds x={940} y={2} n={4} /></svg></div>
    </div>
  );
}
