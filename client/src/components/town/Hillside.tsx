import { GLOW, LIT } from './palette';

/**
 * The town on the hill behind the square: wooded slopes, colourful houses with black water tanks on their flat roofs
 * and windows lighting up, and Swayambhu's white dome and gold spire on its own hill at the right.
 */
export default function Hillside() {
  const houses: [number, number, number, string][] = [
    [0, 52, 46, '#E9A37B'], [52, 40, 64, '#F2C879'], [96, 48, 40, '#D98A8A'], [148, 36, 58, '#EAD7B0'], [188, 54, 44, '#C9714F'],
    [246, 40, 70, '#E9A37B'], [290, 46, 48, '#F2C879'], [340, 52, 60, '#D98A8A'], [396, 44, 42, '#EAD7B0'],
    [760, 40, 48, '#C9714F'], [800, 50, 56, '#EAD7B0'], [854, 40, 44, '#E9A37B'], [898, 56, 66, '#F2C879'], [958, 42, 50, '#C9714F'],
    [1004, 48, 72, '#D98A8A'], [1056, 40, 46, '#EAD7B0'], [1100, 52, 58, '#E9A37B'], [1156, 44, 40, '#F2C879'],
  ];
  const woods = [20, 100, 180, 260, 340, 430, 520, 600, 680, 760, 850, 940, 1030, 1110, 1190];
  return (
    <g>
      <path d="M0 196q120-40 260-14t300-12 300 8 340-10V260H0z" fill="#8C6A86" opacity=".7" />
      <path d="M0 212q160-26 340-6t360-4 300 2 200-8V260H0z" fill="#4F6B42" />
      {woods.map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={204 - (i % 3) * 7} r={24 + (i % 2) * 8} fill={i % 2 ? '#3F5E36' : '#4E7A3E'} />
          <circle cx={x + 24} cy={212} r={17} fill="#5E8F45" /><circle cx={x - 8} cy={196 - (i % 3) * 7} r={9} fill="#6FA34F" opacity=".7" />
        </g>
      ))}
      <path d="M840 214q90-70 200-60t140 60z" fill="#4C6542" />
      <path d="M968 162a32 22 0 0 1 64 0z" fill="#F6F1E6" /><rect x="990" y="132" width="20" height="12" fill="#E6DCCB" />
      <path d="M992 132h16l-5-30h-6z" fill={GLOW} /><circle cx="1000" cy="98" r="4" fill={GLOW} />
      {houses.map(([x, w, h, c], i) => (
        <g key={i}>
          <rect x={x} y={260 - h} width={w} height={h} fill={c} /><rect x={x + w - 6} y={260 - h} width="6" height={h} fill="rgba(80,30,20,.14)" />
          <rect x={x - 1} y={258 - h} width={w + 2} height="4" fill="rgba(255,255,255,.35)" />
          <rect x={x + w / 2 - 6} y={248 - h} width="12" height="10" rx="2" fill="#2B2B33" />
          {h > 46 && <rect x={x + 8} y={272 - h} width="9" height="11" fill={i % 3 ? LIT : '#5A4A5A'} opacity=".9" />}
          {w > 44 && <rect x={x + w - 19} y={278 - h} width="9" height="11" fill={i % 2 ? LIT : '#5A4A5A'} opacity=".9" />}
          {h > 56 && <><rect x={x + 8} y={292 - h} width="9" height="11" fill={i % 4 ? '#5A4A5A' : LIT} opacity=".9" />{w > 44 && <rect x={x + w - 19} y={296 - h} width="9" height="11" fill="#5A4A5A" opacity=".9" />}</>}
          <path d={`M${x} ${260 - h}h${w}v-3h-${w}z`} fill="rgba(60,30,30,.25)" />
          {[x + 3, x + w - 6].map((px) => <rect key={px} x={px} y={252 - h} width="3" height="6" fill="rgba(60,30,30,.3)" />)}
        </g>
      ))}
    </g>
  );
}
