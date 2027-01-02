import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, PointsMaterial, Quaternion, ShaderMaterial, SRGBColorSpace, Vector3, type Texture } from 'three';
import { clamp, drop, easeIO, laidLit, lerp, rnd } from './kit.ts';
import type { Scene } from './stage';

/**
 * The three rooms of the Pathshala, behind the hall's doors (modelled and lit in blender/places/training.py): the lecture hall, the
 * library and the workshop. The page's own player is laid on the screen and the page's own text on the open book, so what moves in 3D is the real
 * lesson and not a picture of it. Numbers as in training.py; everything is in the school's own frame.
 */
export const ROOMS = [-7, 0, 7] as const;
export const SCREEN = { x: ROOMS[0], y: 2.8, z: -14.5, w: 6, h: 3.375 };
const LENS = new Vector3(ROOMS[0], 3.62, -6.62);
/** The open book on its stand: a page is w by h, and looks up at TILT. */
export const PAGE = { x: ROOMS[1], y: 1.42, z: -5.2, w: 0.8, h: 1 };
const TILT = (42 * Math.PI) / 180;
const SLOTS = [[-2.35, 2.66], [-1.55, 2.66], [1.55, 2.66], [2.35, 2.66], [-2.35, 1.82], [-1.55, 1.82], [1.55, 1.82], [2.35, 1.82]] as const;

/** A point on the book: across from its spine, up the page, and off the paper. */
export const onLeaf = (x: number, up: number, out: number, o: Vector3) => o.set(PAGE.x + x, PAGE.y + up * Math.cos(TILT) + out * Math.sin(TILT), PAGE.z - up * Math.sin(TILT) + out * Math.cos(TILT));

/** Where on the glass the screen or the book comes to lie when one is close to it, in pixels: under the bar at the top, over the controls at the foot. */
export type Spot = { x: number; y: number; w: number; h: number };
export function spotFor(kind: 'screen' | 'page', W: number, H: number): Spot {
  const narrow = W / H < 0.85;
  if (kind === 'screen') { if (narrow) return { x: 0, y: 64, w: W, h: (W * 9) / 16 }; const low = H < 541, top = low ? 8 : 76, foot = low ? 58 : 76, w = Math.min(W - 24, ((H - top - foot) * 16) / 9), h = (w * 9) / 16; return { x: (W - w) / 2, y: top + (H - top - foot - h) / 2, w, h }; }
  const top = 126, foot = 88, ratio = (narrow ? PAGE.w : PAGE.w * 2) / PAGE.h, w = Math.min(W - (narrow ? 16 : 48), (H - top - foot) * ratio), h = w / ratio;
  return { x: (W - w) / 2, y: top + (H - top - foot - h) / 2, w, h };
}
/** The camera that puts it there: on a narrow screen it looks wider rather than back out through the wall. */
export function closeUp(kind: 'screen' | 'page', W: number, H: number, deep: number) {
  const s = spotFor(kind, W, H), tall = (kind === 'screen' ? SCREEN.h : PAGE.h) * (H / s.h), d = Math.min(tall / 2 / Math.tan((19 * Math.PI) / 180), 11.5), fov = (Math.atan(tall / 2 / d) * 360) / Math.PI, narrow = W / H < 0.85;
  const at = kind === 'screen' ? new Vector3(SCREEN.x, SCREEN.y, SCREEN.z) : onLeaf(narrow ? PAGE.w / 2 : 0, 0, 0, new Vector3()), eye = kind === 'screen' ? at.clone().setZ(at.z + d) : onLeaf(narrow ? PAGE.w / 2 : 0, 0, d, new Vector3());
  at.y += deep; eye.y += deep; return { at, eye, fov, shift: [(s.x + s.w / 2 - W / 2) / W, (s.y + s.h / 2 - H / 2) / H] as [number, number] };
}

/** Which way, and how many leaves, from one place in a subject to another: [chapter's order, spread]. */
export function leaves(from: readonly [number, number], to: readonly [number, number]) {
  const d = Math.sign(to[0] - from[0]) || Math.sign(to[1] - from[1]); return d * (to[0] !== from[0] ? 5 : Math.min(3, Math.abs(to[1] - from[1]) || 1));
}

const picture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
const PAPER = '#FFF8E8', { w: PW, h: PH } = PAGE, THICK = 0.1, BOARD = 0.022;
const N = 16, TURN = 0.62, GAP = 0.085;

/** One subject's book: cloth in its own colour, its picture on the front, pages that turn. Shut it lies on its back; `open` 1 is lying open. */
function makeBook(b: NonNullable<Scene['book']>, print: Texture) {
  const g = new Group(), left = new Group(), cloth = new MeshLambertMaterial({ color: b.cloth }), block = new MeshLambertMaterial({ color: '#EBDDBF' }), paper = new MeshBasicMaterial({ color: PAPER }), line = new MeshBasicMaterial({ color: '#EADCBD' });
  const box = (w: number, h: number, d: number, m: MeshLambertMaterial, x: number, z: number, to: Group) => { const o = new Mesh(new BoxGeometry(w, h, d), m); o.position.set(x, 0, z); to.add(o); return o; };
  g.rotation.order = 'YXZ'; g.add(left);
  for (const s of [-1, 1]) { const to = s < 0 ? left : g; box(PW + 0.03, PH + 0.06, BOARD, cloth, s * (PW / 2 + 0.015), -THICK - BOARD / 2, to); box(PW, PH, THICK - 0.002, block, (s * PW) / 2, -THICK / 2 - 0.001, to); const top = new Mesh(new PlaneGeometry(PW, PH), paper); top.position.set((s * PW) / 2, 0, 0); to.add(top); const fold = new Mesh(new PlaneGeometry(0.012, PH), line); fold.position.set(s * 0.006, 0, 0.0006); to.add(fold); }
  const spine = new Group(), back = box(0.07, PH + 0.06, BOARD, cloth, 0, 0, spine); g.add(spine);
  // the front: the name over the picture, both from the page's own list of covers
  const face = picture(512, 640, (c) => {
    c.fillStyle = b.cloth; c.fillRect(0, 0, 512, 640); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, 0, 40, 640); c.strokeStyle = '#E9B23C'; c.lineWidth = 7; c.strokeRect(62, 24, 426, 592); c.lineWidth = 2; c.strokeRect(74, 36, 402, 568);
    c.fillStyle = '#fff'; c.textAlign = 'center'; let px = 64; do { c.font = `700 ${px}px 'Space Grotesk Variable'`; px -= 3; } while (c.measureText(b.name).width > 370 && px > 20); c.fillText(b.name, 275, 470); c.font = '700 44px Mukta'; c.fillStyle = '#FFD98A'; c.fillText(b.ne, 275, 540);
  });
  const front = new Mesh(new PlaneGeometry(PW + 0.03, PH + 0.06), new MeshLambertMaterial({ map: face })); front.position.set(-(PW / 2 + 0.015), 0, -THICK - BOARD - 0.001); front.rotation.y = Math.PI; left.add(front);
  let gone = false;
  const art = document.querySelector('#book-art svg')?.cloneNode(true) as SVGElement | undefined; // drawn by the page: components/training/covers.tsx
  if (art) { art.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); art.setAttribute('width', '680'); art.setAttribute('height', '522'); art.setAttribute('style', 'color:#fff'); const i = new Image(); i.onload = () => { if (gone) return; const c = face.image as HTMLCanvasElement; c.getContext('2d')!.drawImage(i, 105, 90, 340, 261); face.needsUpdate = true; }; i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(art))}`; }
  // the leaves in the air, bent as paper bends: the edge one holds goes first, the rest comes after
  const sheets = Array.from({ length: 5 }, () => { const o = new Mesh(new PlaneGeometry(PW, PH, N, 1), new MeshLambertMaterial({ map: print, side: DoubleSide, color: '#EBE2CF' })); o.visible = false; o.frustumCulled = false; g.add(o); return o; });
  const bend = (o: Mesh, t: number, i: number) => {
    const p = o.geometry.getAttribute('position') as BufferAttribute;
    for (let row = 0; row < 2; row++) { const phi = clamp(t + (row ? 0.05 : -0.03) * Math.sin(Math.PI * t)) * Math.PI; let x = 0, z = 0; for (let k = 0; k <= N; k++) { p.setXYZ(row * (N + 1) + k, x, row ? -PH / 2 : PH / 2, Math.max(z, 0) + 0.003 + i * 0.0016); const a = phi + Math.sin(phi) * (0.55 - 1.5 * (k / N)); x += (Math.cos(a) * PW) / N; z += (Math.sin(a) * PW) / N; } }
    p.needsUpdate = true; o.geometry.computeVertexNormals();
  };
  return {
    g, id: b.id,
    pose(open: number) { const shut = (1 - open) * Math.PI; left.rotation.y = shut; spine.rotation.y = shut / 2; back.position.z = lerp(-BOARD / 2, -THICK - BOARD * 0.6, open); back.scale.x = lerp((2 * THICK + 2 * BOARD) / 0.07, 1, open); },
    turn(i: number, t: number | null, dir: number) { const o = sheets[i]!; o.visible = t !== null; if (t !== null) bend(o, dir > 0 ? easeIO(t) : 1 - easeIO(t), i); },
    close() { gone = true; g.removeFromParent(); g.traverse(drop); },
  };
}

const AT_STAND = new Vector3(PAGE.x, PAGE.y, PAGE.z), FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -TILT), SHELVED = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);

/** The books: one out at a time. Another subject sends it home and fetches its own; another chapter only turns its pages. */
export function buildBooks(parent: Group) {
  const print = picture(256, 320, (c) => { c.fillStyle = PAPER; c.fillRect(0, 0, 256, 320); c.fillStyle = 'rgba(60,44,26,.3)'; for (let i = 0; i < 17; i++) c.fillRect(26, 34 + i * 15, i % 6 === 5 ? 96 : 190 + ((i * 37) % 16), 4); });
  let near = false, book: ReturnType<typeof makeBook> | null = null, out = 0, open = 0, page: [number, number] = [0, 0], turns: { t: number; dir: number }[] = [];
  const home = new Vector3(), way = new Vector3();
  const slotOf = (id: string) => SLOTS[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % SLOTS.length]!;
  /** Moves what is moving. `busy`: something is. `ready`: the book lies open and still, so its text may be read. */
  function tick(dt: number, s: Scene, still: boolean, eye: Vector3) {
    const want = s.shot === 'concepts' && (book || eye.z < 0) ? s.book : undefined; let busy = false;
    const go = (v: number, to: number, secs: number) => { const n = still ? to : v < to ? Math.min(to, v + dt / secs) : Math.max(to, v - dt / secs); if (n !== v) busy = true; return n; };
    if (!book && want) { book = makeBook(want, print); parent.add(book.g); out = open = 0; turns = []; page = [...(s.page ?? [0, 0])]; busy = true; }
    if (!book) { near = false; return { busy, ready: false }; }
    const mine = want?.id === book.id, to = s.page;
    if (mine && to && (to[0] !== page[0] || to[1] !== page[1])) { const n = leaves(page, to); page = [...to]; if (!still) for (let i = 0; i < Math.abs(n) && turns.length < 5; i++) turns.push({ t: -i * (GAP / TURN), dir: Math.sign(n) }); }
    if (!mine) turns = [];
    if (mine) { out = go(out, 1, 0.95); if (out > 0.8) open = go(open, 1, 0.75); } else { open = go(open, 0, 0.42); if (open < 0.25) out = go(out, 0, 0.6); }
    turns.forEach((q) => { q.t += dt / TURN; }); if (turns.length) busy = true; if (turns.every((q) => q.t >= 1)) turns = [];
    const [sx, sy] = slotOf(book.id), k = easeIO(out), o = easeIO(open), g = book.g;
    home.set(PAGE.x + sx, sy, -9.1); way.copy(home).setZ(home.z + 0.9);
    // off the shelf toward the room, then over to the stand
    const a = Math.min(1, k / 0.25), b = clamp((k - 0.25) / 0.75); g.position.lerpVectors(home, way, a).lerp(AT_STAND, b); g.position.y += Math.sin(Math.PI * b) * 0.5; g.position.x -= (PW / 2) * (1 - o) * b;
    g.quaternion.slerpQuaternions(SHELVED, FLAT, b); g.scale.setScalar(lerp(0.55, 1, b));
    book.pose(o); for (let i = 0; i < 5; i++) { const q = turns[i]; book.turn(i, q && q.t > 0 && q.t < 1 ? q.t : null, q?.dir ?? 1); }
    near = mine && out > 0.55;
    const ready = mine && out === 1 && open === 1 && !turns.length;
    if (!mine && out === 0) { book.close(); book = null; busy = true; }
    return { busy, ready };
  }
  return { tick, /** the book asked for is over its stand, or close to it */ get near() { return near; } };
}

/** The projector room's own light: the beam with its dust, the lit screen, and how much of it the walls give back. */
export function buildCinema(parent: Group, walls: MeshBasicMaterial) {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector3(SCREEN.x + (x! * SCREEN.w) / 2, SCREEN.y + (y! * SCREEN.h) / 2, SCREEN.z + 0.05)), pos: number[] = [], far: number[] = [];
  // the beam: its four sides, and two sheets through the middle so that it has a body
  const sheet = (a: Vector3, b: Vector3) => { pos.push(...LENS.toArray(), ...a.toArray(), ...b.toArray()); far.push(0, 1, 1); }, mid = (a: Vector3, b: Vector3) => a.clone().lerp(b, 0.5);
  c.forEach((p, i) => { sheet(p, c[(i + 1) % 4]!); }); sheet(mid(c[0]!, c[3]!), mid(c[1]!, c[2]!)); sheet(mid(c[0]!, c[1]!), mid(c[2]!, c[3]!));
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('far', new BufferAttribute(new Float32Array(far), 1));
  const on = { value: 0 }, beam = new Mesh(geo, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { on }, vertexShader: 'attribute float far; varying float f; void main() { f = far; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float on; varying float f; void main() { gl_FragColor = vec4(vec3(.72, .8, 1.) * on * (.26 * pow(1. - f, 2.) + .055 * (1. - f)), 1.); gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;\n#include <colorspace_fragment>\n}' }));
  const dust = new BufferGeometry(), at = new Float32Array(150 * 3), p = new Vector3(); for (let i = 0; i < 150; i++) { const k = 0.06 + rnd() * 0.9; p.set(SCREEN.x + (rnd() - 0.5) * SCREEN.w, SCREEN.y + (rnd() - 0.5) * SCREEN.h, SCREEN.z).sub(LENS).multiplyScalar(k).add(LENS).toArray(at, i * 3); }
  dust.setAttribute('position', new BufferAttribute(at, 3)); const motes = new Points(dust, new PointsMaterial({ color: '#CBD8FF', size: 0.018, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }));
  const white = new MeshBasicMaterial({ color: '#07070D' }), sheet_ = new Mesh(new PlaneGeometry(SCREEN.w, SCREEN.h), white); sheet_.position.set(SCREEN.x, SCREEN.y, SCREEN.z + 0.02); beam.frustumCulled = motes.frustumCulled = false; parent.add(sheet_, beam, motes);
  const dark = new Color('#07070D'), bright = new Color('#AEBBE6'); let warm = 0;
  return {
    /** The lamp comes on once the student is through the door. */
    tick(dt: number, lit: boolean, eyeZ: number, clock: number, still: boolean) {
      const goal = lit ? 1 : 0, moving = Math.abs(goal - warm) > 0.002; warm = still ? goal : lerp(warm, goal, 1 - Math.exp(-dt * (lit ? 1.5 : 4)));
      const shake = still || warm > 0.97 ? 1 : 0.86 + 0.14 * Math.sin(clock * 41) * Math.sin(clock * 17), k = warm * shake;
      walls.color.setScalar(lerp(0.5, 1.6, k)); white.color.lerpColors(dark, bright, k);
      on.value = k * clamp((eyeZ - LENS.z + 0.2) / 2.2); beam.visible = motes.visible = on.value > 0.01; (motes.material).opacity = on.value * 0.75; if (!still) { motes.position.y = Math.sin(clock * 0.21) * 0.05; motes.position.x = Math.sin(clock * 0.13) * 0.06; }
      return moving;
    },
  };
}

/** The rooms, dark and empty until their models have come. */
export function buildRooms(parent: Group) {
  const walls = laidLit(), warm = laidLit(), cinema = buildCinema(parent, walls), books = buildBooks(parent);
  return {
    cinema, books,
    furnish(parts: Map<string, BufferGeometry>) { for (const [n, i] of [['cinema', 0], ['cinema_lit', 0], ['reading', 1], ['reading_lit', 1], ['practice', 2], ['practice_lit', 2]] as const) { const g = parts.get(n); if (!g) throw new Error(`training.glb has no ${n}`); const m = new Mesh(g, n === 'cinema' ? walls : warm); m.position.x = ROOMS[i]; m.matrixAutoUpdate = false; m.updateMatrix(); parent.add(m); } },
  };
}
