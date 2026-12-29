import { Flags, Stupa } from '../illustrations/Landmarks';

/**
 * What passes the windows, behind the bus's shell. Each side has three strips at different depths, each a seamless
 * SVG tile (assets/bus/*.svg) on a band one tile wider than the screen, sliding by exactly one tile and repeating:
 * far mountains slowly, the hills faster, the roadside fastest. The right side is the left mirrored, so on both sides
 * the world runs from the front of the bus toward you. Through the windshield the road runs at you.
 *
 * On a journey the landscape changes: `road` lists the landscapes it runs through, each its own set of strips,
 * cross-faded to `mode`: up to the mountains through pine forest, or to the leaderboard through the old town before dawn
 * and on to the viewpoint at sunrise. Off a journey only the valley is drawn. With `goal`, the stop itself (its gate,
 * and a stupa behind it) comes nearer through the windshield over that many ms. Only transforms and opacity animate.
 */
export type Landscape = 'valley' | 'forest' | 'high' | 'town' | 'view';

export default function Scenery({ mode = 'valley', road = ['valley'], goal }: { mode?: Landscape; road?: readonly Landscape[]; goal?: number }) {
  const side = (s: 'l' | 'r') => (
    <div className={`sc-side sc-${s}`}>
      {road.map((m) => (
        <div key={m} className={`sc-set sc-${m}${m === mode ? ' is-on' : ''}`}>
          <div className="sc-sky" />
          <div className="sc-strip sc-far"><i /></div>
          <div className="sc-strip sc-mid"><i /></div>
          <div className="sc-strip sc-near"><i /></div>
        </div>
      ))}
    </div>
  );
  return (
    <div className={`bus-scenery is-${mode}`} aria-hidden="true">
      {side('l')}{side('r')}
      <div className="sc-front">
        <div className="sc-sky" />
        <div className="sc-strip sc-far sc-still"><i /></div>
        <div className="sc-road"><i /></div>
        {goal !== undefined && (
          <svg className="sc-goal" viewBox="-150 -170 300 170" style={{ animationDuration: `${goal}ms` }}>
            <Stupa x={0} base={-6} scale={0.62} />
            <path d="M-92 0v-112h12V0zM80 0v-112h12V0z" fill="#8A2F46" /><path d="M-108-112h216l-10-14H-98z" fill="#3B2433" />
            <rect x="-62" y="-112" width="124" height="30" rx="4" fill="#17205A" stroke="#FFB534" strokeWidth="2.5" />
            <text y="-90" textAnchor="middle" className="bus-t" fontSize="20" fill="#FFE29A">अंक बोर्ड</text>
            <Flags d="M-98-120Q-124-70-150-62" /><Flags d="M98-120Q124-70 150-62" />
          </svg>
        )}
      </div>
    </div>
  );
}
