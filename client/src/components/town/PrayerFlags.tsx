/** Prayer flags strung across the sky in their five colours (the colour of each flag is set in piverse.css). */
export default function PrayerFlags() {
  return <g>{[0, 1, 2, 3, 4].map((i) => <path key={i} d="M0 26Q300 110 600 54T1200 30" className={`pv-flag f${i}`} style={{ strokeDashoffset: -i * 7 }} />)}<path d="M0 26Q300 110 600 54T1200 30" stroke="rgba(60,40,60,.5)" strokeWidth="1" fill="none" /></g>;
}
