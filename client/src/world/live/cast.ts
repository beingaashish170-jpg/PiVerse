import { AnimationMixer, Bone, CanvasTexture, Group, LoopOnce, LoopRepeat, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Skeleton, SkinnedMesh, Sphere, Vector3, type AnimationAction, type AnimationClip, type BufferGeometry, type Object3D } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GuideId } from '../../features/auth/types';
import type { Outfit } from '../../features/settings/settle';
import { clamp, M } from '../kit.ts';

/** Everybody in the valley, modelled and animated in Blender (blender/characters). One skeleton, one material: a person is one draw call. */
export type Look = GuideId | `${GuideId}_${Exclude<Outfit, 'own'>}` | 'driver' | 'chiya' | 'uncle' | 'medal' | 'didi' | 'schoolboy' | 'schoolgirl' | 'monk' | 'grandma' | 'trekker' | 'office' | 'hoodie' | 'sari' | 'porter' | 'clerk';
export type Pose = 'idle' | 'look' | 'walk' | 'turn' | 'talk' | 'wave' | 'cheer' | 'reach' | 'pray' | 'sit' | 'sitdown' | 'standup' | 'drink' | 'read' | 'drive' | 'weary' | 'ponder' | 'despair' | 'behold' | 'offer';
export type Person = {
  root: Group; pose: Pose;
  /** the head, turned this much to the left */ look: number;
  /** metres a second over the ground: the legs go exactly as fast, from a stroll to a run */ speed: number;
  /** `detail` false: far away, drawn with a third of the faces */
  tick: (dt: number, still: boolean, detail?: boolean) => void;
  /** puts a flat thing (paper, ticket; its front to +z, upright) in the right hand, `side` metres toward the body's middle */
  give: (o: Object3D, side: number) => void;
};
/** What a student looks like in the clothes they chose. */
export const lookOf = (g: GuideId, o: Outfit): Look => (o === 'own' ? g : `${g}_${o}`);
export type Cast = { person: (w: Look) => Person; has: (w: Look) => boolean; /** fetches the school and trail clothes, once */ outfits: () => Promise<void> };

/** How tall they are beside each other, and who has something in the right hand. */
const TALL: Partial<Record<Look, number>> = { gurung: 0.95, newar: 0.94, medal: 0.94, didi: 0.96, sari: 0.95, grandma: 0.89, schoolboy: 0.84, schoolgirl: 0.82, hoodie: 0.97, uncle: 0.97, monk: 0.98, porter: 0.97 };
const HOLDS = new Set<Look>(['bahun', 'chiya', 'didi', 'office']), FREE = new Set(['idle', 'look', 'walk', 'run', 'turn', 'talk']);
const COS = Math.cos((38 * Math.PI) / 180), SIN = Math.sin((38 * Math.PI) / 180);
const ROUND = new Sphere(new Vector3(0, 0.9, 0), 1.35), FADE = 0.22;

/** Fetches them once for the whole visit. */
export async function loadCast(): Promise<Cast> {
  const unpack = new DRACOLoader();
  try {
    const { scene, animations } = await new GLTFLoader().setDRACOLoader(unpack).loadAsync('/models/people.glb');
    const shapes = new Map<string, { geometry: BufferGeometry; bind: Matrix4 }>(); let bones: string[] = [], inverses: Matrix4[] = [], pace = { walk: 1.25, run: 3.7, weary: 0.78 };
    const take = (from: Object3D) => { const skins: SkinnedMesh[] = []; from.traverse((o) => { if (o instanceof SkinnedMesh) skins.push(o); }); for (const s of skins) { shapes.set(s.name, { geometry: s.geometry, bind: s.bindMatrix }); s.removeFromParent(); } };
    const skins: SkinnedMesh[] = []; scene.traverse((o) => { if (o instanceof SkinnedMesh) skins.push(o); if (o.userData.walk) pace = o.userData as typeof pace; });
    for (const s of skins) { shapes.set(s.name, { geometry: s.geometry, bind: s.bindMatrix }); bones = s.skeleton.bones.map((b) => b.name); inverses = s.skeleton.boneInverses; s.removeFromParent(); }
    const clips = new Map(animations.map((c) => [c.name, c])), carry = clips.get('carry');
    if (!shapes.size || !carry) throw new Error('people.glb has nobody in it');
    /** Whoever holds something keeps that arm up, whatever the rest does. */
    const held = new Map<string, AnimationClip>(), arm = carry.tracks.filter((t) => /^(upper|fore|hand)R\./.test(t.name));
    for (const n of FREE) { const c = clips.get(n)!.clone(); c.tracks = [...c.tracks.filter((t) => !/^(upper|fore|hand)R\./.test(t.name)), ...arm]; held.set(n, c); }

    function person(w: Look): Person {
      const near = shapes.get(w)!, far = shapes.get(`${w}_far`) ?? near, root = new Group(), rig = scene.clone(true), by = new Map<string, Object3D>(); rig.traverse((o) => by.set(o.name, o));
      const mesh = new SkinnedMesh(near.geometry, M.soft); mesh.bind(new Skeleton(bones.map((n) => by.get(n) as Bone), inverses), near.bind); mesh.boundingSphere = ROUND; mesh.castShadow = false;
      root.add(rig, mesh, shade(0.42)); root.userData.tall = TALL[w.split('_')[0] as Look] ?? 1; root.scale.setScalar(root.userData.tall as number);
      const mixer = new AnimationMixer(rig), acts = new Map<string, AnimationAction>(), head = by.get('head')!;
      const act = (n: string) => { let a = acts.get(n); if (!a) { a = mixer.clipAction((HOLDS.has(w) && held.get(n)) || clips.get(n)!); acts.set(n, a); } return a; };
      let on = '', now: AnimationAction | null = null, turned = 0;
      const p: Person = {
        root, pose: 'idle', look: 0, speed: 0,
        tick(dt, still, detail = true) {
          const fast = p.pose === 'walk' && p.speed > (on === 'run' ? 2.1 : 2.5), want = p.pose === 'walk' ? (fast ? 'run' : 'walk') : p.pose;
          if (want !== on) {
            const next = act(want === 'standup' ? 'sitdown' : want), once = want === 'sitdown' || want === 'standup', was = now, gait = (on === 'walk' || on === 'run' || on === 'weary') && (want === 'walk' || want === 'run');
            if (next !== was) { next.reset(); if (!once) next.time = gait && was ? (was.time / was.getClip().duration) * next.getClip().duration : Math.random() * next.getClip().duration * (want === 'sit' || want === 'idle' || want === 'talk' || want === 'look' || want === 'read' || want === 'drink' ? 1 : 0); } // from a walk into a run on the same foot
            next.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity); next.clampWhenFinished = once; next.timeScale = want === 'standup' ? -1 : 1; if (want === 'standup') next.time = next.getClip().duration; next.paused = false; next.enabled = true; next.play();
            if (was && was !== next) { if (still || !dt) was.stop(); else next.crossFadeFrom(was, FADE, false); }
            now = next; on = want;
          }
          const size = root.scale.x; if (on === 'walk' || on === 'run' || on === 'weary') now!.timeScale = (still ? 0 : 1) * clamp((p.speed || pace.walk) / (pace[on] * size), 0.35, 1.9);
          mixer.update(still ? 0 : dt);
          turned += (p.look - turned) * (still ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(turned) > 0.01) head.rotateY(turned);
          const g = detail ? near.geometry : far.geometry; if (mesh.geometry !== g) mesh.geometry = g;
        },
        give(o, side) { // where it would be if the arm hung as it was modelled; the hand then carries it
          const at = 0.69, hang = new Matrix4().makeBasis(new Vector3(-COS, SIN, 0), new Vector3(-SIN, -COS, 0), new Vector3(0, 0, 1)).setPosition(-(0.165 + SIN * at) + COS * side, 1.365 - COS * at - SIN * side, 0.012);
          o.matrix.copy(hang.premultiply(inverses[bones.indexOf('handR')])); o.matrixAutoUpdate = false; by.get('handR')!.add(o);
        },
      };
      p.tick(0, true); return p;
    }
    let more: Promise<void> | null = null;
    return {
      person, has: (w) => shapes.has(w),
      outfits: () => (more ??= (async () => { const open = new DRACOLoader(); try { take((await new GLTFLoader().setDRACOLoader(open).loadAsync('/models/outfits.glb')).scene); } finally { open.dispose(); } })().catch((e: unknown) => { more = null; throw e; })),
    };
  } finally { unpack.dispose(); }
}

let blob: MeshBasicMaterial | null = null;
/** The soft shadow under anything that moves. */
export function shade(r: number, rz = r) {
  if (!blob) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, f = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    f.addColorStop(0, 'rgba(23,26,60,.55)'); f.addColorStop(0.55, 'rgba(23,26,60,.32)'); f.addColorStop(1, 'rgba(23,26,60,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    blob = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  }
  const m = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), blob); m.scale.set(r, 1, rz); m.position.y = 0.05; m.renderOrder = 1;
  return m;
}

/** Turns someone toward a point on the ground. */
export const faceTo = (p: Person, at: Vector3 | { x: number; z: number }) => { p.root.rotation.y = Math.atan2(at.x - p.root.position.x, at.z - p.root.position.z); };
