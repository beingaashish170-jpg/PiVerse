import { anchor } from '../../world/stage';
import Icon from '../app/Icon';
import type { Camp } from './MountainScene';

const STATE = { done: 'passed', current: 'your current camp', open: 'open', locked: 'locked' } as const;

/** The camps of the 3D mountain: a number plate pinned to each one, and the way back to the bus. The same links as on the drawn mountain. */
export default function CampPins({ list, picked, onPick, onBus }: { list: Camp[]; picked: string | null; onPick: (id: string) => void; onBus: () => void }) {
  return (
    <nav className="mt-pins" aria-label="Camps on the mountain">
      {list.map((c, i) => (
        <div key={c.id} className="pin" data-keep="" ref={anchor(`camp:${i}`)}>
          <a href={`#camp-${c.code}`} className={`pin-a camp cpin is-${c.status}${c.id === picked ? ' is-on' : ''}`} data-camp={c.id}
            aria-label={`${c.sample ? 'Sample camp' : 'Camp'} ${c.code}, ${c.title}: ${c.soon ? 'coming soon' : STATE[c.status]}`} onClick={(e) => { e.preventDefault(); onPick(c.id); }}>
            <span className="cpin-n">{c.status === 'done' ? <Icon name="check" size={14} /> : c.status === 'locked' && <Icon name={c.soon ? 'clock' : 'lock'} size={13} />}{c.code}</span>
            <span className="cpin-t">{c.title}</span>
          </a>
        </div>
      ))}
      <a href="/piverse" className="mt-bus sr-only" onClick={(e) => { e.preventDefault(); onBus(); }}>Back to the bus</a>
    </nav>
  );
}
