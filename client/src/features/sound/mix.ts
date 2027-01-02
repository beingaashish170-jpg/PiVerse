import type { Scene, Tale } from '../../world/stage';
import type { Step } from '../../world/journey';

/** What plays under a page. No browser in here, so it can be checked on its own (sound.check.ts). */
export type Music = 'village' | 'intro' | null;
export type Mix = { music: Music; /** 0 to 1, of the volume the student chose */ level: number; /** wind, birds: how near */ air: number };
const SILENT: Mix = { music: null, level: 0, air: 0 };

/** Where one reads, watches, answers or changes settings there is nothing under it: no music and no birds. */
const FOCUS = new Set<Scene['shot']>(['videos', 'concepts', 'techniques', 'level', 'office']);
/** Inside the school: the music stays outside the door, and no birds. */
const INDOORS = new Set<Scene['shot']>(['centre', 'class', 'map', 'hall']);

export function mixOf(at: { path: string; scene: Scene | null; tale: Tale; step: Step; playing: boolean }): Mix {
  const shot = at.scene?.shot;
  if (at.playing || !shot || at.path.startsWith('/preview')) return SILENT;
  if (at.step !== 'idle') return { music: 'village', level: 0.55, air: 0.6 }; // on the bus: one hears the road
  if (FOCUS.has(shot)) return SILENT;
  if (at.tale !== null && at.tale !== 'over') return { music: 'intro', level: 1, air: 0.35 };
  if (at.scene?.tale && at.tale === null) return { music: null, level: 0, air: 0.35 }; // the story is about to begin
  if (INDOORS.has(shot)) return { music: 'village', level: 0.4, air: 0 };
  if (shot === 'stop') return { music: 'village', level: 0.45, air: 0.6 }; // a form is being filled in
  return { music: 'village', level: 0.8, air: 1 };
}
