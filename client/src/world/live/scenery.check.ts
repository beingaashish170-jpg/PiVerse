/// <reference types="node" />
// The real valley without a screen, for the checks: signs are painted on a canvas that does nothing.
import { Group } from 'three';
Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => undefined), set: () => true }) }) } });
const [{ buildLand }, { buildTown }, { buildHeritage }, { buildSummit }, { buildGrid }, { airspace }, { buildProps }, { standIns }] = await Promise.all([import('../land.ts'), import('../town.ts'), import('../heritage.ts'), import('../summit.ts'), import('./grid.ts'), import('../film.ts'), import('./props.ts'), import('../places.ts')]);
const clear = airspace();
/** The walk map of the valley as a laptop (`rich`) or a phone draws it, in the order valley.ts builds it. */
export async function measure(rich: boolean) {
  const { land, height } = buildLand(rich, clear), things = [land.children.slice(-4, -1), buildTown(), buildHeritage(clear), buildSummit().group, buildProps().fixed, standIns()].flat();
  const all = new Group(); all.add(...things); all.updateMatrixWorld(true); return buildGrid(height, things);
}
