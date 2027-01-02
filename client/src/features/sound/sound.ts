import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { effects, lead } from './effects.json';
import type { Mix, Music } from './mix';

/**
 * Everything one hears in PiVerse goes through here: one music at a time, the air outside, and short effects. Nothing is
 * fetched before the first touch (browsers keep a page silent until then), nor while it is turned off.
 */
export type Effect = keyof typeof effects;
export type SoundPrefs = { music: boolean; effects: boolean; musicVolume: number; effectsVolume: number };
export const SOUND_DEFAULT: SoundPrefs = { music: true, effects: true, musicVolume: 0.6, effectsVolume: 0.7 };
const KEY = 'piverse:sound';
const unit = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : d);
/** Whatever was kept, as preferences: a missing or broken value is the usual one. */
export function readPrefs(raw: unknown): SoundPrefs {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { music: o.music !== false, effects: o.effects !== false, musicVolume: unit(o.musicVolume, SOUND_DEFAULT.musicVolume), effectsVolume: unit(o.effectsVolume, SOUND_DEFAULT.effectsVolume) };
}
const load = () => { try { return readPrefs(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return SOUND_DEFAULT; } };

let prefs: SoundPrefs = typeof localStorage === 'undefined' ? SOUND_DEFAULT : load();
const subs = new Set<() => void>();
let ctx: AudioContext | null = null, musicBus: GainNode, effectBus: GainNode, airBus: GainNode;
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
  glide(musicBus, prefs.music ? loud(prefs.musicVolume) : 0, 0.3); glide(effectBus, prefs.effects ? loud(prefs.effectsVolume) * 1.3 : 0, 0.12); glide(airBus, prefs.effects ? loud(prefs.effectsVolume) : 0, 0.3);
  const name = prefs.music && prefs.musicVolume > 0 ? want.music : null;
  if (music && music.name !== name) { fadeOut(music, 1.6); music = null; }
  if (music) glide(music.gain, want.level, 1.4);
  else if (name) void file(name).then((b) => { if (!music && want.music === name && prefs.music && ctx?.state === 'running') { music = begin(name, b, musicBus); glide(music.gain, want.level, name === 'intro' ? 1 : 3.5); } }, () => undefined);
  const out = prefs.effects && prefs.effectsVolume > 0 ? want.air : 0;
  if (air && !out) { fadeOut(air, 1.2); air = null; }
  if (air) glide(air.gain, out, 1.4);
  else if (out) void file('air').then((b) => { if (!air && want.air && prefs.effects && ctx?.state === 'running') { air = begin('air', b, airBus); glide(air.gain, want.air, 3); } }, () => undefined);
}

/** The first touch of a page lets it speak. */
function wake() {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    ctx = new AudioContext(); const all = ctx.createDynamicsCompressor(); all.connect(ctx.destination);
    [musicBus, effectBus, airBus] = [0, 0, 0].map(() => { const g = ctx!.createGain(); g.gain.value = 0; g.connect(all); return g; }) as [GainNode, GainNode, GainNode];
    if (prefs.effects) void file('effects').catch(() => undefined);
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume().then(tune, () => undefined); else tune();
}
/** Starts listening for that touch, and falls silent while nobody is looking at the page. */
export function startSound() {
  const asleep = () => { if (document.hidden) void ctx?.suspend(); else if (ctx) wake(); };
  window.addEventListener('pointerdown', wake, true); window.addEventListener('keydown', wake, true); document.addEventListener('visibilitychange', asleep);
  return () => { window.removeEventListener('pointerdown', wake, true); window.removeEventListener('keydown', wake, true); document.removeEventListener('visibilitychange', asleep); want = { music: null, level: 0, air: 0 }; hum(false); tune(); };
}

export const sound = {
  get: () => prefs,
  on(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  set(p: Partial<SoundPrefs>) {
    prefs = readPrefs({ ...prefs, ...p }); subs.forEach((f) => f());
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode: for this visit */ }
    tune();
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

/** Someone speaks: a murmur as long as the words, for those who have no recorded voice. Returns how to stop it. */
export function murmur(text: string, deep = 1) {
  const n = Math.min(16, Math.max(2, Math.round(text.length / 6))); let i = 0, timer = 0;
  const one = () => { sound.play(`say${Math.floor(Math.random() * 5)}` as Effect, 0.3 + Math.random() * 0.12, deep * (0.92 + Math.random() * 0.2)); if (++i < n) timer = window.setTimeout(one, 125 + (i % 5 === 0 ? 190 : Math.random() * 60)); };
  one(); return () => window.clearTimeout(timer);
}

/** Gives what stands in a speech bubble a voice whenever its words change: short, and not for every sign one's pointer crosses. */
export function useVoice(bubble: RefObject<HTMLElement | null>, on = true) {
  const said = useRef({ text: '', at: 0, stop: () => {} });
  useEffect(() => {
    const text = on ? (bubble.current?.textContent ?? '') : '', s = said.current;
    if (text === s.text) return; s.text = text; s.stop();
    if (text && performance.now() - s.at > 1200) { s.at = performance.now(); s.stop = murmur(text.slice(0, 42), 1.25); }
  });
  useEffect(() => { const s = said.current; return () => s.stop(); }, []);
}

export const useSound = () => useSyncExternalStore(sound.on, sound.get, sound.get);
if (import.meta.env?.DEV) Object.assign(globalThis, { __sound: { get ctx() { return ctx; }, get music() { return music; }, get air() { return air; }, get motor() { return motor; }, get want() { return want; }, files } });
