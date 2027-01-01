import { CanvasTexture, Group, type Mesh, MeshBasicMaterial, type PerspectiveCamera, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { clamp, easeIO } from './kit';
import { ground } from './land';
import type { Cast, Person } from './live/cast';
import { inside, STAND, type Places } from './places';
import type { Pass, Scene } from './stage';

/** The bus ticket counter: its clerk, the ticket he hands over, and the four characters a new student chooses from. */
const S = STAND.counter, FOUR = ['gurung', 'bahun', 'newar', 'madhesi'] as const;
export const AT_WINDOW = inside(S, -1.75, 0.32, 2.12, new Vector3()), CLERK = inside(S, -0.55, 0.3, -0.1, new Vector3());
const place = (i: number, out: number, o = new Vector3()) => inside(S, -2.9 + i * 1.05 + (1.5 - i) * 0.25 * out, 0, 3.6 + out, o);
/** On the stone floor before the counter, or on the road beyond it, which lies 0.3 m over the ground. */
const groundAt = (p: Vector3) => { const dx = p.x - S.x, dz = p.z - S.z, f = dx * Math.sin(S.ry) + dz * Math.cos(S.ry); return f < 2.75 ? S.y + 0.32 : ground(p.x, p.z) + (f > 3.1 ? 0.3 : 0.03); };

const ne = (n: number | string) => String(n).replace(/\d/g, (c) => '०१२३४५६७८९'[Number(c)]!);
/** The ticket, printed with what the account says and nothing else. */
function print(p: Pass) {
  const c = document.createElement('canvas'), w = (c.width = 1100), h = (c.height = 500), g = c.getContext('2d')!;
  const text = (t: string, x: number, y: number, size: number, color: string, face = "'Space Grotesk Variable'", weight = 700, room = 9999) => { do g.font = `${weight} ${size}px ${face}`; while (g.measureText(t).width > room && --size > 14); g.fillStyle = color; g.fillText(t, x, y); };
  g.fillStyle = '#FFF6E2'; g.fillRect(0, 0, w, h); g.fillStyle = '#17205A'; g.fillRect(0, 0, w, 104); g.fillStyle = '#FFB534'; g.fillRect(0, 104, w, 9);
  text('PiVerse', 44, 70, 54, '#EEEDF9'); text('यात्रा टिकट', 300, 68, 42, '#FFB534', 'Mukta'); text('Bus ticket', 560, 67, 30, '#C9CDEB', "'Plus Jakarta Sans Variable'", 600);
  const small = (t: string, x: number, y: number) => text(t, x, y, 23, '#4B5480', "'Plus Jakarta Sans Variable'", 600);
  small('Passenger', 44, 166); text(p.name, 44, 226, 58, '#17205A', "'Space Grotesk Variable', Mukta", 700, 690);
  small('Class', 44, 296); text(`कक्षा ${ne(p.grade)}`, 44, 350, 46, '#17205A', 'Mukta'); small('Date', 300, 296); text(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), 300, 349, 40, '#17205A');
  small('From', 44, 412); text('Bus ticket counter', 44, 454, 32, '#17205A'); small('To', 420, 412); text('PiVerse', 420, 454, 32, '#17205A');
  g.strokeStyle = '#17205A'; g.setLineDash([10, 11]); g.lineWidth = 4; g.beginPath(); g.moveTo(790, 128); g.lineTo(790, 484); g.stroke(); g.setLineDash([]);
  g.save(); g.translate(946, 300); g.rotate(-0.2); g.strokeStyle = '#D32F37'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 104, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 90, 0, 7); g.stroke(); g.textAlign = 'center'; text('चढ्नुहोस्', 0, 2, 40, '#D32F37', 'Mukta'); text('Board', 0, 42, 32, '#D32F37'); g.restore();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildCounter(cast: Cast, places: Places) {
  const group = new Group(), clerk = cast.person('clerk'); clerk.root.position.copy(CLERK); clerk.root.rotation.y = S.ry; group.add(clerk.root);
  let four: { p: Person; out: number; yaw: number; glad: number }[] = [], choice = '', turned = 0, open = false;
  let slip: Mesh | null = null, face: MeshBasicMaterial | null = null, since = 0, loose = false, printed = '';
  const from = new Vector3(), fromQ = new Quaternion(), size = new Vector3(), aim = new Vector3();
  const tear = () => { slip?.removeFromParent(); slip?.geometry.dispose(); face?.map?.dispose(); face?.dispose(); slip = face = null; printed = ''; };
  return {
    group,
    set(s: Scene) {
      open = s.shot === 'stop' && s.choose !== undefined; const pass = s.shot === 'stop' ? s.ticket : undefined, key = pass ? `${pass.name}|${pass.grade}` : '';
      if (open && !four.length) four = FOUR.map((w, i) => { const p = cast.person(w); group.add(p.root); return { p, out: 0, yaw: 0, glad: -0.45 * i - 0.6 }; });
      for (const f of four) f.p.root.visible = open;
      if (open && s.choose !== choice) { choice = s.choose ?? ''; turned = 0; const f = four[FOUR.indexOf(choice as typeof FOUR[number])]; if (f) f.glad = 1.7; }
      if (key !== printed) { tear(); if (pass) { face = new MeshBasicMaterial({ map: print(pass) }); slip = places.sheet('ticket', face); slip.visible = false; clerk.give(slip, 0.1); since = 0; loose = false; printed = key; } }
    },
    /** A new ticket waits until the student has walked up to the window. True while something here moves. */
    tick(dt: number, cam: PerspectiveCamera, still: boolean, tall: boolean) {
      clerk.pose = slip ? (loose ? 'wave' : 'offer') : 'idle'; clerk.tick(dt, still);
      if (open) four.forEach((f, i) => {
        const on = FOUR[i] === choice, k = still ? 1 : 1 - Math.exp(-dt * 7), was = f.out; f.out += ((on ? 1.15 : 0) - f.out) * k; f.glad = on || f.glad < 0 ? f.glad + (on ? -dt : dt) : 0;
        const stepping = Math.abs(f.out - was) / Math.max(dt, 0.001) > 0.25; place(i, f.out, f.p.root.position); f.p.root.position.y = groundAt(f.p.root.position);
        f.yaw += ((on ? turned : 0) - f.yaw) * k; f.p.root.rotation.y = S.ry + f.yaw; f.p.speed = 1.3; f.p.pose = stepping ? 'walk' : on && f.glad > 0 ? 'cheer' : !on && !choice && f.glad < 0 && f.glad > -0.9 ? 'wave' : 'idle'; f.p.tick(dt, still);
      });
      if (!slip) return open;
      since += dt; slip.visible = since > 0.5 || still; if (since > 2.1 || still) {
        if (!loose) { slip.updateWorldMatrix(true, false); slip.matrixWorld.decompose(from, fromQ, size); group.attach(slip); slip.matrixAutoUpdate = true; slip.scale.setScalar(1); loose = true; }
        const k = still ? 1 : easeIO(clamp((since - 2.1) / 1.1)), w = 2 * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, d = 0.44 / ((tall ? 0.8 : 0.33) * w);
        aim.set(tall ? 0 : -0.5, tall ? 0.45 : -0.06 + Math.sin(since * 1.3) * (still ? 0 : 0.006), 0.5).unproject(cam).sub(cam.position).normalize(); aim.multiplyScalar(d).add(cam.position);
        slip.position.lerpVectors(from, aim, k); slip.position.y += Math.sin(Math.PI * k) * 0.12; slip.quaternion.slerpQuaternions(fromQ, cam.quaternion, k);
      }
      return true;
    },
    spin(rad: number) { turned += rad; },
    who: (i: number, o: Vector3) => (open ? place(i, four[i]?.out ?? 0, o).setY(groundAt(o)) : null),
  };
}
