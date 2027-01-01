import { Vector3 } from 'three';
import { bend, WHEELBASE } from '../drive.ts';
import { clamp } from '../kit.ts';
import { along, ROADS } from '../land.ts';
import type { Physics } from './physics.ts';
import { STOPS } from './places.ts';
import type { Vehicle } from './people.ts';

/**
 * The driver of the bus on its rounds. He has a wheel and two pedals, nothing else: where the bus goes is up to its tyres
 * (physics.ts). He looks down the road, slows for a bend before he is in it, stops for anyone in the way, and pulls in at
 * every stop until the last one is on.
 */
const ring = ROADS.ring, CRUISE = 8.5, PULL = 1.7, BRAKE = 2.2, HARD = 6, GRIP = 2.4;
const round = (s: number) => ((s % ring.len) + ring.len) % ring.len;
export type Lights = { brake: boolean; left: boolean; right: boolean };

export function driver(ph: Physics, start = STOPS[0]!) {
  const p = new Vector3(), a = new Vector3(), b = new Vector3(), fwd = { x: 0, z: 1 };
  let s = start, steer = 0, held = 0, shut = 0, stop = 0, at = 0, doors = 0, off = 0, before = 0;
  along(ring, s, p); along(ring, s + 1, a); along(ring, s - 1, b); ph.placeBus(p.x, p.y + 0.08, p.z, Math.atan2(a.x - b.x, a.z - b.z));
  const lights: Lights = { brake: true, left: false, right: false };
  const vehicle: Vehicle = { x: p.x, z: p.z, yaw: 0, speed: 0, half: [1.25, 4.1], open: -1, will(t, o) { const v = held > 0 && vehicle.open >= 0 && at < held - 3 ? 0 : Math.max(vehicle.speed, 2.5); along(ring, s + v * t, a); o[0] = a.x; o[1] = a.z; return o; } };
  return {
    vehicle, lights,
    /** 0 shut, 1 open */ get doors() { return doors; }, get s() { return s; }, /** metres from the middle of the road */ get off() { return off; },
    /** `others`: everyone who might be in the way. `busy`: someone is on the steps. */
    step(dt: number, others: { x: number; z: number; vx: number; vz: number }[], busy: boolean) {
      const pose = ph.bus(), v = pose.speed, [qx, qy, qz, qw] = pose.q; fwd.x = 2 * (qx * qz + qw * qy); fwd.z = 1 - 2 * (qx * qx + qy * qy); const yaw = Math.atan2(fwd.x, fwd.z);
      // where on the road: it only moves on
      let d = Infinity, next = s; for (let k = -1; k <= 2; k += 0.1) { along(ring, round(s + k), p); const e = Math.hypot(p.x - pose.x, p.z - pose.z); if (e < d) { d = e; next = s + k; } } s = round(next); off = d;

      // the wheel: the front axle follows the road a little to the outside of a bend, so that the rear one cuts in no further than the front swings out
      const far = 2.4 + Math.max(0, v) * 0.4, fx = pose.x + fwd.x * 2, fz = pose.z + fwd.z * 2, wide = clamp(bend(ring, s + 1) * (WHEELBASE * WHEELBASE) / 2, -0.9, 0.9); along(ring, round(s + 2 + far), p); along(ring, round(s + 1.5 + far), a);
      const ux = (p.x - a.x) * 2, uz = (p.z - a.z) * 2, turn = Math.atan2(p.x - uz * wide - fx, p.z + ux * wide - fz) - yaw, want = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.72, 0.72); steer += clamp(want - steer, -dt * 1.1, dt * 1.1);

      // the pedals: as fast as the next bends, the next stop and whoever is ahead allow
      let goal = CRUISE, hard = false; for (let k = 0; k < 26; k += 2) goal = Math.min(goal, Math.sqrt(GRIP / Math.max(1e-3, Math.abs(bend(ring, s + k))) + 2 * BRAKE * 0.7 * Math.max(0, k - 2)));
      const left = round(STOPS[stop]! - s), gap = left > ring.len - 3 ? 0 : left; goal = Math.min(goal, Math.sqrt(2 * BRAKE * 0.6 * Math.max(0, gap - 0.15)));
      let block = Infinity; for (const o of others) for (const t of [0, 0.7, 1.4]) { // in the lane now, or about to be
        const ox = o.x + o.vx * t - pose.x, oz = o.z + o.vz * t - pose.z, ahead = ox * fwd.x + oz * fwd.z; if (ahead < 2 || ahead > 24) continue;
        along(ring, round(s + ahead), p); if (Math.hypot(p.x - (o.x + o.vx * t), p.z - (o.z + o.vz * t)) < 1.25 + 0.55) block = Math.min(block, ahead - 4.1);
      }
      if (block < 22) { const room = Math.max(0, block - 2.2), safe = room < 0.5 ? 0 : Math.sqrt(2 * BRAKE * 0.8 * room); if (safe < goal) goal = safe; hard = v > 0.5 && (v * v) / (2 * Math.max(0.1, room)) > BRAKE * 1.3; }

      const standing = Math.abs(v) < 0.12;
      if (!held && gap < 0.9 && standing) { held = 9; at = 0; }
      if (held) { // at the stop: open, wait for everyone, shut, look, go
        at += dt; if (busy && at > held - 2.4) held = Math.min(26, at + 2.4); const open = at > 0.6 && at < held - 1.4; doors = clamp(doors + (open ? dt : -dt) / 0.9); vehicle.open = doors > 0.9 && at < held - 2 ? stop : -1; goal = 0;
        if (at > held && doors === 0 && block > 5) { held = 0; stop = (stop + 1) % STOPS.length; shut = 2.4; } else if (at > held + 3) { held = 9; at = 0; } // someone leans on the bus: the door opens again
      }
      shut = Math.max(0, shut - dt);
      const push = goal < 0.05 && v < 0.5 ? -BRAKE : clamp((goal - v) * 1.9, hard ? -HARD : -BRAKE * 1.25, PULL * (1 - 0.45 * (v / CRUISE))), park = goal < 0.05 && Math.abs(v) < 0.35;
      ph.drive(push, steer, park);
      before += (push - before) * Math.min(1, dt * 8); lights.brake = park || before < -0.35;
      const ahead = bend(ring, s + 9); lights.left = (gap > 0.1 && gap < 24) || shut > 0 || ahead > 0.05; lights.right = !lights.left && ahead < -0.05;
      Object.assign(vehicle, { x: pose.x, z: pose.z, yaw, speed: Math.max(0, v) });
    },
  };
}
export type Driver = ReturnType<typeof driver>;
