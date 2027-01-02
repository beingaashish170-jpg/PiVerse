/// <reference types="node" />
// Hands the lie of the land to Blender, so that the roads, the ground and the river modelled there are exactly where the bus, the people and
// the camera expect them. Run from client/, after a road or a height in land.ts has changed:
//   node --experimental-strip-types ../blender/environment/survey.ts && blender -b -P ../blender/environment/land.py
import { writeFileSync } from 'node:fs';
import { AT, FINE, LANES, ROADS, WATER, squares, toWater, nearRoad } from '../../client/src/world/land.ts';

const cm = (v: number) => Math.round(v * 1000) / 1000, pts = (p: { x: number; y: number; z: number }[]) => p.map((q) => [cm(q.x), cm(q.y), cm(q.z)]);
const lane = (x: number, z: number) => { let d = 99; for (const l of LANES) for (const p of l.p) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); return d; };
const ground = (n: number) => { const { xs, zs, y } = squares(n), each = (f: (x: number, z: number) => number) => xs.map((x) => zs.map((z) => cm(Math.min(20, f(x, z))))); return { xs: xs.map(cm), zs: zs.map(cm), y: y.map((r) => r.map(cm)), road: each((x, z) => nearRoad(x, z).d), water: each(toWater), lane: each(lane) }; };
writeFileSync(new URL('./survey.json', import.meta.url), JSON.stringify({
  roads: Object.fromEntries(Object.entries(ROADS).map(([k, r]) => [k, { p: pts(r.p), meets: r.meets!.map(Number), own: r.own.map(Number) }])),
  summit: [...AT.summit, 34], // as in summit.ts
  lanes: LANES.map((l) => pts(l.p)), water: pts(WATER.p), rich: ground(FINE.rich), lite: ground(FINE.lite),
}));
console.log('survey.json written');
