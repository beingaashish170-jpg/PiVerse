import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, Points, ShaderMaterial, SRGBColorSpace, Vector3 } from 'three';
import { clamp, drop, easeIO, lamp, reseed, risen, rnd, smooth } from './kit';
import type { Cast, Person, Pose } from './live/cast';
import type { Places } from './places';
import { BEAT, beside, SHAFT, stroll } from './take';
import { STAND } from './places';

/** The opening: a student alone on the road with a bad exam paper, and the light that shows the way to PiVerse. The camera's part is in take.ts. */

/** The paper: a school test, marked in red. */
function paper() {
  const c = document.createElement('canvas'), w = (c.width = 420), h = (c.height = 594), g = c.getContext('2d')!;
  g.fillStyle = '#FBF8F0'; g.fillRect(0, 0, w, h); g.fillStyle = '#23253A'; g.textAlign = 'center';
  g.font = '700 30px Mukta'; g.fillText('अर्धवार्षिक परीक्षा', w / 2, 52); g.font = '600 24px Mukta'; g.fillText('विषय: गणित     कक्षा: १०', w / 2, 86); g.fillRect(30, 102, w - 60, 2);
  reseed(41); g.strokeStyle = '#3C4A78'; g.lineWidth = 2.4;
  for (let q = 0; q < 5; q++) { const y = 150 + q * 86; for (let l = 0; l < 3; l++) { g.beginPath(); let x = 62; g.moveTo(x, y + l * 20); const to = 200 + rnd() * 150; while (x < to) { x += 7; g.lineTo(x, y + l * 20 + (rnd() - 0.5) * 9); } g.stroke(); } }
  g.strokeStyle = '#D2222A'; g.lineWidth = 6; g.lineCap = 'round';
  for (const [x, y, ok] of [[340, 168, 0], [330, 256, 0], [345, 338, 1], [335, 428, 0], [340, 512, 0]] as const) { g.beginPath(); if (ok) { g.moveTo(x - 18, y); g.lineTo(x - 5, y + 14); g.lineTo(x + 22, y - 20); } else { g.moveTo(x - 17, y - 17); g.lineTo(x + 17, y + 17); g.moveTo(x + 17, y - 17); g.lineTo(x - 17, y + 17); } g.stroke(); }
  g.beginPath(); g.ellipse(346, 62, 56, 42, -0.15, 0, 7); g.stroke(); g.fillStyle = '#D2222A'; g.font = "700 38px 'Space Grotesk Variable'"; g.fillText('18', 346, 60); g.font = "700 24px 'Space Grotesk Variable'"; g.fillText('75', 346, 88); g.fillRect(322, 66, 48, 3);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

const glowing = (uniforms: Record<string, { value: number }>, vertexShader: string, fragmentShader: string) => new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false });
const NOISE = 'float n1(float x){ return fract(sin(x * 91.7) * 43758.5); } float sm(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(n1(i), n1(i + 1.), f); }';

export type Story = { group: Group; /** `t` seconds in; the light it asks for, and the line being spoken (-1: none) */ tick: (t: number, dt: number) => { dawn: boolean; line: number }; close: () => void };
export function openStory(cast: Cast, places: Places): Story {
  const group = new Group(), face = new MeshLambertMaterial({ map: paper() }), page = places.sheet('paper', face), me: Person = cast.person('schoolboy');
  me.root.scale.multiplyScalar(1.08); page.scale.setScalar(1.25); me.give(page, 0.02); group.add(me.root);

  /* the shaft of light: a soft shell and a tighter core, both open at the top, and its pool on the road */
  const U = { k: { value: 0 }, t: { value: 0 } }, foot = beside(SHAFT, 0, 0.04), beam = new Group(); beam.position.copy(foot);
  const shaft = glowing(U, 'varying vec2 u; varying float f; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
    `varying vec2 u; varying float f; uniform float k, t; ${NOISE} void main(){ float down = smoothstep(1. - k * 1.25, 1.25 - k * 1.25, u.y), rays = .62 + .38 * sm(u.x * 26. + t * .25) * sm(u.x * 9. - t * .16 + 4.); float a = pow(max(f, .0001), 1.7) * rays * down * (1. - smoothstep(.55, 1., u.y)) * (.55 + .45 * smoothstep(0., .1, u.y)); gl_FragColor = vec4(mix(vec3(1., .80, .48), vec3(1., .95, .84), f) * a * .3 * min(1., k * 2.), 1.); gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;\n#include <colorspace_fragment>\n}`);
  for (const [top, low] of [[1.5, 2.7], [0.5, 1.1]] as const) { const m = new Mesh(new CylinderGeometry(top, low, 46, 40, 1, true).translate(0, 23, 0), shaft); m.frustumCulled = false; beam.add(m); }
  const pool = new Mesh(new CircleGeometry(6.5, 40).rotateX(-Math.PI / 2), glowing(U, 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'varying vec2 u; uniform float k; void main(){ float r = length(u), a = 1. - smoothstep(0., 1., r); a = a * a * .42 + (1. - smoothstep(.3, .46, r)) * .14; gl_FragColor = vec4(vec3(1., .82, .5) * a * smoothstep(.55, 1., k), 1.); gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;\n#include <colorspace_fragment>\n}'));
  pool.renderOrder = 2; beam.add(pool); group.add(beam);

  /* the way: a ribbon of light that runs down the road to the gate */
  const from = SHAFT - 5, to = 92, n = 54, pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx: number[] = [], v = new Vector3();
  for (let i = 0; i <= n; i++) { const s = from + ((to - from) * i) / n; [-1, 1].forEach((side, j) => { beside(s, side * (1.15 - 0.35 * (i / n)), 0.07, v).toArray(pos, (i * 2 + j) * 3); uv.set([j, i / n], (i * 2 + j) * 2); }); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const band = new BufferGeometry(); band.setAttribute('position', new BufferAttribute(pos, 3)); band.setAttribute('uv', new BufferAttribute(uv, 2)); band.setIndex(idx);
  const W = { k: { value: 0 }, t: U.t }, way = new Mesh(band, glowing(W, 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `varying vec2 u; uniform float k, t; ${NOISE} void main(){ float x = abs(u.x * 2. - 1.), soft = pow(max(1. - x, .0001), 1.6), run = .45 + .55 * sm(u.y * 22. - t * 2.2); gl_FragColor = vec4(vec3(1., .79, .44) * soft * run * (1. - smoothstep(k * 1.15 - .15, k * 1.15, u.y)) * (1. - smoothstep(.9, 1., u.y)) * .6, 1.); gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;\n#include <colorspace_fragment>\n}`));
  way.renderOrder = 2; way.frustumCulled = false; group.add(way);

  /* motes: some rise in the shaft, most drift along the way toward the gate */
  const many = 220, seedOf = new Float32Array(many * 4), spot = new Float32Array(many * 3), ends = new Float32Array(many * 3); reseed(7);
  for (let i = 0; i < many; i++) { const rising = i < 70, s = rising ? SHAFT : SHAFT - 4 + rnd() * 20, a = rnd() * 6.28, r = Math.sqrt(rnd()) * 2.1; if (rising) { spot.set([foot.x + Math.cos(a) * r, foot.y, foot.z + Math.sin(a) * r], i * 3); ends.set([0, 7 + rnd() * 6, 0], i * 3); } else { beside(s, (rnd() - 0.5) * 3, 0.3 + rnd() * 2.2, v).toArray(spot, i * 3); const q = v.clone(); beside(Math.min(92, s + 9), (rnd() - 0.5) * 2, 0.4 + rnd() * 2.4, v).sub(q).toArray(ends, i * 3); } seedOf.set([rnd(), 0.08 + rnd() * 0.1, rnd() * 6.28, rising ? 0 : 0.25 + (s - SHAFT) / 30], i * 4); }
  const dust = new BufferGeometry(); dust.setAttribute('position', new BufferAttribute(spot, 3)); dust.setAttribute('go', new BufferAttribute(ends, 3)); dust.setAttribute('s', new BufferAttribute(seedOf, 4));
  const motes = new Points(dust, glowing(W, 'attribute vec3 go; attribute vec4 s; uniform float k, t; varying float a; void main(){ float l = fract(s.x + t * s.y); vec3 p = position + go * l; p.x += sin(t * .8 + s.z) * .18; p.y += sin(t * 1.1 + s.z * 2.) * .12; a = sin(3.1416 * l) * smoothstep(s.w, s.w + .2, k); vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(62. / -q.z, 1.5, 11.); }', 'varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .86, .58) * smoothstep(.5, .05, d) * a * .9, 1.); gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;\n#include <colorspace_fragment>\n}'));
  motes.frustumCulled = false; group.add(motes);

  /* the first light: before there is anything else, a glow in the mist behind the student, and dust in it */
  const F = { k: { value: 0 }, t: U.t }, dawnAt = beside(stroll(0) - 7, 0.5, 2.1), first = new Group();
  const halo = new Mesh(new CircleGeometry(9, 40), glowing(F, 'varying vec2 u; void main(){ u = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy; gl_Position = projectionMatrix * c; }', `varying vec2 u; uniform float k, t; ${NOISE} void main(){ float r = length(u), a = atan(u.y, u.x), ray = .7 + .3 * sm(a * 3.2 + t * .12 + 20.) + .2 * sm(a * 9. - t * .1 + 40.); float g = pow(max(1. - r, .0001), 2.6) * ray + .55 * pow(max(1. - r * 3.4, .0001), 2.); gl_FragColor = vec4(mix(vec3(1., .68, .34), vec3(1., .93, .8), g) * g * k * .62, 1.); gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;\n#include <colorspace_fragment>\n}`));
  halo.position.copy(dawnAt); halo.frustumCulled = false; first.add(halo);
  /** Dust in the light: each grain from a place, along a way, from the moment k passes its own. */
  const grains = (n: number, k: { k: { value: number }; t: { value: number } }, lay: (i: number, at: Vector3, go: Vector3) => number) => {
    const at = new Float32Array(n * 3), go = new Float32Array(n * 3), s = new Float32Array(n * 4), g = new BufferGeometry(), a = new Vector3(), b = new Vector3();
    for (let i = 0; i < n; i++) { const when = lay(i, a, b); a.toArray(at, i * 3); b.toArray(go, i * 3); s.set([rnd(), 0.05 + rnd() * 0.08, rnd() * 6.28, when], i * 4); }
    g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('go', new BufferAttribute(go, 3)); g.setAttribute('s', new BufferAttribute(s, 4));
    const p = new Points(g, (motes.material as ShaderMaterial).clone()); (p.material as ShaderMaterial).uniforms = k; p.frustumCulled = false; return p;
  };
  first.add(grains(90, F, (_, at, go) => { beside(stroll(0) - 6 + rnd() * 17, (rnd() - 0.5) * 7, 0.3 + rnd() * 4, at); go.set((rnd() - 0.5) * 1.4, 0.5 + rnd() * 1.2, (rnd() - 0.5) * 1.4); return rnd() * 0.5; })); group.add(first);
  /* the gate forms from the ground up, and leaves a few sparks where it grew */
  const S = { k: { value: 0 }, t: U.t }, sparks = grains(110, S, (_, at, go) => { const side = rnd() < 0.5 ? -1 : 1, h = rnd() * 10, x = h > 5 ? (rnd() - 0.5) * 12 : side * (3.2 + rnd() * 2.4), z = (rnd() - 0.5) * 3.4, c = Math.cos(STAND.gate.ry), n = Math.sin(STAND.gate.ry); at.set(STAND.gate.x + x * c + z * n, STAND.gate.y + h, STAND.gate.z - x * n + z * c); go.set((rnd() - 0.5) * 1.2, 0.8 + rnd() * 1.4, (rnd() - 0.5) * 1.2); return h / 12; });
  group.add(sparks); risen.value = -99;

  const ahead = new Vector3(), gateAt = new Vector3(STAND.gate.x, 0, STAND.gate.z);
  return {
    group,
    tick(t, dt) {
      const s = stroll(t), v_ = (stroll(t + 0.05) - stroll(t - 0.05)) / 0.1, line = BEAT.say.findIndex(([a, b]) => t >= a && t < b);
      let pose: Pose = 'weary'; if (t >= BEAT.go) pose = v_ > 0.05 ? 'walk' : 'idle'; else if (t >= BEAT.see) pose = 'behold'; else if (t >= BEAT.halt) pose = line >= 0 ? (line === 1 && t < 22.6 ? 'ponder' : 'despair') : 'ponder';
      beside(s, 0, 0.02, me.root.position); beside(s + 0.8, 0, 0, ahead); me.root.rotation.y = Math.atan2(ahead.x - me.root.position.x, ahead.z - me.root.position.z);
      me.pose = pose; me.speed = v_; me.look = 0; me.tick(dt, false);
      const on = smooth(BEAT.beam, BEAT.beam + 1.7, t), off = 1 - smooth(41, 47, t); U.t.value = t; U.k.value = on * (1 - smooth(34.2, 37, t)); W.k.value = smooth(BEAT.beam + 1.4, BEAT.beam + 5, t) * 1.05 * off; beam.visible = U.k.value > 0; way.visible = motes.visible = on > 0 && off > 0; // the shaft thins out before the camera comes to it; its way stays
      F.k.value = smooth(0.3, 3.4, t) * (1 - smooth(8.5, 14.5, t)); first.visible = F.k.value > 0;
      const up = clamp((t - BEAT.rise[0]) / (BEAT.rise[1] - BEAT.rise[0])); risen.value = up >= 1 ? 999 : STAND.gate.y - 1.5 + 14.5 * easeIO(up); S.k.value = up * 1.1 * off; sparks.visible = up > 0 && off > 0;
      // what the light falls on: the road, the student, the paper, and then the gate it leads to
      const p = clamp((t - 33) / 7); lamp.value.set(foot.x + (gateAt.x - foot.x) * p, foot.y + 4 + 2 * p, foot.z + (gateAt.z - foot.z) * p, 3.4 * smooth(BEAT.beam + 0.7, BEAT.beam + 2.2, t) * off);
      if (F.k.value > 0) lamp.value.set(dawnAt.x, dawnAt.y + 1.4, dawnAt.z, 1.5 * F.k.value);
      return { dawn: t > BEAT.see + 0.6, line };
    },
    close() { lamp.value.w = 0; risen.value = 999; first.traverse(drop); drop(sparks); face.map?.dispose(); page.geometry.dispose(); beam.traverse(drop); [way, motes].forEach((o) => { drop(o); }); face.dispose(); group.removeFromParent(); },
  };
}
