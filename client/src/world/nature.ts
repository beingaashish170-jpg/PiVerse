import { DynamicDrawUsage, DoubleSide, Euler, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Sphere, Vector3, type BufferGeometry, type Camera, type WebGLProgramParametersWithUniforms as Shader } from 'three';
import { lamp, lerp, M, noise, reseed, rnd, SHINE, smooth, wind } from './kit';
import { AT, ground, toWater, type Kind, type Plant } from './land';
import { floorAt, GRASS, kindAt, type Grid } from './live/grid';

/** The land and everything that grows and flies over it, as modelled in Blender (blender/environment). This file plants it, lights it and lets the wind at it. */

const WORLD_V = '#include <common>\nvarying vec3 placed;', PLACED = '#include <begin_vertex>\nplaced = (modelMatrix * vec4(position, 1.)).xyz;';
const NOISE = `float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }`;
/** Ground, asphalt, paving and kerb: what each is stands in the colour's alpha (land.py). Its grain is a height, and the height turns the light: relief without a picture or a triangle more. It fades before it could shimmer. */
const EARTH = `#include <color_fragment>
float kind = vColor.a, high = 0., gloss = 0.; vec2 at = placed.xz; float px = length(fwidth(at)), close = 1. - smoothstep(.03, .2, px);
diffuseColor.rgb *= .94 + .12 * vn(at * .31);
if (kind > .47) { float grass = smoothstep(.56, .9, kind), blades = vn(at * vec2(13., 9.)) * .55 + vn(at.yx * 31.) * .45, pebble = smoothstep(.38, .8, vn(at * 7.5)) * .75 + vn(at * 26.) * .35;
  high = mix(pebble * .016, blades * .024, grass) * close; diffuseColor.rgb *= mix(1., mix(.8 + .38 * pebble, .8 + .4 * blades, grass), close); }
else if (kind > .35) { float grit = vn(at * 42.), worn = vn(at * .9 + 7.); high = grit * .006 * close; gloss = .34 * smoothstep(.35, .8, worn); diffuseColor.rgb *= 1. + (grit - .5) * .2 * close + (worn - .5) * .12; }
else if (kind > .25) { vec2 q = mat2(.88, .47, -.47, .88) * at; float row = floor(q.y / .46); q.x += row * .31; vec2 cell = vec2(floor(q.x / .64), row), f = vec2(fract(q.x / .64) * .64, fract(q.y / .46) * .46); f = min(f, vec2(.64, .46) - f);
  float stone = smoothstep(.0, .035, min(f.x, f.y)), tone = h2(cell); high = (stone * .018 + vn(at * 17.) * .006) * close; gloss = .16 * tone; diffuseColor.rgb *= mix(1., (.9 + .2 * tone) * (.66 + .34 * stone), close); }
else if (kind > .15) { float chip = vn(at * 15.) * .6 + vn(at * 37.) * .4; high = chip * .012 * close; diffuseColor.rgb *= 1. + (chip - .5) * .26 * close; }
else gloss = .12;`;
const RELIEF = `#include <normal_fragment_maps>
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2)); }`;
/** Worn asphalt and trodden stone take a little shine from the sun; grass and earth none. */
const GLOSS = `${SHINE}
#if NUM_DIR_LIGHTS > 0
if (gloss > 0.) reflectedLight.directDiffuse += directionalLights[0].color * gloss * pow(max(dot(normal, normalize(directionalLights[0].direction + normalize(vViewPosition))), 0.), 26.) * min(1., dot(reflectedLight.directDiffuse, vec3(1.)));
#endif`;
export const earth = new MeshLambertMaterial({ vertexColors: true });
earth.onBeforeCompile = (s) => {
  s.uniforms.lamp = lamp; s.vertexShader = s.vertexShader.replace('#include <common>', WORLD_V).replace('#include <begin_vertex>', PLACED);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 placed; uniform vec4 lamp;\n${NOISE}`).replace('#include <color_fragment>', EARTH).replace('#include <normal_fragment_maps>', RELIEF).replace('#include <lights_fragment_end>', GLOSS);
};

/** Rock and hillside. Alpha says how much of it is bare rock: its beds and cracks are drawn finer than any triangle, and above the snow line snow lies wherever it is not too steep to hold. */
const crags = new MeshLambertMaterial({ vertexColors: true });
crags.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', WORLD_V).replace('#include <begin_vertex>', PLACED);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 placed;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
    vec3 up_ = inverseTransformDirection(normalize(vNormal), viewMatrix), side_ = abs(up_); vec2 wall = side_.x > side_.z ? placed.zy : placed.xy; float far_ = smoothstep(130., 190., length(placed.xz + vec2(0., 20.))), k = mix(.55, .115, far_), px = length(fwidth(placed)) * k;
    vec2 bed = wall * vec2(k, k * 1.9) + placed.xz * k * .35; bed.y += wall.x * k * .5; float fine = 1. - smoothstep(.12, .5, px), rough_ = vn(bed) * .5 + vn(bed * 2.3 + 11.) * .3 + vn(bed * 5.7 + 3.) * .2 * fine, crack = mix(.8, smoothstep(.0, .2, abs(vn(bed * vec2(1.5, .45) + 31.) - .5) + .3 * vn(bed * 3.1)), fine), high = (rough_ * .9 + crack * .22) / k * .34 * vColor.a;
    diffuseColor.rgb *= mix(.9 + .2 * vn(placed.xz * .09), (.62 + .6 * rough_) * (.74 + .26 * crack), vColor.a);
    float snow = vColor.a * far_ * smoothstep(50., 82., placed.y + 34. * (rough_ - .5)) * smoothstep(.24, .5, up_.y + .5 * (rough_ - .5) + .0022 * (placed.y - 60.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, 1.), snow); high = mix(high, high * .3, snow);`).replace('#include <normal_fragment_maps>', RELIEF)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth * mix(1., .78, far_))); // thin air: the high snow is seen from far
    #endif`);
};

/** The river. One looks into it: the bed is drawn where the bent ray meets it, light dances on it, and the flatter one looks the more sky lies on top. */
const brook = new MeshLambertMaterial({ vertexColors: true });
brook.onBeforeCompile = (s) => {
  s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', WORLD_V).replace('#include <begin_vertex>', PLACED);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 placed; uniform float wind;\n${NOISE}`).replace('#include <color_fragment>', `
    float deep = vColor.a, near_ = 1. - smoothstep(.05, .4, length(fwidth(placed.xz))); vec2 at = placed.xz, run = vec2(.95, -.3) * wind;
    vec2 wave = (vec2(vn(at * 1.7 + run * 1.1), vn(at.yx * 1.9 + run.yx * 1.3 + 9.)) + .5 * vec2(vn(at * 4.6 + run * 2.3), vn(at.yx * 5.1 + run * 1.9)) - .75) * near_;
    vec3 to_ = normalize(cameraPosition - placed), up = normalize(vec3(wave.x * .34, 1., wave.y * .34));
    vec2 bed = at - to_.xz / max(to_.y, .3) * .62 * deep + up.xz * .9 * deep;
    float cob = vn(bed * 3.1) * .6 + vn(bed * 8.7) * .4, light_ = pow(1. - abs(vn(bed * 1.9 + wind * .5) - vn(bed * 1.9 - wind * .43 + 5.)), 9.);
    vec3 floor_ = mix(vec3(.2, .22, .2), vec3(.58, .53, .44), cob) * mix(1., .8, deep) + vec3(.3, .32, .26) * light_ * (1. - deep * .5) * near_;
    vec3 body = mix(floor_, vec3(.07, .3, .4), .28 + .5 * deep);
    float foam = smoothstep(.66, .9, vn(at * 3.4 + run * 1.6) * .8 + .32 * (1. - smoothstep(.0, .36, deep)) + .12 * vn(at * 11. + run * 3.)) * (.12 + .6 * (1. - smoothstep(.1, .5, deep)));
    diffuseColor.rgb = mix(body, vec3(.93, .97, 1.), foam * near_);`).replace('#include <opaque_fragment>', `
    { float flat_ = .03 + .6 * pow(1. - max(dot(to_, up), 0.), 5.); vec3 sky_ = vec3(.5, .7, .93);
    #ifdef USE_FOG
      sky_ = mix(sky_, fogColor, .55);
    #endif
    outgoingLight = mix(outgoingLight, sky_ * min(1., dot(reflectedLight.indirectDiffuse, vec3(1.)) * 3.), flat_);
    #if NUM_DIR_LIGHTS > 0
      outgoingLight += directionalLights[0].color * .3 * pow(max(dot(up, normalize(inverseTransformDirection(directionalLights[0].direction, viewMatrix) + to_)), 0.), 190.);
    #endif
    }\n#include <opaque_fragment>`);
};

/** Leaves take the light of the whole crown, from both sides, and some of it comes through them. `bend`: how the wind takes them. */
const green = (bend: string, name: string) => {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  m.onBeforeCompile = (s: Shader) => {
    s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17; ${bend}\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
      reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * .09 * pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.), 2.) * vec3(1., 1.05, .55);
    #endif`);
  };
  m.customProgramCacheKey = () => name; return m;
};
const leafy = green('float up = max(position.y - .5, 0.); transformed.xz += up * up * .012 * vec2(sin(wind * 1.1 + ph) + .4 * sin(wind * 2.7 + ph * 3.), cos(wind * .9 + ph)); transformed.y += up * .006 * sin(wind * 4.3 + position.x * 9. + ph * 5.);', 'leafy');
const grassy = green('float up = position.y * position.y * 2.6; transformed.xz += up * .34 * vec2(sin(wind * 1.5 + ph * 2.) + .5 * sin(wind * 3.3 + ph * 9.), cos(wind * 1.2 + ph * 2.));', 'grassy');

/** A wing beats the more the further out it is (1 minus the colour's alpha), and folds a little on the way up. flap: how fast, how wide, when, and how much of the time it only glides. */
const feathered = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
feathered.onBeforeCompile = (s) => {
  s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind; attribute vec4 flap;').replace('#include <begin_vertex>', `#include <begin_vertex>
  float out_ = 1. - color.a, beat = wind * flap.x + flap.z, work = mix(1., smoothstep(-.2, .5, sin(wind * .37 + flap.z * 3.)), flap.w), turn = (sin(beat) * flap.y - .1) * work + .16 * (1. - work), tip_ = sin(beat - .9) * flap.y * .7 * work;
  float reach_ = abs(position.x); transformed.y += reach_ * (turn + tip_ * out_) * step(.001, out_); transformed.x *= 1. - .22 * abs(turn) * out_; transformed.y -= .03 * sin(beat) * work * step(out_, .001);`);
};

type Layer = { spots: Float32Array; near: InstancedMesh | null; far: InstancedMesh; tint: Float32Array; /** how far off the fine model gives way, and how far off nothing is drawn */ turn: number; reach: number };
const WIDE = 8; // numbers per plant: x, y, z, size, cos, sin, radius, height of its middle

export function buildNature(parts: Map<string, BufferGeometry>, plants: Plant[], rich: boolean) {
  const group = new Group(), part = (n: string) => { const g = parts.get(n); if (!g) throw new Error(`no ${n} in the models of the land`); return g; };
  const lay = (n: string, m: MeshLambertMaterial, shade = true) => { const o = new Mesh(part(n), m); o.receiveShadow = shade; group.add(o); return o; };
  lay('ground', earth); lay('roads', earth); lay('river', brook); lay('stones', earth); lay('tor', crags).castShadow = true; lay('ranges', crags, false);

  /* ---------- what grows ---------- */
  const layers: Layer[] = [];
  const layer = (spots: number[][], tint: number[], fine: string | null, plain: string, look: MeshLambertMaterial, turn: number, reach: number, shade: boolean, room = spots.length) => {
    const make = (n: string, count: number) => { const m = new InstancedMesh(part(n), look, count); m.instanceMatrix.setUsage(DynamicDrawUsage); m.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.castShadow = shade; m.receiveShadow = true; group.add(m); return m; };
    const l: Layer = { spots: Float32Array.from(spots.flat()), tint: Float32Array.from(tint), near: fine ? make(fine, Math.min(room, 90)) : null, far: make(plain, room), turn, reach }; layers.push(l); return l;
  };
  const TALL: Partial<Record<Kind, [number, number]>> = { rhodo: [1.3, 1.3], cherry: [1.1, 1.4], bush: [0.8, 0.3], azalea: [0.7, 0.3], fern: [0.7, 0.2], rock: [1.1, 0.3], slab: [1.4, 0.2], crag: [1, 0.5] };
  const ROCKY = new Set<Kind>(['rock', 'slab', 'crag']), LOW = new Set<Kind>(['bush', 'azalea', 'fern']);
  if (!rich) plants = plants.map((p) => (ROCKY.has(p.kind) ? { ...p, kind: 'rock' } : p)); // from a phone's distance a stone is a stone: one draw for all
  for (const kind of new Set(plants.map((p) => p.kind))) {
    if (!rich && kind === 'fern') continue;
    const l = plants.filter((p) => p.kind === kind), [r, mid] = TALL[kind] ?? [2.4, 2.1], spots = l.map((p) => [p.x, p.y, p.z, p.s, Math.cos(p.r), Math.sin(p.r), r * p.s, mid * p.s]), tint = l.map((p) => p.lit);
    if (ROCKY.has(kind)) layer(spots, tint, null, rich ? kind : 'stone_far', earth, 0, 150, true);
    else if (kind === 'fern') layer(spots, tint, null, 'fern', grassy, 0, 45, false);
    else layer(spots, tint, rich ? kind : null, `${kind}_far`, leafy, LOW.has(kind) ? 22 : 30, LOW.has(kind) ? 80 : 400, !LOW.has(kind) || rich);
  }
  /** Grass where the walk map says there is grass: not on a path, not through a floor. */
  function sow(g: Grid) {
    reseed(99); const kinds: Record<string, number[][]> = { grass: [], meadow: [], wildflower: [], marigold: [] }, tints: Record<string, number[]> = { grass: [], meadow: [], wildflower: [], marigold: [] };
    for (let i = 0; i < (rich ? 26000 : 7000); i++) {
      const x = (rnd() - 0.5) * 165, z = (rnd() - 0.5) * 165 - 8, thick = noise(x * 0.16, z * 0.16, 5), r = rnd() * 6.28, size = rnd(), pick = rnd();
      if (thick < -0.12 - size * 0.3 || kindAt(g, x, z) !== GRASS || toWater(x, z) < 5) continue;
      const dry = noise(x * 0.05, z * 0.05, 31) > 0.25, k = pick < 0.004 ? 'marigold' : pick < 0.13 && thick > 0.1 ? 'wildflower' : dry ? 'meadow' : 'grass', s = (0.75 + size * 0.75) * (1 + 0.35 * thick);
      kinds[k]!.push([x, floorAt(g, x, z) - 0.02, z, s, Math.cos(r), Math.sin(r), 0.4, 0.2]); tints[k]!.push(0.85 + size * 0.3);
    }
    for (const k of Object.keys(kinds)) if (kinds[k]!.length && (rich || k === 'grass' || k === 'wildflower')) layer(kinds[k]!, tints[k]!, null, k === 'marigold' && !rich ? 'marigold_far' : k, grassy, 0, k === 'marigold' ? 48 : rich ? 36 : 20, false);
    seen.set(9e9, 0, 0);
  }

  /* ---------- what flies ---------- */
  const sky = new Group(); group.add(sky); reseed(31);
  (['cloud_a', 'cloud_b'] as const).forEach((n, k) => { const m = new InstancedMesh(part(n), M.soft, 5), o = new Matrix4(), q = new Quaternion(); for (let i = 0; i < 5; i++) { const a = lerp(-1.25, 1.25, (i * 2 + k) / 9), d = 215 + rnd() * 70, s = 2 + rnd() * 1.7; m.setMatrixAt(i, o.compose(new Vector3(Math.sin(a) * d, 54 + rnd() * 30, -Math.cos(a) * d), q.setFromAxisAngle(new Vector3(0, 1, 0), -a + (rnd() - 0.5) * 0.5), new Vector3(s, s * 0.85, s))); } m.frustumCulled = false; sky.add(m); });
  type Flock = { mesh: InstancedMesh; place: (i: number, t: number, p: Vector3) => void };
  const flock = (name: string, n: number, size: number, flap: (i: number) => [number, number, number, number], place: Flock['place']): Flock => {
    const g = part(name).clone(); g.setAttribute('flap', new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => flap(i)).flat()), 4)); const mesh = new InstancedMesh(g, feathered, n); mesh.frustumCulled = false; mesh.userData.size = size; group.add(mesh); return { mesh, place };
  };
  const [bx, bz] = AT.boudha, by = ground(bx, bz) + 17, [mx, mz] = AT.mountain;
  const flocks = [
    // pigeons, which live on the stupa and wheel round it together
    flock('pigeon', rich ? 22 : 12, 1.5, (i) => [15 + (i % 5) * 0.9, 0.62, i * 1.7, 0.35], (i, t, p) => { const a = t * 0.3 + i * 0.16 + (i % 3) * 0.09, r = 14 + (i % 5) * 1.5 + Math.sin(t * 0.3 + i) * 1.4; p.set(bx - 6 + Math.cos(a) * r, by + (i % 4) * 0.9 + Math.sin(t * 0.5 + i * 2) * 0.8 + Math.sin(a) * 2.5, bz + Math.sin(a) * r); }),
    // griffon vultures, soaring on the warm air before the mountain and over the south hills
    flock('griffon', rich ? 5 : 3, 1.25, (i) => [3.1, 0.34, i * 2.1, 1], (i, t, p) => { const a = t * (0.1 + 0.012 * i) * (i % 2 ? -1 : 1) + i * 1.9, r = 15 + i * 4; p.set((i % 2 ? 92 : mx - 16) + Math.cos(a) * r, 33 + i * 4.5 + Math.sin(t * 0.13 + i) * 3, (i % 2 ? -34 : mz + 52) + Math.sin(a) * r * 0.8); }),
    // egrets that follow the river down to the fields, one behind the other
    flock('egret', rich ? 7 : 4, 1.35, (i) => [5.2, 0.5, -i * 0.8, 0.25], (i, t, p) => { const u = ((t * 3.4 + 40) % 250) - 125 - Math.ceil(i / 2) * 1.9; p.set(-u * 0.97, 10.5 + 2.5 * Math.sin(u * 0.04) + (i % 3) * 0.3, 35 + 9 * Math.sin(u * 0.031) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5); }),
  ];
  const m4 = new Matrix4(), q4 = new Quaternion(), e4 = new Euler(), p0 = new Vector3(), p1 = new Vector3(), s4 = new Vector3();
  function fly(t: number) {
    for (const f of flocks) { for (let i = 0; i < f.mesh.count; i++) {
      f.place(i, t, p0); f.place(i, t + 0.3, p1); const ahead = Math.atan2(p1.x - p0.x, p1.z - p0.z), rise = Math.atan2(p1.y - p0.y, Math.hypot(p1.x - p0.x, p1.z - p0.z)), x = p1.x, z = p1.z; f.place(i, t + 0.6, p1);
      let bank = Math.atan2(p1.x - x, p1.z - z) - ahead; bank = Math.atan2(Math.sin(bank), Math.cos(bank)); // it leans into its turn
      f.mesh.setMatrixAt(i, m4.compose(p0, q4.setFromEuler(e4.set(-rise * 0.7, ahead, -Math.max(-0.7, Math.min(0.7, bank * 3.2)), 'YXZ')), s4.setScalar(f.mesh.userData.size as number)));
    } f.mesh.instanceMatrix.needsUpdate = true; }
    sky.position.x = Math.sin(t * 0.012) * 26; sky.updateMatrix(); sky.updateMatrixWorld(true);
  }

  /* ---------- what is drawn of it ---------- */
  const seen = new Vector3(9e9, 0, 0), look = new Vector3(), dir = new Vector3(), view = new Frustum(), all = new Matrix4(), ball = new Sphere(); let wide = 0, parts_ = 0;
  const plant = (m: InstancedMesh, n: number, l: Layer, i: number, s: number) => { const a = m.instanceMatrix.array as Float32Array, o = n * 16, p = l.spots, c = p[i + 4]! * s, d = p[i + 5]! * s, t = m.instanceColor!.array as Float32Array, k = l.tint[i / WIDE]!; a[o] = c; a[o + 2] = -d; a[o + 5] = s; a[o + 8] = d; a[o + 10] = c; a[o + 12] = p[i]!; a[o + 13] = p[i + 1]!; a[o + 14] = p[i + 2]!; a[o + 15] = 1; t[n * 3] = k; t[n * 3 + 1] = k; t[n * 3 + 2] = k; };
  /** Of each plant the fine model near the eye, the plain one further off, and nothing behind the camera but what still throws its shadow into the picture (`lit`: the middle and reach of the shadows). Counted again only once the camera has moved. */
  function see(cam: Camera & { fov?: number }, lit: readonly [number, number, number, number], anew = false) {
    const e = cam.position; cam.getWorldDirection(dir);
    if (!anew && layers.length === parts_ && seen.distanceToSquared(e) < 0.3 && look.dot(dir) > 0.9997 && wide === cam.fov) return;
    seen.copy(e); look.copy(dir); wide = cam.fov ?? 0; parts_ = layers.length; view.setFromProjectionMatrix(all.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const l of layers) {
      const p = l.spots, far2 = l.reach * l.reach, near2 = l.turn * l.turn; let a = 0, b = 0;
      for (let i = 0; i < p.length; i += WIDE) {
        const dx = p[i]! - e.x, dy = p[i + 1]! - e.y, dz = p[i + 2]! - e.z, d = dx * dx + dy * dy + dz * dz; if (d > far2) continue;
        ball.center.set(p[i]!, p[i + 1]! + p[i + 7]!, p[i + 2]!); ball.radius = p[i + 6]! + 1.2;
        if (!view.intersectsSphere(ball) && !(l.far.castShadow && Math.hypot(p[i]! - lit[0], p[i + 2]! - lit[2]) < lit[3] + 6)) continue;
        if (l.near && d < near2 && a < l.near.instanceMatrix.count) plant(l.near, a++, l, i, p[i + 3]!);
        else plant(l.far, b++, l, i, p[i + 3]! * (l.reach < 60 ? 1 - smooth(0.72, 1, Math.sqrt(d) / l.reach) : 1)); // small things grow out of the ground as one comes near
      }
      for (const [m, n] of [[l.near, a], [l.far, b]] as const) if (m) { m.count = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceColor!.clearUpdateRanges(); m.instanceColor!.addUpdateRange(0, n * 3); m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true; }
    }
  }
  fly(0);
  return { group, sky, fly, see, sow };
}
export type Nature = ReturnType<typeof buildNature>;
