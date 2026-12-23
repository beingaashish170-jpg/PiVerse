import type { GuideId } from '../../features/auth/types';
import { Flags, Pagoda, Stupa } from './Landmarks';
import { Student } from './Students';

/**
 * A Kathmandu street stop: brick houses with Boudhanath stupa and a pagoda temple behind them, prayer flags,
 * tangled power lines and a PIVERSE stop sign.
 * `progress` (0 to 1) drives the microbus in from the right; at 1 it has pulled in and its door is open.
 * `rider` is the character waiting at the stop (a fresh key replays their little hop and wave).
 */
export default function StopScene({ progress, rider, crowd = false }: { progress: number; rider?: GuideId; crowd?: boolean }) {
  const p = Math.max(0, Math.min(1, progress));
  return (
    <div className="scene" aria-hidden="true">
      <svg className="scene-back" viewBox="0 0 600 440" preserveAspectRatio="xMidYMid slice">
        {/* houses, back row */}
        <g className="sc-far">
          <path d="M0 250h70v-60h40v-30h50v90h40v-50h60v-40h50v90h60v-70h70v40h60v-60h100v320H0z" />
        </g>
        <Stupa x={440} base={250} scale={0.8} />
        <Flags d="M440 127Q362 170 276 222" />
        <Flags d="M440 127Q526 160 612 206" />
        <Pagoda x={262} base={252} scale={0.85} />
        {/* houses, front row, with windows */}
        <g className="sc-near">
          <rect x="-10" y="236" width="120" height="204" /><rect x="118" y="268" width="92" height="172" />
          <rect x="330" y="252" width="110" height="188" /><rect x="448" y="222" width="160" height="218" />
        </g>
        <g className="sc-win">
          {[[14, 258], [56, 258], [14, 304], [56, 304], [138, 292], [172, 292], [352, 276], [396, 276], [352, 322], [396, 322], [474, 246], [520, 246], [566, 246], [474, 292], [520, 292], [566, 292]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="24" height="28" rx="12" ry="3" />
          ))}
        </g>
        {/* tangled power lines */}
        <g className="sc-wires">
          <path d="M0 182Q90 214 200 196" /><path d="M0 196Q110 228 220 206" />
          <rect x="196" y="160" width="6" height="100" className="sc-pole" />
        </g>
      </svg>

      {/* the stop sign */}
      <div className="stop-sign"><span className="ss-board"><b>PIVERSE</b><span lang="ne">स्टप</span></span><i /></div>

      <div className={`scene-riders${crowd ? ' crowd' : ''}`}>
        {rider && <Student key={rider} id={rider} className="rider" />}
      </div>

      {/* the microbus, side view, facing left */}
      <div className={`van${p >= 1 ? ' arrived' : ''}`} style={{ transform: `translateX(${(1 - p) * 115}%)` }}>
        <svg viewBox="0 0 300 150">
          <rect x="16" y="22" width="270" height="98" rx="20" className="van-body" />
          <path d="M16 70h270" className="van-stripe" />
          <rect x="40" y="6" width="110" height="20" rx="5" className="van-board" />
          <text x="95" y="21" textAnchor="middle" className="van-board-t">PIVERSE</text>
          <path d="M18 42q4-16 22-18h20v42H18z" className="van-glass" />
          <rect x="70" y="34" width="44" height="32" rx="5" className="van-glass" />
          <rect x="124" y="34" width="44" height="32" rx="5" className="van-glass door-glass" />
          <rect x="178" y="34" width="44" height="32" rx="5" className="van-glass" />
          <rect x="232" y="34" width="44" height="32" rx="5" className="van-glass" />
          <rect x="120" y="30" width="52" height="88" rx="4" className="van-door" />
          <circle cx="24" cy="92" r="5" className="van-light" />
          <circle cx="70" cy="122" r="20" className="van-wheel" /><circle cx="70" cy="122" r="8" className="van-hub" />
          <circle cx="236" cy="122" r="20" className="van-wheel" /><circle cx="236" cy="122" r="8" className="van-hub" />
        </svg>
      </div>
      <div className="road" />
    </div>
  );
}
