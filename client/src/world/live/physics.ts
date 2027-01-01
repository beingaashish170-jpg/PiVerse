import R from '@dimforge/rapier3d-compat';
import { axles, pose } from '../drive.ts';
import { clamp } from '../kit.ts';
import { ROADS } from '../land.ts';
import { boxes, floorAt, type Grid } from './grid.ts';

/**
 * The solid valley: its floor as one height field, everything standing on it as boxes, both taken from the walk grid. In
 * it move the student (a capsule that is steered, not pushed: it can't fall over or be thrown), the bus (a real body on
 * four sprung wheels), the people (who only take up room) and a ball. This file knows forces; who decides them is
 * driver.ts and explore.ts. It is only fetched when someone goes for a walk.
 */
export const STEP = 1 / 60;
const WORLD = 1, BUS = 2, WALKER = 4, PEOPLE = 8, BALL = 16, EYE = 32, set = (mine: number, meets: number) => (mine << 16) | meets;
const MASS = 7800, AXLES: [number, number][] = [[1.13, 2], [-1.13, 2], [1.13, -2.55], [-1.13, -2.55]];
/** Walking, running, and how quickly a body gets going, turns and stops. */
export const PACE = { walk: 1.9, run: 4.8 };
const QUICK = 11, STOP = 15;
/** Where the children left their ball. */
const HOME = (g: Grid): [number, number, number] => [-2.6, floorAt(g, -2.6, 5.4) + 0.3, 5.4];

export type BusPose = { x: number; y: number; z: number; q: [number, number, number, number]; /** each wheel: how far it has sunk from its rest, turned and steered */ wheels: { drop: number; spin: number; steer: number }[]; speed: number };
export type Walker = { x: number; y: number; z: number; yaw: number; /** over the ground, as it really went */ speed: number; grounded: boolean };

export async function openPhysics(grid: Grid, count: number) {
  await R.init();
  const w = new R.World({ x: 0, y: -9.81, z: 0 }); w.timestep = STEP;
  { // the floor: its points are the middles of the squares
    const f = new Float32Array(grid.w * grid.h), cell = 0.5; for (let i = 0; i < grid.w; i++) for (let j = 0; j < grid.h; j++) f[i * grid.h + j] = grid.floor[j * grid.w + i]!;
    w.createCollider(R.ColliderDesc.heightfield(grid.h - 1, grid.w - 1, f, { x: (grid.w - 1) * cell, y: 1, z: (grid.h - 1) * cell }).setTranslation(grid.x0 + (grid.w * cell) / 2, 0, grid.z0 + (grid.h * cell) / 2).setFriction(1).setCollisionGroups(set(WORLD, 0xffff)));
  }
  // what the bus sweeps on its round, it clears by a hand's breadth; the half-metre squares are wider than the things in them, so those few let it by
  const sweep = new Set<number>(), way = pose(); for (let s = 0; s < ROADS.ring.len; s += 0.5) { axles(ROADS.ring, s, way); const c = Math.cos(way.yaw), n = Math.sin(way.yaw), mx = way.front.x - n * 2, mz = way.front.z - c * 2; for (let f = -4.5; f <= 4.5; f += 0.4) for (let b = -1.75; b <= 1.75; b += 0.35) sweep.add(Math.floor((mx + n * f + c * b - grid.x0) * 2) + Math.floor((mz + c * f - n * b - grid.z0) * 2) * grid.w); }
  const swept = (x: number, z: number, a: number, b: number) => { for (let i = x - a + 0.25; i < x + a; i += 0.5) for (let j = z - b + 0.25; j < z + b; j += 0.5) if (sweep.has(Math.floor((i - grid.x0) * 2) + Math.floor((j - grid.z0) * 2) * grid.w)) return true; return false; };
  for (const [x, z, a, b, low, high, top] of boxes(grid)) { // nobody climbs a low wall, but the camera looks over it
    const box = (to: number, meets: number) => w.createCollider(R.ColliderDesc.cuboid(a, (to - low) / 2, b).setTranslation(x, (low + to) / 2, z).setCollisionGroups(set(WORLD, meets)));
    box(high, 0xffff & ~(swept(x, z, a, b) ? BUS : 0) & ~(top < high ? EYE : 0)); if (top < high) box(top, EYE);
  }
  { const mx = grid.x0 + grid.w / 4, mz = grid.z0 + grid.h / 4; for (const [x, z, a, b] of [[grid.x0 + 1, mz, 0.5, grid.h / 4], [grid.x0 + grid.w / 2 - 1, mz, 0.5, grid.h / 4], [mx, grid.z0 + 1, grid.w / 4, 0.5], [mx, grid.z0 + grid.h / 2 - 1, grid.w / 4, 0.5]] as const) w.createCollider(R.ColliderDesc.cuboid(a, 60, b).setTranslation(x, 20, z).setCollisionGroups(set(WORLD, WALKER | BALL))); } // the end of the walkable valley

  /* ---------- the bus ---------- */
  const body = w.createRigidBody(R.RigidBodyDesc.dynamic().setAdditionalMassProperties(MASS, { x: 0, y: 1.0, z: -0.25 }, { x: 46000, y: 48000, z: 11000 }, { x: 0, y: 0, z: 0, w: 1 }).setCanSleep(false).setAngularDamping(0.25));
  const hull = w.createCollider(R.ColliderDesc.cuboid(1.25, 1.1, 4.1).setTranslation(0, 1.95, 0).setDensity(0).setFriction(0.3).setCollisionGroups(set(BUS, WORLD | BALL | EYE)), body);
  const car = w.createVehicleController(body); car.indexUpAxis = 1; car.setIndexForwardAxis = 2;
  AXLES.forEach(([x, z], i) => { car.addWheel({ x, y: 1, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.56, 0.5); car.setWheelSuspensionStiffness(i, 42); car.setWheelSuspensionCompression(i, 4.2); car.setWheelSuspensionRelaxation(i, 4.8); car.setWheelMaxSuspensionTravel(i, 0.3); car.setWheelMaxSuspensionForce(i, 9e4); car.setWheelFrictionSlip(i, 3.2); car.setWheelSideFrictionStiffness(i, 1); });
  const spin = [0, 0, 0, 0];

  /* ---------- the student ---------- */
  const me = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()), shape = w.createCollider(R.ColliderDesc.capsule(0.52, 0.32).setTranslation(0, 0.87, 0).setCollisionGroups(set(WALKER, 0xffff)), me);
  const feet = w.createCharacterController(0.03); feet.enableAutostep(0.48, 0.12, false); feet.enableSnapToGround(0.5); feet.setMaxSlopeClimbAngle((50 * Math.PI) / 180); feet.setMinSlopeSlideAngle((58 * Math.PI) / 180); feet.setApplyImpulsesToDynamicBodies(true); feet.setCharacterMass(55);
  const v = { x: 0, z: 0, y: 0 }, walker: Walker = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, grounded: true };

  const crowd = Array.from({ length: count }, () => { const b = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0)); w.createCollider(R.ColliderDesc.capsule(0.5, 0.3).setTranslation(0, 0.85, 0).setCollisionGroups(set(PEOPLE, WALKER | BALL)), b); return b; });
  const ball = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...HOME(grid)).setLinearDamping(0.5).setAngularDamping(0.9).setCcdEnabled(true));
  w.createCollider(R.ColliderDesc.ball(0.13).setMass(0.43).setRestitution(0.62).setFriction(0.8).setCollisionGroups(set(BALL, 0xffff)), ball);
  const eyeBall = new R.Ball(0.22);

  return {
    walker, ball: () => ({ p: ball.translation(), q: ball.rotation() }),
    /** Puts the student somewhere at once. */
    put(x: number, z: number, yaw: number) { const y = floorAt(grid, x, z) + 0.05; me.setTranslation({ x, y, z }, true); Object.assign(walker, { x, y, z, yaw, speed: 0 }); v.x = v.y = v.z = 0; },
    /** One step of the student toward (x, z), a direction no longer than 1. */
    walk(x: number, z: number, run: boolean) {
      const top = run ? PACE.run : PACE.walk, tx = x * top, tz = z * top, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), go = (x || z ? QUICK : STOP) * STEP, k = d > go ? go / d : 1; v.x += dx * k; v.z += dz * k;
      v.y = walker.grounded ? 0 : Math.max(-25, v.y - 9.81 * STEP);
      feet.computeColliderMovement(shape, { x: v.x * STEP, y: v.y * STEP, z: v.z * STEP }, undefined, set(WALKER, WORLD | BUS | PEOPLE)); // the ball is kicked, below, not stepped over
      const m = feet.computedMovement(), p = me.translation(); walker.grounded = feet.computedGrounded();
      let nx = p.x + m.x, nz = p.z + m.z; { // a bus that is already there pushes one aside, never through
        const b = body.translation(), q = body.rotation(), yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)), c = Math.cos(yaw), s = Math.sin(yaw), a = (nx - b.x) * c - (nz - b.z) * s, f = (nx - b.x) * s + (nz - b.z) * c;
        if (Math.abs(a) < 1.6 && Math.abs(f) < 4.45 && p.y < b.y + 2) { const side = Math.sign(a) * Math.min(1.62 - Math.abs(a), 0.12), out = 4.45 - Math.abs(f) < 1.6 - Math.abs(a) ? [0, Math.sign(f) * 0.12] : [side, 0]; nx += out[0]! * c + out[1]! * s; nz += -out[0]! * s + out[1]! * c; }
      }
      const real = Math.hypot(nx - p.x, nz - p.z) / STEP; me.setNextKinematicTranslation({ x: nx, y: p.y + m.y, z: nz });
      const b = ball.translation(), bx = b.x - p.x, bz = b.z - p.z; if (real > 0.5 && Math.hypot(bx, bz) < 0.5 && Math.abs(b.y - p.y) < 0.7 && bx * v.x + bz * v.z > 0) { const k = (1.1 + real * 1.15) / Math.hypot(v.x, v.z); ball.setLinvel({ x: v.x * k, y: 0.7 + real * 0.35, z: v.z * k }, true); }
      if (x || z) { const want = Math.atan2(x, z), turn = Math.atan2(Math.sin(want - walker.yaw), Math.cos(want - walker.yaw)); walker.yaw += turn * (1 - Math.exp(-STEP * 11)); }
      walker.speed += (Math.min(real, top * 1.05) - walker.speed) * 0.35; if (real < Math.hypot(v.x, v.z) * 0.5) { v.x *= 0.8; v.z *= 0.8; } // walking on against a wall is standing still
    },
    /** Where the people are: they take up room. */
    people(l: { x: number; y: number; z: number; away: boolean }[]) { l.forEach((p, i) => crowd[i]?.setNextKinematicTranslation({ x: p.x, y: p.away ? -50 : p.y, z: p.z })); },

    placeBus(x: number, y: number, z: number, yaw: number) { body.setTranslation({ x, y: y + 0.02, z }, true); body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true); },
    /** `push`: metres a second gained each second, by the engine (+) or the brakes (-). `steer`: the front wheels, plus to the left. */
    drive(push: number, steer: number, hold: boolean) {
      const go = Math.max(0, push) * MASS, stop = hold ? MASS * 0.06 : Math.max(0, -push) * MASS * STEP * 0.25;
      for (let i = 0; i < 4; i++) { car.setWheelEngineForce(i, i > 1 ? go / 2 : 0); car.setWheelBrake(i, stop); } car.setWheelSteering(0, steer); car.setWheelSteering(1, steer);
      car.updateVehicle(STEP, undefined, set(BUS, WORLD), (c) => c.handle !== hull.handle);
      for (let i = 0; i < 4; i++) spin[i]! += (car.currentVehicleSpeed() / 0.5) * STEP * (car.wheelIsInContact(i) ? 1 : 0.98);
    },
    bus(): BusPose {
      const p = body.translation(), q = body.rotation();
      return { x: p.x, y: p.y, z: p.z, q: [q.x, q.y, q.z, q.w], speed: car.currentVehicleSpeed(), wheels: AXLES.map((_, i) => ({ drop: (car.wheelSuspensionLength(i) ?? 0.5) - 0.5, spin: spin[i]!, steer: i < 2 ? (car.wheelSteering(i) ?? 0) : 0 })) };
    },
    grip: () => [0, 1, 2, 3].filter((i) => car.wheelIsInContact(i)).length,
    step() { w.step(); const p = me.translation(); walker.x = p.x; walker.y = p.y; walker.z = p.z; if (p.y < floorAt(grid, p.x, p.z) - 1.5) this.put(p.x, p.z, walker.yaw); const b = ball.translation(); if (b.y < -30) { const [x, y, z] = HOME(grid); ball.setTranslation({ x, y, z }, true); ball.setLinvel({ x: 0, y: 0, z: 0 }, true); }; },
    /** How far one can see from (x, y, z) that way before something solid, at most `far` metres: the camera stays on this side of walls. */
    clear(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) { const hit = w.castShape({ x, y, z }, { x: 0, y: 0, z: 0, w: 1 }, { x: dx, y: dy, z: dz }, eyeBall, 0, far, true, undefined, set(EYE, WORLD | BUS)); return hit ? Math.max(0.5, clamp(hit.time_of_impact, 0, far)) : far; },
    close() { w.free(); },
  };
}
export type Physics = Awaited<ReturnType<typeof openPhysics>>;
