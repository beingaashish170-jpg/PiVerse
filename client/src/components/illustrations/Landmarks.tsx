/**
 * Kathmandu landmarks for the bus scenes, drawn flat in the PIVERSE palette (colours in auth.css, .sc-*).
 * Each is drawn around x = 0 with its base on y = 250, then moved with `x`, `base` and `scale`.
 */
const place = (x: number, base: number, scale: number) => `translate(${x} ${base}) scale(${scale}) translate(0 -250)`;

/** Boudhanath stupa: terraces, the white dome, the harmika with the Buddha's eyes, thirteen gold steps. Spire top at y = 80. */
export function Stupa({ x, base = 250, scale = 1 }: { x: number; base?: number; scale?: number }) {
  return (
    <g className="sc-stupa" transform={place(x, base, scale)}>
      <path d="M-150 250h300l-14-12h-272zM-128 238h256l-14-11h-228zM-106 227h212l-12-10h-188z" className="sc-terrace" />
      <path d="M-84 217a84 52 0 0 1 168 0z" className="sc-dome" />
      <path d="M-60 186a84 52 0 0 1 120 0" className="sc-dome-band" />
      <rect x="-19" y="149" width="38" height="17" className="sc-harmika" />
      <path d="M-12 157q4-4 8 0q-4 3-8 0zM4 157q4-4 8 0q-4 3-8 0z" className="sc-eyes" />
      <path d="M-2 160q2 3 0 5" className="sc-nose" />
      <path d="M-17 149h34l-13-46h-8z" className="sc-spire" />
      <path d="M-15 140h30M-13 131h26M-12 122h24M-10 113h20" className="sc-steps" />
      <path d="M-14 103h28l-5-9h-18z" className="sc-umbrella" /><path d="M-2 94h4l-1-14h-2z" className="sc-umbrella" />
    </g>
  );
}

/** A three-roof pagoda on a stepped brick plinth, like the temples of Kathmandu Durbar Square. Gajur top at y = 113. */
export function Pagoda({ x, base = 250, scale = 1 }: { x: number; base?: number; scale?: number }) {
  return (
    <g className="sc-temple" transform={place(x, base, scale)}>
      <path d="M-62 250h124v-10h-10v-9h-10v-9h-84v9h-10v9h-10z" className="sc-plinth" />
      <rect x="-26" y="194" width="52" height="28" className="sc-wall" />
      <path d="M-50 196h100l-18-16H-32z" className="sc-roof" /><rect x="-18" y="166" width="36" height="14" className="sc-wall" />
      <path d="M-38 168h76l-15-13H-23z" className="sc-roof" /><rect x="-12" y="144" width="24" height="11" className="sc-wall" />
      <path d="M-27 146h54l-13-12H-14z" className="sc-roof" />
      <path d="M-3 134h6l-1-18h-4z" className="sc-gajur" /><circle cy="115" r="4" className="sc-gajur" />
    </g>
  );
}

/** A string of prayer flags along a path: blue, white, red, green and yellow in turn. */
export function Flags({ d }: { d: string }) {
  return (
    <g className="sc-flags">
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={d} className={`sc-flag f${i}`} style={{ strokeDashoffset: -i * 7 }} />)}
    </g>
  );
}
