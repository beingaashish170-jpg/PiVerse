import { Vector3 } from 'three';
import { along, AT, CENTRE_RY, KIRANA_S, NEIGHBOURS, PARK, reach, RING, ROADS } from '../land.ts';
import { TAP } from '../town.ts';

/** What there is to do in the valley, and exactly where: the people choose from this list, and the student can use it too. */
export type Act = 'sit' | 'tea' | 'buy' | 'look' | 'read' | 'pray' | 'chat' | 'bus' | 'door';
export type Role = 'pupil' | 'elder' | 'shopper' | 'walker' | 'monk';
export type Spot = {
  act: Act; x: number; z: number; /** which way one faces there */ yaw: number;
  /** a seat: how high. Its place may be one nobody can walk over (a bench): one stands before it, then sits. */
  seat?: number;
  /** who likes it here, and how much; 1 when not named */
  for?: Partial<Record<Role, number>>;
  /** bus: the stop it belongs to. chat: the two spots of one talk share a number. */
  n?: number;
};
/** A point of something that stands at (x, z) turned by `ry`. */
const from = (x: number, z: number, ry: number) => (dx: number, dz: number, turn = 0) => ({ x: x + dx * Math.cos(ry) + dz * Math.sin(ry), z: z - dx * Math.sin(ry) + dz * Math.cos(ry), yaw: ry + turn });
const S = Math.PI;

/** Where the bus stops on the ring road, in metres along it: by the square, and north of it under the old temples. */
export const STOPS = [0, reach(ROADS.ring, 11, RING.n)];
/** The door of a bus whose middle is `s` metres along the ring, and `off` metres out from it. */
export function doorAt(s: number, off: number) {
  const a = along(ROADS.ring, s + 2.95, new Vector3()), b = along(ROADS.ring, s + 2, new Vector3()), d = a.clone().sub(b).setY(0).normalize();
  return { x: a.x + d.z * (1.25 + off), z: a.z - d.x * (1.25 + off), yaw: Math.atan2(-d.z, d.x) };
}

export const SPOTS: Spot[] = (() => {
  const l: Spot[] = [], add = (act: Act, at: { x: number; z: number; yaw: number }, o: Partial<Spot> = {}) => { l.push({ act, ...at, ...o }); };
  const tea = from(...AT.tea, 0.28), office = from(...AT.office, 0.12), temple = from(...AT.temple, -0.1), medals = from(...AT.medals, -0.28), [bx, bz] = AT.boudha, [dx, dz] = AT.durbar, [cx, cz] = AT.chautari;
  for (const x of [-2.8, -1.6, 1.6, 2.8]) add('tea', tea(x, 4.3), { seat: 0.64, for: { elder: 3, walker: 2 } });
  for (const x of [-2.2, -0.6]) add('buy', tea(x, 2.9, S), { for: { monk: 0.3 } });
  add('buy', medals(-1, 3.1, S), { for: { pupil: 3, monk: 0 } }); add('look', medals(1.2, 3.6, S), { for: { pupil: 2 } });
  for (const a of [0.95, -0.55, -1.35, 2.2, -2.3, 3.1]) add('sit', { x: cx + Math.sin(a) * 3.25, z: cz + Math.cos(a) * 3.25, yaw: a }, { seat: 0.62, for: { elder: 3 } });
  for (const [x, z, ry] of [[PARK.x - 5.4, PARK.z - 0.4, 1.35], [PARK.x + 5.6, PARK.z + 0.2, -1.35]] as const) for (const k of [-0.55, 0.55]) add('sit', from(x, z, ry)(k, 0), { seat: 0.62, for: { elder: 2, walker: 2 } });
  add('read', office(-2.9, 5.3, S), { for: { pupil: 2 } }); add('read', { x: AT.fork[0], z: AT.fork[1] + 2.6, yaw: S }, { for: { walker: 2 } });
  add('look', office(2.7, 5.5, S), { for: { monk: 0 } }); add('look', from(...TAP, -0.3)(0.4, 2.8, S), { for: { shopper: 2 } });
  for (const x of [-1, 0.9]) add('pray', temple(x, 6.9, S), { for: { elder: 3, shopper: 2, pupil: 0.4, monk: 2 } });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * S * 2 + 0.2; add(i % 3 ? 'look' : 'pray', { x: bx + Math.sin(a) * 13.4, z: bz + Math.cos(a) * 13.4, yaw: a + S }, { for: { monk: 5, pupil: 0.3 } }); } // round the great stupa
  add('look', { x: dx - 2, z: dz + 5, yaw: S + 0.5 }, { for: { walker: 3 } }); add('pray', { x: dx - 7, z: dz + 5.4, yaw: S }, { for: { walker: 2, elder: 2 } }); add('look', { x: dx - 7.6, z: dz + 7, yaw: S - 0.4 }, { for: { pupil: 2 } });
  const shop = (s: number, off: number, n: number) => { const p = along(ROADS.ring, s, new Vector3()), q = along(ROADS.ring, s + 1, new Vector3()).sub(p).setY(0).normalize(); for (let i = 0; i < n; i++) add('buy', { x: p.x + q.z * off + q.x * (i * 1.3 - 0.6), z: p.z - q.x * off + q.z * (i * 1.3 - 0.6), yaw: Math.atan2(q.z, -q.x) }, { for: { shopper: 4, monk: 0.3 } }); };
  shop(KIRANA_S, 4.7, 2); shop(ROADS.ring.len * 0.36, 4.6, 1);
  // two and two, for a talk
  [[-1.5, 8.7], [6.6, 6.2], [11, -2.6], [-7.4, -4.4], [3.4, 31], [14, -35], [-3, -58.6]].forEach(([x, z], n) => { for (const s of [-1, 1]) add('chat', { x: x! + s * 0.5, z: z!, yaw: (-s * S) / 2 }, { n, for: { pupil: 2, monk: 0.5 } }); });
  STOPS.forEach((s, n) => { for (let i = 0; i < 3; i++) { const d = doorAt(s - 1.6 - i * 1.1, 2.1); add('bus', { x: d.x, z: d.z, yaw: d.yaw + S }, { n, for: { walker: 3, pupil: 1.5 } }); } });
  // through a door: home, work, class
  for (const [x, z, ry, o] of NEIGHBOURS) { const d = o.d ?? 4.6, n = Math.max(2, Math.round((o.w ?? 5.4) / 2)), w = o.w ?? 5.4, k = Math.floor((n - 1) / 2); add('door', from(x, z, ry)(-w / 2 + 1.05 + ((w - 2.1) * k) / (n - 1), d / 2 + 1.3, S)); }
  return l;
})();

/** The places a student can walk into, and the page each one is. */
export type Way = { id: 'tea' | 'medals' | 'office' | 'tickets' | 'training' | 'gate' | 'board'; x: number; z: number; r: number };
export const WAYS: Way[] = [
  { id: 'tea', ...from(...AT.tea, 0.28)(-0.9, 2.9), r: 3.6 }, { id: 'medals', ...from(...AT.medals, -0.28)(0, 3.4), r: 2.4 }, { id: 'office', ...from(...AT.office, 0.12)(0, 4.8), r: 2.2 },
  { id: 'tickets', x: -3.6, z: 18.2, r: 2.2 }, { id: 'training', ...from(...AT.centre, CENTRE_RY)(0, 5), r: 5 }, { id: 'gate', x: AT.gate[0], z: AT.gate[1] + 0.6, r: 2.8 }, { id: 'board', x: AT.view[0] + 0.5, z: AT.view[1] + 1, r: 3 },
].map(({ id, x, z, r }) => ({ id, x, z, r }) as Way);
