import { clamp } from '../kit.ts';
import { doorAt, STOPS, type Act, type Role, type Spot } from './places.ts';
import { floorAt, kindAt, nearest, NO, ROAD, route, type Grid, type P2, type Ring } from './grid.ts';

/**
 * The lives of the people in the valley. Each one picks something to do that suits them, finds the way there, waits at
 * the road for the bus to pass, gives way to whoever comes toward them, does it, and thinks of something else. Nothing
 * here draws (cast.ts does); live.check.ts lets a day go by and watches that nobody walks through a wall.
 */
export type Doing = 'idle' | 'walking' | 'running' | 'waiting' | 'sitting down' | 'sitting' | 'standing up' | 'buying' | 'looking' | 'reading' | 'praying' | 'talking' | 'drinking' | 'going in' | 'inside' | 'coming out' | 'boarding' | 'aboard' | 'getting off';
export type Soul = {
  id: number; look: string; role: Role; x: number; y: number; z: number; yaw: number; /** metres a second, over the ground */ speed: number;
  doing: Doing; /** not to be seen: indoors, or on the bus */ away: boolean;
  /** talking: is it their turn? */ says: boolean;
  /** hips above the ground they stand on, when seated */ seat: number;
  pace: number; path: P2[]; k: number; goal: Spot | null; until: number; mate: Soul | null; last: Spot | null;
  tried: number; markX: number; markZ: number; markT: number; fromX: number; fromZ: number; began: number; off: number;
};
/** A vehicle, as someone on foot sees it. `will` is where its middle expects to be in t seconds. */
export type Vehicle = { x: number; z: number; yaw: number; speed: number; /** half its width and length */ half: [number, number]; will: (t: number, o: P2) => P2; /** the stop it stands at with its door open, or -1 */ open: number };
export type Around = { /** the student, when on foot */ me: { x: number; z: number; speed: number } | null; vehicles: Vehicle[]; /** where the camera is */ eye: { x: number; z: number } };

const R = 0.34, NEAR = 62, turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** How long things take, in seconds: shortest and longest. */
const LAST: Record<Act, [number, number]> = { sit: [14, 40], tea: [18, 45], buy: [7, 15], look: [4, 11], read: [6, 14], pray: [6, 12], chat: [10, 26], bus: [20, 50], door: [10, 30] };
const DOES: Record<Act, Doing> = { sit: 'sitting', tea: 'drinking', buy: 'buying', look: 'looking', read: 'reading', pray: 'praying', chat: 'talking', bus: 'waiting', door: 'going in' };
const q: P2 = [0, 0];

/** Is this point within `m` metres of a vehicle that stands at (x, z)? */
const inside = (v: Vehicle, x: number, z: number, yaw: number, px: number, pz: number, m: number) => { const dx = px - x, dz = pz - z, c = Math.cos(yaw), s = Math.sin(yaw); return Math.abs(dx * c - dz * s) < v.half[0] + m && Math.abs(dx * s + dz * c) < v.half[1] + m; };
/** Would going on like this bring one against its side? Who already stands that close may still walk away from it. */
const touches = (v: Vehicle, x: number, z: number, vx: number, vz: number) => [0.12, 0.35].some((t) => inside(v, v.x + Math.sin(v.yaw) * v.speed * t, v.z + Math.cos(v.yaw) * v.speed * t, v.yaw, x + vx * t, z + vz * t, 0.25)) && (x - v.x) * vx + (z - v.z) * vz < 0;
/** Will a vehicle come by this stretch in the next `t` seconds? */
function coming(vs: Vehicle[], ax: number, az: number, bx: number, bz: number, t: number) {
  for (const v of vs) for (let k = 0; k <= t; k += 0.3) { v.will(k, q); const dx = bx - ax, dz = bz - az, u = clamp(((q[0] - ax) * dx + (q[1] - az) * dz) / (dx * dx + dz * dz || 1)); if (Math.hypot(ax + dx * u - q[0], az + dz * u - q[1]) < v.half[1] + 0.9) return true; }
  return false;
}

export function buildPeople(grid: Grid, all: Spot[], cast: { look: string; role: Role }[], rnd: () => number = Math.random) {
  const within = (a: number, b: number) => a + rnd() * (b - a), taken = new Map<Spot, Soul>();
  /** Only the spots one can really walk up to, each with the place to stand at. */
  const spots = all.filter((s) => { const p = nearest(grid, s.x + (s.seat ? Math.sin(s.yaw) * 0.6 : 0), s.z + (s.seat ? Math.cos(s.yaw) * 0.6 : 0), s.seat || s.act === 'door' ? 2 : 1.4); if (p) stand.set(s, p); return p !== null; });
  const souls: Soul[] = cast.map((c, id) => {
    const s = spots[(id * 7) % spots.length]!, [x, z] = nearest(grid, stand.get(s)![0] + within(-3, 3), stand.get(s)![1] + within(-3, 3)) ?? stand.get(s)!;
    return { id, ...c, x, z, y: floorAt(grid, x, z), yaw: within(0, 6), speed: 0, doing: 'idle', away: false, says: false, seat: 0, pace: c.role === 'elder' ? within(0.85, 1.05) : c.role === 'pupil' ? within(1.35, 1.6) : within(1.15, 1.45), path: [], k: 0, goal: null, until: within(0, 6), mate: null, last: null, tried: 0, markX: x, markZ: z, markT: 0, fromX: x, fromZ: z, began: 0, off: -1 };
  });
  let t = 0, routed = 0, tick = 0;

  const free = (a: Soul) => { if (a.goal && taken.get(a.goal) === a) taken.delete(a.goal); a.last = a.goal; a.goal = null; };
  const part = (a: Soul) => { const b = a.mate; a.mate = null; a.says = false; if (b?.mate === a) { b.mate = null; b.says = false; if (b.doing === 'talking') b.until = t + within(0.4, 1.6); } };
  const does = (a: Soul, d: Doing, secs: number) => { a.doing = d; a.until = t + secs; a.began = t; a.fromX = a.x; a.fromZ = a.z; a.speed = 0; };

  /** Sets off for a spot. False: there is no way, or too many already asked this moment. */
  function go(a: Soul, s: Spot, shun: Ring[] = []) {
    if (routed) return false; routed++;
    const p = route(grid, [a.x, a.z], stand.get(s)!, shun); if (!p) return false;
    a.goal = s; taken.set(s, a); a.path = p; a.k = Math.min(1, p.length - 1); a.doing = 'walking'; a.markT = t; a.markX = a.x; a.markZ = a.z; return true;
  }
  function choose(a: Soul) {
    if (routed) return; // one way is worked out at a time, so no frame is ever held up
    free(a); let sum = 0;
    const like = spots.map((s) => { // near things are likelier than far ones, and never the same thing twice
      let w = taken.has(s) || s === a.last ? 0 : (s.for?.[a.role] ?? 1); const d = Math.hypot(s.x - a.x, s.z - a.z); w *= d < 3 ? 0.2 : 1 / (1 + (d / 34) ** 2);
      if (s.act === 'chat') { const other = souls.find((b) => b !== a && b.goal?.act === 'chat' && b.goal.n === s.n); w *= other ? 7 : 0.6; } return (sum += w); });
    const x = rnd() * sum, s = spots[like.findIndex((w) => w >= x)];
    if (!s || !go(a, s)) { free(a); does(a, 'idle', within(1, 3)); }
  }
  function arrive(a: Soul) {
    const s = a.goal!; a.tried = 0;
    if (s.act === 'chat') { const b = souls.find((o) => o !== a && o.goal?.act === 'chat' && o.goal.n === s.n && o.doing === 'looking' && !o.mate); if (b) { talk(a, b, within(...LAST.chat)); return; } does(a, 'looking', 22); return; }
    if (s.seat) { does(a, 'sitting down', 1.1); return; }
    does(a, DOES[s.act], s.act === 'door' ? 0.9 : within(...LAST[s.act]));
  }
  function talk(a: Soul, b: Soul, secs: number) { a.mate = b; b.mate = a; does(a, 'talking', secs); does(b, 'talking', secs + 0.5); a.says = true; b.says = false; }

  /** One pace along the way, past whoever is in it. */
  function walk(a: Soul, dt: number, w: Around, near: boolean) {
    let p = a.path[a.k]!; let dx = p[0] - a.x, dz = p[1] - a.z, d = Math.hypot(dx, dz); const last = a.k === a.path.length - 1;
    if (d < (last ? 0.18 : 0.45)) { if (last) { a.speed = 0; arrive(a); return; } p = a.path[++a.k]!; dx = p[0] - a.x; dz = p[1] - a.z; d = Math.hypot(dx, dz); }
    const on = kindAt(grid, a.x, a.z) === ROAD; let v = a.pace;
    // the road: look first, then cross without dawdling
    if (!on) {
      const look = Math.min(d, 1.3), ux = dx / d, uz = dz / d;
      if (kindAt(grid, a.x + ux * look, a.z + uz * look) === ROAD) {
        let far = look; while (far < 12 && kindAt(grid, a.x + ux * far, a.z + uz * far) === ROAD) far += 0.5;
        if (coming(w.vehicles, a.x, a.z, a.x + ux * far, a.z + uz * far, far / v + 1.6)) { a.doing = 'waiting'; a.until = t + 0.5; a.speed = 0; const c = w.vehicles[0]!; a.yaw = turnTo(a.yaw, Math.atan2(c.x - a.x, c.z - a.z), 0.3); a.markT = t; return; }
      }
    } else if (coming(w.vehicles, a.x, a.z, a.x, a.z, 3)) v = Math.max(2.9, v); // it is closer than they thought
    if (last) v = Math.min(v, 0.35 + d * 1.5);
    a.doing = v > 2 ? 'running' : 'walking';

    let best = Math.atan2(dx, dz), go_ = v;
    if (near) { // look a little way ahead along a few directions, and take the one that is clear and nearly right
      const want = best; let low = Infinity; go_ = 0;
      const others: [number, number, number, number, number][] = []; for (const b of souls) if (b !== a && !b.away && Math.abs(b.x - a.x) < 4 && Math.abs(b.z - a.z) < 4) others.push([b.x - a.x, b.z - a.z, Math.sin(b.yaw) * b.speed, Math.cos(b.yaw) * b.speed, R]);
      if (w.me && Math.hypot(w.me.x - a.x, w.me.z - a.z) < 4) others.push([w.me.x - a.x, w.me.z - a.z, 0, 0, 0.42]);
      for (const turn of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.6, -1.6, 2.4]) for (const k of [1, 0.45]) {
        const h = want + turn, vx = Math.sin(h) * v * k, vz = Math.cos(h) * v * k, ahead = Math.min(d, 0.3 + v * k * 0.35);
        if (!kindAt(grid, a.x + Math.sin(h) * ahead, a.z + Math.cos(h) * ahead) || !kindAt(grid, a.x + Math.sin(h) * 0.15, a.z + Math.cos(h) * 0.15)) continue;
        if (w.vehicles.some((c) => touches(c, a.x, a.z, vx, vz) || (inside(c, c.x, c.z, c.yaw, a.x + vx * 0.6, a.z + vz * 0.6, 0.55) && !inside(c, c.x, c.z, c.yaw, a.x, a.z, 0.5)))) continue;
        let soon = 9; for (const [ox, oz, ux, uz, r] of others) { const rx = vx - ux, rz = vz - uz, rv = rx * rx + rz * rz, tt = rv ? clamp((ox * rx + oz * rz) / rv, 0, 2.6) : 0, gap = Math.hypot(ox - rx * tt, oz - rz * tt); if (gap < R + r + 0.1) soon = Math.min(soon, gap < Math.hypot(ox, oz) - 0.02 ? tt : 9); }
        const c = Math.abs(turn) * 1.1 + (1 - k) * 1.4 + (turn < 0 ? 0.06 : 0) + (soon < 2.6 ? 2.6 / (soon + 0.35) : 0); // both step to their left: then they pass
        if (c < low) { low = c; best = h; go_ = v * k; }
      }
      if (low === Infinity || low > 7) go_ = 0;
    }
    a.speed += clamp(go_ - a.speed, -dt * 5, dt * 2.6); a.yaw = turnTo(a.yaw, best, 1 - Math.exp(-dt * 9));
    const nx = a.x + Math.sin(best) * a.speed * dt, nz = a.z + Math.cos(best) * a.speed * dt; if (kindAt(grid, nx, nz)) { a.x = nx; a.z = nz; } else a.speed *= 0.5;
    if (t - a.markT > 2.4) { // getting nowhere: another way round, then another idea
      if (Math.hypot(a.x - a.markX, a.z - a.markZ) < 0.5) { if (++a.tried > 2) { a.tried = 0; free(a); does(a, 'idle', within(0.5, 2)); return; } if (!routed) { const s = a.goal!; if (!go(a, s, [{ x: a.x + Math.sin(a.yaw) * 1.1, z: a.z + Math.cos(a.yaw) * 1.1, r: 1.1 }])) a.markT = t; } }
      else { a.markT = t; a.markX = a.x; a.markZ = a.z; }
    }
  }
  /** From here to there without looking: onto a bench, through a door, up the steps of the bus. */
  const slide = (a: Soul, x: number, z: number, secs: number) => { const k = clamp((t - a.began) / secs); a.x = a.fromX + (x - a.fromX) * k; a.z = a.fromZ + (z - a.fromZ) * k; return k >= 1; };

  function live(a: Soul, dt: number, w: Around, near: boolean) {
    const s = a.goal;
    switch (a.doing) {
      case 'walking': case 'running': walk(a, dt, w, near); break;
      case 'sitting down': { const k = clamp((t - a.began) / 1.1); slide(a, s!.x, s!.z, 1.1); a.yaw = turnTo(a.yaw, s!.yaw, 0.15); a.seat = (s!.seat ?? 0) * k; if (k >= 1) does(a, DOES[s!.act], within(...LAST[s!.act])); break; }
      case 'sitting': case 'drinking': if (t > a.until) does(a, 'standing up', 1); break;
      case 'standing up': { const [x, z] = stand.get(s!)!, k = clamp(t - a.began); slide(a, x, z, 1); a.seat = (s!.seat ?? 0) * (1 - k); if (k >= 1) { a.seat = 0; free(a); does(a, 'idle', within(0.3, 1.6)); } break; }
      case 'talking': {
        const b = a.mate; if (!b || t > a.until) { part(a); free(a); does(a, 'idle', within(0.3, 1.2)); break; }
        a.yaw = turnTo(a.yaw, Math.atan2(b.x - a.x, b.z - a.z), 1 - Math.exp(-dt * 6)); a.says = (Math.floor((t + Math.min(a.id, b.id) * 1.7) / 3.1) % 2 === 0) === a.id < b.id; break; // they take turns
      }
      case 'waiting': {
        if (s?.act !== 'bus' || a.path.length - 1 > a.k || Math.hypot(a.x - stand.get(s)![0], a.z - stand.get(s)![1]) > 0.6) { a.speed = 0; if (t > a.until) { a.doing = 'walking'; a.markT = t; } break; } // at the kerb
        a.yaw = turnTo(a.yaw, s.yaw, 1 - Math.exp(-dt * 5)); const bus = w.vehicles.find((v) => v.open === s.n);
        if (bus && souls.every((b) => b.doing !== 'boarding' && b.doing !== 'getting off')) does(a, 'boarding', 9); else if (t > a.until && !bus) { free(a); does(a, 'idle', 0.5); } break;
      }
      case 'boarding': { const d = doorAt(STOPS[s!.n!]!, 0), ok = w.vehicles.some((v) => v.open === s!.n); if (!ok && t - a.began < 1.2) { does(a, 'waiting', 30); [a.x, a.z] = stand.get(s!)!; break; } a.speed = 1.3; a.yaw = turnTo(a.yaw, Math.atan2(d.x - a.fromX, d.z - a.fromZ), 0.2); if (slide(a, d.x, d.z, 2)) { a.away = true; a.off = (s!.n! + 1) % STOPS.length; free(a); does(a, 'aboard', 0); } break; }
      case 'aboard': { const bus = w.vehicles.find((v) => v.open === a.off); if (w.vehicles[0]) { a.x = w.vehicles[0].x; a.z = w.vehicles[0].z; } if (bus && souls.every((b) => b.doing !== 'boarding' && b.doing !== 'getting off')) { const d = doorAt(STOPS[a.off]!, 0); a.x = d.x; a.z = d.z; does(a, 'getting off', 2); a.yaw = d.yaw; a.away = false; } break; }
      case 'getting off': { const o = doorAt(STOPS[a.off]!, 2 + (a.id % 3) * 0.5), p = nearest(grid, o.x, o.z) ?? [o.x, o.z]; a.speed = 1.2; if (slide(a, p[0], p[1], 2)) does(a, 'idle', 0.4); break; }
      case 'going in': a.yaw = s!.yaw; a.speed = 1; if (slide(a, stand.get(s!)![0] + Math.sin(s!.yaw) * 1, stand.get(s!)![1] + Math.cos(s!.yaw) * 1, 0.9)) { a.away = true; does(a, 'inside', within(...LAST.door)); } break;
      case 'inside': if (t > a.until) { does(a, 'coming out', 0.9); a.away = false; } break;
      case 'coming out': { const [x, z] = stand.get(s!)!; a.yaw = s!.yaw + Math.PI; a.speed = 1; if (slide(a, x, z, 0.9)) { free(a); does(a, 'idle', 0.3); } break; }
      case 'idle': if (t > a.until) choose(a); break;
      default: if (s) a.yaw = turnTo(a.yaw, s.yaw, 1 - Math.exp(-dt * 5)); if (t > a.until) { free(a); does(a, 'idle', within(0.2, 1)); }
    }
  }

  return {
    souls, spots,
    /** The bus has gone from the picture: whoever was on it, or on its steps, is back at a stop. */
    unload() { for (const a of souls) if (['aboard', 'boarding', 'getting off'].includes(a.doing)) { const d = doorAt(STOPS[a.id % STOPS.length]!, 2.2), p = nearest(grid, d.x, d.z) ?? [d.x, d.z]; a.x = p[0]; a.z = p[1]; a.away = false; free(a); does(a, 'idle', within(0, 2)); } },
    step(dt: number, w: Around) {
      t += dt; routed = 0; tick++;
      for (const a of souls) { // whoever is far away thinks four times less often, and does not look out for the others
        const near = Math.hypot(a.x - w.eye.x, a.z - w.eye.z) < NEAR; if (!near && (tick + a.id) % 4) continue;
        live(a, near ? dt : dt * 4, w, near);
      }
      // two who meet may stop for a word
      if (tick % 40 === 0) { const a = souls[Math.floor(rnd() * souls.length)]!, b = souls.find((o) => o !== a && o.doing === 'walking' && !o.away && Math.hypot(o.x - a.x, o.z - a.z) < 2.2); if (b && a.doing === 'walking' && !a.away && kindAt(grid, a.x, a.z) !== ROAD && kindAt(grid, b.x, b.z) !== ROAD && rnd() < 0.5) { free(a); free(b); talk(a, b, within(5, 12)); } }
      // nobody stands in anybody
      const stands = (a: Soul) => !a.away && !a.seat && !['going in', 'coming out', 'boarding', 'getting off', 'sitting down', 'standing up'].includes(a.doing);
      const shift = (a: Soul, x: number, z: number) => { if (kindAt(grid, a.x + x, a.z + z) !== NO) { a.x += x; a.z += z; } };
      for (let i = 0; i < souls.length; i++) { const a = souls[i]!; if (!stands(a)) continue;
        for (let j = i + 1; j < souls.length; j++) { const b = souls[j]!; if (!stands(b)) continue; let dx = b.x - a.x; const dz = b.z - a.z, d = Math.hypot(dx, dz), in_ = 2 * R - d; if (in_ <= 0) continue; if (d < 0.01) dx = 0.01; const k = in_ / 2 / Math.max(0.01, d); shift(a, -dx * k, -dz * k); shift(b, dx * k, dz * k); }
        if (w.me) { const dx = a.x - w.me.x, dz = a.z - w.me.z, d = Math.hypot(dx, dz) || 0.01, in_ = R + 0.36 - d; if (in_ > 0) shift(a, (dx / d) * in_, (dz / d) * in_); }
      }
      for (const a of souls) if (stands(a) || a.seat > 0 || a.doing === 'getting off') { const f = a.seat ? 0.45 : 0; a.y = floorAt(grid, a.x + Math.sin(a.yaw) * f, a.z + Math.cos(a.yaw) * f); } // seated: where the feet are; // on a doorstep they keep the height they came from
    },
  };
}
export type People = ReturnType<typeof buildPeople>;
const stand = new Map<Spot, P2>();
