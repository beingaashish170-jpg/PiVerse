import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, IcosahedronGeometry,
  Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, Vector4, type Material,
} from 'three';

/** The one palette of the valley: the brand's sky, snow and peach, and Nepal's brick, wood, slate, moss and marigold. */
export const C = {
  sky: '#8DB9F0', snow: '#F4F3FC', peach: '#F5B69E', night: '#17205A', glow: '#FFB534', lali: '#D32F37', dusk: '#3D4BA0',
  brick: '#CC6F50', brickDk: '#AE563F', brickLt: '#DC8765', wood: '#6B4530', woodDk: '#45291C', woodLt: '#9A6A45',
  tile: '#B4614A', tileDk: '#94493A', slate: '#6D7690', slateDk: '#555D78', stone: '#A9A6B0', stoneDk: '#85828F', stoneLt: '#C9C5CC',
  ochre: '#D9A05B', lime: '#F1E8DA', cream: '#F7EBD3', grass: '#8DB36A', grassLt: '#AFC97C', grassDk: '#6C9558', rice: '#D8C969', soil: '#B08B62',
  pine: '#3E7158', pineDk: '#2F5A49', leaf: '#6FA05A', leafDk: '#557F48', road: '#8A8794', path: '#D8C3A0', gold: '#E9B23C', leafRed: '#C8453F',
  skin: '#C99064', hair: '#1F1A1E', white: '#FBFAF6', glass: '#33406F', lit: '#FFDC96',
} as const;

/** The shared materials: nearly everything in the valley is drawn with the first two, so the whole village is a few draw calls. */
export const M = {
  flat: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  soft: new MeshLambertMaterial({ vertexColors: true }),
  thin: new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
  lit: new MeshBasicMaterial({ vertexColors: true }),
};

/**
 * What a surface is made of travels in its colour's alpha, here and in the Blender models (blender/places/places.py), and the
 * shader lays the courses: bricks with their mortar, rows of jhingati tiles, the grain of timber, dressed stone. No picture is fetched.
 * They fade out with distance before they could shimmer.
 */
export const MADE = { brick: 0.9, tile: 0.8, wood: 0.7, stone: 0.6 } as const;
const made = new Map<string, number>(([[MADE.brick, C.brick, C.brickDk, C.brickLt], [MADE.tile, C.tile, C.tileDk], [MADE.wood, C.wood, C.woodDk, C.woodLt], [MADE.stone, C.stone, C.stoneDk, C.stoneLt]] as const).flatMap(([k, ...l]) => l.map((c) => [c, k] as const)));
const LAID = `#include <color_fragment>
#ifdef USE_COLOR_ALPHA
{ float kind = vColor.a; if (kind < .95) {
  vec3 fn = normalize(cross(dFdx(placed), dFdy(placed))); vec2 flat_ = length(fn.xz) > .02 ? normalize(vec2(-fn.z, fn.x)) : vec2(1., 0.);
  float u = dot(placed.xz, flat_), v = placed.y / max(.35, length(fn.xz)), px = max(fwidth(u), fwidth(v)); vec3 c = diffuseColor.rgb;
  if (kind > .85) { if (abs(fn.y) < .5) { float row = floor(v / .15), x = u / .42 + .5 * mod(row, 2.); vec2 f = vec2(fract(x), fract(v / .15)); float joint = max(step(f.x, .07), step(f.y, .16)), tone = fract(sin(dot(vec2(floor(x), row), vec2(12.99, 78.23))) * 43758.5) - .5;
    c = mix(c, mix(c * (1. + tone * .26), mix(c, vec3(.62, .5, .42), .5), joint), 1. - smoothstep(.03, .1, px)); } }
  else if (kind > .75) { float row = floor(v / .24), x = u / .26 + .5 * mod(row, 2.); vec2 f = vec2(fract(x), fract(v / .24)); float tone = fract(sin(dot(vec2(floor(x), row), vec2(12.99, 78.23))) * 43758.5) - .5;
    c = mix(c, c * (1. + tone * .2) * (.62 + .5 * smoothstep(0., .55, f.y)) * (.86 + .2 * sin(f.x * 3.14159)), 1. - smoothstep(.05, .16, px)); }
  else if (kind > .65) { float g = sin(u * 38. + sin(v * 7.) * 1.6) * .5 + sin(v * 38. + sin(u * 7.) * 1.6) * .5; c *= 1. + .09 * g * (1. - smoothstep(.02, .07, px)); }
  else { float row = floor(v / .34), x = u / .72 + .37 * mod(row, 3.); vec2 f = vec2(fract(x), fract(v / .34)); float joint = max(step(f.x, .03), step(f.y, .06)), tone = fract(sin(dot(vec2(floor(x), row), vec2(12.99, 78.23))) * 43758.5) - .5;
    c = mix(c, c * (1. + tone * .12) * (1. - joint * .22), 1. - smoothstep(.05, .2, px)); }
  diffuseColor.rgb = c;
} }
#endif`;
/** One light more, for a moment of the opening story: where it is, and how strong. Here and not a lamp of three's, which would cost every material a light all day. */
export const lamp = { value: new Vector4() };
const SHINE = `#include <lights_fragment_end>
  if (lamp.w > 0.) { vec3 to_ = lamp.xyz - placed; reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .8, .5) * lamp.w / (1. + dot(to_, to_) * .035) * (.35 + .65 * max(dot(normal, normalize((viewMatrix * vec4(to_, 0.)).xyz)), 0.)); }`;
const laid = (m: MeshLambertMaterial | MeshBasicMaterial) => { m.onBeforeCompile = (s) => {
  s.uniforms.lamp = lamp;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 placed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nplaced = (modelMatrix * vec4(position, 1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 placed; uniform vec4 lamp;').replace('#include <color_fragment>', LAID).replace('#include <lights_fragment_end>', SHINE);
}; m.customProgramCacheKey = () => 'laid'; };
laid(M.flat); laid(M.soft); laid(M.thin);
/** For a room whose light is already in its colours. */
export const laidLit = () => { const m = new MeshBasicMaterial({ vertexColors: true }); laid(m); m.customProgramCacheKey = () => 'laid lit'; return m; };
/** How high the gate has come out of the light, in the opening story: nothing above it is there yet. Far up: all of it. */
export const risen = { value: 999 };
/** The same material for a thing that forms from the ground up, its growing edge alight. */
export function rising<T extends Material>(base: T): T {
  const m = base.clone() as T;
  m.onBeforeCompile = (s, gl) => {
    base.onBeforeCompile(s, gl); s.uniforms.risen = risen;
    if (!s.vertexShader.includes('varying vec3 placed')) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 placed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nplaced = (modelMatrix * vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 placed;'); }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float risen;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat edge_ = placed.y + sin(placed.x * 2.9 + placed.z * 2.3) * .34 + sin(placed.x * 8. + placed.y * 6.) * .13 - risen; if (edge_ > 0.) discard;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb += vec3(1., .74, .36) * (pow(smoothstep(-1.5, 0., edge_), 2.) * 1.3 + .22 * smoothstep(-7., 0., edge_));');
  };
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()} risen`; return m;
}

/** The one clock of everything the wind and the water move. */
export const wind = { value: 0 };
/** Leaves: the higher up the tree, the further it bends. Each one sways in its own time. */
export const leafy = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
leafy.onBeforeCompile = (s) => {
  s.uniforms.wind = wind;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17, up = max(position.y - .5, 0.); transformed.xz += up * up * .012 * vec2(sin(wind * 1.1 + ph) + .4 * sin(wind * 2.7 + ph * 3.), cos(wind * .9 + ph));\n#endif');
};
/** Water: bands of light that run down it. */
export const stream = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
stream.onBeforeCompile = (s) => {
  s.uniforms.wind = wind;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 at;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat = position.xz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 at; uniform float wind;')
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat rip = sin(at.x * 1.7 + wind * 1.6 + sin(at.y * 1.3)) * sin(at.y * 2.1 - wind * .9 + at.x * .4); diffuseColor.rgb += .16 * smoothstep(.55, .95, rip);');
};

// three keeps nothing of these between uses: each Mold copies the numbers it needs
const box = new BoxGeometry(1, 1, 1), ball = new IcosahedronGeometry(1, 1), orb = new SphereGeometry(1, 18, 12);
const tubes = new Map<string, BufferGeometry>();
const tube = (r1: number, r2: number, seg: number, open = false) => {
  const k = `${r1}|${r2}|${seg}|${open}`;
  let g = tubes.get(k);
  if (!g) tubes.set(k, (g = new CylinderGeometry(r1, r2, 1, seg, 1, open)));
  return g;
};

const col = new Color(), m1 = new Matrix4(), v = new Vector3(), n = new Vector3(), q = new Quaternion(), e = new Euler();
let seed = 7;
/** The same "random" numbers every time, so the village never changes between visits. */
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = (s: number) => { seed = s; };

/**
 * Builds one mesh out of many coloured parts. Everything standing still in one place goes into one Mold, so it costs the
 * graphics chip one draw however many bricks, beams and windows it has.
 */
export class Mold {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private kind: number[] = [];
  private frame = new Matrix4(); private stack: Matrix4[] = [];
  private vary: number;
  /** vary: how much a part's colour may differ from its neighbours. Hand-made things are never one flat tone. */
  constructor(vary = 0.05) { this.vary = vary; }

  /** Everything `f` adds stands at this spot, turned by ry. */
  at(x: number, y: number, z: number, ry: number, f: () => void, s = 1, rx = 0, rz = 0) {
    this.stack.push(this.frame.clone());
    this.frame.multiply(m1.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), n.set(s, s, s)));
    f();
    this.frame = this.stack.pop()!;
    return this;
  }
  add(g: BufferGeometry, color: string, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const t = new Matrix4().compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), n.set(sx, sy, sz)).premultiply(this.frame);
    const p = g.attributes.position!, o = g.attributes.normal!, idx = g.index;
    const flip = t.determinant() < 0, nm = new Matrix4().copy(t).invert().transpose();
    col.set(color).multiplyScalar(1 + (rnd() - 0.5) * 2 * this.vary);
    const count = idx ? idx.count : p.count, kind = made.get(color) ?? 1;
    for (let i = 0; i < count; i++) {
      const k = flip ? i - (i % 3) + (2 - (i % 3)) : i, j = idx ? idx.getX(k) : k;
      v.fromBufferAttribute(p, j).applyMatrix4(t); this.pos.push(v.x, v.y, v.z);
      n.fromBufferAttribute(o, j).transformDirection(nm); this.nor.push(n.x, n.y, n.z);
      this.col.push(col.r, col.g, col.b); this.kind.push(kind);
    }
    return this;
  }
  /** A box standing on y. */
  box(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { return this.add(box, c, x, y + h / 2, z, w, h, d, rx, ry, rz); }
  /** A round post or tapered tower standing on y. */
  post(r1: number, r2: number, h: number, c: string, x = 0, y = 0, z = 0, seg = 8, rx = 0, rz = 0, ry = 0) { return this.add(tube(1, r1 ? r2 / r1 : 1, seg), c, x, y + h / 2, z, r1 || 1, h, r1 || 1, rx, ry, rz); }
  cone(r: number, h: number, c: string, x = 0, y = 0, z = 0, seg = 8, ry = 0) { return this.add(tube(0, 1, seg), c, x, y + h / 2, z, r, h, r, 0, ry); }
  ball(r: number, c: string, x = 0, y = 0, z = 0, sy = 1, sz = 1) { return this.add(ball, c, x, y, z, r, r * sy, r * sz); }
  orb(r: number, c: string, x = 0, y = 0, z = 0, sy = 1, sz = 1) { return this.add(orb, c, x, y, z, r, r * sy, r * sz); }
  /** A straight bar between two points. */
  bar(a: [number, number, number], b: [number, number, number], r: number, c: string, seg = 5) {
    const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    const r3 = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
    return this.add(tube(1, 1, seg), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, len, r, r3.x, r3.y, r3.z);
  }
  /** A flat-sided roof: a pyramid cut off at the top, wider at the eaves. w and d are the eaves, top is how much of them is left above. */
  roof(w: number, d: number, h: number, top: number, c: string, x = 0, y = 0, z = 0) { return this.add(roofShape(top), c, x, y + h / 2, z, w, h, d); }
  /** A gabled roof, ridge along x. */
  gable(w: number, d: number, h: number, c: string, x = 0, y = 0, z = 0) { return this.add(gableShape, c, x, y, z, w, h, d); }

  /** Where things are being put just now. */
  get place() { return this.frame.clone(); }
  get empty() { return this.pos.length === 0; }
  /** Parts near the ground are a little darker, as they are in life: it seats everything on the land. */
  geometry(ground?: number) {
    const plain = this.kind.every((k) => k === 1), n = plain ? 3 : 4; // leaves and hills carry no surface, and pay for none
    const g = new BufferGeometry(), c = new Uint16Array(this.kind.length * n);
    for (let i = 0; i < this.col.length; i++) {
      const y = this.pos[i - (i % 3) + 1]!, k = ground === undefined ? 1 : 0.8 + 0.2 * Math.min(1, Math.max(0, (y - ground) / 1.4));
      c[Math.floor(i / 3) * n + (i % 3)] = Math.min(65535, Math.round(this.col[i]! * k * 65535)); // 16 bits: linear colour in 8 would band the dark blues
    }
    if (!plain) this.kind.forEach((k, i) => { c[i * 4 + 3] = Math.round(k * 65535); });
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(c, n, true));
    return g;
  }
  mesh(mat: Material = M.flat, ground?: number) {
    const mesh = new Mesh(this.geometry(ground), mat);
    mesh.castShadow = mesh.receiveShadow = mat !== M.lit;
    return mesh;
  }
}

const roofs = new Map<number, BufferGeometry>();
function roofShape(top: number) {
  let g = roofs.get(top);
  if (!g) {
    g = new CylinderGeometry(top * Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4);
    roofs.set(top, g);
  }
  return g;
}
/** Unit gable: 1 wide, 1 deep, 1 high, ridge along x, standing on y = 0. */
const gableShape = (() => {
  const g = new BufferGeometry(), a = [-0.5, 0, 0.5], b = [0.5, 0, 0.5], c = [0.5, 0, -0.5], d = [-0.5, 0, -0.5], r = [-0.5, 1, 0], s = [0.5, 1, 0];
  g.setAttribute('position', new BufferAttribute(new Float32Array([a, b, s, a, s, r, c, d, r, c, r, s, b, c, s, d, a, r, a, d, c, a, c, b].flat()), 3));
  g.computeVertexNormals();
  return g;
})();

/** Words painted on a board, in the app's own Nepali and display fonts. */
export function board(lines: { t: string; size: number; c?: string; ne?: boolean }[], o: { w: number; h: number; bg: string; fg: string; px?: number; edge?: string }) {
  const px = o.px ?? 64, cv = document.createElement('canvas');
  cv.width = Math.round(o.w * px); cv.height = Math.round(o.h * px);
  const g = cv.getContext('2d')!;
  g.fillStyle = o.bg; g.fillRect(0, 0, cv.width, cv.height);
  if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = px * 0.09; g.strokeRect(px * 0.09, px * 0.09, cv.width - px * 0.18, cv.height - px * 0.18); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const total = lines.reduce((a, l) => a + l.size * 1.12, 0);
  let y = (o.h - total) / 2;
  for (const l of lines) {
    g.fillStyle = l.c ?? o.fg;
    g.font = `700 ${l.size * px}px ${l.ne ? 'Mukta' : "'Space Grotesk Variable'"}, sans-serif`;
    g.fillText(l.t, cv.width / 2, (y + l.size * (l.ne ? 0.64 : 0.58)) * px, cv.width * 0.9);
    y += l.size * 1.12;
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  const m = new Mesh(new PlaneGeometry(o.w, o.h), new MeshLambertMaterial({ map: t }));
  m.receiveShadow = true;
  return m;
}

export const ring = (r: number, w: number, seg = 24, arc = Math.PI * 2) => new TorusGeometry(r, w, 6, seg, arc);
export const coneShape = (r: number, h: number, seg: number) => new ConeGeometry(r, h, seg);

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The app's own --ease-io and --ease-out, near enough, for things the world moves. */
export const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Smooth noise, -1 to 1, the same everywhere for the same place. */
export function noise(x: number, z: number, s = 0) {
  const h = (i: number, j: number) => { const k = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return (k - Math.floor(k)) * 2 - 1; };
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), w);
}

/** Frees what one object holds on the graphics chip. The shared materials in kit.ts stay. */
export function drop(o: object) {
  const x = o as { geometry?: { dispose(): void }; material?: { map?: { dispose(): void }; dispose(): void } };
  x.geometry?.dispose(); if (x.material?.map) { x.material.map.dispose(); x.material.dispose(); }
}
