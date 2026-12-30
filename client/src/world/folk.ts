import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Vector3 } from 'three';
import type { GuideId } from '../features/auth/types';
import { C, M, Mold, ring } from './kit';

/** The people of the valley, the same ones as in the drawn pages. Each stands on y = 0 looking toward +z, about 1.75 m tall. */
type Pose = 'idle' | 'walk' | 'wave' | 'sit' | 'cheer';
export type Person = { root: Group; pose: Pose; look: number; tick: (t: number, still: boolean) => void };
type Hair = 'side' | 'bun' | 'pony' | 'topi' | 'cap' | 'long' | 'paag';
type Look = {
  skin: string; hair: Hair; hairC?: string; hat?: string; hat2?: string; top: string; sleeve?: string; legs: string; skirt?: string; hem?: string;
  extra?: (body: Mold, soft: Mold) => void; hand?: (m: Mold) => void; mustache?: boolean; glasses?: boolean; shoes?: string; scale?: number; tika?: boolean;
};

function head(l: Look) {
  const m = new Mold(0), s = l.skin, h = l.hairC ?? C.hair;
  m.orb(0.205, s, 0, 0.2, 0, 1.12, 0.98); m.orb(0.045, s, 0, 0.19, 0.2, 0.9); for (const x of [-0.2, 0.2]) m.orb(0.05, s, x, 0.19, 0, 1.2);
  for (const x of [-0.075, 0.075]) { m.orb(0.026, '#1B1420', x, 0.235, 0.185, 1.25); m.box(0.075, 0.015, 0.02, h, x, 0.285, 0.185, 0, 0, x > 0 ? -0.1 : 0.1); }
  m.add(ring(0.045, 0.0095, 10, Math.PI), '#8E3F38', 0, 0.135, 0.186, 1, 0.75, 1, 0, 0, Math.PI);
  if (l.mustache) for (const x of [-0.04, 0.04]) m.box(0.085, 0.026, 0.03, h, x, 0.138, 0.196, 0, 0, x > 0 ? -0.22 : 0.22);
  if (l.glasses) for (const x of [-0.08, 0.08]) m.add(ring(0.055, 0.01, 12), C.night, x, 0.235, 0.215);
  if (l.tika) m.orb(0.022, C.lali, 0, 0.305, 0.186, 1.3);
  m.orb(0.216, h, 0, 0.245, -0.035, 1.08, 0.95); // hair, set back from the face
  if (l.hair === 'bun') m.orb(0.1, h, 0, 0.36, -0.19);
  if (l.hair === 'pony') { m.orb(0.07, h, 0, 0.32, -0.23); m.orb(0.065, h, 0, 0.17, -0.27, 2); }
  if (l.hair === 'long') { m.orb(0.17, h, 0, 0.08, -0.11, 1.5, 0.6); m.add(ring(0.2, 0.014, 18), C.glow, 0, 0.36, 0.01, 1, 1, 1, 1.35); m.orb(0.03, C.glow, 0, 0.38, 0.18); }
  if (l.hair === 'topi') { m.post(0.215, 0.165, 0.17, l.hat ?? '#7A2B2B', 0.01, 0.33, -0.02, 14, -0.12, -0.1); m.post(0.219, 0.21, 0.035, l.hat2 ?? C.glow, 0, 0.33, -0.02, 14, -0.12, -0.1); }
  if (l.hair === 'cap') { m.orb(0.225, l.hat ?? C.dusk, 0, 0.3, -0.01, 0.85); m.box(0.3, 0.025, 0.2, l.hat ?? C.dusk, 0, 0.31, 0.24, 0, 0.12); }
  if (l.hair === 'paag') { m.post(0.235, 0.2, 0.15, '#B0242B', 0, 0.32, -0.01, 14); m.cone(0.13, 0.17, '#B0242B', 0, 0.45, 0.02, 8); m.add(ring(0.235, 0.018, 18), C.glow, 0, 0.35, -0.01, 1, 1, 1, Math.PI / 2); }
  return m;
}

function make(l: Look): Person {
  const root = new Group(), rig = new Group(), b = new Mold(0), soft = new Mold(0);
  b.post(0.23, 0.2, 0.56, l.top, 0, 0.82, 0, 10); soft.orb(0.212, l.top, 0, 1.36, 0, 0.42, 0.8); b.post(0.07, 0.065, 0.14, l.skin, 0, 1.38, 0, 8);
  if (l.skirt) { b.post(0.285, 0.2, 0.78, l.skirt, 0, 0.1, 0, 12); if (l.hem) b.post(0.292, 0.284, 0.08, l.hem, 0, 0.1, 0, 12); }
  l.extra?.(b, soft);
  const mesh = (m: Mold) => { const x = m.mesh(M.soft); x.castShadow = false; return x; };
  rig.add(mesh(b), mesh(soft));
  const hd = new Group(); hd.add(mesh(head(l))); hd.position.y = 1.45; rig.add(hd);
  const limb = (x: number, y: number, f: (m: Mold) => void) => { const g = new Group(), m = new Mold(0); f(m); g.add(mesh(m)); g.position.set(x, y, 0); rig.add(g); return g; };
  const leg = (x: number) => limb(x, 0.84, (m) => { m.post(0.075, 0.095, 0.74, l.skirt ? l.skin : l.legs, 0, -0.76, 0, 8); m.box(0.13, 0.1, 0.27, l.shoes ?? '#3B2A2A', 0, -0.84, 0.05); });
  const arm = (x: number, hold: boolean) => limb(x, 1.34, (m) => {
    m.post(0.055, 0.07, 0.33, l.sleeve ?? l.top, 0, -0.34, 0, 8); m.at(0, -0.33, 0, 0, () => { m.post(0.045, 0.056, 0.28, l.sleeve ?? l.top, 0, -0.27, 0, 8); m.orb(0.058, l.skin, 0, -0.3, 0); if (hold) l.hand?.(m); }, 1, -0.25);
  });
  const legs = [leg(-0.1), leg(0.1)], arms = [arm(-0.27, false), arm(0.27, true)];
  root.add(rig, shade(0.42)); root.scale.setScalar(l.scale ?? 1);
  const off = Math.abs(l.top.charCodeAt(2) * 7 + l.legs.charCodeAt(3)) % 9;
  const p: Person = {
    root, pose: 'idle', look: 0,
    tick(t0, still) {
      const t = still ? 0.6 : t0 + off, w = Math.sin(t * 9.2), breathe = still ? 0 : Math.sin(t * 1.7);
      const walk = p.pose === 'walk' && !still, sit = p.pose === 'sit';
      rig.position.y = walk ? Math.abs(Math.cos(t * 9.2)) * 0.035 : sit ? -0.42 : 0; rig.rotation.x = walk ? 0.05 : 0;
      legs[0]!.rotation.x = sit ? -1.5 : walk ? w * 0.62 : 0; legs[1]!.rotation.x = sit ? -1.5 : walk ? -w * 0.62 : 0;
      const hold = l.hand ? -0.95 : 0;
      arms[0]!.rotation.set(walk ? -w * 0.5 : sit ? -0.7 : 0.03 * breathe, 0, -0.1); arms[1]!.rotation.set(walk && !l.hand ? w * 0.5 : hold || (sit ? -0.7 : -0.03 * breathe), 0, 0.1);
      if (p.pose === 'wave') arms[0]!.rotation.set(0, 0, -2.55 + (still ? 0 : Math.sin(t * 7) * 0.22));
      if (p.pose === 'cheer') { arms[0]!.rotation.set(0, 0, -2.6 + Math.sin(t * 8) * 0.12); arms[1]!.rotation.set(0, 0, 2.6 - Math.sin(t * 8) * 0.12); rig.position.y = still ? 0 : Math.max(0, Math.sin(t * 8)) * 0.1; }
      hd.rotation.y = p.look + (still || walk ? 0 : Math.sin(t * 0.53) * 0.22); hd.rotation.x = breathe * 0.02;
    },
  };
  p.tick(0, true);
  return p;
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

const book = (m: Mold) => { m.box(0.24, 0.3, 0.05, C.dusk, 0, -0.42, 0.06, 0, 0.5); m.box(0.21, 0.27, 0.055, C.glow, 0, -0.405, 0.06, 0, 0.5); };
export const LOOKS = {
  gurung: { skin: '#D09A6C', hair: 'long', top: '#7A1E3A', legs: C.skin, skirt: '#2F7D55', hem: C.glow, tika: true, scale: 0.94, extra: (b) => { b.add(ring(0.17, 0.03, 14), C.glow, 0, 1.33, 0.05, 1, 1, 1, 1.15); b.box(0.44, 0.1, 0.34, C.glow, 0, 0.84, 0); b.bar([-0.2, 1.36, 0.14], [0.2, 0.92, 0.2], 0.035, C.lali); } },
  bahun: { skin: '#C68A5A', hair: 'topi', hat: C.night, hat2: C.lali, top: C.white, legs: C.white, tika: true, hand: book, extra: (b, s) => { b.post(0.245, 0.215, 0.5, '#3A3F55', 0, 0.86, -0.015, 10); b.box(0.11, 0.5, 0.05, C.white, 0, 0.87, 0.205); s.orb(0.222, '#3A3F55', 0, 1.355, -0.01, 0.42, 0.8); b.post(0.27, 0.23, 0.24, C.white, 0, 0.64, 0, 10); } },
  newar: { skin: '#B97A4E', hair: 'bun', top: '#F3E7CF', legs: C.skin, skirt: '#23202B', hem: C.lali, tika: true, scale: 0.94, shoes: C.lali, extra: (b) => { b.box(0.46, 0.12, 0.36, C.lali, 0, 0.82, 0); b.bar([-0.2, 1.38, 0.1], [0.16, 0.9, 0.2], 0.075, C.lali); b.bar([-0.2, 1.38, -0.1], [0.16, 0.9, -0.2], 0.075, C.lali); } },
  madhesi: { skin: '#946038', hair: 'paag', top: C.white, legs: C.white, shoes: '#5A3A22', extra: (b) => { b.post(0.27, 0.225, 0.3, C.white, 0, 0.58, 0, 10); b.bar([-0.14, 1.42, 0.12], [-0.13, 0.85, 0.22], 0.05, C.lali); b.bar([0.14, 1.42, 0.12], [0.13, 0.95, 0.22], 0.05, C.lali); b.bar([-0.14, 1.42, 0.1], [0.14, 1.42, 0.1], 0.05, C.lali); } },
  driver: { skin: '#B07448', hair: 'cap', hat: '#2F5BB7', mustache: true, top: '#B8863A', legs: '#3A3F55', extra: (b) => { for (const x of [-0.12, 0, 0.12]) b.box(0.025, 0.5, 0.02, '#8A5F22', x, 0.86, 0.212); } },
  chiya: { skin: '#B9784C', hair: 'side', top: '#7A4A2E', sleeve: '#6B3F27', legs: '#4B5480', extra: (b) => { b.add(ring(0.13, 0.055, 12), '#C0504D', 0, 1.4, 0, 1, 1, 1, Math.PI / 2); b.box(0.34, 0.5, 0.05, C.cream, 0, 0.62, 0.21); }, hand: (m) => { m.post(0.05, 0.062, 0.14, '#C98A4B', 0, -0.36, 0.09, 8, 0.6); } },
  uncle: { skin: '#C68A5A', hair: 'topi', hairC: '#9A9A9A', hat: C.lali, hat2: C.night, glasses: true, mustache: true, top: '#5B6C8C', legs: '#D9D5C9', extra: (b) => { b.at(0, 1.02, 0.56, 0, () => { for (const s of [-1, 1]) { b.box(0.42, 0.52, 0.015, '#F4EFE2', s * 0.2, 0, 0, s * 0.28); b.box(0.3, 0.07, 0.02, C.lali, s * 0.2, 0.4, 0.012, s * 0.28); for (let i = 0; i < 4; i++) b.box(0.3, 0.022, 0.02, '#8A8070', s * 0.2, 0.31 - i * 0.075, 0.012, s * 0.28); } }, 1, -0.3); } },
  medal: { skin: '#D09A6C', hair: 'pony', top: '#2F5BB7', legs: '#D9D5C9', skirt: '#33406F', scale: 0.93, extra: (b) => { b.bar([-0.12, 1.4, 0.13], [0, 1.08, 0.24], 0.02, C.lali); b.bar([0.12, 1.4, 0.13], [0, 1.08, 0.24], 0.02, C.lali); b.post(0.075, 0.075, 0.03, C.gold, 0, 1.03, 0.25, 14, Math.PI / 2); } },
  didi: { skin: '#C99064', hair: 'bun', glasses: true, top: '#3E8E6A', legs: C.cream, scale: 0.96, extra: (b) => { b.post(0.3, 0.225, 0.42, '#3E8E6A', 0, 0.46, 0, 10); b.bar([-0.2, 1.4, 0.06], [-0.17, 0.8, 0.2], 0.05, '#E9DCC4'); b.bar([0.2, 1.4, 0.06], [0.17, 0.8, 0.2], 0.05, '#E9DCC4'); }, hand: (m) => { m.box(0.26, 0.34, 0.04, '#F2C14E', 0, -0.44, 0.08, 0, 0.6); } },
} satisfies Record<GuideId | 'driver' | 'chiya' | 'uncle' | 'medal' | 'didi', Look>;
export type Who = keyof typeof LOOKS;
export const person = (w: Who) => make(LOOKS[w]);

/** Turns someone toward a point on the ground. */
export const faceTo = (p: Person, at: Vector3 | { x: number; z: number }) => { p.root.rotation.y = Math.atan2(at.x - p.root.position.x, at.z - p.root.position.z); };
