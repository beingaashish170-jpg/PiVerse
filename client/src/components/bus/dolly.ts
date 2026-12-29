import type { Camera } from './camera';
import { doorAt, driverAt } from './seating';

const CURVE = 'cubic-bezier(.45, 0, .2, 1)';
type Goal = {
  /** where it is on screen, and where the walk brings it (viewBox units) */
  at: [number, number]; to: [number, number];
  /** its depth, and how far to walk */
  depth: number; far: number;
  /** what is nearer than this depth fades as you pass it */
  past: number;
};

/**
 * Walking up the aisle. Moving the eye forward by d (in units of 1/depth) makes something at depth s
 * grow by k = 1 / (1 - s·d) about the vanishing point, so near rows grow fast and pass out of view while the far
 * front of the bus grows slowly. Every part of the scene carries its depth in data-k; each gets its own transform,
 * sampled along the walk, and a sideways pan brings the goal to `to` (viewBox units). Rows fade as they pass you.
 * Only transform and opacity animate. Returns when the walk ends; `back` plays it in reverse.
 */
function walk(svg: SVGSVGElement, cam: Camera, { at, to, depth, far, past }: Goal, back: boolean, ms: number): Promise<void> {
  const [vx, vy] = cam.vp;
  const kAt = (s: number, d: number) => 1 / Math.max(0.05, 1 - s * d);
  const kGoal = kAt(depth, far);
  const pan: [number, number] = [to[0] - vx - (at[0] - vx) * kGoal, to[1] - vy - (at[1] - vy) * kGoal];
  const steps = Array.from({ length: 9 }, (_, i) => i / 8);
  const runs = [...svg.querySelectorAll<SVGGElement>('[data-k]')].map((el) => {
    const s = Number(el.dataset.k);
    const frames = steps.map((t) => {
      const d = far * t, k = kAt(s, d), passing = s * d;
      return {
        offset: t,
        transform: `translate(${vx * (1 - k) + pan[0] * t}px, ${vy * (1 - k) + pan[1] * t}px) scale(${k})`,
        // the rows you walk past (and your own legs) fade well before they fill the view; the goal and the front stay
        opacity: s > past && passing > 0.45 ? Math.max(0, 1 - (passing - 0.45) / 0.2) : 1,
      };
    });
    el.style.transformBox = 'view-box';
    el.style.transformOrigin = '0 0';
    return el.animate(back ? frames.reverse().map((f, i) => ({ ...f, offset: i / 8 })) : frames, { duration: ms, easing: CURVE, fill: 'forwards' });
  });
  return Promise.all(runs.map((a) => a.finished)).then(() => {
    if (back) runs.forEach((a) => a.cancel()); // home again: drop the transforms, the scene is as drawn
  }, () => undefined);
}

/** Up the aisle to the driver, or `back` to your seat. */
export const walkToDriver = (svg: SVGSVGElement, cam: Camera, to: [number, number], back = false, ms = 1100) =>
  walk(svg, cam, { at: driverAt(cam), to, depth: 0.215, far: 3.2, past: 0.22 }, back, ms);

/** Up the aisle to the open door, which ends in the middle of the view. The door is part of the shell, so it grows with it. */
export const walkToDoor = (svg: SVGSVGElement, cam: Camera, ms = 1100) => {
  const side = cam.kind === 'landscape';
  return walk(svg, cam, { at: doorAt(cam), to: side ? [760, 470] : [800, 740], depth: 0.2, far: side ? 2.25 : 3.2, past: side ? 0.28 : 0.22 }, false, ms);
};

/**
 * What is outside (`view`, drawn over the bus at its own size) seen through the doorway, then the step out: the bus grows
 * past you about the middle of the doorway while the view, which is far away, stays still and is uncovered to the edges.
 * One loop sets the bus's scale and the view's outline: as two animations the browser may run them on different threads,
 * and on a busy phone the door frame and the view come apart.
 */
export function stepOut(svg: SVGSVGElement, view: HTMLElement, look: number, ms: number): Promise<void> {
  const door = svg.querySelector<SVGPolygonElement>('.bus-doorway'), m = door?.getScreenCTM();
  if (!door || !m) return Promise.resolve();
  const box = view.getBoundingClientRect();
  const quad = [...door.points].map((p) => { const q = p.matrixTransform(m); return [q.x - box.left, q.y - box.top] as const; });
  const cx = quad.reduce((n, p) => n + p[0], 0) / quad.length, cy = quad.reduce((n, p) => n + p[1], 0) / quad.length;
  // how much the doorway has to grow before every corner of the screen is inside it
  const corners = [[0, 0], [box.width, 0], [box.width, box.height], [0, box.height]] as const;
  const full = Math.max(1, ...quad.flatMap(([ax, ay], i) => {
    const [bx, by] = quad[(i + 1) % quad.length]!, nx = by - ay, ny = ax - bx, edge = nx * (ax - cx) + ny * (ay - cy);
    return corners.map(([x, y]) => (nx * (x - cx) + ny * (y - cy)) / edge);
  })) * 1.03;
  const outline = (k: number) => `polygon(${quad.map(([x, y]) => `${cx + (x - cx) * k}px ${cy + (y - cy) * k}px`).join(', ')})`;
  view.style.clipPath = outline(1);
  svg.style.transformOrigin = `${cx}px ${cy}px`;
  svg.style.willChange = 'transform';
  view.animate({ opacity: [0, 1] }, { duration: look * 0.7, easing: 'ease', fill: 'forwards' });
  return new Promise((done) => {
    const t0 = performance.now() + look;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms)), k = full ** (t ** 1.6); // growing by a factor, not by an amount, is what a steady walk looks like
      view.style.clipPath = outline(k);
      svg.style.transform = `scale(${k})`;
      if (t < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
}
