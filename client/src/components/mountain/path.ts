/**
 * The mountain as a solid you can walk round, and the one road that spirals up it.
 *
 * The mountain is a cone-like solid: at height h (0 at the foot, 1 at the summit) it is a ring of radius R·radius(h),
 * seen from a little above its foot, so the near half of each ring bows down toward you (tilt). A point on its surface
 * is an angle θ round the mountain (0 facing you, ±π/2 at its left and right edges) and a height. The road starts at
 * Base Camp and climbs steadily as it goes round: it crosses the face, disappears behind the right shoulder, and comes
 * back round the left one higher up, again and again, until it ends under the summit. Only the near half (cos θ > 0)
 * is drawn; camps (chapters) sit on the stretches that face you, spaced evenly along the road in order.
 */
export type Pt = [number, number];
export type Frame = {
  kind: 'landscape' | 'portrait'; w: number; h: number;
  /** the mountain's axis, its foot and summit on screen, and its radius at the foot */
  cx: number; base: number; peak: number; R: number;
  /** the profile: how the radius narrows with height (lower = fuller shoulders) */
  shape: number;
  /** how much the near half of a ring bows down (a fraction of its radius) */
  tilt: number;
  /** where the road starts round the mountain, how many times it goes round, and how high it ends */
  theta0: number; turns: number; top: number;
};

/**
 * The camera on the mountain, framed for the screen's shape so nothing is cropped: the scene is exactly as wide (or
 * tall) as the screen allows. Wide screens: 1000 units tall, Base Camp on the left and the mountain to its right,
 * as large as the width leaves room for. Tall screens: 900 units wide, the mountain above and Base Camp in a strip
 * across the bottom, the summit kept below the phone's top bar.
 */
export function frameFor(aspect: number): Frame {
  if (aspect > 1) {
    const h = 1000, w = Math.round(h * Math.min(2.6, aspect));
    // Base Camp takes the bottom-left 500 units; the mountain stands to its right
    const R = Math.min(660, (w - 500) / 2.05);
    const cx = Math.min(Math.max(w * 0.6, 500 + R), w - R - 12);
    return { kind: 'landscape', w, h, cx, base: 800, peak: 112, R, shape: 0.85, tilt: 0.2, theta0: -1.2, turns: 3.25, top: 0.9 };
  }
  const w = 900, h = Math.round(w / Math.max(0.42, aspect));
  // a real mountain is wider than it is tall: at most 2.4 radii high, with full shoulders, so it doesn't turn into a spike on a phone
  const base = h - portraitStrip(h), R = Math.min(440, (base - 230) / 1.2), peak = Math.max(230, base - 2.4 * R);
  return { kind: 'portrait', w, h, cx: 460, base, peak, R, shape: 0.7, tilt: 0.2, theta0: -0.55, turns: 3.5, top: 0.9 };
}

/** Typical screens, for the self-check: desktop and laptop, tablets both ways, phones both ways. */
export const ASPECTS = [16 / 9, 16 / 10, 1366 / 768, 4 / 3, 844 / 390, 667 / 375, 1, 3 / 4, 820 / 1180, 390 / 844, 360 / 740, 320 / 640, 375 / 667];

/** On tall screens, how much of the height Base Camp's strip takes. */
const portraitStrip = (h: number) => Math.min(520, Math.max(300, h * 0.27));

/** The mountain's radius at height h, as a fraction of R: spreading at the foot, narrowing to the summit. */
export const radius = (f: Frame, h: number) => Math.max(0, 1 - h) ** f.shape;

/** A point on the mountain's surface. */
export const surf = (f: Frame, theta: number, h: number): Pt => {
  const r = f.R * radius(f, h);
  return [f.cx + r * Math.sin(theta), f.base - h * (f.base - f.peak) + r * Math.cos(theta) * f.tilt];
};

/** A sample on the road: where it is, how high (h), how squarely it faces you (c = cos θ), how far along (t). */
export type RoadPt = { p: Pt; h: number; c: number; t: number };

/** The road from Base Camp (t = 0) to under the summit (t = 1), sampled finely. */
export function road(f: Frame, n = 1200): RoadPt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, theta = f.theta0 + Math.PI * 2 * f.turns * t, h = 0.012 + (f.top - 0.012) * t;
    return { p: surf(f, theta, h), h, c: Math.cos(theta), t };
  });
}

/** The stretches of road that face you, each a run of consecutive samples. */
export function runs(pts: RoadPt[]): RoadPt[][] {
  const out: RoadPt[][] = [];
  let cur: RoadPt[] = [];
  for (const q of pts) {
    if (q.c > 0) cur.push(q);
    else if (cur.length) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * n camps along the road, bottom first: only where the road faces you squarely enough to stand a camp (c ≥ minC),
 * where `ok` allows (clear of Base Camp), spaced evenly by distance along those stretches.
 */
export function camps(pts: RoadPt[], n: number, allowed: (p: Pt) => boolean, minC = 0.38): RoadPt[] {
  const ok = pts.filter((q) => q.c >= minC && allowed(q.p) && q.t > 0.015);
  if (!n || !ok.length) return [];
  // distance along the usable stretches; a jump between two stretches counts as nothing
  const at = [0];
  for (let i = 1; i < ok.length; i++) {
    const a = ok[i - 1], b = ok[i], next = Math.round((b.t - a.t) * (pts.length - 1)) === 1;
    at.push(at[i - 1] + (next ? Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) : 0));
  }
  const total = at[at.length - 1];
  return Array.from({ length: n }, (_, k) => {
    const want = n === 1 ? total / 2 : (total * (k + 0.25)) / (n - 0.5);
    let i = at.findIndex((d) => d >= want);
    if (i < 0) i = ok.length - 1;
    return ok[i];
  });
}

/** A camp's drawing scale at height h: in proportion to the mountain, smaller higher up. Drawn, a camp is about 88 units wide at scale 1. */
export const campScale = (f: Frame, h: number) => (f.R / 660) * (1 - 0.38 * h) * (f.kind === 'landscape' ? 0.95 : 1.15);
export const CAMP_W = 88;

/** Where a camp may stand: off the bottom edge and out of Base Camp (its signboard, flags and tents), so none hides behind them. */
export const campOk = (f: Frame) => {
  const boxes = baseCamp(f).boxes;
  return ([x, y]: Pt) => y < f.h - 90 && !boxes.some(([x0, y0, x1, y1]) => x > x0 - 40 && x < x1 + 40 && y > y0 - 30 && y < y1 + 60);
};
/**
 * The camps for n chapters on frame f, clear of Base Camp, and `fit`: how much smaller than usual they must be drawn
 * so that neighbours don't touch, when a long chapter list meets a small mountain (1 when they fit as they are).
 */
export function campSpots(f: Frame, n: number) {
  const spots = camps(road(f), n, campOk(f));
  let fit = 1;
  for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) {
    const gap = Math.hypot(spots[i].p[0] - spots[j].p[0], spots[i].p[1] - spots[j].p[1]);
    fit = Math.min(fit, gap / (CAMP_W * campScale(f, Math.min(spots[i].h, spots[j].h)) * 1.06));
  }
  return { spots, fit: Math.max(0.45, fit) };
}

/** Real heights, in metres, so everything at Base Camp is drawn to one scale. */
const METRES = { person: 1.65, bus: 3.0, tent: 1.6, sign: 2.0, fire: 0.5 };
/** Each drawing's own height at scale 1, from its top to where it stands (see MountainScene). */
const DRAWN = { person: 230, bus: 182, tent: 80, sign: 170, fire: 40 };
/** A Base Camp object: x (centre, or the left edge for the sign), y where it stands, and its drawing scale. */
export type Placed = { x: number; y: number; k: number };

/**
 * Base Camp, drawn to one scale: the guide nearest you, the bus that brought you parked just behind them (a bus is
 * nearly twice a person's height), the signboard, a campfire and tents. Things standing further back (higher on
 * screen) are smaller, by perspective toward a horizon above the camp. Wide screens: the bottom-left corner; tall
 * screens: the bottom strip. Also each object's box, so no camp on the road stands hidden behind them.
 */
export function baseCamp(f: Frame) {
  const wide = f.kind === 'landscape';
  const bot = f.h - (wide ? 18 : 22), strip = wide ? 520 : portraitStrip(f.h);
  const G = wide ? 140 : strip * 0.42; // the guide's height on screen, standing at the front
  const hz = bot - strip * 1.24; // the horizon: something standing there would shrink to nothing
  const put = (thing: keyof typeof METRES, x: number, y: number): Placed =>
    ({ x, y, k: ((METRES[thing] / METRES.person) * G * ((y - hz) / (bot - hz))) / DRAWN[thing] });
  const u = wide ? 1 : strip / 500; // tall screens: how far back things stand shrinks with the strip
  const L = wide
    ? { guide: 300, bus: put('bus', 230, bot - 150), sign: put('sign', 860, bot - 14), fire: put('fire', 440, bot - 8),
        tents: [{ ...put('tent', 600, bot - 110), c: '#D32F37' }, { ...put('tent', 740, bot - 150), c: '#2F5BB7' }] }
    : { guide: 300, bus: put('bus', 272, bot - 150 * u), sign: put('sign', 540, bot - 20 * u), fire: put('fire', 485, bot - 4),
        tents: [{ ...put('tent', 640, bot - 300 * u), c: '#D32F37' }, { ...put('tent', 775, bot - 260 * u), c: '#2F5BB7' }] };
  const gw = G / 1.92; // the guide's figure is 1.92 times as tall as it is wide
  const signW = 210;
  const box = (p: Placed, w: number, h: number, left = false): [number, number, number, number] =>
    [left ? p.x : p.x - (w * p.k) / 2, p.y - h * p.k, left ? p.x + w * p.k : p.x + (w * p.k) / 2, p.y];
  const boxes = [box(L.bus, 300, DRAWN.bus), box(L.sign, signW, DRAWN.sign, true), ...L.tents.map((t) => box(t, 92, DRAWN.tent)),
    [L.guide, bot - G, L.guide + gw, bot] as [number, number, number, number]];
  return { guide: [L.guide, bot, gw] as const, bus: L.bus, sign: L.sign, fire: L.fire, tents: L.tents, signW, boxes };
}
