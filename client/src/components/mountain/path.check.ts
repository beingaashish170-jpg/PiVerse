// Self-check for the road and the camps on it: node --experimental-strip-types src/components/mountain/path.check.ts
import assert from 'node:assert/strict';
import { ASPECTS, CAMP_W, campOk, campScale, campSpots, frameFor, road, runs } from './path.ts';

for (const f of ASPECTS.map(frameFor)) {
  const pts = road(f);
  assert.ok(pts[0].h < 0.02 && pts[0].c > 0, 'the road starts at the foot, facing you (Base Camp)');
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i].h > pts[i - 1].h, 'the road always climbs');
  const front = runs(pts);
  assert.ok(front.length >= 4, `the road comes round the front at least four times (${f.kind} ${f.w}x${f.h}: ${front.length})`);
  for (const r of front) for (const { p: [x, y] } of r) assert.ok(x > 0 && x < f.w && y > 0 && y < f.h, `the road stays inside the frame (${f.w}x${f.h})`);
  const ok = campOk(f);
  for (const n of [1, 4, 5, 23, 40]) {
    const { spots: c, fit } = campSpots(f, n);
    assert.equal(c.length, n, `${n} camps fit (${f.kind})`);
    if (n <= 23) assert.ok(fit > 0.6, `camps stay a readable size (${f.w}x${f.h}, ${n}: ${fit.toFixed(2)})`);
    for (let i = 0; i < n; i++) {
      assert.ok(c[i].c >= 0.38 && ok(c[i].p), 'camps face you, clear of Base Camp');
      if (i) assert.ok(c[i].t > c[i - 1].t, `camp ${i} is further up the road than the one before (${f.kind} ${f.w}x${f.h}, ${n})`);
      if (n <= 23) for (let j = 0; j < i; j++) assert.ok(Math.hypot(c[i].p[0] - c[j].p[0], c[i].p[1] - c[j].p[1]) > CAMP_W * campScale(f, Math.min(c[i].h, c[j].h)) * fit, `camps ${j} and ${i} keep apart (${f.kind} ${f.w}x${f.h}, ${n})`);
    }
  }
}
console.log('path: ok');
