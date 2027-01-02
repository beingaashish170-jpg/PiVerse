import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Points, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { C, clamp, lerp, reseed, rnd, smooth } from './kit';
import { LAB } from './take';

/** What the landing's stops show besides the valley: the sum at the tree, the stars, and the mist round the highest peak. */
const RAD = Math.PI / 180;

/** Height and distance, in the world itself: the eye, the line of sight, the angle and the two lengths, all in metres. */
export function buildLab() {
  const group = new Group(), ink = new MeshBasicMaterial({ color: C.snow, fog: false, depthTest: false }), sight = new MeshBasicMaterial({ color: C.glow, fog: false, depthTest: false }), red = new MeshBasicMaterial({ color: '#FF5A52', fog: false, depthTest: false, side: DoubleSide });
  // a drawing on the view, not a thing in it: the leaves don't hide it
  const rod = new CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2), bar = (m: MeshBasicMaterial, r: number) => { const o = new Mesh(rod, m); o.renderOrder = 4; o.userData.r = r; group.add(o); return o; };
  const span = (o: Mesh, a: Vector3, b: Vector3) => { o.position.addVectors(a, b).multiplyScalar(0.5); o.lookAt(b); o.scale.set(o.userData.r as number, o.userData.r as number, Math.max(0.001, a.distanceTo(b))); };
  const { eye, foot, top } = LAB, z = 1.1, at = (v: Vector3) => v.clone().setZ(v.z + z), E = at(eye), F = at(foot), T = at(top); // in front of the trunk, so that the leaves do not hide it
  span(bar(ink, 0.035), E, F);
  for (let i = 0; i < 13; i++) span(bar(ink, 0.03), F.clone().lerp(T, i / 13), F.clone().lerp(T, (i + 0.56) / 13));
  for (const [a, b] of [[new Vector3(-0.5, 0, 0), new Vector3(-0.5, 0.5, 0)], [new Vector3(-0.5, 0.5, 0), new Vector3(0, 0.5, 0)]] as const) span(bar(ink, 0.025), F.clone().add(a), F.clone().add(b));
  const ray = bar(sight, 0.055), dot = new SphereGeometry(1, 14, 10), mark = (m: MeshBasicMaterial, p: Vector3, r: number) => { const o = new Mesh(dot, m); o.renderOrder = 5; o.position.copy(p); o.scale.setScalar(r); group.add(o); return o; };
  mark(sight, E, 0.13); const crown = mark(ink, T, 0.2);
  const arc = new Mesh(new TorusGeometry(1.5, 0.045, 6, 32, 1), red); arc.position.copy(E); arc.renderOrder = 4; group.add(arc);
  const tip = new Vector3(); let was = -1; group.visible = false;
  return {
    group,
    /** where the numbers stand: 0 the angle, 1 the height, 2 the distance */
    label: (i: number, angle: number, o: Vector3) => (i === 0 ? o.set(E.x + 2.25 * Math.cos((angle * RAD) / 2), E.y + 2.25 * Math.sin((angle * RAD) / 2), E.z) : i === 1 ? o.set(T.x + 0.35, lerp(F.y, T.y, 0.46), T.z) : o.set((E.x + F.x) / 2, E.y - 0.5, E.z)),
    set(angle: number, solved: boolean) {
      tip.set(E.x + 12 * Math.cos(angle * RAD), E.y + 12 * Math.sin(angle * RAD), E.z); span(ray, E, tip); // 12 m: exactly the way from the eye to the highest leaf
      if (angle !== was) { arc.geometry.dispose(); arc.geometry = new TorusGeometry(1.5, 0.045, 6, 32, Math.max(0.01, angle * RAD)); was = angle; } crown.material = solved ? sight : ink; crown.scale.setScalar(solved ? 0.32 : 0.2);
    },
  };
}

/** Night: a whole sky of small stars, and five bright ones, one for each subject of the SEE, joined as the slide says. */
const FIVE: [number, number][] = [[-0.06, -0.15], [0.13, 0.04], [0.32, 0.22], [0.52, 0.05], [0.7, -0.13]];
export function buildStars() {
  const group = new Group(), n = 1300, pos = new Float32Array((n + 5) * 3), kind = new Float32Array((n + 5) * 2), U = { k: { value: 0 }, t: { value: 0 }, px: { value: 1 } }; reseed(23);
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, y = 0.04 + rnd() * 0.96, r = Math.sqrt(1 - y * y); pos.set([Math.cos(a) * r * 640, y * 640, Math.sin(a) * r * 640], i * 3); const s = rnd(); kind.set([2 + s * s * s * 4, rnd() * 6.283], i * 2); }
  const five = FIVE.map(() => new Vector3());
  const g = new BufferGeometry(), at = new BufferAttribute(pos, 3); g.setAttribute('position', at); g.setAttribute('kind', new BufferAttribute(kind, 2));
  const stars = new Points(g, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
    vertexShader: 'attribute vec2 kind; uniform float t, px; varying float a; void main(){ a = .62 + .38 * sin(t * (.6 + fract(kind.y) * 1.4) + kind.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = kind.x * px; }',
    fragmentShader: 'uniform float k; varying float a; void main(){ float d = length(gl_PointCoord - .5), c = smoothstep(.5, .0, d); gl_FragColor = vec4(mix(vec3(.78, .85, 1.), vec3(1., .95, .85), a) * c * c * 1.5 * a * k, 1.); gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;\n#include <colorspace_fragment>\n}' }));
  const seam = new BufferGeometry(), many = 4 * 24, strip = new BufferAttribute(new Float32Array(many * 4 * 3), 3), idx: number[] = []; for (let i = 0; i < many; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); seam.setAttribute('position', strip); seam.setIndex(idx);
  const line = new Mesh(seam, new MeshBasicMaterial({ color: C.glow, fog: false, transparent: true, depthWrite: false, side: DoubleSide })); line.frustumCulled = stars.frustumCulled = false; group.add(stars, line); group.visible = false;
  const side = new Vector3(), up = new Vector3(), on = new Vector3(), next = new Vector3(), dir = new Vector3(); let drawn = 0;
  return {
    group, five,
    /** Puts the five in front of the camera of stop 5: on a narrow screen closer together and higher. */
    hang(eye: Vector3, look: Vector3, tall: boolean) {
      dir.subVectors(look, eye).normalize(); side.crossVectors(dir, up.set(0, 1, 0)).normalize(); up.crossVectors(side, dir);
      FIVE.forEach(([x, y], i) => { const p = five[i]!.copy(dir).addScaledVector(side, tall ? (x - 0.28) * 0.56 : x).addScaledVector(up, tall ? y * 0.6 + 0.1 : y + 0.02).normalize().multiplyScalar(600); at.setXYZ(n + i, p.x, p.y, p.z); g.getAttribute('kind').setXY(n + i, 22, i * 1.7); });
      let j = 0; for (let s = 0; s < 4; s++) for (let i = 0; i < 24; i++) { on.lerpVectors(five[s]!, five[s + 1]!, i / 24); next.lerpVectors(five[s]!, five[s + 1]!, (i + 1) / 24); dir.subVectors(next, on).cross(on).normalize().multiplyScalar(0.85); for (const [q, k] of [[on, 1], [on, -1], [next, 1], [next, -1]] as const) strip.setXYZ(j++, q.x + dir.x * k, q.y + dir.y * k, q.z + dir.z * k); }
      at.needsUpdate = strip.needsUpdate = g.getAttribute('kind').needsUpdate = true;
    },
    /** p: where the deck is. The line is drawn once the camera has come. */
    tick(p: number, night: number, clock: number, dt: number, px: number, still: boolean) {
      group.visible = night > 0.01; if (!group.visible) { drawn = 0; return; }
      U.k.value = night; U.t.value = still ? 0 : clock; U.px.value = px; const here = Math.abs(p - 4) < 0.3; drawn = still && here ? 1 : clamp(drawn + (here ? dt / 2.6 : -dt * 2)); seam.setDrawRange(0, Math.round(many * drawn) * 6); line.visible = drawn > 0;
    },
  };
}

/** Banks of cloud that lie below the highest peak and let it through. */
export function buildMist(x: number, y: number, z: number) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; reseed(5);
  for (let i = 0; i < 26; i++) { const r = 14 + rnd() * 22, a = rnd() * 6.28, d = rnd() * 30, X = 64 + Math.cos(a) * d * 1.05, Y = 66 + Math.sin(a) * d * 0.5, f = g.createRadialGradient(X, Y, 0, X, Y, r); f.addColorStop(0, 'rgba(255,255,255,.16)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
  const n = 46, pos = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = 14 + rnd() * 46; pos.set([x + Math.cos(a) * r, y - 21 - rnd() * 13 + r * 0.05, z + Math.sin(a) * r], i * 3); s.set([20 + rnd() * 22, rnd() * 6.28], i * 2); }
  const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(pos, 3)); b.setAttribute('s', new BufferAttribute(s, 2)); const U = { k: { value: 0 }, t: { value: 0 }, h: { value: 700 }, map: { value: new CanvasTexture(c) } };
  const mist = new Points(b, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, vertexShader: 'attribute vec2 s; uniform float t, h; void main(){ vec3 p = position; p.x += sin(t * .05 + s.y) * 4.; p.y += sin(t * .09 + s.y * 2.) * .8; vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = min(900., s.x * h / -q.z); }',
    fragmentShader: 'uniform sampler2D map; uniform float k; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(mix(vec3(.93, .82, .84), vec3(1., .96, .93), gl_PointCoord.y < .5 ? 1. - gl_PointCoord.y : .5), a * .62 * k); \n#include <colorspace_fragment>\n}' }));
  mist.frustumCulled = false; mist.renderOrder = 3; mist.visible = false;
  return { mesh: mist, tick(p: number, clock: number, h: number, still: boolean) { const k = smooth(4.3, 4.85, p); mist.visible = k > 0; U.k.value = k; U.t.value = still ? 0 : clock; U.h.value = h; } };
}
