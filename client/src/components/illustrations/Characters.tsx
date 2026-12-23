/**
 * Shared parts for the drawn students (Students.tsx): every figure is drawn in the same 120 x 230 box
 * with the feet on y = 222, so they can stand side by side.
 */

export const Face = ({ y = 57, skin }: { y?: number; skin: string }) => (
  <g>
    <circle cx="60" cy={y} r="19.5" fill={skin} />
    <circle cx="40.5" cy={y + 2} r="4" fill={skin} />
    <circle cx="79.5" cy={y + 2} r="4" fill={skin} />
    <circle cx="53" cy={y + 1} r="2.2" className="eye" />
    <circle cx="67" cy={y + 1} r="2.2" className="eye" />
    <path d={`M54 ${y + 9} q6 5 12 0`} className="mouth" />
    <circle cx="48" cy={y + 8} r="3" className="blush" />
    <circle cx="72" cy={y + 8} r="3" className="blush" />
  </g>
);
export const Shoes = ({ c = '#22201F' }: { c?: string }) => (
  <g fill={c}><path d="M40 214h18v8H36q0-8 4-8z" /><path d="M62 214h18q4 0 4 8H62z" /></g>
);
