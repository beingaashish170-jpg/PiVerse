import { CatmullRomCurve3,
  BackSide, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, Scene as World, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer, type Object3D,
} from 'three';
import { prefersReduced } from '../components/landingpage/motion';
import { prefs } from '../features/settings/prefs';
import { anchors, cues, markSlow, stage, worldPref, type Scene, type Shot, type WorldHandle } from './stage';
import { loadBus } from './bus';
import { clamp, drop, easeIO, easeOut, lerp, M, smooth, wind } from './kit';
import { airspace, clearOf, FORK, ONWARD, plan, SHELTER, shoot, type Plan } from './film';
import { AT_WINDOW, buildCounter, CLERK } from './counter';
import { buildHeritage } from './heritage';
import { buildNature } from './nature';
import { buildLens } from './lens';
import type { Kind, Place, RideEvent } from './journey';
import { along, AT, CENTRE_RY, buildLand, ground, ROADS, type RoadId } from './land';
import { faceTo, loadCast, lookOf, shade, type Look, type Person } from './live/cast';
import type { Explore } from './live/explore';
import { walking } from './live/pad';
import type { Vehicle } from './live/people';
import { buildProps } from './live/props';
import { BOOK, fetchAll, inside as inside_, loadPlaces, onPage, STAND } from './places';
import { closeUp, onLeaf, PAGE, SCREEN, spotFor } from './rooms';
import { loadGrid, openVillage, type Village } from './live/village';
import { buildMountain, loadModel, medal, type Mountain } from './peaks';
import { buildSummit } from './summit';
import { buildSchool, DEEP, inside, roomOf, ROOMS, standing, walkway } from './school';
import { ALIVE, doorstep, viewOf, type Mood, type View } from './shots';
import { buildLab, buildMist, buildStars } from './sights';
import { openStory, type Story } from './story';
import { BEAT, deckAt, LAB, PEAK, storyAt } from './take';
import { buildTown, DOORS, homes, leaf, NICHES } from './town';

/** The light of each hour: sky from the top to the horizon, sun, fill from sky and ground, haze. */
const LIGHT: Record<Mood, { top: string; low: string; glow: string; sun: string; power: number; from: [number, number, number]; sky: string; land: string; fill: number; haze: string; near: number; far: number }> = {
  day: { top: '#5E97E3', low: '#D6E7FA', glow: '#FFF3D6', sun: '#FFF1D8', power: 2.7, from: [-0.62, 0.86, 0.6], sky: '#CFE0FF', land: '#B5A184', fill: 1.55, haze: '#C9DDF6', near: 90, far: 560 },
  indoors: { top: '#5B3B28', low: '#7A5238', glow: '#7A5238', sun: '#FFE3BC', power: 2.35, from: [-0.42, 0.8, 0.75], sky: '#FFF1DC', land: '#C89B74', fill: 1.75, haze: '#7A5238', near: 200, far: 700 },
  cinema: { top: '#0F0C22', low: '#1B1636', glow: '#1B1636', sun: '#FFC58A', power: 0.5, from: [-0.42, 0.8, 0.75], sky: '#A9B4FF', land: '#5A3148', fill: 0.95, haze: '#1B1636', near: 200, far: 700 },
  // the sun stands in front of the ticket counter, which faces north-east
  morning: { top: '#6FA0E4', low: '#F4E3D4', glow: '#FFE3B8', sun: '#FFE0B4', power: 2.35, from: [0.3, 0.62, -0.86], sky: '#D6E0FB', land: '#B79E86', fill: 1.35, haze: '#E4DAD8', near: 80, far: 540 },
  dawn: { top: '#6F86CF', low: '#FBD3BD', glow: '#FFD9A6', sun: '#FFCFA3', power: 2.5, from: [0.72, 0.42, 0.5], sky: '#CBD0F6', land: '#B08F86', fill: 1.5, haze: '#EBCDCB', near: 70, far: 520 },
  golden: { top: '#7BA8E8', low: '#FCE3CC', glow: '#FFE3B0', sun: '#FFE0B5', power: 2.75, from: [-0.5, 0.7, 0.72], sky: '#D6DEFB', land: '#B99C80', fill: 1.55, haze: '#E6DCE6', near: 80, far: 540 },
  // the opening: nothing but the first light; then a grey-blue mist with only the road in it
  dark: { top: '#04050D', low: '#090C1A', glow: '#12142A', sun: '#8FA0D8', power: 0.04, from: [0.5, 0.8, 0.4], sky: '#2A3158', land: '#12121C', fill: 0.22, haze: '#070A16', near: 0.5, far: 15 },
  gloom: { top: '#1F2539', low: '#3D4459', glow: '#4C4D5E', sun: '#B4BEE2', power: 0.75, from: [0.5, 0.8, 0.4], sky: '#8D98C4', land: '#45424F', fill: 1.35, haze: '#363D53', near: 7, far: 52 },
  library: { top: '#8FB6EC', low: '#F6E2CF', glow: '#FFE9C4', sun: '#FFDDAA', power: 2.2, from: [-0.34, 0.86, 0.42], sky: '#FFEBD0', land: '#B98A66', fill: 1.5, haze: '#E9DCD6', near: 60, far: 460 },
  night: { top: '#0B1030', low: '#39406F', glow: '#5A5C8C', sun: '#9DB2F2', power: 0.95, from: [0.4, 0.75, 0.5], sky: '#5B6BB0', land: '#2B2C4E', fill: 1.05, haze: '#2E3564', near: 60, far: 480 },
  alpine: { top: '#4F86DA', low: '#DDE8FB', glow: '#FFF6E2', sun: '#FFF0D8', power: 2.7, from: [-0.7, 0.72, 0.62], sky: '#CBDCFF', land: '#A9A3AE', fill: 1.5, haze: '#CBDCF4', near: 110, far: 600 },
};

/** The place a page's view belongs to, and the view a place opens with until its page has said more. */
const PLACE: Record<Shot, Place | null> = { deck: 'landing', stop: 'stop', home: 'home', walk: 'home', fork: 'home', gate: 'trek', mountain: 'trek', camp: 'trek', level: 'trek', centre: 'training', class: 'training', map: 'training', hall: 'training', videos: 'training', concepts: 'training', techniques: 'training', board: 'board', tea: 'tea', medals: 'medals', office: 'office', rest: null };
const OPENS: Record<Place, Shot> = { landing: 'deck', stop: 'stop', home: 'home', trek: 'gate', training: 'centre', board: 'board', tea: 'tea', medals: 'medals', office: 'office' };

type Cam = { eye: Vector3; at: Vector3; fov: number; shift: [number, number]; dim: number };
const RAD = Math.PI / 180;
/** Where the people of the village can be seen from. */
const PEOPLED = new Set<Shot>(['deck', 'home', 'walk', 'fork', 'gate', 'centre', 'tea', 'medals', 'office', 'rest']);
const wait = () => new Promise<void>((r) => setTimeout(r, 0));

/** Builds the valley on this canvas and keeps it running. One of these exists for the whole visit; pages only move its camera. */
export async function openValley(canvas: HTMLCanvasElement, box: HTMLElement, reduced: boolean, giveUp: () => void) {
  const touch = matchMedia('(pointer: coarse)').matches, rich = !touch && innerWidth > 900;
  const gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = SRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.shadowMap.autoUpdate = false;
  const coming = Promise.all([loadModel(rich), loadCast().then((c) => (prefs.get().outfit === 'own' ? c : c.outfits().then(() => c, () => c))), loadBus(), loadPlaces(rich), fetchAll(rich ? ['land', 'nature'] : ['land_lite', 'nature_lite'])]); coming.catch(() => {}); // fetched while the valley is built; a failure is met where it is awaited
  let dpr = Math.min(devicePixelRatio || 1, rich ? 1.75 : 1.5);
  gl.info.autoReset = false; const lens = rich ? buildLens(gl) : null;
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
  await wait(); const clear = airspace();
  const { plants } = buildLand(rich, clear); await wait();
  homes.list = rich ? [] : null; world.add(buildTown()); await wait();
  world.add(buildHeritage(clear)); await wait(); const built = homes.list ?? []; homes.list = null;
  const props = buildProps(); world.add(props.fixed);
  const summit = buildSummit(), school = buildSchool(); world.add(summit.group, school.group);
  const freeze = (o: Object3D) => o.traverse((c) => { c.updateMatrix(); c.matrixAutoUpdate = false; });
  world.updateMatrixWorld(true); world.children.forEach((c) => { if (c !== sun && c !== sun.target && c !== hemi && c !== sky) freeze(c); });
  summit.thaw(); school.thaw();

  const [model, cast, bus, furnish, grown] = await coming, places = furnish(built), nature = buildNature(grown, plants, rich); world.add(nature.group); nature.group.updateMatrixWorld(true); freeze(nature.group); world.add(places.group); places.group.updateMatrixWorld(true); freeze(places.group); places.group.traverse((o) => { if (o.type === 'Group') o.matrixAutoUpdate = true; });
  const person = (w: Look) => cast.person(w); world.add(props.moving);
  const busShade = shade(1.75, 4.7); bus.root.add(busShade); world.add(bus.root);
  const lab = buildLab(), stars = buildStars(), mist = buildMist(PEAK.x, PEAK.y, PEAK.z);
  world.add(lab.group, stars.group, mist.mesh);
  const doors = DOORS.map((x) => {
    const [cx, cz] = AT.centre, g = new Group(); g.position.set(cx, ground(cx, cz), cz); g.rotation.y = CENTRE_RY;
    const two = [-1, 1].map((s) => { const h = new Group(), l = leaf().mesh(); if (s === 1) l.scale.x = -1; l.castShadow = false; h.add(l); h.position.set(x + s, 0.32, 2.05); g.add(h); return h; });
    world.add(g); return { two, open: 0 };
  });
  const shelf = new Group(); { const [x, z] = AT.medals; shelf.position.set(x, ground(x, z), z); shelf.rotation.y = -0.28; world.add(shelf); }
  const glint = new Group(); shelf.add(glint);

  /* ---------- the people ---------- */
  const folk = { driver: person('driver'), chiya: person('chiya'), uncle: person('uncle'), medal: person('medal'), didi: person('didi') };
  const spot = (p: Person, x: number, z: number, y = ground(x, z)) => { p.root.position.set(x, y, z); world.add(p.root); return p; };
  spot(folk.driver, -3.6, 17.5); spot(folk.chiya, AT.tea[0] + 3.1, AT.tea[1] + 5); spot(folk.uncle, 1.5, 1.02, 0.05 + ground(0, 0)); spot(folk.medal, AT.medals[0] - 4.2, AT.medals[1] + 4.1); spot(folk.didi, AT.office[0] + 2.4, AT.office[1] + 5.9);
  folk.uncle.pose = 'read'; folk.uncle.root.position.set(1.4, ground(0.5, -2.5) + 0.02, 0.75); folk.uncle.root.rotation.y = 0.15;
  folk.driver.root.rotation.y = 0.35; folk.chiya.root.rotation.y = 0.35; folk.medal.root.rotation.y = -0.3; folk.didi.root.rotation.y = 0.3;
  /** The driver: in his seat while the bus is out, else beside it, ready for questions. */
  const atWheel = (yes: boolean) => {
    const d = folk.driver; d.root.visible = true; if (yes === (d.pose === 'drive')) return;
    if (yes) { bus.hull.add(d.root); d.pose = 'drive'; d.root.position.set(-0.71, 0.72, 2.72); d.root.rotation.y = 0; } else { d.pose = 'idle'; spot(d, -3.6, 18.2); d.root.rotation.y = 0.35; }
  };
  /** The student of the sum at the tree, looking up. */
  const pupil = person('newar'); spot(pupil, BOOK.x, BOOK.z); pupil.root.visible = false;
  const booth = buildCounter(cast, places); world.add(booth.group);
  let guide: Person | null = null, who = '';
  /** Everything under the open sky: not drawn while the student is inside the school. */
  const outdoors = world.children.filter((c) => c !== sun && c !== sun.target && c !== hemi && c !== sky && c !== school.group);
  let within = false; school.group.visible = false;
  /** The rooms behind the hall are fetched when a student comes near the school, not before. If they fail the lessons still open, in the dark. */
  let fitted = false;
  function fitOut() { if (fitted) return; fitted = true; fetchAll(['training']).then((parts) => { if (!shut) { school.furnish(parts); wake(); } }, () => { fitted = false; }); }
  function go(isIn: boolean) { within = isIn; school.group.visible = isIn; for (const c of outdoors) c.visible = !isIn; if (mountain) mountain.group.visible = !isIn; stale = true; }

  /* ---------- what the current page needs ---------- */
  let now: Scene = { shot: 'home' }, mountain: Mountain | null = null, marks = '', wins = '';
  function dress(s: Scene) {
    if (inside(s.shot) || s.shot === 'centre') fitOut();
    if (inside(s.shot)) { school.set(s); stale = true; }
    if (s.peaks) summit.hold(s.peaks);
    booth.set(s);
    const g = s.guide ?? 'gurung', worn = lookOf(g, s.outfit ?? prefs.get().outfit), ready = cast.has(worn), as = ready ? worn : g;
    if (as !== who) {
      const p = person(as), o = guide?.root; who = as;
      if (o) { p.root.position.copy(o.position); p.root.quaternion.copy(o.quaternion); p.root.visible = o.visible; p.root.userData.known = o.userData.known; p.pose = guide!.pose; o.traverse(drop); o.removeFromParent(); } // the clothes change, not the place
      guide = p; world.add(p.root);
    }
    if (!ready) void cast.outfits().then(() => { if (!shut) { dress(now); wake(); } }, () => undefined);
    const n = Math.max(1, s.camps?.length ?? (mountain && s.subject === undefined ? mountain.camps.length : 8));
    if (n !== mountain?.camps.length) { mountain?.dispose(); mountain = buildMountain(model, n); world.add(mountain.group); mountain.group.visible = !within; marks = ''; stale = true; }
    const mk = s.camps?.join() ?? (marks || Array.from({ length: n }, (_, i) => (i < 3 ? 'done' : i === 3 ? 'current' : 'open')).join());
    if (mk !== marks) { mountain!.mark(mk.split(',') as NonNullable<Scene['camps']>); marks = mk; freeze(mountain!.group); mountain!.group.updateMatrixWorld(true); stale = true; }
    const w = (s.wins ?? Array<boolean>(6).fill(s.shot === 'deck')).join();
    if (w !== wins) { glint.children.slice().forEach((c) => { c.traverse(drop); c.removeFromParent(); }); w.split(',').forEach((on, i) => { const m = medal(on === 'true', i), [x, y] = NICHES[i]!; m.position.set(x, y + 0.02, -1.86); glint.add(m); }); wins = w; }
  }
  /** Puts the bus and the guide where this page expects them. After a ride (`walk`) the guide goes there on foot. */
  function place(s: Scene, walk = false) {
    if (s.shot === 'walk' && explorer) return;
    const g = guide!, stand = (x: number, z: number, look: { x: number; z: number }, pose: Person['pose'] = 'idle') => { g.root.position.set(x, ground(x, z) + 0.02, z); g.pose = pose; faceTo(g, look); };
    const was = g.root.position.clone(); stroll = null; g.root.visible = true; atWheel(false);
    if (!walk) {
      leaving = null; bus.doors(0);
      if (s.shot === 'stop') bus.at(ROADS.arrive, SHELTER); else if (s.shot === 'board') bus.at(ROADS.board, ROADS.board.len * 0.93); else bus.at(ROADS.ring, s.shot === 'fork' ? FORK : 0);
      // where the bus only stops, it has long gone on: it comes back when it is called
      bus.root.visible = !['tea', 'medals', 'office', 'gate', 'centre'].includes(s.shot) && !within;
    }
    const v = camGoal(s);
    if (within) { const [x, z] = standing(s, tall()); g.root.position.set(x, DEEP, z); g.pose = s.shot === 'class' || s.rooms?.every((r) => r === 'done') ? 'wave' : 'idle'; g.root.scale.setScalar(1.12 * (g.root.userData.tall as number)); faceTo(g, v.eye); return; }
    g.root.scale.setScalar(g.root.userData.tall as number); if (s.shot === 'walk') return; // the student stands where they walk
    if (s.shot === 'camp' || s.shot === 'level') {
      const i = s.camp ?? 0, c = mountain!.camps[Math.min(i, mountain!.camps.length - 1)]!, home = new Vector3(c.x + (s.shot === 'camp' ? 0.6 : 0.2), c.y + 0.12, c.z + 2.05);
      if (s.shot === 'level' && s.climbed !== undefined && s.climbed < 1) g.root.position.copy(mountain!.on(i, lerp(0.8, 1, s.climbed))).setY(mountain!.on(i, lerp(0.8, 1, s.climbed)).y + 0.18); else g.root.position.copy(home);
      g.pose = s.climbed === 1 ? 'cheer' : 'idle'; faceTo(g, v.eye);
    } else if (s.shot === 'stop') { // nobody is at the window until someone is known to be: then they walk up to it
      const known = !!s.guide && s.choose === undefined, here_ = g.root.userData.known as boolean | undefined; g.root.userData.known = known; g.root.visible = known; g.pose = 'idle';
      g.root.position.copy(AT_WINDOW); faceTo(g, CLERK); if (known && !here_ && !reduced) { const turn = g.root.rotation.y; g.root.position.copy(inside_(STAND.counter, 3.4, 0.32, 2.5)); stroll = { to: AT_WINDOW, pose: 'idle', turn }; }
    }
    else if (s.shot === 'fork') { stand(AT.fork[0] + (tall() ? 0.3 : 0.2), AT.fork[1] + 3.6, s.pick === undefined ? v.eye : s.pick ? { x: 0, z: -60 } : { x: -40, z: -40 }, s.pick === undefined ? 'wave' : 'idle'); folk.driver.root.visible = false; }
    else if (s.shot === 'gate') stand(1.2, -58.6, v.eye, 'wave');
    else if (s.shot === 'mountain') { g.root.position.copy(mountain!.on(Math.max(0, marks.split(',').indexOf('current')), 1)); g.pose = 'idle'; faceTo(g, v.eye); }
    else if (s.shot === 'centre') { const d = DOORS[s.pick ?? 1]! + 1.7, c = Math.cos(CENTRE_RY), n = Math.sin(CENTRE_RY), [x, z] = AT.centre; g.root.position.set(x + d * c + 4.3 * n, ground(x, z) + 0.38, z - d * n + 4.3 * c); g.pose = 'wave'; faceTo(g, v.eye); }
    else if (s.shot === 'board') { g.root.position.copy(summit.guide); g.pose = 'cheer'; faceTo(g, v.eye); }
    else if (s.shot === 'tea') stand(AT.tea[0] - 0.1, AT.tea[1] + 4.1, v.eye); else if (s.shot === 'medals') stand(AT.medals[0] + 1.6, AT.medals[1] + 3.1, v.eye); else if (s.shot === 'office') stand(AT.office[0] - 0.6, AT.office[1] + 5.3, v.eye); else if (s.shot === 'rest') stand(3.4, 1.8, v.eye, 'wave');
    else stand(2.6, 18, { x: 1, z: 40 }, s.shot === 'home' ? 'wave' : 'idle');
    if (walk) { const to = g.root.position.clone(), far = was.distanceTo(to); if (far > 0.4 && far < 20) { stroll = { to, pose: g.pose, turn: g.root.rotation.y }; g.root.position.copy(was); g.pose = 'idle'; } }
  }
  /** The bus drives on after it has let the student out. */
  let leaving: { road: RoadId; from: number; at: number; v: number } | null = null;
  let stroll: { to: Vector3; pose: Person['pose']; turn: number } | null = null;
  /** One stride toward a point, at most `v` metres a second. True once there. */
  function stride(g: Person, to: Vector3, v: number, dt: number) {
    const p = g.root.position, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), go = v * dt;
    if (d <= go) { p.copy(to); return true; }
    g.pose = 'walk'; g.speed = v; faceTo(g, to); p.x += (dx / d) * go; p.z += (dz / d) * go; p.y = lerp(p.y, d < 3 ? to.y : ground(p.x, p.z) + 0.02, Math.min(1, dt * 9)); return false;
  }
  function tickLife(dt: number) {
    if (leaving) {
      leaving.v = Math.min(10, leaving.v + dt * 3.4); leaving.at += leaving.v * dt; bus.at(ROADS[leaving.road], leaving.at); bus.sway(dt, leaving.v, leaving.v < 10 ? 3.4 : 0);
      const gone = leaving.at - leaving.from; bus.doors(1 - smooth(0, 0.8, gone)); if (gone > 46) { leaving = null; bus.root.visible = false; }
    }
    if (stroll && !(leaving && leaving.at - leaving.from < 7) && stride(guide!, stroll.to, 3.4, dt)) { guide!.pose = stroll.pose; guide!.root.rotation.y = stroll.turn; stroll = null; }
  }

  /* ---------- camera ---------- */
  let W = 1, Hh = 1;
  const tall = () => W / Hh < 0.85;
  const here: Cam = { eye: new Vector3(0, 14, 50), at: new Vector3(), fov: 34, shift: [0, 0], dim: 0 };
  let from: Cam = { ...here }, to: Cam = here, t0 = 0, dur = 0, mood: Mood = 'day', lit: View['lit'] = [0, 0, 0, 36], moodFrom = LIGHT.day, moodT = 1, moodFor = 0.9;
  function eyeOf(v: View): Cam {
    if (v.eye) { const a = W / Hh, f = tall() || a > 1.6 ? v.fov : (2 * Math.atan(Math.tan((v.fov * RAD) / 2) * Math.min(1.3, 1.6 / a))) / RAD; return { eye: v.eye, at: v.at, fov: f, shift: v.shift, dim: 0 }; } // a squarer screen sees as far to the sides
    const need = v.wide / 2 / (Math.tan((v.fov * RAD) / 2) * (W / Hh)), d = Math.max(v.far, need), c = Math.cos(v.pitch * RAD);
    const eye = new Vector3(v.at.x + Math.sin(v.yaw * RAD) * c * d, v.at.y + Math.sin(v.pitch * RAD) * d, v.at.z + Math.cos(v.yaw * RAD) * c * d);
    if (v.at.y > DEEP / 2) eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 1.7);
    return { eye, at: v.at, fov: v.fov, shift: v.shift, dim: 0 };
  }
  let atBook = false;
  const camGoal = (s: Scene): Cam => { if ((s.shot === 'videos' && s.near) || (s.shot === 'concepts' && s.book && atBook)) return { ...closeUp(s.shot === 'videos' ? 'screen' : 'page', W, Hh, DEEP), dim: 0 }; if (s.shot === 'walk' && explorer) return { eye: explorer.eye, at: explorer.look, fov: tall() ? 64 : 52, shift: [0, 0], dim: 0 }; const v = viewOf(s, tall(), mountain), c = eyeOf(v); c.dim = s.dim ? 1 : 0; return c; };
  const copy = (c: Cam): Cam => ({ eye: c.eye.clone(), at: c.at.clone(), fov: c.fov, shift: [...c.shift], dim: c.dim });
  let stale = true, first = true, placed = true;
  /** How far the light of a doorway hides the picture, and what happens behind it: the way in and out of the school. */
  let veil = 0, veilTo = 0, after: (() => void) | null = null, path: ReturnType<typeof walkway> = null;
  /** The light goes over to another hour from what it is now, in `secs`. */
  function turnTo(m: Mood, secs = 0.9) {
    const h = (c: Color) => `#${c.getHexString()}`; moodFrom = { ...LIGHT[mood], top: h(U.top.value), low: h(U.low.value), glow: h(U.glow.value), sun: h(sun.color), power: sun.intensity, sky: h(hemi.color), land: h(hemi.groundColor), fill: hemi.intensity, haze: h(fog.color), near: fog.near, far: fog.far };
    mood = m; moodT = 0; moodFor = secs;
  }
  function light(k: number) { // from the old hour to the new one
    const a = moodFrom, b = LIGHT[mood], c = (o: Color, x: string, y: string) => { o.set(x).lerp(tint.set(y), k); };
    c(U.top.value, a.top, b.top); c(U.low.value, a.low, b.low); c(U.glow.value, a.glow, b.glow); c(sun.color, a.sun, b.sun); c(hemi.color, a.sky, b.sky); c(hemi.groundColor, a.land, b.land); c(fog.color, a.haze, b.haze);
    sun.intensity = lerp(a.power, b.power, k); hemi.intensity = lerp(a.fill, b.fill, k); fog.near = lerp(a.near, b.near, k); fog.far = a.far * (b.far / a.far) ** k; // mist draws back evenly to the eye, not in one leap
  }
  const tint = new Color();
  const dawning = (k: number) => (moodFor > 5 ? smooth(0, 1, k) : easeOut(k)); // the story's hours come slowly, and from nothing
  /** Shadows are drawn once for the place the camera is going to, not on every frame. */
  function bake() {
    const [x, y, z, r] = lit, f = LIGHT[mood].from, s = sun.shadow.camera;
    sun.target.position.set(x, y, z); sun.position.set(x + f[0] * 120, y + f[1] * 120, z + f[2] * 120); U.sun.value.set(...f);
    s.left = s.bottom = -r; s.right = s.top = r; s.near = 10; s.far = 260; s.updateProjectionMatrix();
    gl.shadowMap.needsUpdate = true; stale = false;
  }

  /* ---------- the opening story (story.ts), which the first stop grows out of ---------- */
  let tale: { story: Story; t: number } | null = null;
  function endTale() { tale?.story.close(); tale = null; }
  function tickTale(dt: number) {
    const q = tale!, before = q.t; q.t += dt; cues.t = q.t; if (before < BEAT.beam && q.t >= BEAT.beam) cues.say('light'); if (before < BEAT.rise[0] && q.t >= BEAT.rise[0]) cues.say('rise'); const was = stage.get().tale, { dawn, line } = q.story.tick(Math.min(q.t, BEAT.over), dt), c = storyAt(q.t, tall(), here.eye, here.at); here.fov = c.fov; here.shift = c.shift; here.dim = 0;
    if (q.t > BEAT.wake && mood === 'dark') turnTo('gloom', 6);
    if (dawn && mood === 'gloom') turnTo('dawn', 13);
    if (q.t > 33 && lit[3] !== 46) { lit = viewOf(now, tall(), mountain).lit; stale = true; }
    if (q.t >= BEAT.over) { endTale(); to = camGoal(now); Object.assign(here, copy(to)); stage.set({ tale: 'over' }); } else if (was !== 'over' && was?.line !== line) stage.set({ tale: { line } });
  }

  /** From anywhere on the landing to the ticket counter: out of the library by its front door, else up and over the roofs. */
  function toCounter(a: Vector3, b: Vector3) {
    const L = STAND.library, out = b.clone().add(inside_(STAND.counter, 0, 3.4, 9).sub(new Vector3(STAND.counter.x, STAND.counter.y, STAND.counter.z)));
    const way = Math.abs(a.x - L.x) < 8 && Math.abs(a.z - L.z) < 11 && a.y < L.y + 7 ? [inside_(L, 0, 2.9, 9), inside_(L, 2, 5, 19), inside_(L, 18, 9, 17)] : [a.clone().lerp(out, 0.5).setY(Math.max(a.y, out.y + 6) + Math.min(14, a.distanceTo(out) * 0.1))];
    return new CatmullRomCurve3([a.clone(), ...way, out, b.clone()], false, 'centripetal');
  }
  function show(s: Scene) {
    const was = now;
    dress(s); now = s;
    if (s.tale && !tale && !reduced && stage.get().tale !== 'over') { const story = openStory(cast, places); world.add(story.group); tale = { story, t: 0 }; mood = 'dark'; moodT = 1; light(1); lit = [46, -1, 44, 24]; stale = true; first = false; dur = 0; placed = true; place(s); tickTale(0); wake(); return; }
    if (s.tale && tale) return;
    if (tale) { endTale(); from = copy(here); to = camGoal(s); dur = s.shot === 'deck' ? 1.9 : 0; t0 = clock; placed = false; const v = viewOf(s, tall(), mountain); turnTo(v.mood, 1.4); lit = v.lit; stale = true; if (dur) { wake(); return; } }
    if (s.shot === 'walk') void setOut(); else if (explorer) comeIn();
    if (ride) {
      if (!ride.plan || PLACE[s.shot] === ride.to || s.shot === was.shot) { if (guide && ride.hidden) guide.root.visible = false; return; } // the page ahead says what it looks like: the ride ends there
      ride = null;
    }
    if (s.shot !== 'concepts') atBook = false;
    const v = viewOf(s, tall(), mountain), cut = first || reduced, crossing = within !== inside(s.shot); after = null; path = null;
    if (crossing && !cut) { // up to the door, through its light, and on from the other side
      const step = eyeOf(doorstep(s.pick ?? was.pick ?? 1)), near_ = !within && here.eye.distanceTo(step.eye) < 50; from = copy(here); to = near_ ? step : copy(here); if (within) to.eye.z += 1; dur = near_ ? 0.75 : 0.32; t0 = clock; veilTo = 0; placed = true;
      after = () => { go(inside(now.shot)); const g = viewOf(now, tall(), mountain); to = camGoal(now); Object.assign(here, within ? { ...copy(to), eye: to.eye.clone().add(new Vector3(0, 0.1, 2.6)) } : copy(step)); from = copy(here); t0 = clock; dur = within ? 0.95 : 1.1; mood = g.mood; moodT = 1; light(1); lit = g.lit; place(now); veil = 1; veilTo = 0; };
      wake(); return;
    }
    if (crossing) go(!within);
    veilTo = 0;
    to = camGoal(s); from = copy(here);
    const far = from.eye.distanceTo(to.eye), same = was.shot === s.shot;
    const lesson = s.shot === 'videos' || s.shot === 'concepts', atDoor = lesson && here.eye.z > 0.2; // still on the way in when the page learns what is in the room: on by the door, not through the wall
    if (within && !cut) path = walkway(atDoor ? 'hall' : was.shot, s.shot, from.eye, to.eye);
    const over = !cut && was.shot === 'deck' && s.shot === 'stop'; if (over) path = toCounter(from.eye, to.eye);
    dur = cut ? 0 : over ? clamp(1.4 + far / 45, 2.2, 3.8) : s.shot === 'deck' && same ? (dur && here.eye.distanceTo(to.eye) > 1 && clock - t0 < dur ? dur - (clock - t0) : 0) : within && lesson && (atDoor || !same) ? (roomOf(was.shot) !== null ? 2.4 : s.shot === 'videos' ? 3.1 : 2.6) : same && lesson && from.eye.distanceTo(to.eye) > 1 ? (s.shot === 'videos' ? 2.1 : 1.4) : same ? 0.7 : within ? clamp(0.75 + far / 24, 0.9, 1.6) : clamp(0.75 + far / 95, 0.8, 2.3);
    if (!dur) Object.assign(here, copy(to));
    t0 = clock; if (v.mood !== mood) turnTo(v.mood, s.shot === 'deck' && same ? 1.7 : 0.9);
    if (v.lit.join() !== lit.join() || moodT === 0) { lit = v.lit; stale = true; }
    if (same || cut) place(s); placed = same || cut;
    first = false; wake();
  }

  /* ---------- a journey: the bus, the student and the camera on one clock ---------- */
  type Trip = { from: Place; to: Place; kind: Kind; quick: boolean; on: (e: RideEvent) => void; plan: Plan | null; t: number; blend: number; step: number; hidden: boolean; lit: boolean; goal: Cam; walk: Vector3; v: number; fork: boolean };
  let ride: Trip | null = null;
  const eye = new Vector3(), aim = new Vector3(), fwd = new Vector3(), door = new Vector3();
  function startRide(a: Place, b: Place, kind: Kind, quick: boolean, on: (e: RideEvent) => void) {
    if (reduced || first) return false;
    if (explorer) comeIn();
    after = null; path = null; if (within) { go(false); Object.assign(here, eyeOf(doorstep(now.pick ?? 1))); now = { ...now, shot: 'centre' }; mood = 'golden'; moodT = 1; light(1); place(now); veil = 1; veilTo = 0; } // out through the door it came in by
    ride = { from: a, to: b, kind, quick, on, plan: null, t: 0, blend: 1, step: 0, hidden: false, lit: false, goal: copy(here), walk: new Vector3(), v: 0, fork: now.shot === 'fork' };
    from = copy(here); dur = 0; leaving = null; stroll = null; wake(); return true;
  }
  /** Where the ride ends: the view of the page ahead, or of its front door while the page is still loading. */
  const ahead = (to_: Place): Scene => (PLACE[now.shot] === to_ ? (inside(now.shot) ? { ...now, shot: 'centre' } : now) : { shot: OPENS[to_], subject: now.subject, guide: now.guide });
  /** Beside the open door, `off` metres out. */
  const byDoor = (off: number, o: Vector3) => { bus.root.updateMatrixWorld(); o.set(1.25 + off, 0, 2.95).applyMatrix4(bus.root.matrixWorld); if (off) o.y = ground(o.x, o.z) + 0.02; return o; };
  function begin(r: Trip) { // on the first frame, when the page ahead has said where it is
    const f = (r.plan = plan(r.from, r.to, r.kind, r.quick, r.fork)), g = guide!;
    bus.root.visible = true; bus.at(ROADS[f.road], f.start); byDoor(2.4, r.walk);
    bus.at(ROADS[f.road], f.bus(0));
    shoot(f, 0, tall(), eye, aim); const far = here.eye.distanceTo(eye);
    r.blend = clamp(0.8 + far / 70, 1, 2.6) * (r.quick ? 0.75 : 1); r.t = -Math.max(0, r.blend * 0.75 - f.aboard); // from far away the camera gets there before the bus does
    if (r.from === 'landing' || r.kind === 'meet') r.hidden = r.kind === 'meet';
    else if (g.root.position.distanceTo(r.walk) > 17) { const p = g.root.position, d = p.clone().sub(r.walk).setY(0).normalize(); p.copy(r.walk).addScaledVector(d, 8); p.y = ground(p.x, p.z) + 0.02; }
    g.root.visible = !r.hidden; atWheel(true);
    r.on(f.called ? 'calling' : 'boarding');
  }
  function tickRide(dt: number) {
    const r = ride!; if (!r.plan) begin(r);
    const f = r.plan!, g = guide!, road = ROADS[f.road]; r.t += dt;
    const t = r.t, s = f.bus(t), v = t < 0 ? 0 : f.speed(t), rolling = t >= f.aboard && t < f.there, boards = !r.hidden && r.from !== 'landing';
    bus.at(road, s);
    const push = (v - r.v) / Math.max(dt, 0.004); bus.sway(dt, v, push); r.v = v; bus.signal({ brake: !rolling || push < -0.5, left: t < f.aboard + 1.5 || t > f.there - 3, right: false, head: rolling }, clock);

    // the student: to the stop, in through the door; at the other end out of it
    const wide = f.aboard - f.called;
    if (t < f.aboard) {
      bus.doors(boards ? smooth(0, 0.24, (t - f.called) / wide) * (1 - smooth(0.8, 1, (t - f.called) / wide)) : 0);
      if (boards) {
        const k = (t - f.called) / wide, left = Math.max(0.12, f.called + wide * 0.22 - t);
        if (k < 0.22 && f.called) { if (stride(g, r.walk, Math.max(2.6, g.root.position.distanceTo(r.walk) / left), dt)) { g.pose = 'idle'; faceTo(g, bus.root.position); } }
        else { byDoor(0, door).y += 0.1; if (g.root.visible && stride(g, door, Math.max(3, g.root.position.distanceTo(door) / Math.max(0.1, f.called + wide * 0.76 - t)), dt)) g.root.visible = false; }
      }
      if (r.step < 1 && t >= f.called) { r.step = 1; r.on('boarding'); }
    } else if (t < f.there) {
      if (r.step < 2) { r.step = 2; g.root.visible = false; bus.doors(0); r.on('moving'); }
      // the light of the place ahead comes on along the way
      const next = viewOf(ahead(r.to), tall(), mountain);
      if (next.mood !== mood && t > f.aboard + (f.there - f.aboard) * 0.3) { turnTo(next.mood); stale = true; }
    } else {
      const k = (t - f.there) / (f.over - f.there);
      if (r.step < 3) { r.step = 3; r.on('stopping'); }
      bus.doors(smooth(0, 0.35, k)); if (k > 0.3) { if (!g.root.visible) { g.root.visible = true; byDoor(0.1, g.root.position); r.walk.copy(byDoor(2, door)); } if (stride(g, r.walk, 3, dt)) g.pose = 'idle'; }
    }
    if (rolling) { fwd.set(Math.sin(bus.root.rotation.y), 0, Math.cos(bus.root.rotation.y)); }

    // the camera: out of the page before, through the film, into the page ahead
    const fov = shoot(f, t, tall(), eye, aim), into = easeIO(clamp((t + Math.max(0, r.blend * 0.75 - f.aboard)) / r.blend)), out = easeIO(clamp((t - f.land) / (f.over - f.land)));
    here.eye.lerpVectors(from.eye, eye, into); here.at.lerpVectors(from.at, aim, into); here.fov = lerp(from.fov, fov, into);
    here.shift = [lerp(from.shift[0], 0, into), lerp(from.shift[1], 0, into)]; here.dim = lerp(from.dim, 0, into);
    if (into < 1) here.eye.y += Math.min(14, from.eye.distanceTo(eye) * 0.1) * Math.sin(Math.PI * into);
    if (out > 0) {
      const goal = camGoal(ahead(r.to)), k = out < 0.02 ? 1 : 1 - Math.exp(-dt * 7); // the page may still change its mind: follow it, don't jump
      r.goal.eye.lerp(goal.eye, k); r.goal.at.lerp(goal.at, k); r.goal.fov = lerp(r.goal.fov, goal.fov, k); r.goal.shift = [lerp(r.goal.shift[0], goal.shift[0], k), lerp(r.goal.shift[1], goal.shift[1], k)]; r.goal.dim = lerp(r.goal.dim, goal.dim, k);
      here.eye.lerp(r.goal.eye, out); here.at.lerp(r.goal.at, out); here.fov = lerp(here.fov, r.goal.fov, out); here.shift = [r.goal.shift[0] * out, r.goal.shift[1] * out]; here.dim = r.goal.dim * out;
    }
    if (into < 1 || out < 1) clearOf(here.eye);
    const p = bus.root.position, last_ = viewOf(ahead(r.to), tall(), mountain).lit;
    if (!r.lit && (t > f.there || Math.hypot(p.x - last_[0], p.z - last_[2]) < last_[3] * 0.6 && t > f.land)) { r.lit = true; lit = last_; stale = true; }
    else if (!r.lit && Math.hypot(p.x - lit[0], p.z - lit[2]) > lit[3] * 0.6) { lit = [p.x + fwd.x * 14, p.y, p.z + fwd.z * 14, 36]; stale = true; }
    if (t >= f.over) endRide(true);
  }
  /** The ride is over: it got there, or (`false`) the student has seen enough and the page opens now. */
  function endRide(there = false) {
    const r = ride; if (!r) return; ride = null;
    const s = ahead(r.to), v = viewOf(s, tall(), mountain); now = s; to = camGoal(s); from = copy(here); t0 = clock; dur = there ? 0.35 : clamp(from.eye.distanceTo(to.eye) / 60, 0.5, 1.2); placed = true;
    if (v.mood !== mood) turnTo(v.mood); lit = v.lit; stale = true;
    if (there) {
      if (r.to !== 'home' && r.to !== 'board' && r.to !== 'stop' && r.to !== 'landing') { const h = ONWARD(r.to); leaving = { road: h.road, from: h.from, at: h.from, v: 0 }; }
      place(s, true);
    } else place(s);
    const page = stage.get().scene; if (page && inside(page.shot)) show(page); // it goes straight on into the room that was asked for
    r.on('arrived');
  }

  /* ---------- the life of the village, and the student walking in it ---------- */
  let village: Village | null = null, explorer: Explore | null = null, shut = false, last_: { x: number; z: number; yaw: number } | null = null;
  const on = new Vector3();
  /** The bus of the films and the pages, as the people see it: where it will be is known from the film. */
  const filmed: Vehicle = { x: 0, z: 0, yaw: 0, speed: 0, half: [1.25, 4.1], open: -1, will(t, o) {
    if (ride?.plan) { const f = ride.plan; along(ROADS[f.road], f.bus(ride.t + t) - 2, on); } else if (leaving) along(ROADS[leaving.road], leaving.at + leaving.v * t - 2, on); else on.copy(bus.root.position);
    o[0] = on.x; o[1] = on.z; return o;
  } };
  const coming_ = loadGrid(rich).then((g) => {
    if (shut) return null; nature.sow(g);
    const posts = [folk.chiya, folk.uncle, folk.medal, folk.didi, folk.driver].map((p) => p.root.position);
    village = openVillage(g, cast, rich, now.guide ?? '', posts, props); village.group.visible = !within; world.add(village.group); outdoors.push(village.group); wake(); return village;
  }).catch((e: unknown) => { console.warn('PiVerse: the village stays quiet today.', e); return null; });
  /** One moment of everybody's day. */
  function tickVillage(dt: number, still: boolean) {
    const v = village; if (!v || within) return;
    const seen_ = PEOPLED.has(now.shot) || ride !== null; v.group.visible = seen_; if (!seen_) return;
    const b = bus.root; if (!explorer) { filmed.speed = Math.hypot(b.position.x - filmed.x, b.position.z - filmed.z) / Math.max(dt, 0.004); filmed.x = b.position.x; filmed.z = b.position.z; filmed.yaw = b.rotation.y; }
    const g = guide!, me = explorer ? explorer.me : g.root.visible ? { x: g.root.position.x, z: g.root.position.z, speed: g.pose === 'walk' ? g.speed : 0 } : null;
    v.tick(dt, { me, vehicles: explorer ? [explorer.vehicle] : b.visible ? [filmed] : [], eye: here.eye }, here.eye, still, explorer ? bus : null, (p) => { p3.copy(p).applyMatrix4(cam.matrixWorldInverse); return p3.z < 2 && Math.abs(p3.x) < 3 - p3.z * Math.tan((cam.fov * RAD) / 2) * cam.aspect * 1.25; });
  }
  let asked = 0;
  /** The student sets out on foot. The physics is fetched now, by those who walk; the page shows the village until it is there. */
  async function setOut() {
    if (explorer) return; const id = ++asked;
    try {
      const [v, { openExplore, DOORSTEP }] = await Promise.all([coming_, import('./live/explore')]); if (!v) throw new Error('no village to walk in');
      const e = await openExplore(v, bus, props, last_ ?? DOORSTEP, touch); if (id !== asked || now.shot !== 'walk' || shut || ride) { e.close(); return; }
      explorer = e; stroll = null; leaving = null; bus.root.visible = true; guide!.root.visible = true;
      atWheel(true);
      e.tick(0, clock, guide!); from = copy(here); to = camGoal(now); dur = reduced ? 0 : 1.5; t0 = clock; placed = true; if (!dur) Object.assign(here, copy(to)); walking.set({ ready: true }); wake();
    } catch (e) { console.warn('PiVerse: no walk today.', e); walking.set({ ready: false }); walking.failed?.(); }
  }
  function onFoot(e: Explore, dt: number) {
    e.tick(dt, clock, guide!); if (!dur) { const c = camGoal(now); here.eye.copy(c.eye); here.at.copy(c.at); here.fov = c.fov; here.shift = [0, 0]; }
    const p = guide!.root.position; if (Math.hypot(p.x - lit[0], p.z - lit[2]) > 11) { lit = [p.x, p.y, p.z, 30]; stale = true; } // the shadows come along
  }
  function comeIn() {
    asked++; const e = explorer; if (!e) return; explorer = null; last_ = { ...e.me, yaw: e.yaw }; e.close(); village?.people.unload();
    atWheel(false); guide!.pose = 'idle'; guide!.root.visible = true; bus.doors(0); bus.signal({ brake: false, left: false, right: false, head: false }, 0); Object.assign(here, copy(here));
  }

  /* ---------- drawing ---------- */
  let held = false, clock = 0, last = 0, raf = 0, slow = 0, count = 0, lean = 0, leanTo = 0, calm = false, clean = true, restless = 0;
  const p3 = new Vector3();
  function point(id: string, o: Vector3): Vector3 | null {
    const [k, i] = id.split(':'), n = Number(i);
    if (k === 'camp') { const c = mountain?.camps[n]; return c ? o.copy(c) : null; }
    if (k === 'peak') return summit.plaque(n, o);
    if (k === 'who') return booth.who(n, o);
    if (k === 'tree') return lab.label(n, now.angle ?? 20, o);
    if (k === 'star') { const s = stars.five[n]; return s ? o.copy(s).add(cam.position) : null; }
    if (k === 'room') return ROOMS[n] === undefined ? null : o.set(ROOMS[n]!, DEEP + 3.3, 0.5);
    if (k === 'door') { const x = DOORS[n], [cx, cz] = AT.centre; return x === undefined ? null : o.set(cx + x * Math.cos(CENTRE_RY) + 5.2 * Math.sin(CENTRE_RY), ground(cx, cz) + 0.35, cz - x * Math.sin(CENTRE_RY) + 5.2 * Math.cos(CENTRE_RY)); } // on the steps, in front of the classroom
    if (k === 'medal') { const c = glint.children[n]; return c ? c.getWorldPosition(o) : null; }
    if (k === 'guide') return guide ? o.copy(guide.root.position).setY(guide.root.position.y + 2) : null;
    if (k === 'way') { const [x, z] = AT.fork, narrow = tall(); return o.set(x + (n ? 1 : -1) * (narrow ? 2.3 : 3.6), ground(x, z) + (n ? 3.1 : 4) + (narrow ? (n ? -0.5 : 0.7) : 0), z + 0.2); }
    const at: Record<string, [number, number, number]> = { bus: [-3.4, 3.7, 14.4], tea: [AT.tea[0] + 1, 2.72, AT.tea[1] + 3.5], medals: [AT.medals[0] - 1.05, 3.66, AT.medals[1] + 3.65], office: [AT.office[0] + 0.45, 2.98, AT.office[1] + 4], board: [1.5, 2.25, 1.6], exit: tall() ? [15, 1.2, 12.6] : [25.4, 2.6, 11.5] };
    const a = at[k!]; return a ? o.set(a[0], a[1] + ground(a[0], a[2]) * 0.2, a[2]) : null;
  }
  /** The signs of the page, with their sizes: measured once for each screen size, as reading a size on every frame would stall it. */
  const sizes = new WeakMap<HTMLElement, { w: number; h: number; on: number }>(), placed_: { el: HTMLElement; x: number; y: number; w: number; h: number }[] = [];
  /** Lays a page of the site on the pages of the big book: the four corners of one are brought to the four corners of the other. */
  const corner = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));
  function onBook(el: HTMLElement) {
    const p = now.at ?? 0, near_ = now.shot === 'deck' && p > 0.66 && p < 1.3 && !ride && !tale; if (near_ === el.hasAttribute('data-off')) el.toggleAttribute('data-off', !near_); if (!near_) return;
    let z = sizes.get(el); if (!z || z.on !== W) { z = { w: el.offsetWidth, h: el.offsetHeight, on: W }; if (z.w) sizes.set(el, z); }
    const left = z.w > z.h ? -BOOK.w : 0;
    lay(el, z.w, z.h, (i) => onPage(i % 2 ? BOOK.w : left, i < 2 ? BOOK.h / 2 : -BOOK.h / 2, 0.05, p3));
  }
  /** The player on the screen, or the text on the open book. Their size on the page is the one they have from close by, so there they are sharp. */
  function inRoom(kind: 'screen' | 'page', el: HTMLElement) {
    const on = within && !ride && (kind === 'screen' ? now.shot === 'videos' && here.eye.z < 0 && Math.abs(here.eye.x - SCREEN.x) < 3 : now.shot === 'concepts' && school.ready);
    if (on === el.hasAttribute('data-off')) el.toggleAttribute('data-off', !on); if (!on) return;
    const s = spotFor(kind, W, Hh), w = Math.round(s.w), h = Math.round(s.h); if (el.style.width !== `${w}px` || el.style.height !== `${h}px`) { el.style.width = `${w}px`; el.style.height = `${h}px`; }
    lay(el, w, h, (i) => { const r = i % 2 ? 1 : -1, t = i < 2 ? 1 : -1; if (kind === 'screen') p3.set(SCREEN.x + (r * SCREEN.w) / 2, SCREEN.y + (t * SCREEN.h) / 2, SCREEN.z + 0.03); else onLeaf(r > 0 ? PAGE.w : tall() ? 0 : -PAGE.w, (t * PAGE.h) / 2, 0.002, p3); p3.y += DEEP; return p3; });
  }
  /** An element, w by h, brought to four points of the world: top left, top right, and the two below. */
  function lay(el: HTMLElement, w: number, h_: number, at: (i: number) => Vector3) {
    for (let i = 0; i < 4; i++) { const q = at(i).project(cam), c = corner[i]!; if (q.z > 1) { el.toggleAttribute('data-off', true); return; } c.x = ((q.x + 1) / 2) * W; c.y = ((1 - q.y) / 2) * Hh; }
    const [a, b, d, c] = corner as [typeof corner[0], typeof corner[0], typeof corner[0], typeof corner[0]], x1 = b.x - c.x, x2 = d.x - c.x, x3 = a.x - b.x + c.x - d.x, y1 = b.y - c.y, y2 = d.y - c.y, y3 = a.y - b.y + c.y - d.y, det = x1 * y2 - x2 * y1, g = (x3 * y2 - x2 * y3) / det, h = (x1 * y3 - x3 * y1) / det;
    if (!Number.isFinite(g + h)) return;
    el.style.transform = `matrix3d(${[(b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w, (d.x - a.x + h * d.x) / h_, (d.y - a.y + h * d.y) / h_, 0, h / h_, 0, 0, 1, 0, a.x, a.y, 0, 1].map((n) => n.toFixed(7)).join()})`;
  }
  function pin() {
    placed_.length = 0;
    for (const [id, set] of anchors) {
      if (!set.size) continue;
      if (id === 'book') { set.forEach(onBook); continue; }
      if (id === 'screen' || id === 'page') { set.forEach((el) => inRoom(id, el)); continue; }
      const p = point(id, p3); if (!p) continue;
      p.project(cam); const off = p.z > 1 || p.z < -1, px = ((p.x + 1) / 2) * W, y = ((1 - p.y) / 2) * Hh;
      for (const el of set) {
        if (off !== el.hasAttribute('data-off')) el.toggleAttribute('data-off', off);
        if (off || el.dataset.keep === undefined) { el.style.transform = `translate3d(${px.toFixed(1)}px,${y.toFixed(1)}px,0)`; continue; }
        let z = sizes.get(el); if (!z || z.on !== W) { const c = el.firstElementChild as HTMLElement; z = { w: c.offsetWidth, h: c.offsetHeight, on: W }; if (z.w) sizes.set(el, z); }
        placed_.push({ el, x: Math.max(z.w / 2 + 8, Math.min(W - z.w / 2 - 8, px)), y, w: z.w, h: z.h }); // near the edge of a narrow screen a sign stays whole on it
      }
    }
    // two signs never cover each other, whatever the shape of the screen: they give way a little, up and down
    for (let pass = 0; pass < 4; pass++) for (let i = 0; i < placed_.length; i++) for (let j = i + 1; j < placed_.length; j++) {
      const a = placed_[i]!, b = placed_[j]!, ox = (a.w + b.w) / 2 + 6 - Math.abs(a.x - b.x), top = Math.max(a.y - a.h, b.y - b.h), oy = Math.min(a.y, b.y) - top + 4;
      if (ox <= 0 || oy <= 0) continue;
      const [up, down] = a.y - a.h / 2 < b.y - b.h / 2 ? [a, b] : [b, a]; up.y -= oy / 2; down.y += oy / 2;
    }
    for (const q of placed_) q.el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`;
  }
  function draw() {
    const e = here.eye, sx = here.shift[0] * W, sy = here.shift[1] * Hh;
    cam.position.copy(e); if (lean && now.shot === 'home' && !ride) cam.position.x += lean * 1.3; cam.lookAt(here.at);
    if (cam.fov !== here.fov) cam.fov = here.fov;
    cam.setViewOffset(W, Hh, -sx, -sy, W, Hh); cam.updateMatrixWorld(); sky.position.copy(cam.position); stars.group.position.copy(cam.position); places.tend(cam.position);
    if (!within) nature.see(cam, lit, stale); if (stale) bake();
    gl.info.reset();
    if (lens && !calm && prefs.get().lens) {
      // softer while the camera travels and in the story; where one reads or chooses, only what lies far behind
      const t = dur ? clamp((clock - t0) / dur) : 1, going = dur && !explorer ? Math.sin(Math.PI * t) : 0, close = ride || tale ? 0.75 : explorer ? 0.25 : 0.3;
      lens.draw(world, cam, { focus: Math.max(3, here.eye.distanceTo(here.at)), blur: reduced ? 0 : Math.min(1, close + going * 0.5), mist: within ? 0 : 0.0034 * smooth(30, 80, fog.near), glow: within ? 0.3 : 0.22, haze: fog.color, warm: U.glow.value, sun: U.sun.value });
    } else gl.render(world, cam);
    pin();
  }
  function frame(ms: number) {
    raf = 0; if (document.hidden || held) return;
    const gap = ms - last, moving = explorer !== null || dur > 0 || ride || leaving || tale || stroll || moodT < 1 || restless > 0 || veil !== veilTo || Math.abs(lean - leanTo) > 0.002;
    // quiet moments run at half the rate: nobody sees it, and a phone stays cool
    if (!moving && gap < 30) { raf = requestAnimationFrame(frame); return; }
    const last0 = last, dt = Math.min(0.05, last ? gap / 1000 : 0.016); last = ms; clock += dt; restless = Math.max(0, restless - dt);
    if (moodT < 1) { moodT = Math.min(1, reduced ? 1 : moodT + dt / moodFor); light(dawning(moodT)); }
    if (tale) tickTale(last0 ? Math.min(0.25, gap / 1000) : dt);
    else if (ride) tickRide(last0 ? Math.min(0.25, gap / 1000) : dt); // on a slow device the ride drops frames, it doesn't get longer
    else if (dur) {
      const t = clamp((clock - t0) / dur), k = easeIO(t), rise = within ? 0 : Math.min(16, from.eye.distanceTo(to.eye) * 0.1) * Math.sin(Math.PI * k);
      if (explorer) to = camGoal(now);
      if (path) path.getPointAt(k, here.eye); else here.eye.lerpVectors(from.eye, to.eye, k).y += rise; if (!within) here.eye.y = Math.max(here.eye.y, Math.min(ground(here.eye.x, here.eye.z) + 1.5, 90)); here.at.lerpVectors(from.at, to.at, k);
      here.fov = lerp(from.fov, to.fov, k); here.shift = [lerp(from.shift[0], to.shift[0], k), lerp(from.shift[1], to.shift[1], k)]; here.dim = lerp(from.dim, to.dim, k);
      if (!placed && t > (path && now.shot === 'stop' ? 0.25 : 0.45)) { placed = true; place(now); }
      if (after && t > 0.5) veilTo = 1;
      if (t >= 1) { dur = 0; path = null; Object.assign(here, copy(to)); const next = after; after = null; next?.(); }
    }
    sights(dt); atCounter(dt);
    if (explorer) onFoot(explorer, dt);
    if (!ride) tickLife(Math.min(0.1, dt));
    doors.forEach((d, i) => { const goal = (now.shot === 'centre' || inside(now.shot)) && now.pick === i ? 1 : 0; if (Math.abs(goal - d.open) > 0.004) { d.open = reduced ? goal : d.open + (goal - d.open) * (1 - Math.exp(-dt * 6)); restless = Math.max(restless, 0.1); } d.two[0]!.rotation.y = -d.open * 1.9; d.two[1]!.rotation.y = d.open * 1.9; });
    if (within && school.tick(dt, now, reduced, here.eye, clock)) {
      if (now.shot === 'concepts' && school.near !== atBook && (atBook || clock - t0 > dur * 0.85)) { atBook = school.near; show(now); } // the camera waits in the room while a book is fetched, and comes to it as it lands
 restless = Math.max(restless, 0.1); if (roomOf(now.shot) === null) stale = true; }
    if (now.shot === 'medals') glint.children.forEach((m, i) => { // the one looked at leans out of its niche and turns once
      const goal = now.pick === i ? 1 : 0, k = (m.userData.out as number | undefined) ?? 0;
      if (Math.abs(goal - k) > 0.004) { const o = reduced ? goal : k + (goal - k) * (1 - Math.exp(-dt * 5)); m.userData.out = o; m.position.z = -1.86 + o * 0.75; m.scale.setScalar(1 + o * 0.5); m.rotation.y = goal ? (1 - o) * Math.PI * 2 : 0; restless = Math.max(restless, 0.1); }
    });
    lean += (leanTo - lean) * (1 - Math.exp(-dt * 3));
    const still = reduced || (calm && !moving); wind.value = reduced ? 0 : clock;
    for (const p of Object.values(folk)) { const d = p.root.position.distanceToSquared(here.eye); if (d < 4900) p.tick(dt, still && !explorer, d < (rich ? 500 : 110)); } guide?.tick(dt, still && !explorer); if (!reduced || explorer) tickVillage(dt, still && !explorer);
    if (!reduced && (ride || ALIVE.has(now.shot))) nature.fly(clock);
    if (!reduced && now.shot === 'board') summit.cheer(clock);
    if (!ride && !leaving && !explorer) bus.sway(dt, 0);
    if (veil !== veilTo) { const d = dt / 0.26; veil = veilTo > veil ? Math.min(veilTo, veil + d) : Math.max(veilTo, veil - d); }
    if (veil > 0 !== box.classList.contains('is-door')) box.classList.toggle('is-door', veil > 0);
    canvas.style.opacity = veil || here.dim ? String((1 - here.dim * 0.72) * (1 - easeIO(veil))) : '';
    draw();
    // too slow on this device: draw fewer pixels, then stop the small movements, then hand over to the drawn pages
    if (gap < 400) { slow = lerp(slow, Math.min(gap, slow * 2 + 10), 0.08); /* one hitch, as when something is fetched, says little */ if (++count > 40 && slow > (moving ? 30 : 52)) { count = 0; if (dpr > 0.9) { dpr = Math.max(0.85, dpr * 0.78); size(); draw(); /* a new size empties the canvas: fill it in the same frame */ } else if (!calm) calm = true; else if (slow > 140 && !ride && worldPref() !== '3d') { markSlow(); giveUp(); return; } } }
    clean = false;
    if (moving || now.shot === 'walk' || (!reduced && !calm && ALIVE.has(now.shot) && !now.dim && !now.near)) raf = requestAnimationFrame(frame); else last = 0;
  }
  const atCounter = (dt: number) => { if ((now.shot === 'stop' || tale || ride?.from === 'stop') && booth.tick(dt, cam, reduced, tall())) restless = Math.max(restless, 0.1); };
  /** The sum at the tree, the stars and the mist, each only where the deck shows it. */
  let night = 0;
  function sights(dt: number) {
    const on = now.shot === 'deck' && !ride && !tale, p = on ? (now.at ?? 0) : 0; night = clamp(night + (on && p > 3.3 && p < 4.55 ? dt / 1.6 : -dt / 0.9));
    const sum = on && Math.abs(p - 3) < 0.6; if (sum !== lab.group.visible) { lab.group.visible = pupil.root.visible = sum; if (sum) { pupil.root.position.set(LAB.eye.x, LAB.eye.y - 1.48, LAB.eye.z + 1.1); faceTo(pupil, LAB.foot); } }
    if (sum) { lab.set(now.angle ?? 20, now.solved ?? false); pupil.pose = now.solved ? 'cheer' : 'behold'; pupil.tick(dt, reduced); }
    if (night > 0) { const d = deckAt(4, tall()); stars.hang(d.eye, d.at, tall()); } stars.tick(p, night, clock, dt, dpr, reduced); mist.tick(p, clock, (Hh * dpr) / 2 / Math.tan((here.fov * RAD) / 2), reduced);
  }
  function wake() { restless = Math.max(restless, 0.12); if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function size() {
    W = Math.max(1, box.clientWidth); Hh = Math.max(1, box.clientHeight); gl.setPixelRatio(dpr); gl.setSize(W, Hh, false); cam.aspect = W / Hh;
    if (!first && !ride && !tale) { to = camGoal(now); if (!dur) Object.assign(here, copy(to)); } wake();
  }

  const watch = new ResizeObserver(size); watch.observe(box);
  const onMove = (e: PointerEvent) => { if (now.shot === 'home' && !reduced && e.pointerType === 'mouse') { leanTo = (e.clientX / W - 0.5) * 2; wake(); } };
  const onShow = () => { if (!document.hidden) wake(); };
  addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('visibilitychange', onShow);
  let lost = 0;
  const onLost = (e: Event) => { e.preventDefault(); endRide(); cancelAnimationFrame(raf); raf = 0; lost = window.setTimeout(giveUp, 3000); }, onBack = () => { clearTimeout(lost); stale = true; wake(); };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  const handle: WorldHandle = { ride: startRide, skipRide: () => { endRide(); }, spin: (rad) => { booth.spin(rad); wake(); } };
  size(); mood = 'day'; light(1);
  let shown = '';
  const follow = () => { const s = stage.get().scene, k = JSON.stringify(s); if (s && k !== shown) { shown = k; show(s); } };
  follow(); if (!tale) { moodT = 1; light(1); if (dur) dur = 0; Object.assign(here, copy(to)); } place(now); placed = true; draw();
  const off = stage.on(follow), heed = prefs.on(() => { reduced = prefersReduced(); if (guide) dress(now); wake(); });
  /** For looking at a journey frame by frame (e2e/filmstrip.mjs): stops the clock, moves it on by `s` seconds, draws once. */
  const step = (s: number) => { held = true; for (let i = 0; i < Math.round(s * 30); i++) { clock += 1 / 30; if (moodT < 1) { moodT = Math.min(1, moodT + 1 / 30 / moodFor); light(dawning(moodT)); } if (tale) tickTale(1 / 30); else if (ride) tickRide(1 / 30); else { if (explorer) { dur = 0; onFoot(explorer, 1 / 30); } tickLife(1 / 30); } sights(1 / 30); atCounter(1 / 30); if (!ride) tickLife(1 / 30); guide?.tick(1 / 30, false); tickVillage(1 / 30, false); } wind.value = clock; nature.fly(clock); draw(); return ride ? ride.t : null; };

  if (import.meta.env.DEV || localStorage.getItem('piverse:world') === '3d') Object.assign(window, { __world: { info: gl.info, here, cam, get dpr() { return dpr; }, get slow() { return slow; }, clean, M, bus: bus.root, step, settle() { dur = 0; ride = null; Object.assign(here, copy(to)); place(now); }, go: startRide, get ride() { return ride; }, get tale() { return tale; }, get village() { return village; }, get explorer() { return explorer; } } });

  return {
    handle,
    close() {
      shut = true; comeIn(); endTale(); off(); heed(); cancelAnimationFrame(raf); watch.disconnect(); clearTimeout(lost); removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onShow);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack);
      lens?.close(); world.traverse(drop); sun.dispose(); gl.dispose();
    },
  };
}
