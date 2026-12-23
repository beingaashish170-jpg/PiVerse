import type { Camera } from './camera';
import { driverAt } from './seating';

/**
 * Walking up the aisle to the driver. Moving the eye forward by d (in units of 1/depth) makes something at depth s
 * grow by k = 1 / (1 - s·d) about the vanishing point, so near rows grow fast and pass out of view while the far
 * front of the bus grows slowly. Every part of the scene carries its depth in data-k; each gets its own transform,
 * sampled along the walk, and a sideways pan brings the driver to `to` (viewBox units). Rows fade as they pass you.
 * Only transform and opacity animate. Returns when the walk ends; `back` plays it in reverse.
 */
export function walkToDriver(svg: SVGSVGElement, cam: Camera, to: [number, number], back = false, ms = 1100): Promise<void> {
  const D = 3.2, [vx, vy] = cam.vp, [dx, dy] = driverAt(cam);
  const kAt = (s: number, d: number) => 1 / Math.max(0.05, 1 - s * d);
  const kDriver = kAt(0.215, D);
  const pan: [number, number] = [to[0] - vx - (dx - vx) * kDriver, to[1] - vy - (dy - vy) * kDriver];
  const steps = Array.from({ length: 9 }, (_, i) => i / 8);
  const runs = [...svg.querySelectorAll<SVGGElement>('[data-k]')].map((el) => {
    const s = Number(el.dataset.k);
    const frames = steps.map((t) => {
      const d = D * t, k = kAt(s, d), passing = s * d;
      return {
        offset: t,
        transform: `translate(${vx * (1 - k) + pan[0] * t}px, ${vy * (1 - k) + pan[1] * t}px) scale(${k})`,
        // the rows you walk past (and your own legs) fade well before they fill the view; the driver and the front stay
        opacity: s > 0.22 && passing > 0.45 ? Math.max(0, 1 - (passing - 0.45) / 0.2) : 1,
      };
    });
    el.style.transformBox = 'view-box';
    el.style.transformOrigin = '0 0';
    return el.animate(back ? frames.reverse().map((f, i) => ({ ...f, offset: i / 8 })) : frames,
      { duration: ms, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'forwards' });
  });
  return Promise.all(runs.map((a) => a.finished)).then(() => {
    if (back) runs.forEach((a) => a.cancel()); // home again: drop the transforms, the scene is as drawn
  }, () => undefined);
}
