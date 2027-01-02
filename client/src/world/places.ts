import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3, type Object3D } from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { board, C, M, MADE, rising } from './kit.ts';
import { along, AT, CENTRE_RY, ground, ROADS, type House } from './land.ts';
import { SUMMIT } from './summit.ts';
import type { Home } from './town.ts';

/** The places modelled in Blender (blender/places/places.py), and where they stand. Every model looks toward +z on a floor at y = 0. */
type Stand = { x: number; y: number; z: number; ry: number };
const gateAt = (() => { const a = along(ROADS.arrive, 85, new Vector3()), b = along(ROADS.arrive, 87, new Vector3()), p = along(ROADS.arrive, 86, new Vector3()); return { x: p.x, y: p.y - 0.05, z: p.z, ry: Math.atan2(a.x - b.x, a.z - b.z) }; })();
export const STAND = {
  /** over the road from the pass, its board toward whoever arrives */ gate: gateAt,
  /** its street door to the south, its garden door to the mountain */ library: { x: AT.library[0], y: ground(...AT.library) + 0.35, z: AT.library[1], ry: 0 },
  /** beside the road, its window toward the bus */ counter: { x: AT.stop[0], y: ground(...AT.stop) + 0.05, z: AT.stop[1], ry: 2.4 },
  pipal: { x: AT.pipal[0], y: ground(...AT.pipal), z: AT.pipal[1], ry: 0 },
} satisfies Record<string, Stand>;
/** A point given in a place's own directions. */
export const inside = (s: Stand, x: number, y: number, z: number, o = new Vector3()) => o.set(s.x + x * Math.cos(s.ry) + z * Math.sin(s.ry), s.y + y, s.z - x * Math.sin(s.ry) + z * Math.cos(s.ry));

/** The open book: a page leans back 24 degrees from upright; `up` along it, `out` off its face. Numbers as in places.py. */
const LEAN = (24 * Math.PI) / 180, MID = 2.35;
export const BOOK = { ...inside(STAND.library, 0, 0.4, -2.2, new Vector3()), w: 1.95, h: 2.4 };
export const onPage = (x: number, up: number, out = 0.03, o = new Vector3()) => o.set(BOOK.x + x, BOOK.y + MID + up * Math.cos(LEAN) + out * Math.sin(LEAN), BOOK.z + out * Math.cos(LEAN) - up * Math.sin(LEAN));

const POLES: [number, number][] = [[63.6, 50.6], [52.4, 41.8], [44.8, 33.4]], LAMPS = [[41, -4.2], [50, -4.2], [66.2, 4], [79.2, -4], [79.2, 4]] as const;

/** The buildings made in blender/places/town.py, and which way each looks. */
export const TOWN = { tea: [...AT.tea, 0.28], medals: [...AT.medals, -0.28], office: [...AT.office, 0.12], temple: [...AT.temple, -0.1], centre: [...AT.centre, CENTRE_RY], trail: [...AT.gate, 0] } as const;
const town = (k: keyof typeof TOWN): Stand => { const [x, z, ry] = TOWN[k]; return { x, y: ground(x, z), z, ry }; };
/** Plain boxes where the models are solid: for the walk map, which is measured without fetching anything (live/scenery.check.ts). */
export function standIns() {
  const g = new Group(), put = (s: Stand, w: number, h: number, d: number, x: number, z: number, y = 0) => { const b = new Mesh(new BoxGeometry(w, h, d)); inside(s, x, y + h / 2, z, b.position); b.rotation.y = s.ry; g.add(b); };
  const { gate, library: l, counter: c, pipal: t } = STAND;
  for (const s of [-1, 1]) { put(gate, 1.9, 6, 2.3, s * 4.3, 0, -0.5); put(gate, 0.9, 1.9, 1.2, s * 4.35, 2, -0.3); }
  put(l, 16.7, 0.5, 21.7, 0, 0, -0.1); for (const s of [-1, 1]) { put(l, 0.4, 5, 21, s * 7.8, 0); put(l, 6.3, 5, 0.4, s * 4.85, 10.3); put(l, 5.5, 5, 0.4, s * 5.25, -10.3); }
  put(c, 9.7, 0.4, 5.2, 1.6, 0.15, -0.1); put(c, 5, 3.3, 3.4, -0.4, -0.4); put(c, 4.1, 1, 0.3, 4.2, -1.8);
  put(t, 4.2, 0.6, 4.2, 0, 0, -0.1); put(t, 1.6, 3, 1.6, 0, 0);
  const tea = town('tea'), medals = town('medals'), office = town('office'), temple = town('temple'), centre = town('centre'), trail = town('trail');
  put(tea, 8.2, 0.84, 5.7, 0, -0.1, -0.5); put(tea, 7.1, 3, 0.3, 0, -2.3); for (const s of [-1, 1]) { put(tea, 0.3, 3, 4.4, s * 3.42, -0.3); put(tea, 2.3, 0.55, 0.5, s * 2.45, 4.3); } put(tea, 3.9, 1.5, 0.9, -1.27, 1.3); put(tea, 1.9, 1.6, 1.2, 2.15, 1.1); put(tea, 1.1, 0.7, 1.1, 0, 4.75);
  put(medals, 8.4, 0.88, 5.9, 0, 0, -0.5); put(medals, 7.5, 4, 0.5, 0, -2.4); for (const s of [-1, 1]) { put(medals, 0.9, 4, 4.9, s * 3.45, -0.1); put(medals, 1.6, 1.4, 1, s * 2.46, 0.75); put(medals, 0.7, 1, 0.9, s * 2.45, 3.45); }
  put(office, 9.2, 5.6, 5.8, 0, 0, -0.1); put(office, 2, 0.9, 0.9, 2.7, 4.2); put(office, 1.9, 2.2, 0.3, -2.9, 4.05); for (const x of [-4.05, -1.55, 1.55, 4.05]) put(office, 0.4, 2.8, 0.4, x, 3.85);
  put(temple, 9.1, 2.3, 9.1, 0, 0, -0.4); put(temple, 4, 5, 4, 0, 0); put(temple, 2.6, 1.2, 1, 0, 4.9);
  put(centre, 23, 1, 9.1, 0, 0.45, -0.7); put(centre, 21.2, 4, 5.7, 0, -1); for (let i = 0; i < 8; i++) put(centre, 0.45, 3.6, 0.45, -10.8 + i * 3.085, 4.35);
  for (const s of [-1, 1]) { put(trail, 2.3, 5.5, 2.4, s * 4, 0, -0.5); put(trail, 5.5, 2, 1.5, s * 7.9, 0.2, -0.5); put(trail, 0.9, 1.2, 1.1, s * 2.35, 1.95); }
  for (const [x, z] of POLES) put({ x, y: ground(x, z), z, ry: 0 }, 0.4, 6, 0.4, 0, 0);
  return g;
}

export const fetchAll = async (files: string[]) => {
  const unpack = new DRACOLoader();
  try { const all = await Promise.all(files.map((f) => new GLTFLoader().setDRACOLoader(unpack).loadAsync(`/models/${f}.glb`))); all.forEach((g) => g.scene.updateMatrixWorld(true)); return new Map(all.flatMap((g) => { const l: [string, BufferGeometry][] = []; g.scene.traverse((o) => { if (o instanceof Mesh) l.push([o.name, o.geometry as BufferGeometry]); }); return l; })); } finally { unpack.dispose(); }
};
/** GLTFLoader drops the dot of `house_4.6_...`. */
const named = (o: House) => `house_${o.w ?? 5.4}_${o.d ?? 4.6}_${o.floors ?? 2}`.replaceAll('.', '');
/** The same house with this family's wall and door: whatever was brick or blue becomes theirs. */
function painted(g: BufferGeometry, o: House) {
  const c = g.getAttribute('color'), out = new Float32Array(c.count * 4), t = new Color(), pairs = ([[C.brick, o.wall], [C.dusk, o.door]] as const).filter(([a, b]) => b && a !== b).map(([a, b]) => [new Color(a), new Color(b), b === C.brickLt || b === C.brickDk ? MADE.brick : 1] as const);
  for (let i = 0; i < c.count; i++) { t.setRGB(c.getX(i), c.getY(i), c.getZ(i)); let a = c.itemSize > 3 ? c.getW(i) : 1; for (const [from, to, kind] of pairs) if (Math.abs(t.r - from.r) + Math.abs(t.g - from.g) + Math.abs(t.b - from.b) < 0.03) { t.copy(to); a = kind; break; } out.set([t.r, t.g, t.b, a], i * 4); }
  const n = new BufferGeometry(); n.setIndex(g.index); n.setAttribute('position', g.getAttribute('position')); n.setAttribute('normal', g.getAttribute('normal')); n.setAttribute('color', new BufferAttribute(out, 4)); return n;
}

export type Places = {
  group: Group;
  /** what is indoors is drawn only for a camera that could see it */
  tend: (eye: Vector3) => void;
  /** a fresh exam paper or ticket; the picture on it is the caller's */
  sheet: (kind: 'paper' | 'ticket', face: MeshBasicMaterial | MeshLambertMaterial) => Mesh;
};

/** `homes`: the houses town.ts and heritage.ts would have built, drawn here from Blender instead. A phone keeps the simpler ones. */
export async function loadPlaces(rich: boolean): Promise<(homes: Home[]) => Places> {
  const parts = await fetchAll(rich ? ['places', 'town', 'houses'] : ['places', 'town_lite']);
  const shape = (n: string) => { const g = parts.get(n); if (!g) throw new Error(`places.glb has no ${n}`); return g; };
  const pane = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false });
  return (homes) => {
    const leaf = new MeshLambertMaterial({ vertexColors: true, emissive: '#F3E8D2', emissiveIntensity: 0.5 }); // the big book's paper takes the light of every lamp in the room
    const group = new Group(), indoors: Mesh[] = [];
    const put = (n: string, s: Stand, { shadow = true, parent = group }: { shadow?: boolean; parent?: Object3D } = {}) => {
      const lit = n.endsWith('_lit'), glass = n.endsWith('_glass'), m = new Mesh(shape(n), lit ? M.lit : glass ? pane : n === 'pipal_leaves' ? M.thin : n === 'pages' ? leaf : M.soft);
      m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; m.castShadow = shadow && !lit && !glass; m.receiveShadow = !lit && !glass; if (lit) m.material = glow; parent.add(m); return m;
    };
    const { gate, library, counter, pipal } = STAND;
    put('gate', gate).material = rising(M.soft); put('gate_lit', gate).material = rising(glow);
    for (const n of ['library', 'library_lit', 'library_in', 'library_glass']) indoors.push(put(n, library)); put('library_roof', library, { shadow: false }); // the day comes in through its roof: nobody sees that from inside
    for (const n of ['counter', 'counter_lit', 'counter_glass']) put(n, counter);
    for (const n of ['pipal', 'pipal_leaves', 'pipal_seat']) put(n, pipal);
    const book: Stand = { x: BOOK.x, y: BOOK.y, z: BOOK.z, ry: 0 }; indoors.push(put('book', book), put('pages', book)); indoors.splice(0, 2);
    // the town: the four round the square in one piece, and each of the far ones in its own, so that what is behind the camera costs nothing
    const turned = (n: string, s: Stand) => shape(n).clone().applyMatrix4(new Matrix4().makeRotationY(s.ry).setPosition(s.x, s.y, s.z));
    for (const set of [['tea', 'medals', 'office', 'temple'], ['centre'], ['trail']] as (keyof typeof TOWN)[][]) for (const end of ['', '_lit']) {
      const w = new Mesh(mergeGeometries(set.map((k) => turned(k + end, town(k)))), end ? glow : M.soft); w.castShadow = w.receiveShadow = !end; group.add(w);
    }
    for (const n of ['podium', 'podium_lit']) put(n, { x: SUMMIT.x, y: SUMMIT.y, z: SUMMIT.z, ry: (SUMMIT.yaw * Math.PI) / 180 });
    // lamps and wires along the road in
    const at = new Vector3(), ahead = new Vector3(), m4 = new Matrix4(), q = new Quaternion(), one = new Vector3(1, 1, 1), Y = new Vector3(0, 1, 0);
    for (const n of ['lamp', 'lamp_lit']) { const l = new InstancedMesh(shape(n), n === 'lamp' ? M.soft : glow, LAMPS.length); LAMPS.forEach(([s, off], i) => { along(ROADS.arrive, s, at); along(ROADS.arrive, s + 1, ahead).sub(at).setY(0).normalize(); const x = at.x + ahead.z * off, z = at.z - ahead.x * off; l.setMatrixAt(i, m4.compose(at.set(x, ground(x, z), z), q.setFromAxisAngle(Y, Math.atan2(ahead.x, ahead.z) + (off > 0 ? Math.PI : 0)), one)); }); l.computeBoundingSphere(); group.add(l); }
    const poles = new InstancedMesh(shape('pole'), M.soft, POLES.length); POLES.forEach(([x, z], i) => { poles.setMatrixAt(i, m4.compose(at.set(x, ground(x, z), z), q.setFromAxisAngle(Y, 0.85), one)); }); poles.computeBoundingSphere(); poles.castShadow = true; group.add(poles);
    // the boards, lettered by the browser: Blender cannot shape Devanagari
    const sign = (s: Stand, b: Mesh, x: number, y: number, z: number, turn = 0) => { inside(s, x, y, z, b.position); b.rotation.y = s.ry + turn; group.add(b); };
    sign(library, board([{ t: 'सार्वजनिक पुस्तकालय', size: 0.34, ne: true }, { t: 'Public Library', size: 0.2 }], { w: 4.7, h: 0.64, bg: C.night, fg: '#FFDC96', px: 160, edge: C.gold }), 0, 4.79, 10.82);
    sign(counter, board([{ t: 'बस टिकट काउन्टर', size: 0.38, ne: true }, { t: 'Bus Ticket Counter', size: 0.2 }], { w: 4.5, h: 0.7, bg: C.night, fg: '#FFDC96', px: 160, edge: C.gold }), -0.4, 3.42, 1.515);
    sign(counter, board([{ t: 'पाइभर्स स्टप', size: 0.3, ne: true }], { w: 1.9, h: 0.4, bg: C.lali, fg: C.snow, px: 128 }), 4.25, 3.53, 2.23);
    // the houses, by neighbourhood: one behind the camera costs nothing
    const near = new Map<string, { walls: BufferGeometry[]; lights: BufferGeometry[] }>(), p = new Vector3();
    for (const { frame, o } of homes) {
      p.setFromMatrixPosition(frame); const k = `${Math.round(p.x / 45)}|${Math.round(p.z / 45)}`, l = near.get(k) ?? { walls: [], lights: [] }; near.set(k, l);
      l.walls.push(painted(shape(named(o)), o).applyMatrix4(frame)); const g = painted(shape(`${named(o)}_lit`), {}); l.lights.push(g.applyMatrix4(frame));
    }
    for (const { walls, lights } of near.values()) { const w = new Mesh(mergeGeometries(walls), M.soft), l = new Mesh(mergeGeometries(lights), glow); w.castShadow = w.receiveShadow = true; group.add(w, l); }
    return {
      group,
      tend(eye) { const near_ = Math.hypot(eye.x - library.x, eye.z - library.z) < 44; for (const m of indoors) m.visible = near_; },
      sheet(kind, face) {
        const g = shape(kind), pos = g.getAttribute('position'), nor = g.getAttribute('normal'), [w, h] = kind === 'paper' ? [0.21, 0.297] : [0.44, 0.2], uv = new Float32Array(pos.count * 2), made = new BufferGeometry();
        // the front has the whole picture, the back its bare edge
        for (let i = 0; i < pos.count; i++) { const front = nor.getZ(i) > 0; uv[i * 2] = front ? pos.getX(i) / w! + 0.5 : 0.01; uv[i * 2 + 1] = front ? pos.getY(i) / h! + 0.5 : 0.01; }
        made.setIndex(g.index); made.setAttribute('position', pos); made.setAttribute('normal', nor); made.setAttribute('uv', new BufferAttribute(uv, 2)); return new Mesh(made, face);
      },
    };
  };
}
/** Lamps and lit windows, the same in every light. */
const glow = M.lit;
