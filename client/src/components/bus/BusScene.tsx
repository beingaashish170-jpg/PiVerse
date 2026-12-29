import type { MouseEvent, ReactElement, ReactNode } from 'react';
import { Student } from '../illustrations/Students';
import type { GuideId } from '../../features/auth';
import { GATE, PLACES, type PlaceId } from '../../pages/piverse/placeList';
import { B, type Camera, P, ROWS } from './camera';
import { DEPTH, DRIVER_SCALE, DRIVER_Y, PLANS, depth, type Seat, type Spot } from './seating';
import Interior, { BusDefs, Door } from './Interior';
import { BackPassenger, ChiyaDai, Driver, MedalStudent, NewsUncle, OfficeDidi } from './People';
import Legs from './Legs';
import SeatRow from './Seats';

/** Who represents which place. The driver sells the tickets; the door is the way out. */
const ART: Record<PlaceId, () => ReactElement> = { tickets: Driver, tea: ChiyaDai, board: NewsUncle, medals: MedalStudent, office: OfficeDidi };

export type BusSceneProps = {
  cam: Camera;
  /** how much to enlarge the name tags so they stay readable on a small screen */
  textScale: number;
  guide: GuideId;
  guideTitle: string;
  shown: Spot | null;
  touring: boolean;
  doorOpen: boolean;
  bubble: ReactNode;
  onEnter: (e: MouseEvent, id: PlaceId, to: string) => void;
  onPoint: (id: Spot | null) => void;
  onDoor: () => void;
  onGuide: () => void;
};

/**
 * The bus from the last seat: the shell, then row by row from the front to you, the people in that row and then the
 * row's seat backs over them; the name tags and the guide's bubble go on top so nothing covers them.
 */
export default function BusScene(p: BusSceneProps) {
  const { cam } = p;
  const plan = PLANS[cam.kind];
  const at = (seat: Seat, y: number = B.seatTop) => P(cam, seat.x, y, depth(seat.row));
  const place = (id: PlaceId) => PLACES.find((q) => q.id === id)!;

  const feature = (id: PlaceId) => {
    const seat = plan.feature[id], s = depth(seat.row) * (id === 'tickets' ? DRIVER_SCALE : 1), [x, y] = id === 'tickets' ? at(seat, DRIVER_Y) : at(seat); // the driver sits up high in his cab, drawn a little larger so his face reads
    const D = ART[id], q = place(id);
    return (
      <a key={id} href={q.to} data-place={id} className={`pv-place bus-pax${p.shown === id ? ' is-pointed' : ''}`} aria-label={`${q.en}: ${q.says}`}
        onClick={(e) => p.onEnter(e, id, q.to)} onPointerEnter={() => p.onPoint(id)} onPointerLeave={() => p.onPoint(null)} onFocus={() => p.onPoint(id)} onBlur={() => p.onPoint(null)}>
        <g transform={`translate(${x} ${y}) scale(${s})`}><g className="pl-art"><D /></g></g>
      </a>
    );
  };
  const tag = (key: string, x: number, y: number, s: number, en: string, ne: string, on: boolean) => {
    const k = Math.max(s, 0.5) * p.textScale;
    return (
      <g key={key} className={`bus-tag${on ? ' is-on' : ''}`} transform={`translate(${x} ${y}) scale(${k})`} aria-hidden="true">
        <rect x="-96" y="-30" width="192" height="64" rx="16" className="bus-tag-bg" />
        <text y="-2" textAnchor="middle" className="bus-tag-en">{en}</text>
        <text y="24" textAnchor="middle" className="bus-tag-ne">{ne}</text>
      </g>
    );
  };

  const rows = [...ROWS.keys()].reverse(); // far to near
  const side = cam.kind === 'landscape';
  const g = plan.guide, gs = g ? depth(g.row) : 0, [gx, gy] = g ? at(g) : [0, 0];
  const [dx, dy] = side ? P(cam, -B.wall, -520, 0.39) : P(cam, -735, -500, 0.2);

  return (
    <svg className="bus-scene" viewBox={cam.viewBox} preserveAspectRatio="xMidYMid slice" role="group" aria-label="Inside the PiVerse bus">
      <BusDefs />
      {/* the bus and everyone in it rock gently on the road; the tags and the guide's bubble stay steady to read */}
      {/* every part carries its depth (data-k), so the camera can walk up the aisle through it (see dolly.ts) */}
      <g className="bus-rock">
      <g data-k={DEPTH.shell}>
      <Interior cam={cam} side={side} />
      {/* the way out */}
      <a href="#exit" data-place="gate" className={`pv-place bus-exit${p.shown === 'gate' ? ' is-pointed' : ''}`} aria-label={`${GATE.en}: ${GATE.says}`}
        onClick={(e) => { e.preventDefault(); p.onDoor(); }} onPointerEnter={() => p.onPoint('gate')} onPointerLeave={() => p.onPoint(null)} onFocus={() => p.onPoint('gate')} onBlur={() => p.onPoint(null)}>
        <g className="pl-art"><Door cam={cam} open={p.doorOpen} side={side} /></g>
      </a>
      </g>
      {/* the driver in his cab, behind the partition */}
      <g data-k={DEPTH.cab}>{feature('tickets')}</g>
      {rows.map((r) => (
        <g key={r} data-k={ROWS[r]}>
          {plan.backs.filter((b) => b.row === r).map((b, i) => { const [x, y] = at(b); return <g key={i} transform={`translate(${x} ${y}) scale(${ROWS[r]})`} className="bus-bg"><BackPassenger {...b} /></g>; })}
          {(Object.keys(plan.feature) as PlaceId[]).filter((id) => plan.feature[id].row === r).map(feature)}
          {g && g.row === r && (
            <g className="bus-guide">
              <svg x={gx - 150 * gs} y={gy - 330 * gs} width={300 * gs} height={575 * gs} viewBox="0 0 120 230" overflow="visible">
                <Student id={p.guide} />
              </svg>
            </g>
          )}
          <SeatRow cam={cam} s={ROWS[r]} row={r} />
        </g>
      ))}
        <g data-k={DEPTH.legs}><Legs cam={cam} /></g>
      </g>
      <rect className="bus-light" x="-1000" y="-500" width="3600" height="2400" /> {/* the light in here: dark in the town before dawn, warm at sunrise */}
      <g className="bus-ui">
      {/* the guide is a button too: tap for a tour */}
      {g && (
        <a href="#guide" className="bus-guide-hit" aria-label={`Talk to ${p.guideTitle}`} onClick={(e) => { e.preventDefault(); p.onGuide(); }}>
          <rect x={gx - 150 * gs} y={gy - 330 * gs} width={300 * gs} height={330 * gs} fill="transparent" />
        </a>
      )}

      {/* name tags, always readable */}
      {(Object.keys(plan.feature) as PlaceId[]).map((id) => {
        const seat = plan.feature[id], s = depth(seat.row), q = place(id);
        const [x, y] = id === 'tickets' ? P(cam, seat.x, -620, s) : at(seat, B.seatTop + 110);
        return tag(id, x, y, s, q.en, q.ne, p.shown === id);
      })}
      {tag('gate', dx, dy, side ? 0.39 : 0.2, GATE.en, GATE.ne, p.shown === 'gate')}
      {g && tag('guide', gx, gy + 90 * gs, gs, p.guideTitle, 'साथी', false)}
      {p.bubble}
      </g>
    </svg>
  );
}
