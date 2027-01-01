import { Group, Vector3, type Object3D } from 'three';
import type { Bus } from '../bus';
import type { Cast, Look, Person, Pose } from './cast';
import { floorAt, NO, unpack, type Grid } from './grid';
import { buildPeople, type Around, type Doing } from './people';
import { SPOTS, type Role } from './places';
import type { Props } from './props';

/** Brings the people's lives (people.ts) onto the screen: who they are, where they stand, and what their bodies do. */
const WHO: [Look, Role][] = [['schoolgirl', 'pupil'], ['grandma', 'elder'], ['sari', 'shopper'], ['trekker', 'walker'], ['monk', 'monk'], ['schoolboy', 'pupil'], ['porter', 'walker'], ['newar', 'shopper'], ['bahun', 'elder'], ['office', 'walker'], ['hoodie', 'pupil'], ['gurung', 'shopper'], ['madhesi', 'walker'], ['monk', 'monk'], ['schoolgirl', 'pupil'], ['schoolboy', 'pupil'], ['grandma', 'elder']];
const DOES: Record<Doing, Pose> = { idle: 'idle', walking: 'walk', running: 'walk', waiting: 'idle', 'sitting down': 'sitdown', sitting: 'sit', 'standing up': 'standup', buying: 'reach', looking: 'look', reading: 'look', praying: 'pray', talking: 'talk', drinking: 'drink', 'going in': 'walk', inside: 'idle', 'coming out': 'walk', boarding: 'walk', aboard: 'sit', 'getting off': 'walk' };
const RIDE = new Vector3();

export async function loadGrid(rich: boolean): Promise<Grid> {
  const r = await fetch(`/models/walk-${rich ? 'rich' : 'lite'}.bin`); if (!r.ok) throw new Error(`no walk map: ${r.status}`);
  const head = await r.arrayBuffer(), zipped = new Uint8Array(head, 0, 2)[0] === 0x1f; // a server may have unpacked it already
  return unpack(zipped ? await new Response(new Blob([head]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : head);
}

/** `posts`: where somebody stands all day, so that nobody walks through them. */
export function openVillage(grid: Grid, cast: Cast, rich: boolean, me: string, posts: { x: number; z: number }[], props: Props) {
  for (const p of posts) for (let dx = -0.5; dx <= 0.5; dx += 0.5) for (let dz = -0.5; dz <= 0.5; dz += 0.5) { const i = Math.floor((p.x + dx - grid.x0) * 2), j = Math.floor((p.z + dz - grid.z0) * 2); grid.walk[j * grid.w + i] = NO; }
  const who = WHO.filter(([l]) => l !== me).slice(0, rich ? 16 : 9), people = buildPeople(grid, SPOTS, who.map(([look, role]) => ({ look, role }))), group = new Group();
  const bodies: Person[] = people.souls.map((s) => { const p = cast.person(s.look as Look); p.root.scale.multiplyScalar(0.97 + ((s.id * 37) % 7) / 100); group.add(p.root); return p; });
  const skip = bodies.map(() => 0);
  return {
    grid, people, group,
    /** `bus`: whose seats those aboard sit on, when it can be looked into. */
    tick(dt: number, w: Around, eye: Vector3, still: boolean, bus: Bus | null, visible: (o: Vector3) => boolean) {
      people.step(dt, w);
      people.souls.forEach((s, i) => {
        const b = bodies[i]!, riding = s.doing === 'aboard' && bus !== null; b.root.visible = !s.away || riding;
        if (!b.root.visible) return;
        const home: Object3D = riding ? bus!.hull : group; if (b.root.parent !== home) home.add(b.root);
        if (riding) { const k = i % 10; b.root.position.copy(RIDE.set(k % 2 ? -0.72 : 0.72, 0.72, -3.26 + Math.floor(k / 2) * 0.92)); b.root.rotation.y = 0; } else { b.root.position.set(s.x, s.y, s.z); b.root.rotation.y = s.yaw; }
        b.pose = s.doing === 'talking' && !s.says ? 'idle' : DOES[s.doing]; b.speed = s.speed; if (b.pose === 'walk' && s.speed < 0.12) b.pose = 'idle';
        if (s.doing === 'going in' || s.doing === 'coming out') props.door(s.goal!.x - Math.sin(s.goal!.yaw + Math.PI) * 1.24, s.y + 0.35, s.goal!.z - Math.cos(s.goal!.yaw + Math.PI) * 1.24, s.goal!.yaw + Math.PI);
        // whoever waits for the bus looks out for it, and everyone glances at a student close by
        let look = 0; if (w.me && !s.seat && s.doing !== 'praying') { const dx = w.me.x - s.x, dz = w.me.z - s.z; if (dx * dx + dz * dz < 9) { const a = Math.atan2(dx, dz) - s.yaw, t = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(t) < 1.4) look = t * 0.7; } } b.look = look;
        // far away or out of sight a body moves less often
        const d = b.root.position.distanceToSquared(eye), every = riding ? 2 : !visible(b.root.position) ? 12 : d > 3600 ? 4 : d > 1200 ? 2 : 1;
        if (++skip[i]! >= every) { b.tick(dt * skip[i]!, still, d < (rich ? 500 : 110)); skip[i] = 0; }
      });
      props.tick(dt, people.souls);
    },
    /** What the student can do here: the nearest free seat, glass of tea or place to pray. */
    spotNear(x: number, z: number, r = 1.5) { let best: (typeof SPOTS)[number] | null = null, d = r; for (const s of people.spots) if (s.act === 'sit' || s.act === 'tea') { const k = Math.hypot(s.x - x, s.z - z); if (k < d && !people.souls.some((a) => a.goal === s)) { d = k; best = s; } } return best; },
    floor: (x: number, z: number) => floorAt(grid, x, z),
  };
}
export type Village = ReturnType<typeof openVillage>;
