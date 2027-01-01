import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3, type BufferAttribute, type Object3D } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { axles, pose, springs, WHEELBASE } from './drive';
import { board, C, lerp, M } from './kit';
import type { Road } from './land';
import type { BusPose } from './live/physics';

/**
 * The PiVerse bus, modelled in Blender (blender/vehicles/bus.py): front toward +z, standing on y = 0, its door on the left
 * (+x), as buses are in Nepal. In the films it is put on its road (`at`); on its own rounds it goes where its wheels take it (`from`).
 */
export type Lamps = { brake: boolean; left: boolean; right: boolean; head: boolean };
export type Bus = {
  root: Group; /** what rides on the springs: passengers sit in here */ hull: Group; lamp: Object3D;
  doors: (open: number) => void;
  /** Stands or drives `s` metres along a road: the front axle on it, the rear one drawn after it, every wheel turned as far as it has rolled. */
  at: (r: Road, s: number) => void;
  /** The body on its springs, `dt` seconds on. speed in m/s, push: speeding up (+) or braking (-) in m/s each second. The pull of a bend comes from how it is turning. */
  sway: (dt: number, speed: number, push?: number) => void;
  /** As the physics has it. */
  from: (p: BusPose) => void;
  /** Which lamps are on; the indicators blink with the clock. */
  signal: (l: Lamps, clock: number) => void;
};

const WHEELS: [number, number][] = [[1.07, 2], [-1.07, 2], [1.07, -2.55], [-1.07, -2.55]];
/** bus.py marks the points of each lamp by their alpha. */
const LAMP = { head: 0.9, tail: 0.7, left: 0.5, right: 0.3 };

export async function loadBus(): Promise<Bus> {
  const unpack = new DRACOLoader();
  try { const { scene } = await new GLTFLoader().setDRACOLoader(unpack).loadAsync('/models/bus.glb'); scene.updateMatrixWorld(true); return build(scene); } finally { unpack.dispose(); }
}

function build(model: Object3D): Bus {
  const part = (n: string) => { const o = model.getObjectByName(n); if (!(o instanceof Mesh)) throw new Error(`bus.glb has no ${n}`); o.material = M.soft; return o as Mesh; };
  const root = new Group(), hull = new Group(), glass = part('glass'), lamps = part('lamps'), doorF = part('doorF'), doorB = part('doorB'), steering = part('steering'), tyre = part('wheel');
  glass.material = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false }); lamps.material = new MeshBasicMaterial({ vertexColors: true });
  hull.add(part('hull'), glass, lamps, doorF, doorB, steering);
  const wheels = new InstancedMesh(tyre.geometry, M.soft, 4); wheels.frustumCulled = false; root.add(hull, wheels);

  const sign = board([{ t: 'पाइभर्स  π', size: 0.3, ne: true }], { w: 1.9, h: 0.36, bg: C.night, fg: C.glow, px: 128 }); sign.position.set(0, 2.88, 4.31); hull.add(sign);
  const back = board([{ t: 'फेरि भेटौंला', size: 0.24, ne: true }], { w: 1.5, h: 0.3, bg: C.lali, fg: C.snow, px: 128 }); back.position.set(-0.2, 1.38, -4.12); back.rotation.y = Math.PI; hull.add(back);
  for (const s of [1, -1]) { const b = board([{ t: 'PiVerse', size: 0.26 }], { w: 1.5, h: 0.24, bg: C.snow, fg: C.night, px: 96 }); b.position.set(s * 1.262, 2.74, s === 1 ? -1.2 : 0); b.rotation.y = (s * Math.PI) / 2; hull.add(b); }
  const lamp = new Group(); lamp.position.set(0, 1, 4.4); root.add(lamp);
  root.traverse((o) => { o.castShadow = false; }); // it moves, and the shadows are baked: it carries its own soft one

  const col = lamps.geometry.getAttribute('color') as BufferAttribute, full = Array.from({ length: col.count }, (_, i) => new Color(col.getX(i), col.getY(i), col.getZ(i))), kind = Array.from({ length: col.count }, (_, i) => col.getW(i));
  const m = new Matrix4(), q = new Quaternion(), q2 = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), p = new Vector3(), one = new Vector3(1, 1, 1), turned = steering.quaternion.clone(), Z = new Vector3(0, 0, 1);
  const roll = (i: number, drop: number, spin: number, steer: number) => { q.setFromAxisAngle(Y, steer).multiply(q2.setFromAxisAngle(X, spin)); wheels.setMatrixAt(i, m.compose(p.set(WHEELS[i]![0], 0.5 - drop, WHEELS[i]![1]), q, one)); if (!i) { wheels.instanceMatrix.needsUpdate = true; steering.quaternion.copy(turned).multiply(q2.setFromAxisAngle(Z, steer * 5)); } };
  const now = pose(), body = springs(); let on: Road | null = null, s0 = 0, yaw = 0, off = 0, offAt = 0, yawRate = 0, shown = '';
  const self: Bus = {
    root, hull, lamp,
    doors(open) { doorB.rotation.y = -open * 1.45; doorF.rotation.y = open * 1.45; },
    at(r, s) {
      axles(r, s, now);
      const mid = 2 / WHEELBASE, x = lerp(now.front.x, now.rear.x, mid), z = lerp(now.front.z, now.rear.z, mid);
      // the same spot on another road: whatever angle it stood at there is driven out over the first metres, never corrected on the spot
      if (r !== on) { const d = yaw - now.yaw, near = on !== null && Math.hypot(x - root.position.x, z - root.position.z) < 1.5; off = near ? Math.atan2(Math.sin(d), Math.cos(d)) : 0; offAt = s; on = r; }
      const left = off * Math.max(0, 1 - Math.abs(s - offAt) / 9), was = yaw; yaw = now.yaw + left;
      const turn = Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was)); yawRate = Math.abs(s - s0) > 1e-4 && Math.abs(s - s0) < 6 ? turn / (s - s0) : 0; s0 = s;
      root.position.set(x, lerp(now.front.y, now.rear.y, mid) + 0.06, z);
      root.rotation.set(-Math.atan2(now.front.y - now.rear.y, WHEELBASE), yaw, 0, 'YXZ');
      const steer = Math.max(-0.75, Math.min(0.75, now.steer - left)); for (let i = 0; i < 4; i++) roll(i, 0, s / 0.5, i < 2 ? steer : 0);
    },
    sway(dt, speed, push = 0) {
      body.tick(dt, speed, push, yawRate * speed * speed, s0);
      hull.position.y = body.now.heave; hull.rotation.x = body.now.pitch; hull.rotation.z = body.now.roll;
    },
    from(b) {
      root.position.set(b.x, b.y, b.z); root.quaternion.set(...b.q); hull.position.y = 0; hull.rotation.set(0, 0, 0); on = null;
      b.wheels.forEach((w, i) => { roll(i, w.drop, w.spin, w.steer); });
    },
    signal(l, clock) {
      const blink = clock % 0.8 < 0.45, key = `${l.brake}${l.head}${l.left && blink}${l.right && blink}`; if (key === shown) return; shown = key;
      const lit = (k: number) => (Math.abs(k - LAMP.head) < 0.08 ? (l.head ? 1.5 : 0.85) : Math.abs(k - LAMP.tail) < 0.08 ? (l.brake ? 1.25 : 0.42) : Math.abs(k - LAMP.left) < 0.08 ? (l.left && blink ? 1.35 : 0.5) : Math.abs(k - LAMP.right) < 0.08 ? (l.right && blink ? 1.35 : 0.5) : 1);
      for (let i = 0; i < col.count; i++) { const k = lit(kind[i]!), c = full[i]!; col.setXYZ(i, Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)); } col.needsUpdate = true;
    },
  };
  self.signal({ brake: false, left: false, right: false, head: false }, 0); return self;
}
