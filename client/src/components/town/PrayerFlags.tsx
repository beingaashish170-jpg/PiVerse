/**
 * Prayer flags strung across the sky: small cloth squares in the five colours (blue, white, red, green, yellow)
 * hanging from two sagging lines, each flag tilted to follow its line and swaying a little in the wind.
 */
const COLOURS = ['#3F6FD8', '#F7F6FB', '#D32F37', '#2F9A5B', '#FFB534'];

/** A point and its slope on the quadratic curve from p0 through control c to p1, at t. */
const at = (p0: number[], c: number[], p1: number[], t: number) => {
  const u = 1 - t;
  const x = u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], y = u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1];
  const dx = 2 * u * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]), dy = 2 * u * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
  return { x, y, deg: (Math.atan2(dy, dx) * 180) / Math.PI };
};

function Line({ p0, c, p1, n, size }: { p0: number[]; c: number[]; p1: number[]; n: number; size: number }) {
  return (
    <g>
      <path d={`M${p0[0]} ${p0[1]}Q${c[0]} ${c[1]} ${p1[0]} ${p1[1]}`} stroke="rgba(60,40,60,.55)" strokeWidth="1" fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const p = at(p0, c, p1, (i + 0.5) / n);
        return (
          <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.deg})`}>
            <g className={`pv-flagcloth s${i % 3}`}>
              <path d={`M${-size / 2} 0h${size}l-1 ${size * 1.15}q${-size / 2 + 1} -2 ${-size + 2} 0z`} fill={COLOURS[i % 5]} />
              <path d={`M${-size / 2} 0h${size}v2h${-size}z`} fill="rgba(0,0,0,.18)" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

export default function PrayerFlags() {
  return (
    <g>
      <Line p0={[0, 22]} c={[260, 96]} p1={[560, 40]} n={30} size={11} />
      <Line p0={[560, 40]} c={[880, 92]} p1={[1200, 20]} n={30} size={11} />
    </g>
  );
}
