// Self-check for the Blender mountain's trail and camp spots: node --experimental-strip-types src/world/mountain.check.ts
/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = readFileSync(new URL('../../public/models/mountain.glb', import.meta.url));
assert.equal(file.toString('ascii', 0, 4), 'glTF');
const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { nodes: { extras?: { trail?: number[]; spots?: number[] } }[]; materials: { name: string }[] };
const { trail = [], spots = [] } = json.nodes.find((n) => n.extras?.trail)?.extras ?? {};
assert.ok(trail.length > 300 && trail.length % 3 === 0, 'the trail is in the file');
assert.ok(spots.length && spots.every((s, i) => s < trail.length / 3 - 1 && s > (spots[i - 1] ?? 0)), 'camp spots go up the trail in order');
for (const m of ['MAT_Props', 'MAT_Water']) assert.ok(json.materials.some((x) => x.name === m), `${m} keeps its name: peaks.ts looks for it`);
for (let n = 2; n <= 16; n++) { // the same choice as buildMountain
  const at = Array.from({ length: n }, (_, i) => spots[Math.round((spots.length - 1) * (i / (n - 1)))]! * 3);
  for (let i = 1; i < n; i++) { const d = Math.hypot(trail[at[i]!]! - trail[at[i - 1]!]!, trail[at[i]! + 2]! - trail[at[i - 1]! + 2]!); assert.ok(d > 5, `${n} camps: ${i} and ${i + 1} stand ${d.toFixed(1)} m apart`); }
}
console.log('mountain: ok');
