import {
  BackSide, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, Scene as World, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer, type Object3D,
} from 'three';
import { anchors, markSlow, stage, worldPref, type Ride, type RideEvent, type Scene, type WorldHandle } from './stage';
import { buildBus } from './bus';
import { faceTo, person, shade, type Person } from './folk';
import { clamp, easeIO, easeOut, lerp, M, smooth } from './kit';
import { AT, buildLand, ground, ROADS, type RoadId } from './land';
import { buildMountain, buildPeaks, drop, medal, summitOf, type Mountain } from './peaks';
import { ALIVE, viewOf, type Mood, type View } from './shots';
import { buildTown, DOORS, leaf, NICHES, wind } from './town';

/** The light of each hour: sky from the top to the horizon, sun, fill from sky and ground, haze. */
const LIGHT: Record<Mood, { top: string; low: string; glow: string; sun: string; power: number; from: [number, number, number]; sky: string; land: string; fill: number; haze: string; near: number; far: number }> = {
  day: { top: '#5E97E3', low: '#D6E7FA', glow: '#FFF3D6', sun: '#FFF1D8', power: 2.7, from: [-0.62, 0.86, 0.6], sky: '#CFE0FF', land: '#B5A184', fill: 1.55, haze: '#C9DDF6', near: 90, far: 560 },
  dawn: { top: '#6F86CF', low: '#FBD3BD', glow: '#FFD9A6', sun: '#FFCFA3', power: 2.5, from: [0.72, 0.42, 0.5], sky: '#CBD0F6', land: '#B08F86', fill: 1.5, haze: '#EBCDCB', near: 70, far: 520 },
  golden: { top: '#7BA8E8', low: '#FCE3CC', glow: '#FFE3B0', sun: '#FFE0B5', power: 2.75, from: [-0.5, 0.7, 0.72], sky: '#D6DEFB', land: '#B99C80', fill: 1.55, haze: '#E6DCE6', near: 80, far: 540 },
  alpine: { top: '#4F86DA', low: '#DDE8FB', glow: '#FFF6E2', sun: '#FFF0D8', power: 2.7, from: [-0.7, 0.72, 0.62], sky: '#CBDCFF', land: '#A9A3AE', fill: 1.5, haze: '#CBDCF4', near: 110, far: 600 },
};

type Cam = { eye: Vector3; at: Vector3; fov: number; shift: [number, number]; dim: number };
const RAD = Math.PI / 180;
const wait = () => new Promise<void>((r) => setTimeout(r, 0));

/** Builds the valley on this canvas and keeps it running. One of these exists for the whole visit; pages only move its camera. */
export async function openValley(canvas: HTMLCanvasElement, box: HTMLElement, reduced: boolean, giveUp: () => void) {
  const touch = matchMedia('(pointer: coarse)').matches, rich = !touch && innerWidth > 900;
  const gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = SRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.shadowMap.autoUpdate = false;
  let dpr = Math.min(devicePixelRatio || 1, rich ? 1.75 : 1.5);
  const world = new World(), cam = new PerspectiveCamera(34, 1, 0.5, 900), fog = new Fog('#fff', 90, 500);
  world.fog = fog;

  /* ---------- sky and sun ---------- */
  const U = { top: { value: new Color() }, low: { value: new Color() }, glow: { value: new Color() }, sun: { value: new Vector3() } };
  const sky = new Mesh(new SphereGeometry(700, 24, 14), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, low, glow, sun;
      void main(){ vec3 n = normalize(d); float h = clamp(n.y * 1.9 + .02, 0., 1.); vec3 c = mix(low, top, pow(h, .62));
      float s = max(dot(n, normalize(vec3(sun.x, .12, -abs(sun.z) - .5))), 0.); c = mix(c, glow, pow(s, 7.) * .55 * (1. - h)); gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
      }`.replace(' #include', '\n#include'),
  }));
  sky.renderOrder = -1; world.add(sky);
  const sun = new DirectionalLight('#fff', 2.6), hemi = new HemisphereLight('#fff', '#fff', 1.5);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(rich ? 2048 : 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
  world.add(sun, sun.target, hemi);

  /* ---------- the valley ---------- */
  const { land, clouds } = buildLand(rich); world.add(land); await wait();
  world.add(buildTown()); await wait();
  world.add(buildPeaks());
  const freeze = (o: Object3D) => o.traverse((c) => { c.updateMatrix(); c.matrixAutoUpdate = false; });
  world.updateMatrixWorld(true); world.children.forEach((c) => { if (c !== sun && c !== sun.target && c !== hemi && c !== sky) freeze(c); });
  clouds.children.forEach((c) => { c.matrixAutoUpdate = true; });

  const bus = buildBus(), busShade = shade(1.75, 4.7); bus.root.add(busShade); world.add(bus.root);
  const doors = DOORS.map((x) => {
    const [cx, cz] = AT.centre, g = new Group(); g.position.set(cx, ground(cx, cz), cz); g.rotation.y = 0.32;
    const two = [-1, 1].map((s) => { const h = new Group(), l = leaf().mesh(); if (s === 1) l.scale.x = -1; l.castShadow = false; h.add(l); h.position.set(x + s, 0.32, 2.05); g.add(h); return h; });
    world.add(g); return { two, open: 0 };
  });
  const shelf = new Group(); { const [x, z] = AT.medals; shelf.position.set(x, ground(x, z), z); shelf.rotation.y = -0.28; world.add(shelf); }
  const glint = new Group(); shelf.add(glint);

  /* ---------- the people ---------- */
  const folk = { driver: person('driver'), chiya: person('chiya'), uncle: person('uncle'), medal: person('medal'), didi: person('didi') };
  const spot = (p: Person, x: number, z: number, y = ground(x, z)) => { p.root.position.set(x, y, z); world.add(p.root); return p; };
  spot(folk.driver, -5.3, 16.6); spot(folk.chiya, -9.4, 8.6); spot(folk.uncle, 1.5, 1.02, 0.05 + ground(0, 0)); spot(folk.medal, 8.6, 7.6); spot(folk.didi, -7.4, -7.4);
  folk.uncle.pose = 'sit'; folk.uncle.root.position.set(1.4, ground(0.5, -2.5) + 0.2, 0.75); folk.uncle.root.rotation.y = 0.15;
  folk.driver.root.rotation.y = 0.35; folk.chiya.root.rotation.y = 0.35; folk.medal.root.rotation.y = -0.3; folk.didi.root.rotation.y = 0.3;
  let guide: Person | null = null, who = '';

  /* ---------- what the current page needs ---------- */
  let now: Scene = { shot: 'home' }, mountain: Mountain | null = null, mKey = '', marks = '', wins = '';
  function dress(s: Scene) {
    const g = s.guide ?? 'gurung';
    if (g !== who) { if (guide) { guide.root.traverse(drop); guide.root.removeFromParent(); } guide = person(g); who = g; world.add(guide.root); }
    const subject = s.subject ?? (now.subject || 'maths'), n = s.camps?.length ?? (mountain && s.subject === undefined ? mountain.camps.length : 8), key = `${subject}|${n}`;
    if (key !== mKey) { mountain?.dispose(); mountain = buildMountain(subject, n); world.add(mountain.group); mKey = key; marks = ''; stale = true; }
    const mk = s.camps?.join() ?? (marks || Array.from({ length: n }, (_, i) => (i < 3 ? 'done' : i === 3 ? 'current' : 'open')).join());
    if (mk !== marks) { mountain!.mark(mk.split(',') as NonNullable<Scene['camps']>); marks = mk; freeze(mountain!.group); mountain!.group.updateMatrixWorld(true); stale = true; }
    const w = (s.wins ?? Array<boolean>(6).fill(s.shot === 'deck')).join();
    if (w !== wins) { glint.children.slice().forEach((c) => { c.traverse(drop); c.removeFromParent(); }); w.split(',').forEach((on, i) => { const m = medal(on === 'true', i), [x, y] = NICHES[i]!; m.position.set(x, y + 0.02, -1.86); glint.add(m); }); wins = w; }
  }
  /** Puts the bus and the guide where this page expects them. */
  function place(s: Scene) {
    const g = guide!, stand = (x: number, z: number, look: { x: number; z: number }, pose: Person['pose'] = 'idle') => { g.root.position.set(x, ground(x, z) + 0.02, z); g.pose = pose; faceTo(g, look); };
    const end: Partial<Record<Scene['shot'], [RoadId, number]>> = { gate: ['trek', 0.955], centre: ['training', 0.93], porch: ['training', 0.93], room: ['training', 0.93], board: ['board', 0.93], stop: ['arrive', 0.31] };
    const [r, u] = end[s.shot] ?? (s.shot === 'deck' ? ['home', 1] : ['home', 1]);
    if (s.shot === 'stop') bus.at(ROADS.arrive, lerp(0.02, 0.31, clamp(s.at ?? 1))); else { bus.at(ROADS[r], u); }
    if (r === 'home') { bus.root.position.set(0, ground(0, 14) + 0.17, 14); bus.root.rotation.set(0, -Math.PI / 2, 0); }
    const v = camGoal(s);
    if (s.shot === 'camp' || s.shot === 'level') {
      const i = s.camp ?? 0, c = mountain!.camps[Math.min(i, mountain!.camps.length - 1)]!, home = new Vector3(c.x + (s.shot === 'camp' ? 0.6 : 0.2), c.y + 0.12, c.z + 2.05);
      if (s.shot === 'level' && s.climbed !== undefined && s.climbed < 1) g.root.position.copy(mountain!.on(i, lerp(0.8, 1, s.climbed))).setY(mountain!.on(i, lerp(0.8, 1, s.climbed)).y + 0.18); else g.root.position.copy(home);
      g.pose = s.climbed === 1 ? 'cheer' : 'idle'; faceTo(g, v.eye);
    } else if (s.shot === 'stop') stand(37.2, 41.6, v.eye, s.at === 1 ? 'wave' : 'idle');
    else if (s.shot === 'gate') stand(1.2, -58.6, v.eye, 'wave');
    else if (s.shot === 'mountain') { g.root.position.copy(mountain!.on(Math.max(0, marks.split(',').indexOf('current')), 1)); g.pose = 'idle'; faceTo(g, v.eye); }
    else if (s.shot === 'centre' || s.shot === 'porch' || s.shot === 'room') { const d = DOORS[s.pick ?? 1]! + 1.7, c = Math.cos(0.32), n = Math.sin(0.32), [x, z] = AT.centre; g.root.position.set(x + d * c + 4.3 * n, ground(x, z) + 0.38, z - d * n + 4.3 * c); g.pose = s.shot === 'centre' ? 'wave' : 'idle'; faceTo(g, v.eye); }
    else if (s.shot === 'board') { stand(43.5, -49.5, { x: 80, z: -160 }); }
    else if (s.shot === 'tea') stand(-12.6, 7.6, v.eye); else if (s.shot === 'medals') stand(14.6, 6.6, v.eye); else if (s.shot === 'office') stand(-10.6, -8.2, v.eye); else if (s.shot === 'rest') stand(3.4, 1.8, v.eye, 'wave');
    else stand(2.6, 17.2, { x: 1, z: 40 }, s.shot === 'home' ? 'wave' : 'idle');
    folk.uncle.root.visible = true;
  }

  /* ---------- camera ---------- */
  let W = 1, Hh = 1;
  const tall = () => W / Hh < 0.85;
  const here: Cam = { eye: new Vector3(0, 14, 50), at: new Vector3(), fov: 34, shift: [0, 0], dim: 0 };
  let from: Cam = { ...here }, to: Cam = here, t0 = 0, dur = 0, mood: Mood = 'day', lit: View['lit'] = [0, 0, 0, 36], moodFrom = LIGHT.day, moodT = 1;
  function eyeOf(v: View): Cam {
    const need = v.wide / 2 / (Math.tan((v.fov * RAD) / 2) * (W / Hh)), d = Math.max(v.far, need), c = Math.cos(v.pitch * RAD);
    const eye = new Vector3(v.at.x + Math.sin(v.yaw * RAD) * c * d, v.at.y + Math.sin(v.pitch * RAD) * d, v.at.z + Math.cos(v.yaw * RAD) * c * d);
    eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 1.7);
    return { eye, at: v.at, fov: v.fov, shift: v.shift, dim: 0 };
  }
  const camGoal = (s: Scene) => { const v = viewOf(s, tall(), mountain), c = eyeOf(v); c.dim = s.dim ? 1 : 0; return c; };
  const copy = (c: Cam): Cam => ({ eye: c.eye.clone(), at: c.at.clone(), fov: c.fov, shift: [...c.shift], dim: c.dim });
  let stale = true, first = true, placed = true;
  function light(k: number) { // from the old hour to the new one
    const a = moodFrom, b = LIGHT[mood], c = (o: Color, x: string, y: string) => { o.set(x).lerp(tint.set(y), k); };
    c(U.top.value, a.top, b.top); c(U.low.value, a.low, b.low); c(U.glow.value, a.glow, b.glow); c(sun.color, a.sun, b.sun); c(hemi.color, a.sky, b.sky); c(hemi.groundColor, a.land, b.land); c(fog.color, a.haze, b.haze);
    sun.intensity = lerp(a.power, b.power, k); hemi.intensity = lerp(a.fill, b.fill, k); fog.near = lerp(a.near, b.near, k); fog.far = lerp(a.far, b.far, k);
  }
  const tint = new Color();
  /** Shadows are drawn once for the place the camera is going to, not on every frame. */
  function bake() {
    const [x, y, z, r] = lit, f = LIGHT[mood].from, s = sun.shadow.camera;
    sun.target.position.set(x, y, z); sun.position.set(x + f[0] * 120, y + f[1] * 120, z + f[2] * 120); U.sun.value.set(...f);
    s.left = s.bottom = -r; s.right = s.top = r; s.near = 10; s.far = 260; s.updateProjectionMatrix();
    gl.shadowMap.needsUpdate = true; stale = false;
  }

  function show(s: Scene) {
    const was = now;
    dress(s); now = s;
    if (ride) { if (s.shot === ride.shot) return; ride = null; if (guide) guide.root.visible = true; folk.driver.root.visible = true; bus.doors(0); }
    const v = viewOf(s, tall(), mountain), cut = first || reduced;
    to = camGoal(s); from = copy(here);
    const far = from.eye.distanceTo(to.eye), same = was.shot === s.shot;
    dur = cut ? 0 : s.shot === 'deck' && same ? 0 : same ? 0.7 : clamp(0.75 + far / 95, 0.8, 2.3);
    if (!dur) Object.assign(here, copy(to));
    t0 = clock; if (v.mood !== mood) { moodFrom = LIGHT[mood]; mood = v.mood; moodT = 0; }
    if (v.lit.join() !== lit.join() || moodT === 0) { lit = v.lit; stale = true; }
    if (same || cut) place(s); placed = same || cut;
    first = false; wake();
  }

  /* ---------- the bus ride ---------- */
  type Trip = { road: RoadId; shot: Scene['shot']; on: (e: RideEvent) => void; t: number; board: number; go: number; stop: number; step: number; start: number; end: number };
  let ride: Trip | null = null;
  const eye = new Vector3(), aim = new Vector3(), fwd = new Vector3();
  function startRide(kind: Ride, quick: boolean, on: (e: RideEvent) => void) {
    const road: RoadId = kind === 'home' ? 'arrive' : kind;
    if (reduced) { on('boarded'); on('moving'); on('stopping'); on('arrived'); return; }
    ride = { road, shot: now.shot, on, t: 0, board: quick ? 0.55 : 1.5, go: quick ? 2.3 : 5.6, stop: quick ? 0.3 : 0.9, step: 0, start: kind === 'home' ? 0.31 : 0.012, end: kind === 'home' ? 0.985 : kind === 'trek' ? 0.955 : 0.93 };
    from = copy(here); wake();
  }
  function tickRide(dt: number) {
    const r = ride!; r.t += dt;
    const road = ROADS[r.road], g = guide!, k = clamp((r.t - r.board) / r.go), speed = Math.sin(k * Math.PI);
    // boarding: the guide walks to the door while the leaves fold open, then they close
    const door = aim.set(1.25, 0, 2.95).applyMatrix4(bus.root.matrixWorld);
    if (r.t < r.board) {
      const w = clamp(r.t / (r.board * 0.72)); if (r.step === 0) { r.step = 1; walker.copy(g.root.position); }
      g.root.position.lerpVectors(walker, door, w).setY(lerp(walker.y, bus.root.position.y, w)); g.pose = w < 1 ? 'walk' : 'idle'; if (w < 1) faceTo(g, door); g.root.visible = w < 0.98;
      bus.doors(smooth(0, 0.3, r.t / r.board) * (1 - smooth(0.8, 1, r.t / r.board)));
      bus.at(road, r.start);
    } else {
      if (r.step === 1) { r.step = 2; g.root.visible = false; folk.driver.root.visible = r.road === 'arrive'; bus.doors(0); r.on('boarded'); r.on('moving'); }
      bus.at(road, lerp(r.start, r.end, lerp(easeIO(k), k * k * (3 - 2 * k), 0.7)));
      if (k > 0.8 && r.step === 2) { r.step = 3; r.on('stopping'); }
      if (k >= 1) bus.doors(clamp((r.t - r.board - r.go) / Math.max(0.2, r.stop * 0.7)));
    }
    bus.bob(clock, speed);
    // the camera leaves its place, falls in behind the bus on the open side, and looks ahead down the road
    fwd.set(Math.sin(bus.root.rotation.y), 0, Math.cos(bus.root.rotation.y));
    const back = tall() ? 19 : 14.5, side = 5.5 * Math.cos(k * 3.4 + 0.3);
    eye.copy(bus.root.position).addScaledVector(fwd, -back).add(aim.set(fwd.z * side, 5.4 + 2.6 * Math.sin(k * Math.PI), -fwd.x * side)); eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 2.4);
    aim.copy(bus.root.position).addScaledVector(fwd, 5).y += 2.3;
    const c = easeIO(smooth(r.board * 0.55, r.board + r.go * 0.42, r.t)), hold = 1 - Math.exp(-dt * 4.5);
    if (c < 1) { chase.lerp(eye, k > 0 ? hold : 1); look.lerp(aim, k > 0 ? hold : 1); here.eye.lerpVectors(from.eye, chase, c); here.at.lerpVectors(from.at, look, c); }
    else { chase.lerp(eye, hold); look.lerp(aim, hold); here.eye.copy(chase); here.at.copy(look); }
    here.eye.y = Math.max(here.eye.y, ground(here.eye.x, here.eye.z) + 1.8);
    here.fov = lerp(from.fov, tall() ? 56 : 44, c); here.shift = [lerp(from.shift[0], 0, c), lerp(from.shift[1], 0, c)];
    const p = bus.root.position; if (Math.hypot(p.x - lit[0], p.z - lit[2]) > lit[3] * 0.72) { lit = [p.x + fwd.x * 14, p.y, p.z + fwd.z * 14, 34]; stale = true; }
    if (r.t >= r.board + r.go + r.stop) endRide();
  }
  const chase = new Vector3(), look = new Vector3(), walker = new Vector3();
  function endRide() { const r = ride; if (!r) return; ride = null; bus.at(ROADS[r.road], r.end); if (guide) guide.root.visible = true; folk.driver.root.visible = true; from = copy(here); to = copy(here); dur = 0; placed = true; r.on('arrived'); }

  /* ---------- drawing ---------- */
  let clock = 0, last = 0, raf = 0, slow = 0, count = 0, lean = 0, leanTo = 0, calm = false, clean = true, restless = 0;
  const p3 = new Vector3();
  function point(id: string, o: Vector3): Vector3 | null {
    const [k, i] = id.split(':'), n = Number(i);
    if (k === 'camp') { const c = mountain?.camps[n]; return c ? o.copy(c) : null; }
    if (k === 'peak') return o.copy(summitOf(n));
    if (k === 'door') { const d = doors[n]?.two[0]; return d ? o.set(1, 2.75, 0).applyMatrix4(d.parent!.matrixWorld).add(aim.set((DOORS[n]! - 1) * Math.cos(0.32), 0, -(DOORS[n]! - 1) * Math.sin(0.32)).add(new Vector3(2 * Math.sin(0.32), 0.3, 2 * Math.cos(0.32)))) : null; }
    if (k === 'medal') { const c = glint.children[n]; return c ? c.getWorldPosition(o) : null; }
    if (k === 'guide') return guide ? o.copy(guide.root.position).setY(guide.root.position.y + 2) : null;
    const at: Record<string, [number, number, number]> = { bus: [-3.4, 3.7, 14.4], tea: [-11.4, 4.3, 7], medals: [11.6, 5.6, 5], office: [-9.6, 4.9, -9.5], board: [1.5, 2.25, 1.6], exit: [13.5, 3.2, 14.5] };
    const a = at[k!]; return a ? o.set(a[0], a[1] + ground(a[0], a[2]) * 0.2, a[2]) : null;
  }
  const halves = new WeakMap<HTMLElement, number>();
  function pin() {
    for (const [id, set] of anchors) {
      if (!set.size) continue;
      const p = point(id, p3); if (!p) continue;
      p.project(cam); const off = p.z > 1 || p.z < -1, px = ((p.x + 1) / 2) * W, y = ((1 - p.y) / 2) * Hh;
      // signposts near the edge of a narrow screen stay whole on it
      for (const el of set) { let half = halves.get(el); if (half === undefined && el.dataset.keep !== undefined) { half = (el.firstElementChild as HTMLElement).offsetWidth / 2 + 8; halves.set(el, half); } const x = half && !off ? Math.max(half, Math.min(W - half, px)) : px; el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; if (off !== el.hasAttribute('data-off')) el.toggleAttribute('data-off', off); }
    }
  }
  function draw() {
    const e = here.eye, sx = here.shift[0] * W, sy = here.shift[1] * Hh;
    cam.position.copy(e); if (lean && now.shot === 'home') cam.position.x += lean * 1.3; cam.lookAt(here.at);
    if (cam.fov !== here.fov) cam.fov = here.fov;
    cam.setViewOffset(W, Hh, -sx, -sy, W, Hh); cam.updateMatrixWorld(); sky.position.copy(cam.position);
    if (stale) bake();
    gl.render(world, cam); pin();
  }
  function frame(ms: number) {
    raf = 0; if (document.hidden) return;
    const gap = ms - last, moving = dur > 0 || ride || moodT < 1 || restless > 0 || Math.abs(lean - leanTo) > 0.002;
    // quiet moments run at half the rate: nobody sees it, and a phone stays cool
    if (!moving && gap < 30) { raf = requestAnimationFrame(frame); return; }
    const last0 = last, dt = Math.min(0.05, last ? gap / 1000 : 0.016); last = ms; clock += dt; restless = Math.max(0, restless - dt);
    if (moodT < 1) { moodT = Math.min(1, reduced ? 1 : moodT + dt / 0.9); light(easeOut(moodT)); }
    if (ride) tickRide(last0 ? Math.min(0.25, gap / 1000) : dt); // on a slow device the ride drops frames, it doesn't get longer
    else if (dur) {
      const t = clamp((clock - t0) / dur), k = easeIO(t), rise = Math.min(16, from.eye.distanceTo(to.eye) * 0.1) * Math.sin(Math.PI * k);
      here.eye.lerpVectors(from.eye, to.eye, k).y += rise; here.eye.y = Math.max(here.eye.y, Math.min(ground(here.eye.x, here.eye.z) + 2.2, 90)); here.at.lerpVectors(from.at, to.at, k);
      here.fov = lerp(from.fov, to.fov, k); here.shift = [lerp(from.shift[0], to.shift[0], k), lerp(from.shift[1], to.shift[1], k)]; here.dim = lerp(from.dim, to.dim, k);
      if (!placed && t > 0.45) { placed = true; place(now); }
      if (t >= 1) { dur = 0; Object.assign(here, copy(to)); }
    }
    doors.forEach((d, i) => { const goal = (now.shot === 'centre' || now.shot === 'porch' || now.shot === 'room') && now.pick === i ? 1 : 0; if (Math.abs(goal - d.open) > 0.004) { d.open = reduced ? goal : d.open + (goal - d.open) * (1 - Math.exp(-dt * 6)); restless = Math.max(restless, 0.1); } d.two[0]!.rotation.y = -d.open * 1.9; d.two[1]!.rotation.y = d.open * 1.9; });
    if (now.shot === 'medals') glint.children.forEach((m, i) => { // the one looked at leans out of its niche and turns once
      const goal = now.pick === i ? 1 : 0, k = (m.userData.out as number | undefined) ?? 0;
      if (Math.abs(goal - k) > 0.004) { const o = reduced ? goal : k + (goal - k) * (1 - Math.exp(-dt * 5)); m.userData.out = o; m.position.z = -1.86 + o * 0.75; m.scale.setScalar(1 + o * 0.5); m.rotation.y = goal ? (1 - o) * Math.PI * 2 : 0; restless = Math.max(restless, 0.1); }
    });
    lean += (leanTo - lean) * (1 - Math.exp(-dt * 3));
    const still = reduced || (calm && !moving); wind.value = reduced ? 0 : clock;
    for (const p of Object.values(folk)) if (p.root.position.distanceToSquared(here.eye) < 4900) p.tick(clock, still); guide?.tick(clock, still);
    if (!reduced) { clouds.position.x = Math.sin(clock * 0.012) * 26; clouds.children.forEach((c) => { c.updateMatrix(); }); clouds.updateMatrix(); }
    if (!ride) bus.bob(clock, 0);
    canvas.style.opacity = here.dim ? String(1 - here.dim * 0.72) : '';
    draw();
    // too slow on this device: draw fewer pixels, then stop the small movements, then hand over to the drawn pages
    if (gap < 400) { slow = lerp(slow, gap, 0.08); if (++count > 40 && slow > (moving ? 30 : 52)) { count = 0; if (dpr > 0.9) { dpr = Math.max(0.85, dpr * 0.78); size(); draw(); /* a new size empties the canvas: fill it in the same frame */ } else if (!calm) calm = true; else if (slow > 140 && !ride && worldPref() !== '3d') { markSlow(); giveUp(); return; } } }
    clean = false;
    if (moving || (!reduced && !calm && ALIVE.has(now.shot) && !now.dim)) raf = requestAnimationFrame(frame); else last = 0;
  }
  function wake() { restless = Math.max(restless, 0.12); if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function size() {
    W = Math.max(1, box.clientWidth); Hh = Math.max(1, box.clientHeight); gl.setPixelRatio(dpr); gl.setSize(W, Hh, false); cam.aspect = W / Hh;
    if (!first && !ride) { to = camGoal(now); if (!dur) Object.assign(here, copy(to)); } wake();
  }

  const watch = new ResizeObserver(size); watch.observe(box);
  const onMove = (e: PointerEvent) => { if (now.shot === 'home' && !reduced && e.pointerType === 'mouse') { leanTo = (e.clientX / W - 0.5) * 2; wake(); } };
  const onShow = () => { if (!document.hidden) wake(); };
  addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('visibilitychange', onShow);
  let lost = 0;
  const onLost = (e: Event) => { e.preventDefault(); endRide(); cancelAnimationFrame(raf); raf = 0; lost = window.setTimeout(giveUp, 3000); }, onBack = () => { clearTimeout(lost); stale = true; wake(); };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  const handle: WorldHandle = { ride: startRide, skipRide: endRide };
  size(); mood = 'day'; light(1);
  let shown = '';
  const follow = () => { const s = stage.get().scene, k = JSON.stringify(s); if (s && k !== shown) { shown = k; show(s); } };
  follow(); moodT = 1; light(1); if (dur) dur = 0;
  Object.assign(here, copy(to)); place(now); placed = true; draw();
  const off = stage.on(follow);
  if (import.meta.env.DEV || localStorage.getItem('piverse:world') === '3d') Object.assign(window, { __world: { info: gl.info, here, cam, get dpr() { return dpr; }, get slow() { return slow; }, clean, M } });

  return {
    handle,
    close() {
      off(); cancelAnimationFrame(raf); watch.disconnect(); clearTimeout(lost); removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onShow);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack);
      world.traverse(drop); sun.dispose(); gl.dispose();
    },
  };
}
