/**
 * What passes the windows, behind the bus's shell. Each side has three strips at different depths, each a seamless
 * SVG tile (assets/bus/*.svg) on a band one tile wider than the screen, sliding by exactly one tile and repeating:
 * far mountains slowly, the hills faster, the roadside fastest. The right side is the left mirrored, so on both sides
 * the world runs from the front of the bus toward you. Through the windshield the road runs at you.
 *
 * On a journey the landscape changes: the valley gives way to pine forest and then the high Himalaya, each its own
 * set of strips, cross-faded (`mode`). Off a journey only the valley is drawn. Only transforms and opacity animate.
 */
export type Landscape = 'valley' | 'forest' | 'high';
const SETS: Landscape[] = ['valley', 'forest', 'high'];

export default function Scenery({ mode = 'valley', travel = false }: { mode?: Landscape; travel?: boolean }) {
  const sets = travel ? SETS : (['valley'] as Landscape[]);
  const side = (s: 'l' | 'r') => (
    <div className={`sc-side sc-${s}`}>
      {sets.map((m) => (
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
      </div>
    </div>
  );
}
