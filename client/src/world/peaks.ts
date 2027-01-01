import { Color, Group, InstancedMesh, Mesh, MeshLambertMaterial, Vector3, type BufferAttribute, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CampMark } from './stage';
import { board, C, clamp, drop, lerp, M, Mold, smooth, stream } from './kit';
import { AT, peak } from './land';

/** The three peaks across the valley from the viewpoint, first place first. They stand behind the leaders' podium (summit.ts). */
const PEAKS = [{ x: 88, z: -176, r: 50, h: 92, s: 3 }, { x: 47, z: -190, r: 42, h: 73, s: 12 }, { x: 124, z: -150, r: 40, h: 62, s: 27 }];
export function buildPeaks() {
  const m = new Mold(0.03);
  for (const p of PEAKS) peak(m, p.x, p.z, -6, p.r, p.h, p.s, '#7F88AC', 0.48);
  const g = m.mesh(); g.receiveShadow = false; g.castShadow = false;
  return g;
}

const [MX, MZ] = AT.mountain;

export type Mountain = {
  group: Group; camps: Vector3[];
  /** a place on the trail between the camp below and camp i, 0 to 1 */
  on: (i: number, t: number) => Vector3;
  mark: (marks: CampMark[]) => void; dispose: () => void;
};
/** The mountain made in Blender, its trail (a point every 1.5 m, base camp first) and the points of it where a camp may stand: in view, off the bridges. */
export type Model = { root: Object3D; land: Shaped; props: Shaped; trail: Vector3[]; spots: number[]; plants: { mesh: InstancedMesh; rest: Float32Array }[] };
/** A mesh the camps reshape, with its points as they came. */
type Shaped = { mesh: Mesh; rest: Float32Array };
const shaped = (mesh: Mesh): Shaped => ({ mesh, rest: Float32Array.from(mesh.geometry.getAttribute('position').array) });

/** Fetches the model once for the whole visit. Its materials become the valley's own kind, so it takes the same light. A phone (not `rich`) gets half the trees and rocks, and no grass. */
export async function loadModel(rich: boolean): Promise<Model> {
  const unpack = new DRACOLoader();
  try {
    const { scene: root } = await new GLTFLoader().setDRACOLoader(unpack).loadAsync('/models/mountain.glb');
    const plants: Model['plants'] = [], looks = new Map<Material, Material>();
    let land: Mesh | undefined, props: Mesh | undefined;
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const was = o.material as MeshStandardMaterial, ground = Array.isArray(o.userData.trail);
      if (!looks.has(was)) looks.set(was, was.name === 'MAT_Water' && o.geometry.hasAttribute('color') ? stream : new MeshLambertMaterial({ map: was.map, color: was.color, vertexColors: was.vertexColors, flatShading: !ground, side: was.side }));
      o.material = looks.get(was)!; o.castShadow = o.receiveShadow = was.name !== 'MAT_Water';
      if (o.material === stream) o.geometry.computeVertexNormals(); // the file carries none: everything else is flat-shaded or levelled first
      if (ground) land = o; else if (was.name === 'MAT_Props') props = o;
      if (!(o instanceof InstancedMesh)) return;
      if (!rich) { const a = o.instanceMatrix.array; o.visible = !/Grass|Flowers|Pebbles/.test(o.name); o.count = Math.ceil(o.count / 2); for (let i = 1; i < o.count; i++) a.copyWithin(i * 16, i * 32, i * 32 + 16); }
      plants.push({ mesh: o, rest: Float32Array.from(o.instanceMatrix.array) });
    });
    if (!land || !props) throw new Error('mountain.glb has no trail or no props');
    const t = land.userData.trail as number[], trail = Array.from({ length: t.length / 3 }, (_, i) => new Vector3(t[i * 3], t[i * 3 + 1], t[i * 3 + 2]));
    return { root, land: shaped(land), props: shaped(props), trail, spots: land.userData.spots as number[], plants };
  } finally { unpack.dispose(); }
}

/** Levels the ground under each camp, tucks the trail's stones there under its floor, and clears the plants there and in front of it, where the camera stands. */
function settle(m: Model, camps: Vector3[]) {
  const shape = ({ mesh, rest }: Shaped, reach: number, to: (y: number, camp: number, d: number) => number) => {
    const at = mesh.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      let y = rest[i * 3 + 1]!;
      for (const c of camps) { const d = Math.hypot(c.x - rest[i * 3]!, c.z - rest[i * 3 + 2]!); if (d < reach) y = to(y, c.y, d); }
      at.setY(i, y);
    }
    at.needsUpdate = true;
  };
  shape(m.land, 6.5, (y, c, d) => lerp(c - 0.3, y, smooth(3.6, 6.5, d))); m.land.mesh.geometry.computeVertexNormals();
  shape(m.props, 3.4, (y, c) => Math.min(y, c - 0.4));
  for (const { mesh, rest } of m.plants) {
    const a = mesh.instanceMatrix.array as Float32Array; a.set(rest);
    for (let i = 0; i < a.length; i += 16) { const x = rest[i + 12]!, z = rest[i + 14]!; if (camps.some((c) => Math.abs(c.x - x) < 4.5 && z - c.z > -4.5 && z - c.z < 15)) a.fill(0, i, i + 12); }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The mountain with one camp for each of a subject's chapters, spread evenly along its trail where the whole climb is in view. */
export function buildMountain(model: Model, n: number): Mountain {
  const count = Math.max(1, n), { trail, spots } = model, group = new Group();
  const stepOf = (i: number) => spots[Math.round((spots.length - 1) * (count === 1 ? 0.5 : i / (count - 1)))]!;
  const camps = Array.from({ length: count }, (_, i) => trail[stepOf(i)]!);
  settle(model, camps);
  group.position.set(MX, 0, MZ); group.add(model.root);

  const world = (p: Vector3) => new Vector3(p.x + MX, p.y, p.z + MZ);
  return {
    group, camps: camps.map(world),
    on(i, t) { const b = stepOf(i), a = Math.max(i ? stepOf(i - 1) : 0, b - 12), x = lerp(a, b, clamp(t)), k = Math.min(trail.length - 2, Math.floor(x)); return world(new Vector3().lerpVectors(trail[k]!, trail[k + 1]!, x - k)); }, // at most 18 m back: part of the trail is behind the mountain
    mark(marks) {
      const old = group.getObjectByName('camps'); if (old) { group.remove(old); old.traverse(drop); }
      const g = new Group(), b = new Mold(0.04), lit = new Mold(0.01); g.name = 'camps';
      camps.forEach((p, i) => b.at(p.x, p.y, p.z, 0, () => lit.at(p.x, p.y, p.z, 0, () => camp(b, lit, marks[i] ?? 'locked', i, i === camps.length - 1 && camps.length > 1))));
      g.add(b.mesh(M.thin, undefined)); if (!lit.empty) g.add(lit.mesh(M.lit));
      camps.forEach((p, i) => { const t = board([{ t: String(i + 1), size: 0.62, ne: false }], { w: 0.95, h: 0.8, bg: marks[i] === 'locked' || marks[i] === 'soon' ? '#7C86AE' : C.night, fg: marks[i] === 'locked' || marks[i] === 'soon' ? C.snow : C.glow, px: 48 }); t.position.set(p.x + 2.15, p.y + 1.18, p.z + 1.26); g.add(t); });
      group.add(g);
    },
    dispose() { model.root.removeFromParent(); group.traverse(drop); group.removeFromParent(); }, // the model itself stays for the next subject
  };
}
/** One camp on its ledge: a stone hut, a flag whose colour says how far the student is, and a fire at the one they are on. */
function camp(b: Mold, lit: Mold, k: CampMark, i: number, last: boolean) {
  const open = k === 'done' || k === 'current' || k === 'open', wall = open ? C.lime : '#A9AFCB', roof = k === 'done' ? C.tile : k === 'current' ? C.lali : k === 'open' ? C.dusk : '#8089AC';
  b.post(3.25, 3.25, 0.4, open ? C.stoneLt : '#98A0BF', 0, -0.3, 0, 11); b.post(3.1, 3.5, 2.6, C.stoneDk, 0, -2.9, 0, 11); // on a stone terrace, where the slope falls away
  b.at(0.15, 0, -1.05, 0, () => lit.at(0.15, 0, -1.05, 0, () => {
  if (k === 'soon') { // still being built: posts and beams, no walls yet
    for (const x of [-0.8, 0.8]) for (const z of [-1.1, 0.1]) b.post(0.07, 0.07, 1.6, C.woodLt, x, 0.1, z, 5);
    b.box(1.9, 0.09, 0.09, C.woodLt, 0, 1.65, -1.1); b.box(1.9, 0.09, 0.09, C.woodLt, 0, 1.65, 0.1); for (let q = 0; q < 4; q++) b.box(1.1, 0.12, 0.2, C.woodLt, 0.2, 0.1 + q * 0.12, 1.2);
  } else {
    b.box(2.3, 0.35, 1.7, C.stoneDk, 0, 0, -0.5); b.box(2.05, 1.25, 1.45, wall, 0, 0.3, -0.5); if (open) b.box(2.08, 0.4, 1.48, C.ochre, 0, 0.3, -0.5);
    b.box(0.5, 0.9, 0.06, open ? C.wood : '#6D7599', -0.45, 0.3, 0.24);
    (open ? lit : b).box(0.44, 0.42, 0.06, open ? C.lit : '#6D7599', 0.5, 0.75, 0.24);
    b.gable(2.7, 2.35, 0.95, roof, 0, 1.5, -0.5); b.box(2.74, 0.1, 0.2, C.woodDk, 0, 2.42, -0.5);
    if (!open) { b.box(2.8, 0.14, 1, C.snow, 0, 1.98, -0.05, 0, 0.68); }
  }
  }));
  // flag
  const fc = k === 'done' ? '#3FA66F' : k === 'current' ? C.glow : k === 'open' ? C.sky : '#9AA2C4', hh = k === 'current' ? 4.4 : 3.3;
  b.post(0.05, 0.045, hh, C.woodDk, -1.95, 0, 0.4, 5);
  b.at(-1.95, hh - 0.95, 0.4, 0, () => { b.box(1.25, 0.8, 0.05, fc, 0.65, 0.05, 0); if (k === 'done') { b.bar([0.4, 0.45, 0.05], [0.58, 0.27, 0.05], 0.05, C.white); b.bar([0.58, 0.27, 0.05], [0.95, 0.68, 0.05], 0.05, C.white); } });
  // numbered board's post
  b.box(0.1, 1.2, 0.1, C.woodDk, 2.15, 0, 1.2);
  if (k === 'locked') { b.box(2.2, 0.1, 0.1, C.woodLt, -0.1, 0.75, 1.75, 0, 0, 0.12); for (const x of [-1.1, 0.9]) b.post(0.07, 0.07, 1, C.wood, x, 0, 1.75, 5); }
  if (k === 'current') { for (let q = 0; q < 6; q++) b.ball(0.15, C.stoneDk, 0.75 + Math.cos(q * 1.05) * 0.36, 0.12, 1.2 + Math.sin(q * 1.05) * 0.36, 0.7); lit.cone(0.2, 0.62, '#FF9A3D', 0.75, 0.14, 1.2, 6); lit.cone(0.11, 0.42, '#FFE08A', 0.75, 0.14, 1.28, 6); }
  if (last && open) b.ball(0.3, C.glow, 1.2, 0.3, 0.9);
  if (open) { if (i % 2) { b.gable(1.3, 1.5, 0.95, C.glow, 2, 0.05, -1.3); b.box(0.4, 0.55, 0.02, C.woodDk, 2, 0.05, -0.56); } else { for (let q = 0; q < 5; q++) b.post(0.1, 0.1, 0.8, C.woodLt, 1.9 + (q % 3) * 0.21 - (q > 2 ? 0.1 : 0) * -1, -0.2 + (q > 2 ? 0.18 : 0), -1.2, 6, Math.PI / 2); } b.box(0.42, 0.5, 0.3, C.lali, -1.25, 0.08, 1.1, 0.3); b.box(0.3, 0.2, 0.08, C.dusk, -1.2, 0.15, 1.28, 0.3); }
}

const cold = new Color('#4A5488');
/** The medals on the shop's back wall: gold for what is earned, a dark outline for what is not. */
export function medal(on: boolean, i: number) {
  const m = new Mold(0), gold = on ? C.gold : `#${cold.getHexString()}`, rib = on ? [C.lali, C.dusk, '#2E9D6A', '#F07B2E', '#8A5FBF', C.lali][i]! : '#3A4377';
  for (const s of [-1, 1]) m.box(0.17, 0.5, 0.03, rib, s * 0.13, 0.16, -0.01, 0, 0, s * -0.3);
  m.post(0.34, 0.34, 0.07, gold, 0, -0.17, 0, 24, Math.PI / 2); m.post(0.27, 0.27, 0.02, on ? '#F7CF62' : '#525C92', 0, -0.145, 0.045, 24, Math.PI / 2);
  const k = on ? '#B57F14' : '#3A4377';
  if (i === 0) { m.box(0.26, 0.15, 0.03, k, 0, -0.2, 0.06); for (const x of [-0.08, 0.08]) m.post(0.04, 0.04, 0.03, k, x, -0.22, 0.06, 10, Math.PI / 2); } // the bus
  else if (i === 1) m.gable(0.32, 0.03, 0.26, k, 0, -0.27, 0.06); // a tent
  else if (i === 2) { m.box(0.05, 0.13, 0.03, k, -0.08, -0.17, 0.06, 0, 0, 0.75); m.box(0.05, 0.27, 0.03, k, 0.05, -0.13, 0.06, 0, 0, -0.65); } // a tick
  else if (i === 5) for (let q = 0; q < 3; q++) m.box(0.08, 0.1 + q * 0.07, 0.03, k, -0.1 + q * 0.1, -0.25, 0.06); // steps up
  else for (let q = 0; q < (i === 3 ? 3 : 7); q++) { const a = (q / (i === 3 ? 3 : 7)) * 6.283; m.orb(i === 3 ? 0.055 : 0.04, k, Math.sin(a) * 0.12, -0.135 + Math.cos(a) * 0.12, 0.065, 1, 0.5); }
  const g = m.mesh(M.soft); g.castShadow = false; return g;
}
