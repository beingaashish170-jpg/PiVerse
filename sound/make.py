"""Every sound in PiVerse, made from nothing: no samples, no licences. Writes client/public/audio and the list of effects.
Run with a Python that has numpy (Blender's own does) and ffmpeg on the path:
    "D:/Blender/5.3/python/bin/python.exe" sound/make.py
"""
import json, math, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(HERE, '..', 'client'); OUT = os.path.join(APP, 'public', 'audio'); SR = 32000; R = np.random.default_rng(7)
LEAD = .25 # a loop is written with this much of its own end before it and of its start after it: an encoder's silence never falls into the loop

def t_(d): return np.arange(int(d * SR)) / SR
def env(n, a, r, hold=1.0): e = np.ones(n) * hold; i, j = min(n, int(a * SR)), min(n, int(r * SR)); e[:i] *= np.sin(np.linspace(0, math.pi / 2, i)) ** 2; e[n - j:] *= np.cos(np.linspace(0, math.pi / 2, j)) ** 2; return e
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def band(x, lo, hi, soft=.5):
    """Keeps lo..hi Hz, with soft shoulders."""
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6; g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft)); return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def noise(d): return R.standard_normal(int(d * SR))
def room(x, size=1.6, wet=.25, dark=3200):
    """A hall, or a valley: what comes back is later and duller."""
    n = int(size * SR); tail = []
    for _ in range(2): h = R.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.2 / size); h[:int(.012 * SR)] = 0; tail.append(band(h, 180, dark))
    L = len(x) + n; F = np.fft.rfft(x, L); out = [np.fft.irfft(F * np.fft.rfft(h / np.sqrt(np.sum(h ** 2)), L), L) for h in tail]; dry = np.concatenate([x, np.zeros(n)]); return np.stack([dry + wet * o for o in out])
class Tape:
    def __init__(s, d, tail=6): s.x = np.zeros((2, int((d + tail) * SR))); s.d = d
    def put(s, x, at, gain=1., pan=0.):
        x = np.stack([x, x]) if x.ndim == 1 else x; i = int(at * SR); n = min(x.shape[1], s.x.shape[1] - i)
        if n > 0: s.x[0, i:i + n] += x[0, :n] * gain * math.cos((pan + 1) * math.pi / 4) * 1.41; s.x[1, i:i + n] += x[1, :n] * gain * math.sin((pan + 1) * math.pi / 4) * 1.41
    def loop(s): n = int(s.d * SR); y = s.x[:, :n].copy(); e = s.x[:, n:]; y[:, :e.shape[1]] += e; k = int(LEAD * SR); return np.concatenate([y[:, -k:], y, y[:, :k]], 1)

# ---------- instruments ----------
def bansuri(m, d, slide=0., soft=1.):
    """A bamboo flute: a near pure tone, breath in it, a vibrato that comes late, and a slide into the note."""
    t = t_(d); vib = 1 + .0055 * np.sin(2 * math.pi * 5.1 * t + R.uniform(0, 6)) * np.clip((t - .28) / .5, 0, 1); bend = 2 ** (slide * np.exp(-t / .055) / 12); ph = 2 * math.pi * np.cumsum(hz(m) * vib * bend) / SR
    x = np.sin(ph) + .26 * np.sin(2 * ph + .3) + .1 * np.sin(3 * ph) + .035 * np.sin(4 * ph); air = band(noise(d), hz(m) * .9, hz(m) * 2.6) * .55 + band(noise(d), 2400, 6000) * .12; puff = np.exp(-t / .05)
    return (x * .5 + air * (.06 + .22 * puff)) * env(len(t), .07, min(.22, d * .4)) * (.82 + .18 * np.sin(math.pi * np.clip(t / d, 0, 1))) * soft
def pluck(m, d=2.2, bright=.5):
    """A tungna's string, by Karplus and Strong."""
    f = hz(m); n = int(SR / f); b = band(np.concatenate([R.uniform(-1, 1, n)] * 3), 60, 900 + 4200 * bright)[n:2 * n]; out = np.empty(int(d * SR)); k = .9965 - .0006 * max(0, m - 62) / 4
    rows = len(out) // n + 1; cur = b.copy(); acc = []
    for _ in range(rows): acc.append(cur); cur = k * (.5 * cur + .5 * np.roll(cur, 1))
    out[:] = np.concatenate(acc)[:len(out)]; return out / (np.abs(out).max() + 1e-9) * env(len(out), .002, d * .4) * .7
def madal(kind):
    """The hill drum: 'din' the big head, 'ta' the small one, 'ka' a flat hand."""
    d = {'din': .55, 'ta': .3, 'ka': .12}[kind]; t = t_(d); f0, f1, k = {'din': (126, 84, 7), 'ta': (330, 276, 15), 'ka': (210, 180, 40)}[kind]; ph = 2 * math.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 26)) / SR
    x = np.sin(ph) * np.exp(-t * k) + .35 * np.sin(ph * 1.593 + .4) * np.exp(-t * k * 1.9) + .16 * np.sin(ph * 2.14) * np.exp(-t * k * 2.6); return (x + band(noise(d), 700, 3600) * np.exp(-t * 90) * (.5 if kind == 'ka' else .22)) * env(len(t), .001, .03)
def bell(f, d=3.5, parts=((1, 1, 1), (2.01, .5, 1.5), (2.74, .34, 2.1), (4.1, .2, 3), (5.43, .12, 4.2))):
    t = t_(d); return sum(a * np.sin(2 * math.pi * f * r * t + i) * np.exp(-t * k * 2.6 / d * 1.4) for i, (r, a, k) in enumerate(parts)) * env(len(t), .002, d * .3) * .45
def pad(ms, d, a=1.5, r=1.5, warm=1100):
    """Strings far away, or a harmonium's breath."""
    t = t_(d); x = np.zeros((2, len(t)))
    for m in ms:
        for side in (0, 1):
            for det in (-.06, .05): ph = 2 * math.pi * hz(m + det * (1 if side else -1)) * t + R.uniform(0, 6) + .6 * np.sin(2 * math.pi * .13 * t + m); x[side] += sum(np.sin(ph * h) / h ** 1.35 for h in range(1, 7)) * .16
    return np.stack([band(c, 70, warm) for c in x]) * env(len(t), a, r)
def drone(m, d):
    """A tanpura's hum under everything."""
    t = t_(d); x = sum(np.sin(2 * math.pi * hz(m) * h * t + h) / h ** 1.1 * (.55 + .45 * np.sin(2 * math.pi * t * (.07 + .023 * h) + h * 2)) for h in range(1, 9)); return x * .16

# ---------- music ----------
def village():
    """Morning in the village. Jhyaure, the six-beat of the hills, in D: a string, a soft madal, and a flute that answers itself and then rests. Our own tune."""
    beat = .355; bar = beat * 6; bars = 28; T = Tape(bar * bars); D = 62
    chords = [(50, 57, 62, 66), (50, 57, 62, 66), (55, 59, 62, 67), (50, 57, 62, 66), (47, 54, 59, 62), (52, 55, 59, 64), (45, 52, 57, 61), (50, 57, 62, 66)]
    for b in range(bars):
        c = chords[b % 8]; at = b * bar
        if b % 2 == 0: T.put(pad([c[0] + 12, c[1], c[3]], bar * 2 + 1.2, 1.1, 1.3), at, .15)
        for k, (i, up) in enumerate(((0, 0), (2, 0), (3, 0), (1, 12), (2, 0), (3, 0))):
            if k in (4,) and b % 4 == 3: continue
            T.put(pluck(c[i] + up, 2, .34), at + k * beat + R.uniform(-.008, .008), (.3 if k in (0, 3) else .19) * R.uniform(.85, 1.1), -.35 + .12 * i)
        if b >= 4 and not 14 <= b < 16:
            for k, s, g in ((0, 'din', .34), (2, 'ta', .12), (3, 'ka', .12), (4, 'ta', .17), (5, 'ta', .1)): T.put(madal(s), at + k * beat + R.uniform(-.006, .006), g * R.uniform(.85, 1.1), .22)
        if b % 8 == 0: T.put(room(bell(1174.7, 3), 2, .5)[0], at, .05, .5)
    # the flute: (bar, beat, length in beats, step of the scale, slide)
    P = lambda n: D + 12 + [0, 2, 4, 7, 9][n % 5] + 12 * (n // 5)
    song = [(4, 0, 3, 2, -2), (4, 3, 1, 3, 0), (4, 4, 2, 4, 0), (5, 0, 4, 3, 0), (5, 4, 2, 2, 0), (6, 0, 3, 1, -2), (6, 3, 1, 2, 0), (6, 4, 2, 1, 0), (7, 0, 5, 0, 0),
            (8, 0, 3, 4, -3), (8, 3, 1, 5, 0), (8, 4, 2, 4, 0), (9, 0, 3, 3, 0), (9, 3, 3, 2, 0), (10, 0, 2, 1, 0), (10, 2, 1, 2, 0), (10, 3, 3, 1, 0), (11, 0, 5, 0, -2),
            (16, 0, 4, 5, -3), (16, 4, 2, 6, 0), (17, 0, 3, 5, 0), (17, 3, 3, 4, 0), (18, 0, 3, 3, -2), (18, 3, 1, 4, 0), (18, 4, 2, 3, 0), (19, 0, 5, 2, 0),
            (20, 0, 3, 2, -2), (20, 3, 1, 3, 0), (20, 4, 2, 4, 0), (21, 0, 3, 3, 0), (21, 3, 3, 1, 0), (22, 0, 2, 2, 0), (22, 2, 1, 1, 0), (22, 3, 3, -1, 0), (23, 0, 6, 0, -2)]
    fl = np.zeros(T.x.shape[1])
    for b, k, n, s, sl in song: x = bansuri(P(s), n * beat * 1.04, sl); i = int((b * bar + k * beat) * SR); fl[i:i + len(x)] += x[:len(fl) - i]
    T.put(room(fl, 2.2, .42)[:, :T.x.shape[1]], 0, .2, .12); return T.loop()

def intro(beats):
    """The opening, to the story's own clock (client/src/world/take.ts): dark and alone; the light; the gate that rises; the valley."""
    beam, rise0, rise1, over = beats; T = Tape(over + 9, 0); n = T.x.shape[1]
    low = drone(38, over + 9) * np.interp(np.arange(n) / SR, [0, 5, beam, rise0, over, over + 9], [0, .8, .8, .5, .25, 0]); T.put(low, 0, .5)
    T.put(pad([50, 53, 57], 15, 5, 5, 700), 5, .2); T.put(pad([46, 53, 58], 8, 3, 3, 700), 18.4, .18)
    for at, m, d, s in ((7.4, 69, 2.2, -1), (9.6, 65, 1, 0), (10.4, 62, 1.6, -1), (18.7, 60, .9, 0), (19.5, 62, 1.3, -2)): T.put(room(bansuri(m, d, s), 3, .7, 2200), at, .17, -.2)
    # the light comes down: a shimmer, and the key turns from minor to major
    for k in range(16): T.put(room(bell(hz(86 + [0, 2, 4, 7, 9][int(R.integers(5))] + 12 * int(R.integers(2))), 2.6), 2.4, .6), beam + .3 + k * .21 + R.uniform(0, .1), .035 * (1 - k / 22), R.uniform(-.8, .8))
    T.put(pad([50, 57, 62, 66], rise0 - beam + 2, 2.4, 2, 1300), beam, .24); T.put(pad([43, 50, 59, 62, 67], 4, 1.6, 1.6, 1500), rise0 - 3.4, .2)
    # the gate rises
    for at, ms in ((rise0, (45, 52, 57, 61, 64)), ((rise0 + rise1) / 2, (47, 54, 59, 62, 66))): T.put(pad(ms, (rise1 - rise0) / 2 + 1.6, 1.2, 1.4, 2000), at, .26)
    k = rise0
    while k < rise1 - .2: u = (k - rise0) / (rise1 - rise0); T.put(madal('din'), k, .1 + .34 * u, 0); k += .71 - .36 * u
    # the valley
    T.put(pad([38, 50, 57, 62, 66, 69], 8, .5, 4, 2400), rise1, .34); T.put(pad([43, 50, 59, 62, 67], 6, 1.4, 3, 2000), rise1 + 5, .22); T.put(pad([38, 50, 57, 62, 66], over + 9 - rise1 - 9, 1.5, 5, 1400), rise1 + 9, .2); T.put(room(bell(146.8, 6), 3, .6), rise1, .2)
    beat = .355
    for b in range(5):
        for j, m in enumerate((50, 62, 66, 69, 62, 66) if b % 2 == 0 else (43, 59, 62, 67, 59, 62)): T.put(pluck(m, 2, .4), rise1 + 1 + (b * 6 + j) * beat, .24 if j % 3 == 0 else .15, -.3 + .1 * j)
        for j, s, g in ((0, 'din', .32), (2, 'ta', .12), (4, 'ta', .16)): T.put(madal(s), rise1 + 1 + (b * 6 + j) * beat, g, .2)
    at = rise1 + 1
    for m, d, s in ((78, 3, -2), (81, 1, 0), (83, 2, 0), (81, 4, 0), (78, 2, 0), (76, 3, -2), (78, 1, 0), (76, 2, 0), (74, 7, -2)): T.put(room(bansuri(m, d * beat * 1.05, s), 2.4, .5), at, .2, .1); at += d * beat
    return T.x

def air():
    """Outside: wind over the ridge, birds in the trees, a cowbell and a cock from a house far off."""
    D = 36; T = Tape(D); n = int(D * SR); t = np.arange(n) / SR; f = np.fft.rfftfreq(n, 1 / SR) + 1
    for side in (-1, 1): # wind is noise made in a ring, so that it has no seam
        sp = (R.standard_normal(len(f)) + 1j * R.standard_normal(len(f))) / f ** .8 / (1 + (f / 620) ** 4) * (f > 60); w = np.fft.irfft(sp, n); w /= np.abs(w).max(); g = .55 + .25 * np.sin(2 * math.pi * 2 * t / D + side) + .2 * np.sin(2 * math.pi * 5 * t / D + side * 2); T.put(w * g, 0, .2, side * .8)
    def chirp(f0, f1, d, wob=0): u = t_(d); return np.sin(2 * math.pi * np.cumsum(f0 + (f1 - f0) * u / d + wob * np.sin(2 * math.pi * 31 * u)) / SR) * np.sin(math.pi * u / d) ** 1.4
    for _ in range(15):
        at, pan, g, kind = R.uniform(0, D - 2), R.uniform(-.9, .9), R.uniform(.012, .04), int(R.integers(4)); base = R.uniform(2600, 4300)
        if kind == 0: notes = [(k * .13, chirp(base * 1.1, base * .86, .085)) for k in range(int(R.integers(3, 7)))]
        elif kind == 1: notes = [(0, chirp(base * .8, base * 1.15, .2, 90)), (.27, chirp(base, base * .8, .26, 60))]
        elif kind == 2: notes = [(k * .075, chirp(base * 1.2, base * 1.25, .05)) for k in range(int(R.integers(6, 12)))]
        else: notes = [(0, chirp(1250, 1180, .2)), (.34, chirp(1010, 980, .36))] # a cuckoo on the far slope
        for dt, x in notes: T.put(room(x, 1.4, .5, 5200), at + dt, g, pan)
    for at, g in ((6.2, .03), (6.9, .02), (21.4, .028), (22.3, .02), (23.5, .024)): T.put(room(bell(680 * R.uniform(.98, 1.02), .9, ((1, 1, 1), (1.47, .7, 1.4), (2.2, .5, 2))), 1.8, .8), at, g, -.6)
    return T.loop()

# ---------- effects ----------
def mix(d, *parts):
    x = np.zeros(int(d * SR))
    for at, g, y in parts: i = int(at * SR); y = y[:len(x) - i]; x[i:i + len(y)] += g * y
    return x
def wood(f, d=.16): t = t_(d); return (np.sin(2 * math.pi * f * t) * np.exp(-t * 46) + .5 * np.sin(2 * math.pi * f * 2.41 * t) * np.exp(-t * 80) + .5 * band(noise(d), 900, 4200) * np.exp(-t * 190))
def sweep(d, lo0, hi0, lo1, hi1, peak=.4):
    n = int(d * SR); a, b = band(noise(d), lo0, hi0), band(noise(d), lo1, hi1); u = np.linspace(0, 1, n); return (a * (1 - u) + b * u) * np.interp(u, [0, peak, 1], [0, 1, 0]) ** 1.6
def page(): return mix(.5, (0, .5, sweep(.34, 900, 3200, 2200, 7000, .55)), (.27, .5, band(noise(.16), 500, 3800) * np.exp(-t_(.16) * 34)), (.05, .18, sweep(.2, 3000, 8000, 3000, 9000, .3)))
def creak(d, f0, f1):
    t = t_(d); f = np.interp(t, [0, d * .5, d], [f0, f1, f0 * .9]) * (1 + .05 * np.cumsum(R.standard_normal(len(t))) / 180); ph = np.cumsum(f) / SR; return band((ph % 1 < .09).astype(float) - .09, 260, 2400) * np.sin(math.pi * t / d) ** .7
def horn():
    """The tune a bus plays on a hill road, so that whoever is round the bend knows."""
    def note(m, d): t = t_(d); ph = 2 * math.pi * hz(m) * t; return sum(np.sin(ph * h + h) * a for h, a in ((1, 1), (2, .7), (3, .55), (4, .3), (5, .2), (6, .1))) * env(len(t), .012, .05) * .3
    return room(mix(1.1, *[(at, 1, note(m, d) + .8 * note(m + 4, d)) for at, m, d in ((0, 69, .13), (.15, 73, .13), (.3, 76, .13), (.45, 73, .13), (.6, 76, .34))]), .9, .35)[0]
def engine():
    d = 2.; t = t_(d); x = sum(np.sin(2 * math.pi * f * t + p) * a for f, p, a in ((29, 0, .7), (58, 1, 1), (87, 2, .7), (116, .4, .45), (174, 1.2, .25), (232, 2.2, .12))) * (1 + .25 * np.sin(2 * math.pi * 14.5 * t)); n = np.fft.irfft(np.fft.rfft(R.standard_normal(len(t))) * (lambda f: 1 / (1 + (f / 380) ** 3) * (f > 90))(np.fft.rfftfreq(len(t), 1 / SR)), len(t)); return x * .25 + n / np.abs(n).max() * .18 # whole turns in two seconds: it has no seam
def voice(f, vowel, d):
    """One murmured syllable: a throat and two formants, no words in it."""
    t = t_(d); ph = np.cumsum(f * (1 + .05 * np.sin(math.pi * t / d)) * np.ones(len(t))) / SR; src = 2 * (ph % 1) - 1; x = sum(band(src, c * .82, c * 1.2) * g for c, g in vowel); return x * env(len(t), .025, .06)
AH, OH, EH, UH = ((720, 1), (1180, .55), (2500, .12)), ((470, 1), (860, .5), (2400, .08)), ((520, 1), (1750, .45), (2500, .14)), ((400, 1), (1050, .4), (2300, .08))
def chime(ms, gap=.09, d=1.3): return room(mix(len(ms) * gap + d, *[(i * gap, .8, bell(hz(m), d, ((1, 1, 1), (2, .3, 1.7), (3.01, .16, 2.6)))) for i, m in enumerate(ms)]), 1, .3)[0]
def effects():
    E = {'tap': mix(.14, (0, .7, wood(520, .12))), 'pick': mix(.5, (0, .5, wood(620, .1)), (.03, .4, pluck(74, .45, .5)), (.1, .36, pluck(78, .4, .5))),
         'page': page(), 'book': mix(1., (0, .28, creak(.3, 60, 90)), (.16, 1, page()), (.5, .9, wood(120, .3))), 'door': room(mix(1.15, (0, .75, creak(.75, 62, 118)), (.02, .5, wood(310)), (.84, 1.2, wood(95, .28)), (.86, .4, wood(210))), .7, .3)[0],
         'busdoor': mix(1., (0, .4, sweep(.42, 1800, 7000, 900, 4000, .12)), (.36, .9, wood(140, .25)), (.42, .5, wood(260))), 'horn': horn(), 'brake': mix(1.2, (0, .1, np.sin(2 * math.pi * np.cumsum(np.linspace(1350, 1040, int(.55 * SR))) / SR) * env(int(.55 * SR), .12, .25)), (.45, .5, sweep(.7, 1500, 8000, 700, 5000, .08))),
         'engine': engine(), 'arrive': chime([74, 78, 81], .13, 1.6), 'right': chime([78, 83], .1, 1), 'wrong': mix(.5, (0, .6, pluck(57, .45, .2)), (.11, .6, pluck(54, .4, .2))), 'star': chime([86], .1, 1), 'done': chime([74, 76, 81, 86], .1, 1.6),
         'win': room(mix(3.2, *[(i * .15, .6, pluck(m, 1.6, .6)) for i, m in enumerate((62, 66, 69, 74, 78, 81))], *[(k * .15, .7, madal('din' if k % 3 == 0 else 'ta')) for k in range(9)], (.9, .55, bansuri(86, .32, -2)), (1.2, .55, bansuri(88, .2)), (1.38, .6, bansuri(90, 1.3, -1)), (1.35, .7, bell(587.3, 1.8))), 1.6, .4)[0],
         'bell': room(bell(523, 2.6, ((1, 1, 1), (2.4, .6, 1.4), (3.9, .4, 2.2), (5.1, .2, 3))), 1.6, .4)[0], 'swish': sweep(.75, 200, 900, 400, 1800, .4) * .8, 'light': room(mix(3., *[(k * .1, .5, bell(hz(m), 2)) for k, m in enumerate((74, 78, 81, 86, 90, 93))], (0, .25, sweep(2., 400, 2000, 2000, 7000, .7))), 2, .6)[0],
         'rise': room(mix(5.5, (0, 1.3, band(noise(5.5), 30, 170) * np.interp(t_(5.5), [0, 1.2, 4, 5.5], [0, 1, 1, 0])), *[(.3 + k * .42, .7 + .3 * (k % 2), wood(70 + 8 * (k % 4), .3)) for k in range(12)]), 1.6, .4)[0], 'step': mix(.16, (0, .8, band(noise(.14), 160, 1400) * np.exp(-t_(.14) * 42)))}
    for k, (f, v) in enumerate(((168, AH), (150, OH), (182, EH), (142, UH), (160, AH))): E[f'say{k}'] = voice(f, v, .15 + .02 * (k % 3))
    return E

def write(name, x, rate, loud):
    x = np.atleast_2d(x); x = x / max(1e-9, np.sqrt(np.mean(x ** 2))) * 10 ** (loud / 20); x = np.tanh(x * .9) / .9; p = np.abs(x).max(); x = x / max(1, p / .93); f = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-b:a', rate, f], input=x.T.astype('<f4').tobytes(), check=True)
    print(f'{name}: {x.shape[1] / SR:.2f} s, peak {20 * math.log10(np.abs(x).max()):.1f} dB, rms {20 * math.log10(np.sqrt(np.mean(x ** 2))):.1f} dB, {os.path.getsize(f) // 1024} KB')

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    write('village', village(), '80k', -21); write('intro', intro((26.6, 34.4, 41, 51)), '80k', -20); write('air', air(), '64k', -27)
    at, list_, all_ = .1, {}, [np.zeros(int(.1 * SR))]
    for k, x in effects().items(): x = x / np.abs(x).max() * .8; d = len(x) / SR; list_[k] = [round(at, 4), round(d, 4)]; gap = np.zeros(int(.12 * SR)); all_ += [x, gap]; at += (len(x) + len(gap)) / SR
    x = np.concatenate(all_); f = os.path.join(OUT, 'effects.mp3'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '64k', f], input=x.astype('<f4').tobytes(), check=True)
    json.dump({'lead': LEAD, 'effects': list_}, open(os.path.join(APP, 'src', 'features', 'sound', 'effects.json'), 'w'), indent=1); print('effects:', len(list_), f'{at:.1f} s', os.path.getsize(f) // 1024, 'KB')
