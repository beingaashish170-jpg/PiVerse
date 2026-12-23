/**
 * One Himalayan stage, one day. Each slide is a moment on the same range: where the camera stands,
 * where the sun is, and what the light does to the layers. The stage blends between neighbouring
 * scenes continuously, so a drag halfway between slides shows the light halfway between them.
 */
export type Scene = {
  /** sky gradient, top to horizon */
  skyTop: string;
  skyLow: string;
  /** mountain layers, far to near; `lit` is the sunlit face of the far peaks */
  far: string;
  lit: string;
  mid: string;
  near: string;
  /** sun centre in % of the stage, radius in vmin, and its colour */
  sunX: number;
  sunY: number;
  sunR: number;
  sun: string;
  /** sun centre on phones, when the desktop spot would sit on the words */
  m?: [x: number, y: number];
  /** 0..1 */
  halo: number;
  stars: number;
};

export type SlideMeta = {
  id: string;
  /** one line for screen readers and the next-stop card */
  label: string;
  /** auto-advance time on this slide (ms) */
  hold: number;
  scene: Scene;
};

export const SLIDES: SlideMeta[] = [
  {
    id: 'dawn', label: 'Where it all clicks', hold: 9000,
    scene: { skyTop: '#8DB9F0', skyLow: '#C9D9F4', far: '#F5B69E', lit: '#F8CDB9', mid: '#3D4BA0', near: '#17205A', sunX: 84, sunY: 30, m: [90, 8], sunR: 8, sun: '#FFB534', halo: .55, stars: 0 },
  },
  {
    id: 'universe', label: 'Your syllabus, grade by grade', hold: 12000,
    scene: { skyTop: '#8DB9F0', skyLow: '#EEEDF9', far: '#F5B69E', lit: '#F8CDB9', mid: '#3D4BA0', near: '#17205A', sunX: 86, sunY: 15, m: [90, 9], sunR: 6.5, sun: '#FFB534', halo: .35, stars: 0 },
  },
  {
    id: 'climb', label: 'Every chapter is a mountain', hold: 13000,
    scene: { skyTop: '#6E9FE0', skyLow: '#A9C9F3', far: '#F5B69E', lit: '#F8CDB9', mid: '#3D4BA0', near: '#17205A', sunX: 40, sunY: 22, m: [86, 12], sunR: 5.5, sun: '#FFB534', halo: .3, stars: 0 },
  },
  {
    id: 'bujhne', label: 'Ratne haina, bujhne: try one', hold: 16000,
    scene: { skyTop: '#8DB9F0', skyLow: '#F5B69E', far: '#EFA58A', lit: '#F5B69E', mid: '#3D4BA0', near: '#17205A', sunX: 88, sunY: 30, m: [88, 13], sunR: 7, sun: '#FFB534', halo: .7, stars: 0 },
  },
  {
    id: 'exams', label: 'Board exams, one checkpoint at a time', hold: 12000,
    scene: { skyTop: '#0D0F1A', skyLow: '#17205A', far: '#2A3170', lit: '#323A7C', mid: '#1C2462', near: '#0D0F1A', sunX: 84, sunY: 16, sunR: 3.4, sun: '#EEEDF9', halo: .25, stars: 1 },
  },
  {
    id: 'summit', label: 'Top of the world. Top of the class.', hold: 0,
    scene: { skyTop: '#8DB9F0', skyLow: '#F8CDB9', far: '#F5B69E', lit: '#F8CDB9', mid: '#3D4BA0', near: '#17205A', sunX: 50, sunY: 24, sunR: 9, sun: '#FFB534', halo: .8, stars: 0 },
  },
];

export const LAST = SLIDES.length - 1;

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Mixes two #rrggbb colours. */
export function mix(a: string, b: string, t: number): string {
  const x = hex(a), y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + ((y[i] ?? v) - v) * t)).join(',')})`;
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The scene at a fractional slide position (e.g. 1.4 = 40% of the way from slide 1 to slide 2). */
export function sceneAt(pos: number, phone = false) {
  const p = Math.min(LAST, Math.max(0, pos));
  const i = Math.min(LAST - 1, Math.floor(p));
  const t = p - i;
  const a = SLIDES[i]!.scene, b = SLIDES[i + 1]!.scene;
  const ax = phone && a.m ? a.m[0] : a.sunX, ay = phone && a.m ? a.m[1] : a.sunY;
  const bx = phone && b.m ? b.m[0] : b.sunX, by = phone && b.m ? b.m[1] : b.sunY;
  return {
    skyTop: mix(a.skyTop, b.skyTop, t), skyLow: mix(a.skyLow, b.skyLow, t),
    far: mix(a.far, b.far, t), lit: mix(a.lit, b.lit, t), mid: mix(a.mid, b.mid, t), near: mix(a.near, b.near, t),
    sun: mix(a.sun, b.sun, t),
    sunX: lerp(ax, bx, t), sunY: lerp(ay, by, t), sunR: lerp(a.sunR, b.sunR, t),
    halo: lerp(a.halo, b.halo, t), stars: lerp(a.stars, b.stars, t),
  };
}
