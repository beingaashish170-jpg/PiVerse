import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { effects, lead } from './effects.json';
import type { LineId, Speaker } from './lines';
import { linesOf } from './lines';
import { journey } from '../../world/journey';
import type { Mix, Music } from './mix';

/**
 * Everything one hears in PiVerse goes through here: one music at a time, one voice at a time, the air outside, and short effects. Nothing is
 * fetched before the first touch (browsers keep a page silent until then), nor while it is turned off.
 */
export type Effect = keyof typeof effects;
export type SoundPrefs = { music: boolean; effects: boolean; voice: boolean; musicVolume: number; effectsVolume: number; voiceVolume: number };
export const SOUND_DEFAULT: SoundPrefs = { music: true, effects: true, voice: true, musicVolume: 0.6, effectsVolume: 0.7, voiceVolume: 0.9 };
const KEY = 'piverse:sound';
const unit = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : d);
/** Whatever was kept, as preferences: a missing or broken value is the usual one. */
export function readPrefs(raw: unknown): SoundPrefs {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { music: o.music !== false, effects: o.effects !== false, voice: o.voice !== false, musicVolume: unit(o.musicVolume, SOUND_DEFAULT.musicVolume), effectsVolume: unit(o.effectsVolume, SOUND_DEFAULT.effectsVolume), voiceVolume: unit(o.voiceVolume, SOUND_DEFAULT.voiceVolume) };
}
const load = () => { try { return readPrefs(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return SOUND_DEFAULT; } };

let prefs: SoundPrefs = typeof localStorage === 'undefined' ? SOUND_DEFAULT : load();
const subs = new Set<() => void>();
let ctx: AudioContext | null = null, musicBus: GainNode, effectBus: GainNode, airBus: GainNode, voiceBus: GainNode;
let want: Mix = { music: null, level: 0, air: 0 }, before = want, tasting = 0, introAt: () => number = () => 0;
type Loop = { name: Music | 'air'; src: AudioBufferSourceNode; gain: GainNode };
let music: Loop | null = null, air: Loop | null = null, motor: Loop | null = null;
const files = new Map<string, Promise<AudioBuffer>>(), last = new Map<string, number>();

/** A file, fetched once. One that failed (offline) is asked for again the next time. */
function file(name: string) {
  let f = files.get(name);
  if (!f) {
    f = fetch(`/audio/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(`no sound ${name}`); return r.arrayBuffer(); }).then((b) => ctx!.decodeAudioData(b));
    files.set(name, f); f.catch(() => files.delete(name));
  }
  return f;
}
const glide = (g: GainNode, to: number, s: number) => { const now = ctx!.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(to, now, s / 3); };
/** The ear hears loudness in ratios: half way up a slider should sound half as loud. */
const loud = (x: number) => x * x;

function fadeOut(l: Loop | null, s: number) { if (!l) return; glide(l.gain, 0, s); try { l.src.stop(ctx!.currentTime + s * 2); } catch { /* it had already ended */ } }
function begin(name: 'village' | 'intro' | 'air', b: AudioBuffer, bus: GainNode): Loop {
  const src = ctx!.createBufferSource(), gain = ctx!.createGain(); src.buffer = b; gain.gain.value = 0; src.connect(gain).connect(bus);
  if (name === 'intro') { const t = introAt(); src.start(0, Math.min(t, b.duration - 0.1)); } // the story may have begun before the first touch: the score joins it where it is
  else { src.loop = true; src.loopStart = lead; src.loopEnd = b.duration - lead; src.start(0, lead); }
  return { name, src, gain };
}

/** Brings what is heard to what is wanted. Safe to call at any time and as often as one likes: it never starts a thing twice. */
function tune() {
  if (!ctx || ctx.state !== 'running') return;
  const under = talk?.parts.length ? 0.3 : 1; // the music makes room for a voice
  glide(voiceBus, prefs.voice ? loud(prefs.voiceVolume) * 1.5 : 0, 0.1);
  glide(musicBus, prefs.music ? loud(prefs.musicVolume) * under : 0, under < 1 ? 0.3 : 0.9); glide(effectBus, prefs.effects ? loud(prefs.effectsVolume) * 1.3 : 0, 0.12); glide(airBus, prefs.effects ? loud(prefs.effectsVolume) : 0, 0.3);
  const name = prefs.music && prefs.musicVolume > 0 ? want.music : null;
  if (music && music.name !== name) { fadeOut(music, 1.6); music = null; }
  if (music) glide(music.gain, want.level, 1.4);
  else if (name) void file(name).then((b) => { if (!music && want.music === name && prefs.music && ctx?.state === 'running') { music = begin(name, b, musicBus); glide(music.gain, want.level, name === 'intro' ? 1 : 3.5); } }, () => undefined);
  const out = prefs.effects && prefs.effectsVolume > 0 ? want.air : 0;
  if (air && !out) { fadeOut(air, 1.2); air = null; }
  if (air) glide(air.gain, out, 1.4);
  else if (out) void file('air').then((b) => { if (!air && want.air && prefs.effects && ctx?.state === 'running') { air = begin('air', b, airBus); glide(air.gain, want.air, 3); } }, () => undefined);
}

const awake = () => { tune(); if (talk && !talk.parts.length) void utter(talk); subs.forEach((f) => f()); };
/** The first touch of a page lets it speak. */
function wake() {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    ctx = new AudioContext(); const all = ctx.createDynamicsCompressor(); all.connect(ctx.destination);
    [musicBus, effectBus, airBus, voiceBus] = [0, 0, 0, 0].map(() => { const g = ctx!.createGain(); g.gain.value = 0; g.connect(all); return g; }) as [GainNode, GainNode, GainNode, GainNode];
    if (prefs.effects) void file('effects').catch(() => undefined);
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume().then(awake, () => undefined); else awake();
}
/** Starts listening for that touch, and falls silent while nobody is looking at the page. */
export function startSound() {
  const asleep = () => { if (document.hidden) void ctx?.suspend(); else if (ctx) wake(); };
  window.addEventListener('pointerdown', wake, true); window.addEventListener('keydown', wake, true); document.addEventListener('visibilitychange', asleep);
  return () => { window.removeEventListener('pointerdown', wake, true); window.removeEventListener('keydown', wake, true); document.removeEventListener('visibilitychange', asleep); want = { music: null, level: 0, air: 0 }; hum(false); tune(); };
}

export const sound = {
  get: () => prefs,
  /** False until the page's first touch: browsers keep it silent so far. */
  awake: () => ctx?.state === 'running',
  on(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  set(p: Partial<SoundPrefs>) {
    prefs = readPrefs({ ...prefs, ...p }); subs.forEach((f) => f());
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode: for this visit */ }
    if (!prefs.voice) hush(talk); tune();
  },
  /** What the page is like now; `at` tells how far into the story it is. */
  scene(m: Mix, at?: () => number) { window.clearTimeout(tasting); tasting = 0; want = m; if (at) introAt = at; tune(); },
  /** A few seconds of the music, for someone setting its loudness in a place that is otherwise quiet. */
  sample() { if (tasting) window.clearTimeout(tasting); else before = want; want = { music: 'village', level: 0.8, air: 0 }; tune(); tasting = window.setTimeout(() => { tasting = 0; want = before; tune(); }, 7000); },
  /** One short sound. The same one twice within a blink is heard once. */
  play(name: Effect, gain = 1, rate = 1) {
    if (!ctx || ctx.state !== 'running' || !prefs.effects || performance.now() - (last.get(name) ?? -1e3) < 55) return;
    last.set(name, performance.now()); const asked = performance.now();
    void file('effects').then((b) => {
      if (!ctx || performance.now() - asked > 250) return; // it came too late to belong to anything
      const [at, d] = effects[name] as [number, number], src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g).connect(effectBus); src.start(0, at - 0.01, d + 0.05);
    }, () => undefined);
  },
};

/** The bus's motor, for as long as it runs. */
let running = false;
export function hum(on: boolean) {
  running = on;
  if (!on) { fadeOut(motor, 0.7); motor = null; return; }
  if (motor || !ctx || !prefs.effects) return;
  void file('effects').then((b) => {
    if (motor || !ctx || !running) return; const [at, d] = effects.engine as [number, number], src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = b; src.loop = true; src.loopStart = at; src.loopEnd = at + d; gain.gain.value = 0; src.connect(gain).connect(effectBus); src.start(0, at); motor = { name: null, src, gain }; glide(gain, 0.34, 1.2);
  }, () => undefined);
}

/** What is being said, or waits for the page's first touch. One voice at a time: whoever begins ends the one before. */
type Talk = { who: Speaker; lines: LineId[]; asked: number; /** words that belong to a moment: a late start joins them where they are */ timed: boolean; /** whoever said it has gone, and it is let finish */ last?: boolean; parts: AudioBufferSourceNode[] };
let talk: Talk | null = null;
async function utter(t: Talk) {
  if (!ctx || ctx.state !== 'running' || !prefs.voice) return;
  const all = (await Promise.all(t.lines.map((l) => file(`voice/${t.who}/${l}`).catch(() => null)))).filter((b) => b !== null);
  if (talk !== t || t.parts.length || !all.length || !prefs.voice || ctx.state !== 'running') return;
  let at = ctx.currentTime + 0.03, late = t.timed ? (performance.now() - t.asked) / 1000 : 0; if (late < 0.3) late = 0;
  for (const b of all) {
    if (late >= b.duration) { late -= b.duration; continue; }
    const src = ctx.createBufferSource(); src.buffer = b; src.connect(voiceBus); src.start(at, late); at += b.duration - late + 0.16; late = 0; t.parts.push(src);
  }
  const end = t.parts.at(-1); if (end) end.onended = () => { if (talk === t) { talk = null; tune(); } };
  tune();
}
/** Lets a character say these lines. Returns how to stop them. */
export function say(who: Speaker, lines: LineId[], timed = false) {
  hush(talk); if (!lines.length) return () => {};
  const t: Talk = { who, lines, asked: performance.now(), timed, parts: [] }; talk = t; void utter(t);
  return () => hush(t);
}
function hush(t: Talk | null) { if (!t || talk !== t) return; talk = null; for (const p of t.parts) { p.onended = null; try { p.stop(); } catch { /* it had already ended */ } } tune(); }

/**
 * Speaks what stands in a bubble whenever its words change. It waits a moment first, so a pointer crossing the signs starts
 * nothing, and says each thing once: coming back to a sign, or to the greeting, is quiet. On the bus only the driver speaks
 * (`aboard`): the next page is open already, and its guide waits for the student to get there.
 */
export function useVoice(bubble: RefObject<HTMLElement | null>, who: Speaker, { on = true, name = '', aboard = false } = {}) {
  const riding = useSyncExternalStore(journey.on, journey.get, () => null) !== null;
  const now = useRef({ text: '', timer: 0, stop: () => {} }), said = useRef(new Set<string>());
  useEffect(() => {
    const el = on && riding === aboard ? bubble.current : null, ps = el ? [...el.querySelectorAll('p')] : [], text = (ps.length ? ps.map((p) => p.textContent).join(' ') : el?.textContent ?? '').trim(), s = now.current;
    if (text === s.text) return; s.text = text; window.clearTimeout(s.timer); s.stop(); s.stop = () => {};
    const begin = () => { if (talk?.last && talk.parts.length) { s.timer = window.setTimeout(begin, 150); return; } said.current.add(text); s.stop = say(who, linesOf(text, name)); };
    if (text && !said.current.has(text)) s.timer = window.setTimeout(begin, 320);
  });
  useEffect(() => { const s = now.current; return () => { window.clearTimeout(s.timer); if (!aboard && journey.get() && talk?.parts.length) talk.last = true; else s.stop(); s.text = ''; }; }, [aboard]); // "Hop on!" is heard to its end, though the bus is leaving
}

export const useSound = () => useSyncExternalStore(sound.on, sound.get, sound.get);
if (import.meta.env?.DEV) Object.assign(globalThis, { __sound: { get ctx() { return ctx; }, get music() { return music; }, get air() { return air; }, get motor() { return motor; }, get want() { return want; }, get talk() { return talk; }, files } });
