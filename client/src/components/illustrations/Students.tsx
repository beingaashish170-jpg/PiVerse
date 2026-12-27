import type { ReactElement } from 'react';
import { Face, Shoes } from './Characters';
import type { StudentId } from './studentIds';

/**
 * Four students from across Nepal, shown through traditional dress, drawn in the same 120 × 230 box
 * as the app's avatars (feet on y = 222, right arm in <g class="arm"> so CSS can make it wave).
 * Used on the landing page only; the app's own avatars are unchanged.
 */

/** Girl in Gurung dress: maroon velvet cholo, a white ghalek tied across the chest, gold and coral beads, a green lungi. */
function Gurung() {
  const skin = '#C99064';
  return (
    <g>
      <path d="M38 128H82L88 214H32Z" fill="#1E5B4A" />
      <path d="M32 204H88L89 214H31Z" fill="#FFB534" />
      <Shoes c="#3B2A20" />
      <path d="M37 86Q60 78 83 86L84 132H36Z" fill="#7A1E3A" />
      <path d="M36 128H84V138H36Z" fill="#F7F6FB" />
      <path d="M80 86L44 138" stroke="#F7F6FB" strokeWidth="9" strokeLinecap="round" />
      <path d="M80 86L44 138" stroke="#8DB9F0" strokeWidth="2" strokeDasharray="3 4" />
      <path d="M47 86Q60 104 73 86" fill="none" stroke="#FFB534" strokeWidth="3" />
      <path d="M45 87Q60 112 75 87" fill="none" stroke="#D32F37" strokeWidth="3.5" strokeDasharray="1 4" strokeLinecap="round" />
      <circle cx="60" cy="108" r="4" fill="#FFB534" />
      <path d="M39 90L32 136" stroke="#7A1E3A" strokeWidth="11" strokeLinecap="round" /><circle cx="32" cy="140" r="5.5" fill={skin} />
      <g className="arm"><path d="M81 90L90 132" stroke="#7A1E3A" strokeWidth="11" strokeLinecap="round" /><circle cx="91" cy="136" r="5.5" fill={skin} /></g>
      <rect x="54" y="72" width="12" height="12" fill={skin} />
      <Face skin={skin} />
      <path d="M40 56q-1-22 20-23 21 1 20 23-5-13-20-14-15 1-20 14z" fill="#1B1B22" />
      <path d="M41 38Q60 30 79 38" fill="none" stroke="#FFB534" strokeWidth="3" />
      <circle cx="60" cy="35" r="4" fill="#FFB534" />
      <circle cx="40.5" cy="66" r="3.2" fill="#FFB534" /><circle cx="79.5" cy="66" r="3.2" fill="#FFB534" />
      <circle cx="54" cy="63" r="1.6" fill="#FFB534" />
    </g>
  );
}

/** Boy in Bahun dress: white daura-suruwal, a dark waistcoat, a dhaka topi and a red tika. */
function Bahun() {
  const skin = '#C68A5A';
  return (
    <g>
      <defs>
        <pattern id="st-dhaka" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#17205A" /><path d="M0 0h4L2 3z" fill="#D32F37" /><path d="M4 0h4L6 3z" fill="#FFB534" />
          <path d="M4 3l2 2-2 2-2-2z" fill="#8DB9F0" /><path d="M0 8h4L2 5z" fill="#EEEDF9" /><path d="M4 8h4L6 5z" fill="#F5B69E" />
        </pattern>
      </defs>
      <rect x="44" y="148" width="14" height="68" rx="5" fill="#FBFAF6" /><rect x="62" y="148" width="14" height="68" rx="5" fill="#FBFAF6" />
      <Shoes />
      <path d="M36 86Q60 77 84 86L90 164H30Z" fill="#FBFAF6" />
      <path d="M46 92L66 112M46 104L64 122" stroke="#D9D5C9" strokeWidth="2" />
      <path d="M40 86L60 82L80 86L82 134L63 139L60 100L57 139L38 134Z" fill="#3A3F55" />
      <path d="M38 90L30 140" stroke="#FBFAF6" strokeWidth="12" strokeLinecap="round" /><circle cx="30" cy="144" r="6" fill={skin} />
      <g className="arm">
        <path d="M82 90L92 136" stroke="#FBFAF6" strokeWidth="12" strokeLinecap="round" />
        <rect x="84" y="122" width="22" height="16" rx="2" fill="#3D4BA0" /><rect x="86" y="124" width="18" height="2.5" fill="#FFB534" />
        <circle cx="93" cy="140" r="6" fill={skin} />
      </g>
      <rect x="54" y="72" width="12" height="12" fill={skin} />
      <Face skin={skin} />
      <path d="M41 50q1-14 19-16 18 2 19 16" fill="#1B1B22" />
      <path d="M39 44L42 23Q60 15 78 23L81 44Q60 39 39 44Z" fill="url(#st-dhaka)" />
      <path d="M39 44Q60 39 81 44" stroke="#17205A" strokeWidth="2.5" fill="none" />
      <path d="M60 45v7" stroke="#D32F37" strokeWidth="3.4" strokeLinecap="round" />
    </g>
  );
}

/** Girl in Newar dress: a black haku patasi with a red border, a cream blouse, a red shawl and a bun with a flower. */
function Newar() {
  const skin = '#B97A4E';
  return (
    <g>
      <path d="M38 124H82L88 214H32Z" fill="#1B1B22" />
      <path d="M32 202H88L89 214H31Z" fill="#D32F37" />
      <path d="M70 124L76 214" stroke="#D32F37" strokeWidth="6" />
      <Shoes c="#D32F37" />
      <path d="M37 86Q60 78 83 86L84 128H36Z" fill="#F3E7CF" />
      <path d="M37 86Q48 84 56 88L44 130H36Z" fill="#D32F37" />
      <path d="M44 130L56 88" stroke="#FFB534" strokeWidth="2" />
      <path d="M36 122H84V130H36Z" fill="#D32F37" />
      <path d="M39 90L32 136" stroke="#D32F37" strokeWidth="11" strokeLinecap="round" /><circle cx="32" cy="140" r="5.5" fill={skin} />
      <g className="arm"><path d="M81 90L90 132" stroke="#F3E7CF" strokeWidth="11" strokeLinecap="round" /><circle cx="91" cy="136" r="5.5" fill={skin} /></g>
      <rect x="54" y="72" width="12" height="12" fill={skin} />
      <Face skin={skin} />
      <path d="M40 56q-1-22 20-23 21 1 20 23-5-13-20-14-15 1-20 14z" fill="#1B1B22" />
      <circle cx="60" cy="27" r="10" fill="#1B1B22" />
      <circle cx="69" cy="23" r="4.5" fill="#D32F37" /><circle cx="69" cy="23" r="1.6" fill="#FFB534" />
      <circle cx="40.5" cy="66" r="2.6" fill="#EEEDF9" /><circle cx="79.5" cy="66" r="2.6" fill="#EEEDF9" />
    </g>
  );
}

/** Boy in Madhesi (Mithila) dress from the Terai: white kurta and dhoti, a red Mithila paag and a checked gamchha. */
function Madhesi() {
  const skin = '#946038';
  return (
    <g>
      <defs>
        <pattern id="st-gamchha" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#D32F37" /><path d="M0 2.5h6M2.5 0v6" stroke="#F7F6FB" strokeWidth="1.2" />
        </pattern>
      </defs>
      <path d="M42 150L40 214H58L60 166L62 214H80L78 150Z" fill="#FBFAF6" />
      <path d="M60 156V206" stroke="#D9D5C9" strokeWidth="2" />
      <Shoes c="#5A3A22" />
      <path d="M36 86Q60 77 84 86L88 162H32Z" fill="#FBFAF6" />
      <path d="M60 86V116" stroke="#D9D5C9" strokeWidth="2" /><circle cx="60" cy="96" r="1.5" fill="#B8B2A2" /><circle cx="60" cy="106" r="1.5" fill="#B8B2A2" />
      <path d="M44 84Q40 112 48 150" stroke="url(#st-gamchha)" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M38 90L30 140" stroke="#FBFAF6" strokeWidth="12" strokeLinecap="round" /><circle cx="30" cy="144" r="6" fill={skin} />
      <g className="arm"><path d="M82 90L92 136" stroke="#FBFAF6" strokeWidth="12" strokeLinecap="round" /><circle cx="93" cy="140" r="6" fill={skin} /></g>
      <rect x="54" y="72" width="12" height="12" fill={skin} />
      <Face skin={skin} />
      <path d="M41 52q1-14 19-16 18 2 19 16" fill="#1B1B22" />
      <path d="M38 46Q36 22 60 20Q84 22 82 46Q60 40 38 46Z" fill="#B0242B" />
      <path d="M38 46Q60 40 82 46" stroke="#FFB534" strokeWidth="3" fill="none" />
      <path d="M44 30Q60 18 76 30" stroke="#FFB534" strokeWidth="2" fill="none" />
      <path d="M52 22Q60 8 68 22" fill="#B0242B" stroke="#FFB534" strokeWidth="2" />
    </g>
  );
}

const DRAW: Record<StudentId, () => ReactElement> = { gurung: Gurung, bahun: Bahun, newar: Newar, madhesi: Madhesi };

/** `head`: only the head and shoulders, for a round avatar beside speech (the guide's tips in a level). */
export function Student({ id, className = '', head = false }: { id: StudentId; className?: string; head?: boolean }) {
  const Draw = DRAW[id];
  return (
    <svg className={`character st-${id} ${className}`} viewBox={head ? '22 12 76 76' : '0 0 120 230'} aria-hidden="true">
      {!head && <ellipse cx="60" cy="223" rx="34" ry="5" className="ch-shadow" />}
      <Draw />
    </svg>
  );
}
