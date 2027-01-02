"""The three rooms of the Pathshala, in the Training Centre: blender -b -P training.py  ->  training.blend and client/public/models/training.glb
cinema: a dark room with a projector and a screen. reading: the library, with a carved stand for the book of the subject. practice: the workshop, a blackboard over a bench of instruments.
Each stands on z = 0 behind its doorway in the hall: the doorway is at f = 0, the room goes back to -DEEP. The light is worked out by Cycles and kept in
the colours, so the app draws them without a single lamp. SCREEN, LENS, STAND and SLOTS are the same numbers as in client/src/world/rooms.ts: keep them alike."""
import bpy, bmesh, math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import common
from kit import *
from town import Kit, post, torana
APP = os.path.join(HERE, '..', '..', 'client')
W, H = 3.4, 5.6
SCREEN = dict(w=6.0, h=3.375, z=2.8, f=-14.5)
LENS = (0, -6.62, 3.62)
STAND = (0, -5.2, 1.42); TILT = 42 # the middle of the open book, and how far its pages look up
SLOTS = [(-2.35, 2.66), (-1.55, 2.66), (1.55, 2.66), (2.35, 2.66), (-2.35, 1.82), (-1.55, 1.82), (1.55, 1.82), (2.35, 1.82)]
SPINES = ['#A92730', '#2A4F9E', '#E2C58F', '#1C6B5A', '#C98A2B', '#6B3F7D', '#17706F', '#EADFC8', '#8A4B12', '#7D2A5C', '#25405F']

def lattice(m, x0, x1, z0, z1, f, step=.2, c=C['wood'], t=.028):
    """A tikijhya: slats crossing on the slant, in a frame."""
    w, h = x1 - x0, z1 - z0
    for s in (1, -1):
        k = -h
        while k < w:
            a, b = max(0, k), min(w, k + h)
            if b - a > .06: p = lambda u: (x0 + u if s > 0 else x1 - u, f, z0 + u - k); m.rod(p(a), p(b), t * .6, c, 4)
            k += step
    for a, b in (((x0 - .07, z0 - .07), (x1 + .07, z0)), ((x0 - .07, z1), (x1 + .07, z1 + .07)), ((x0 - .07, z0), (x0, z1)), ((x1, z0), (x1 + .07, z1))): m.box((a[0], f - .04, a[1]), (b[0], f + .05, b[1]), C['woodDk'])

def cinema():
    m, lit = Kit(), Kit(); D = 15; rnd = random.Random(5)
    INK, INK2, CLOTH = '#1E1F3C', '#272A52', '#B3262F'
    m.box((-W, -D, -.2), (W, .1, 0), '#2B2338'); m.box((-.62, -D + 1.6, 0), (.62, .05, .012), '#5A2436') # carpet, and the runner down the middle
    m.box((-W, -D - .2, 0), (W, -D, H), '#15152A'); m.box((-W, -D, H), (W, -.1, H + .2), '#171730')
    for s in (1, -1):
        m.box((s * W, -D, 0), (s * (W + .15), -.1, H), INK)
        # the wall breathes in bays: padded panels between timber posts, a lamp behind a carved lattice in every other one
        for i in range(7):
            f = -1.1 - i * 1.95; m.box((s * (W - .12), f - .1, 0), (s * W, f + .1, H), C['woodDk'], .02); m.box((s * (W - .17), f - .15, 4.3), (s * W, f + .15, 4.5), C['wood'], .02); m.box((s * (W - .17), f - .15, .5), (s * W, f + .15, .66), C['wood'], .02)
            if i == 6: break
            a, b = f - .18, f - 1.77
            m.box((s * (W - .07), b, .7), (s * W, a, 1.7), INK2, .03)
            if i % 2 == 0:
                def sconce(): lattice(m, -.5, .5, 2.15, 3.85, .1, .2); lit.box((-.5, .012, 2.15), (.5, .03, 3.85), '#C77A35')
                m.at(s * W, (a + b) / 2, 0, -90 * s, sconce, lit)
            else: [m.box((s * (W - .07), b + .02 + k * .4, 1.85), (s * W, b + .36 + k * .4, 4.15), INK2, .03) for k in range(4)]
        m.box((s * (W - .1), -D, 0), (s * W, -.1, .22), C['woodDk']); m.box((s * (W - .16), -D, 4.55), (s * W, -.1, 4.68), C['wood'])
        lit.box((s * (W - .13), -D + .6, 4.7), (s * (W - .06), -.6, 4.73), '#7A4A22') # light let into the cornice
        for i in range(8): lit.box((s * .7 - .05, -2.6 - i * 1.3, .006), (s * .7 + .05, -2.5 - i * 1.3, .02), '#FFB65C') # the aisle's small lamps
    for i in range(8): f = -.9 - i * 1.9; m.box((-W, f - .12, H - .26), (W, f + .12, H), '#2A2030')
    # the screen in its black mask, a carved timber frame round it, a low stage, curtains drawn aside
    S = SCREEN; a, z0, z1, f = S['w'] / 2, S['z'] - S['h'] / 2, S['z'] + S['h'] / 2, S['f']
    m.box((-a - .09, f - .12, z0 - .09), (a + .09, f - .015, z1 + .09), '#07070D')
    m.box((-W, f - .3, z1 + .16), (W, f + .1, z1 + .46), C['woodDk'], .03); m.box((-W, f - .2, z1 + .22), (W, f + .15, z1 + .3), C['gold']); [m.box((x - .05, f, z1 + .46), (x + .05, f + .2, z1 + .56), C['woodLt']) for x in (-3.2 + i * .4 for i in range(17))]
    torana(m, 0, f + .02, z1 + .46, .56)
    for s in (1, -1):
        for i in range(4): m.lathe(s * (a + .14 + i * .085), f + .05 + (i % 2) * .06, .5, [(.075, 0), (.07, .5), (.06, 2.1), (.07, 4.0)], CLOTH if i % 2 else '#8E1C26', 7)
    m.box((-W, -D, 0), (W, f + .75, .42), '#3A2420', .03); m.box((-W, f + .72, .42), (W, f + .8, .5), C['gold']); [m.box((-3.1 + i * .7, f + .75, .08), (-2.6 + i * .7, f + .78, .36), C['wood']) for i in range(9)]
    for s in (1, -1): m.box((s * 2.2, f + .15, .42), (s * 2.95, f + .5, .74), '#0E0E18', .04)
    # seats: three rows, a way through the middle
    for r in range(3):
        y = -8.3 - r * 1.55
        for x in (-2.72, -1.62, 1.62, 2.72):
            def seat():
                m.box((-.44, -.34, .36), (.44, .3, .54), CLOTH, .09); m.box((-.43, .2, .46), (.43, .4, 1.14), '#9C202B', .09); m.box((-.36, .38, .54), (.36, .43, 1.06), '#4A1820', .03)
                for s in (1, -1): m.box((s * .45, -.36, 0), (s * .55, .36, .7), '#1C1626', .03); m.box((s * .43, -.38, .7), (s * .57, .28, .76), C['wood'], .025)
                m.box((-.4, -.2, 0), (.4, .25, .36), '#15121E')
            m.at(x, y, 0, 0, seat)
    # the projector, hung from the ceiling: a white body with its vents and sockets, a barrel of a lens, a lamp that says it is on
    x, f, z = LENS; B, B2 = '#D9DBE4', '#9FA4B5'; n = len(m.v)
    m.box((-.5, f + .34, z - .18), (.5, f + 1.16, z + .17), B, .07); m.box((-.46, f + .38, z + .165), (.46, f + 1.12, z + .2), B2, .02)
    m.rod((0, f + .78, z + .2), (0, f + .78, H), .035, '#3A3A48', 8); m.box((-.22, f + .6, z + .2), (.22, f + .96, z + .25), '#3A3A48', .02); m.box((-.18, f + .6, H - .05), (.18, f + .96, H), '#3A3A48', .02)
    for s in (1, -1): m.rod((s * .18, f + .78, z + .24), (0, f + .78, z + .6), .014, '#3A3A48', 5)
    for k, (r, d0, d1, c) in enumerate(((.175, .34, .26, '#2A2C38'), (.15, .28, .12, '#17181F'), (.165, .15, .08, '#3B3D4A'), (.14, .1, .0, '#17181F'))): m.rod((0, f + d0, z), (0, f + d1, z), r, c, 16)
    lit.rod((0, f + .012, z), (0, f - .004, z), .112, '#F4F7FF', 16)
    for i in range(8): m.box((-.42 + i * .05, f + 1.155, z - .1), (-.395 + i * .05, f + 1.17, z + .1), '#4A4D5C')
    for s in (1, -1): [m.box((s * .495, f + .5 + i * .055, z - .1), (s * .508, f + .525 + i * .055, z + .09), '#4A4D5C') for i in range(10)]
    for i, c in enumerate(('#2A4F9E', '#B3262F', '#1A1A22', '#1A1A22')): m.box((.06 + i * .09, f + 1.155, z - .08), (.12 + i * .09, f + 1.175, z - .02), c)
    lit.box((.33, f + 1.16, z + .06), (.37, f + 1.175, z + .1), '#7CFF9A'); lit.box((.26, f + 1.16, z + .06), (.3, f + 1.175, z + .1), '#FFB65C')
    m.tube([(.2, f + 1.17, z - .05), (.2, f + 1.34, z - .1), (.12, f + 1.3, z + .5), (.06, f + .82, z + 1.0), (.045, f + .8, H)], .014, '#15151C', 5)
    return m, lit

def shelf_(m, x, f, z, w, h, turn, rnd, free=()):
    """A bookcase against a wall, full but for the places the subjects' own books come out of."""
    def draw():
        m.box((-w / 2, 0, 0), (w / 2, .06, h), '#4A2E1E'); [m.box((s * w / 2 - .05, 0, 0), (s * w / 2 + .05, .5, h), C['wood'], .02) for s in (1, -1)]; m.box((-w / 2 - .1, 0, h), (w / 2 + .1, .58, h + .14), C['woodDk'], .03); m.box((-w / 2 - .05, 0, 0), (w / 2 + .05, .55, .2), C['woodDk'], .02)
        rows = round((h - .2) / .84)
        for r in range(rows):
            y = .2 + r * (h - .2) / rows; m.box((-w / 2, .04, y - .03), (w / 2, .5, y + .03), C['woodLt']); u = -w / 2 + .1
            while u < w / 2 - .16:
                t, k = .07 + rnd.random() * .075, .46 + rnd.random() * .2; c = rnd.choice(SPINES)
                if any(abs(x + u - a) < .16 and abs(z + y + .3 - b) < .4 for a, b in free): u += .1; continue
                if rnd.random() < .06: u += .1; continue
                if rnd.random() < .07 and u < w / 2 - .6: [m.box((u, .1, y + .03 + i * .085), (u + .44, .42, y + .11 + i * .085), rnd.choice(SPINES), .012) for i in range(3)]; u += .5; continue
                m.box((u, .1, y + .03), (u + t, .42, y + .03 + k), c); m.box((u - .002, .418, y + .03 + k * .72), (u + t + .002, .424, y + .03 + k * .8), C['gold']); u += t + .008
    m.at(x, f, z, turn, draw)

def reading():
    m, lit = Kit(), Kit(); D = 9.6; rnd = random.Random(12)
    for i in range(17): m.box((-W + i * .4, -D, -.2), (-W + i * .4 + .39, .1, -rnd.random() * .006), rnd.choice(('#8C5A3A', '#96633F', '#845436', '#A06C46')))
    m.box((-W, -D - .2, 0), (W, -D, H), C['cream']); m.box((-W, -D, 0), (W, -D + .05, 1.0), C['brick'])
    for s in (1, -1): m.box((s * W, -D, 0), (s * (W + .15), -.1, H), C['cream']); m.box((s * (W - .05), -D, 0), (s * W, -.1, 1.0), C['brick']); m.box((s * (W - .09), -D, 1.0), (s * W, -.1, 1.1), C['woodDk'])
    m.box((-W, -D, H), (W, -.1, H + .15), '#6B4530')
    for i in range(6): f = -.7 - i * 1.7; m.box((-W, f - .13, H - .34), (W, f + .13, H), C['woodDk'], .02); [m.box((s * (W - .55), f - .1, H - .52), (s * W, f + .1, H - .34), C['wood'], .03) for s in (1, -1)]
    for i in range(12): x = -W + .28 + i * .565; m.box((x - .05, -D, H - .1), (x + .05, -.1, H), C['woodLt'])
    # the bay at the end, with the last of the sun in it, and a seat below
    lit.box((-.86, -D + .02, 1.5), (.86, -D + .05, 4.0), '#FFC987')
    for x in (-.95, -.32, .32, .95): m.box((x - .08, -D, 1.35), (x + .08, -D + .26, 4.15), C['woodDk'], .015)
    for k in range(3): x = -.64 + k * .635; lattice(m, x - .22, x + .22, 1.58, 2.5, -D + .14, .16); [m.box((x - .24, -D + .1, z), (x + .24, -D + .15, z + .035), C['wood']) for z in (2.95, 3.4)]; m.box((x - .018, -D + .1, 2.58), (x + .018, -D + .15, 4.0), C['wood'])
    m.box((-1.35, -D, 1.2), (1.35, -D + .42, 1.36), C['wood'], .03); m.box((-1.4, -D, 4.15), (1.4, -D + .34, 4.36), C['wood'], .03); torana(m, 0, -D + .12, 4.38, .66)
    m.box((-1.02, -D + .05, 0), (1.02, -D + .78, .46), C['woodDk'], .03); m.box((-.98, -D + .08, .46), (.98, -D + .76, .6), '#A92730', .05); [m.box((x - .2, -D + .1, .6), (x + .2, -D + .24, .94), c, .05) for x, c in ((-.68, C['glow']), (.66, '#2A4F9E'))]
    for s in (1, -1):
        shelf_(m, s * 2.17, -D + .05, 0, 2.2, 4.4, 0, rnd, SLOTS)
        for f in (-7.55, -4.95, -2.35): shelf_(m, s * (W - .02), f, 0, 2.3, 4.4, -90 * s, rnd)
        for f in (-6.25, -3.65, -1.0): post(m, s * (W - .3), f, 0, H - .34, .13)
    # a rug, and a ladder left where someone last climbed it
    m.box((-1.75, -7.3, 0), (1.75, -3.2, .02), '#8F1F2B'); m.box((-1.6, -7.15, .02), (1.6, -3.35, .026), C['ochre']); m.box((-1.5, -7.05, .026), (1.5, -3.45, .032), '#A92730')
    for x in (-.9, 0, .9):
        for f in (-6.5, -5.25, -4.0): m.prism([(x - .24, 0), (x, -.01), (x + .24, 0)], f, f, C['gold']) if False else m.face([(x - .26, f, .036), (x, f - .34, .036), (x + .26, f, .036), (x, f + .34, .036)][::1], C['ochre'] if x else '#2A4F9E')
    for k in (-.24, .24): m.rod((2.2 + k, -8.0, 0), (2.2 + k, -9.0, 4.2), .04, C['woodLt'], 6)
    for i in range(1, 9): z = i * .46; f = -8.0 - z / 4.2; m.rod((1.96, f, z), (2.44, f, z), .028, C['woodLt'], 6)
    # the stand: a carved lotus foot, a turned stem, a sloping desk with a lip for the book
    x, f, z = STAND; t = math.radians(TILT); up, out = (-math.cos(t) * 0 - math.sin(t), math.cos(t)), (math.cos(t), math.sin(t)) # along the page (f, z), and off it
    m.lathe(0, f - .05, .03, [(.62, 0), (.64, .07), (.5, .13), (.56, .19), (.44, .26), (.18, .34), (.13, .5), (.2, .6), (.12, .68), (.12, .84), (.2, .92), (.12, 1.04)], C['wood'], 16)
    for i in range(12): a = math.pi * i / 6; m.ball(V(math.cos(a) * .55, f - .05 + math.sin(a) * .55, .17), (.1, .1, .08), C['gold'], None, 6, 4)
    def at_(u, v, w): return (u, f + up[0] * v + out[0] * w, z + up[1] * v + out[1] * w) # across the page, up it, off it
    def slab(u0, u1, v0, v1, w0, w1, c): m.solid([[V(*at_(u, v, w)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))] for w in (w0, w1)], c)
    slab(-.98, .98, -.66, .66, -.24, -.17, C['wood']); slab(-.93, .93, -.61, .61, -.17, -.155, C['woodLt']); slab(-.98, .98, -.72, -.64, -.24, -.04, C['woodDk']); slab(-1.0, 1.0, .64, .72, -.24, -.14, C['woodDk'])
    for s in (1, -1): m.ball(V(*at_(s * .98, -.68, -.08)), (.075,) * 3, C['gold'], None, 8, 6); m.ball(V(*at_(s * 1.0, .68, -.15)), (.075,) * 3, C['gold'], None, 8, 6)
    for i in range(9): m.ball(V(*at_(-.8 + i * .2, -.72, -.14)), (.045, .03, .045), C['gold'], None, 6, 4)
    # two low tables by the stand: a brass lamp, a globe, a bowl, books someone is not done with
    for s in (1, -1): m.lathe(s * 1.72, f + .1, 0, [(.3, 0), (.26, .05), (.07, .12), (.07, .6), (.16, .68)], C['woodDk'], 10); m.lathe(s * 1.72, f + .1, .68, [(.42, 0), (.45, .03), (.45, .07), (.01, .07)], C['woodLt'], 18)
    m.lathe(-1.72, f + .05, .75, [(.14, 0), (.13, .03), (.03, .07), (.025, .42), (.04, .46)], C['brass'], 10); m.lathe(-1.72, f + .05, 1.19, [(.26, 0), (.14, .26), (.13, .26), (.24, .01)], '#2E6B4C', 14); lit.ball(V(-1.72, f + .05, 1.24), (.09,) * 3, '#FFE2A8', None, 8, 6)
    m.lathe(1.72, f - .05, .75, [(.15, 0), (.14, .03), (.03, .06), (.03, .13)], C['brass'], 10); m.ball(V(1.72, f - .05, 1.08), (.2,) * 3, '#3D6FC4', None, 14, 10); [m.ball(V(1.72 + a, f - .05 + b, 1.08 + c), (r, r, r * 1.2), C['leaf'], None, 7, 5) for a, b, c, r in ((-.09, .13, .06, .08), (.1, .1, -.03, .09), (.02, .15, -.1, .06))]; m.tube([(1.72, f - .05 + math.sin(a) * .235, 1.08 + math.cos(a) * .235) for a in (math.pi * i / 10 for i in range(11))], .012, C['brass'], 5)
    for i, c in enumerate(('#1C6B5A', '#C98A2B', '#7D2A5C')): m.at(1.68, f + .33, .75 + i * .07, i * 13 - 8, lambda: m.box((-.19, -.13, 0), (.19, .13, .065), c, .01))
    for s in (1, -1): m.rod((s * 1.15, -6.9, H - .34), (s * 1.15, -6.9, 3.95), .012, C['iron'], 4); m.lathe(s * 1.15, -6.9, 3.6, [(.34, 0), (.3, .14), (.1, .32), (.04, .36)], C['brass'], 14); lit.ball(V(s * 1.15, -6.9, 3.62), (.14, .14, .09), '#FFE2A8', None, 9, 6)
    for s in (1, -1): m.rod((s * 1.15, -2.7, H - .34), (s * 1.15, -2.7, 4.2), .012, C['iron'], 4); m.lathe(s * 1.15, -2.7, 3.85, [(.34, 0), (.3, .14), (.1, .32), (.04, .36)], C['brass'], 14); lit.ball(V(s * 1.15, -2.7, 3.87), (.14, .14, .09), '#FFE2A8', None, 9, 6)
    return m, lit

def practice():
    """Abhyas Kaksha: limewashed, high and bright, everything one needs to try a problem within reach."""
    m, lit = Kit(), Kit(); D = 9.6; rnd = random.Random(21)
    WALL_, DADO, SLATE, CHALK = '#F3E7CF', '#C0702C', '#234A3F', '#EFEBDD'
    for i in range(9):
        for k in range(12): m.box((-W + i * .76, -D + k * .81, -.2), (-W + i * .76 + .74, -D + k * .81 + .79, -rnd.random() * .005), rnd.choice(('#B2674A', '#BD7352', '#A85F44'))) # telia tiles
    m.box((-W, -D - .2, 0), (W, -D, H), WALL_); m.box((-W, -D, 0), (W, -D + .05, 1.05), DADO); m.box((-W, -D, 1.05), (W, -D + .1, 1.15), C['woodDk'])
    for s in (1, -1): m.box((s * W, -D, 0), (s * (W + .15), -.1, H), WALL_); m.box((s * (W - .05), -D, 0), (s * W, -.1, 1.05), DADO); m.box((s * (W - .1), -D, 1.05), (s * W, -.1, 1.15), C['woodDk'])
    # an open timber roof, and a strip of sky down the middle of it
    m.box((-W, -D, H), (-.8, -.1, H + .15), '#8A5C3C'); m.box((.8, -D, H), (W, -.1, H + .15), '#8A5C3C'); lit.box((-.8, -D, H + .1), (.8, -.1, H + .13), '#DDE9FF')
    for i in range(6): f = -.7 - i * 1.7; m.box((-W, f - .1, H - .3), (W, f + .1, H), C['woodDk'], .02); [m.rod((s * (W - .05), f, H - 1.15), (s * (W - .95), f, H - .28), .06, C['wood'], 6) for s in (1, -1)]
    for s in (1, -1): m.box((s * .78, -D, H - .08), (s * .9, -.1, H + .12), C['woodLt'])
    # the blackboard: a triangle taken apart, step by step, in a carved frame under a torana
    z0, z1, f = 1.5, 3.95, -D + .1
    m.box((-2.5, f - .05, z0), (2.5, f, z1), SLATE); torana(m, 0, f + .02, z1 + .14, .74)
    for a, b in (((-2.66, z0 - .16), (2.66, z0)), ((-2.66, z1), (2.66, z1 + .16)), ((-2.66, z0), (-2.5, z1)), ((2.5, z0), (2.66, z1))): m.box((a[0], f - .06, a[1]), (b[0], f + .07, b[1]), C['woodDk'], .02)
    m.box((-2.4, f, z0 - .2), (2.4, f + .2, z0 - .14), C['woodLt']); [m.box((-1.9 + i * .28, f + .07, z0 - .14), (-1.74 + i * .28, f + .11, z0 - .1), c) for i, c in enumerate((CHALK, C['glow'], '#F5B69E', '#8DB9F0'))]; m.box((1.5, f + .05, z0 - .14), (1.85, f + .16, z0 - .04), '#7A5238', .015)
    line = lambda a, b, c=CHALK, r=.013: m.rod((a[0], f + .008, a[1]), (b[0], f + .008, b[1]), r, c, 4)
    A, B, T = (-2.2, 1.85), (-.5, 1.85), (-1.5, 3.5); line(A, B); line(B, T); line(T, A); [line((-1.5, 1.9 + k * .2), (-1.5, 2.0 + k * .2), C['glow']) for k in range(8)]; line((-1.5, 1.99), (-1.36, 1.99), C['glow']); line((-1.36, 1.99), (-1.36, 1.85), C['glow'])
    for i in range(4): # four lines of working, each a little shorter, and the answer boxed
        z = 3.5 - i * .4; m.rod((.12, f + .008, z), (.12, f + .03, z), .085, C['glow'] if i == 3 else CHALK, 12); u = .36
        while u < 2.1 - i * .25: k = .1 + rnd.random() * .22; line((u, z + .02), (u + k, z + .02 + (rnd.random() - .5) * .03)); u += k + .07
    for a, b in (((.28, 2.14), (1.5, 2.14)), ((.28, 2.48), (1.5, 2.48)), ((.28, 2.14), (.28, 2.48)), ((1.5, 2.14), (1.5, 2.48))): line(a, b, C['glow'])
    # down both sides: windows with the morning in them, boards of instruments, shelves of solids
    for s in (1, -1):
        for f0 in (-7.9, -3.0):
            def win():
                lit.box((-.62, .01, 1.75), (.62, .04, 3.55), '#FFF1CC'); [m.box((x - .035, 0, 1.75), (x + .035, .1, 3.55), C['wood']) for x in (-.31, 0, .31)]; [m.box((-.62, 0, z), (.62, .1, z + .05), C['wood']) for z in (2.3, 2.9)]
                for a, b in (((-.76, 1.6), (.76, 1.75)), ((-.76, 3.55), (.76, 3.72)), ((-.76, 1.6), (-.62, 3.72)), ((.62, 1.6), (.76, 3.72))): m.box((a[0], 0, a[1]), (b[0], .16, b[1]), C['woodDk'], .02)
            m.at(s * W, f0, 0, -90 * s, win, lit)
        def pegs():
            m.box((-1.2, 0, 1.7), (1.2, .05, 3.5), '#D9B27C'); [m.box((a, 0, b), (c, .09, d), C['woodDk'], .015) for a, b, c, d in ((-1.28, 1.62, 1.28, 1.7), (-1.28, 3.5, 1.28, 3.58), (-1.28, 1.62, -1.2, 3.58), (1.2, 1.62, 1.28, 3.58))]
            r = lambda a, b, c, t=.03: m.rod((a[0], .09, a[1]), (b[0], .09, b[1]), t, c, 5)
            if s > 0: # two set squares, a protractor
                for (x, z, k, c) in ((-1.05, 2.0, 1.0, C['glow']), (.2, 2.55, .75, '#3D6FC4')): r((x, z), (x + k, z), c); r((x, z), (x, z + k * .9), c); r((x + k, z), (x, z + k * .9), c)
                arc = [(.55 + math.cos(a) * .42, .09, 1.95 + math.sin(a) * .42) for a in (math.pi * i / 10 for i in range(11))]; m.tube(arc, .03, '#D32F37', 5); r((.13, 1.95), (.97, 1.95), '#D32F37')
            else: # compasses, a T-square, a metre rule
                r((-.8, 3.2), (-1.02, 2.0), C['brass'], .028); r((-.8, 3.2), (-.5, 2.0), C['brass'], .028); m.ball(V(-.8, .09, 3.24), (.07,) * 3, C['brass'], None, 8, 6)
                r((-.1, 1.95), (-.1, 3.2), C['woodLt'], .04); r((-.4, 3.2), (.2, 3.2), C['woodLt'], .05); m.box((.5, .05, 1.9), (.64, .09, 3.3), '#F7F2EA'); [m.box((.5, .09, 1.95 + i * .1), (.57 if i % 5 else .62, .095, 1.965 + i * .1), C['ink'] if 'ink' in C else '#22263F') for i in range(13)]
        m.at(s * W, -5.45, 0, -90 * s, pegs)
        # a low bench under them with its stools: paper, pencils, solids one can turn in the hand
        b = s * (W - .55); m.box((b - .42, -8.9, .84), (b + .42, -2.0, .92), C['woodLt'], .02); m.box((b - .36, -8.8, .3), (b + .36, -2.1, .35), C['wood']); [m.box((b + q * .34 - .05, y - .05, 0), (b + q * .34 + .05, y + .05, .84), C['woodDk'], .015) for q in (1, -1) for y in (-8.75, -5.45, -2.15)]
        for i in range(4):
            y = -8.2 + i * 1.75; m.at(b - s * .1, y, .92, rnd.randrange(-14, 14), lambda: (m.box((-.2, -.27, 0), (.2, .27, .012), '#FFFDF5'), [m.box((-.15, .17 - j * .07, .012), (.15 - (j % 3) * .05, .18 - j * .07, .014), '#9AA3C8') for j in range(5)]))
            m.lathe(b - s * .85, y + .5, 0, [(.2, 0), (.17, .03), (.14, .4), (.22, .44), (.22, .5), (0.01, .5)], C['wood'], 10)
        m.lathe(b + s * .18, -7.3, .92, [(.08, 0), (.085, .17), (.07, .17), (.07, .02), (.01, .02)], '#2F5BB7', 10); [m.rod((b + s * .18 + (i - 1.5) * .025, -7.3, .95), (b + s * .18 + (i - 1.5) * .06, -7.3 + (i % 2) * .05, 1.22), .011, c, 5) for i, c in enumerate(('#D32F37', C['glow'], '#2F9A5B', '#3D6FC4'))]
        if s > 0: m.lathe(b, -4.6, .92, [(.2, 0), (.01, .42)], '#D32F37', 18); m.ball(V(b, -3.9, 1.1), (.18,) * 3, '#3D6FC4', None, 14, 10); m.box((b - .15, -3.35, .92), (b + .15, -3.05, 1.22), C['glow'], .015)
        else: # an abacus
            m.box((b - .06, -4.9, .92), (b + .06, -3.8, .98), C['woodDk']); m.box((b - .03, -4.9, .98), (b + .03, -4.84, 1.6), C['woodDk']); m.box((b - .03, -3.86, .98), (b + .03, -3.8, 1.6), C['woodDk']); m.box((b - .03, -4.9, 1.56), (b + .03, -3.8, 1.62), C['woodDk'])
            for k in range(4): z = 1.08 + k * .13; m.rod((b, -4.86, z), (b, -3.84, z), .008, C['brass'], 4); [m.ball(V(b, -4.78 + j * .085 + (.28 if j > 4 - k else 0), z), (.05, .035, .05), ('#D32F37', C['glow'], '#2F9A5B', '#3D6FC4')[k], None, 8, 6) for j in range(8)]
    # the big table in the middle, a problem laid out on it, and brass lamps over it
    m.box((-1.15, -7.6, .82), (1.15, -5.3, .92), C['woodLt'], .03); m.box((-1.05, -7.5, .7), (1.05, -5.4, .82), C['wood'], .02)
    for x in (-.95, .95):
        for y in (-7.4, -5.5): m.lathe(x, y, 0, [(.09, 0), (.07, .1), (.1, .3), (.06, .5), (.09, .7)], C['woodDk'], 8)
    m.box((-.55, -7.0, .92), (.55, -5.85, .932), '#FFFDF5'); m.rod((-.3, -6.7, .945), (.3, -6.7, .945), .012, '#2A2A66', 4); m.rod((.3, -6.7, .945), (0, -6.1, .945), .012, '#2A2A66', 4); m.rod((0, -6.1, .945), (-.3, -6.7, .945), .012, '#2A2A66', 4)
    m.lathe(.85, -6.9, .92, [(.1, 0), (.1, .03), (.02, .06), (.02, .3)], C['brass'], 10)
    for s in (1, -1): m.rod((s * .7, -6.45, H - .3), (s * .7, -6.45, 3.75), .012, C['iron'], 4); m.lathe(s * .7, -6.45, 3.4, [(.36, 0), (.3, .14), (.1, .32), (.04, .36)], '#1F6B47', 14); lit.ball(V(s * .7, -6.45, 3.42), (.14, .14, .09), '#FFE9BE', None, 9, 6)
    for s in (1, -1): post(m, s * (W - .22), -.95, 0, H - .3, .12)
    return m, lit

def fine(o, size):
    """Long faces cut up, so that light can fall off across them."""
    b = bmesh.new(); b.from_mesh(o.data)
    for _ in range(6):
        long_ = [e for e in b.edges if e.calc_length() > size]
        if not long_: break
        bmesh.ops.subdivide_edges(b, edges=long_, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); b.to_mesh(o.data); b.free()

def bake(o, lit, lamps, power, samples=160):
    """Light and bounce from Cycles into the colours. What a surface is made of (alpha) stays."""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.max_bounces = 6; sc.view_settings.view_transform = 'Standard'
    shine = next(n for n in lit.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); src = shine.inputs['Base Color'].links[0].from_socket
    lit.data.materials[0].node_tree.links.new(src, shine.inputs['Emission Color']); shine.inputs['Emission Strength'].default_value = power
    made = []
    for kind, at, watts, colour, size, aim in lamps:
        l = bpy.data.lights.new('LGT', kind); l.energy = watts; l.color = lin(colour)
        if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size
        else: l.shadow_soft_size = size
        ob = bpy.data.objects.new('LGT', l); ob.location = V(*at); sc.collection.objects.link(ob); made.append(ob)
        if aim: ob.rotation_euler = (V(*aim) - V(*at)).to_track_quat('-Z', 'Y').to_euler()
    me = o.data; new = me.color_attributes.new('Baked', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = new
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='COMBINED')
    old, new = me.color_attributes['Color'], me.color_attributes['Baked']; soft = lambda v: v / (1 + v * .28)
    kind = [d.color[3] for d in old.data]
    for l in me.loops: c = new.data[l.index].color; new.data[l.index].color = (soft(c[0]), soft(c[1]), soft(c[2]), kind[l.vertex_index])
    me.color_attributes.remove(old); me.color_attributes['Baked'].name = 'Color'; me.color_attributes.active_color = me.color_attributes['Color']; me.color_attributes.render_color_index = 0
    for ob in made: bpy.data.objects.remove(ob)
    shine.inputs['Emission Strength'].default_value = 0

if __name__ == '__main__':
    common.fresh(); obs, tris = [], {}
    for name, made, size, lamps, power in (
        ('cinema', cinema(), .55, [('AREA', (0, SCREEN['f'] + .06, SCREEN['z']), 330, '#C9D6FF', (SCREEN['w'], SCREEN['h']), (0, 0, 2.2)), ('AREA', (0, .2, 1.8), 26, '#FFCF9A', (2.6, 3), (0, -8, 1)), ('POINT', (0, -4.7, 2.6), 9, '#C9D6FF', .5, None)], 2.6),
        ('reading', reading(), .6, [('AREA', (0, -9.4, 2.8), 150, '#FFC27A', (1.7, 2.4), (0, -3, .6)), ('AREA', (0, -4.4, 5.1), 210, '#FFE9C8', (4, 6), (0, -4.4, 0)), ('AREA', (0, .2, 2), 90, '#FFE3BC', (2.8, 3), (0, -8, 1.6)), *[('POINT', (s * 1.15, f, 3.45), 34, '#FFCE8A', .15, None) for s in (1, -1) for f in (-6.9, -2.7)], ('POINT', (-1.72, -5.1, 1.1), 10, '#FFCE8A', .1, None)], 1.5),
        ('practice', practice(), .6, [('AREA', (0, -4.8, H - .05), 420, '#E4EDFF', (1.5, 9), (0, -4.8, 0)), ('AREA', (0, .2, 2.2), 80, '#FFF0D6', (2.8, 3), (0, -8, 1.6)), *[('AREA', (s * (W - .25), f, 2.6), 55, '#FFEBC2', (1.1, 1.7), (0, f, .8)) for s in (1, -1) for f in (-7.9, -3.0)]], 1.4)):
        solid, lit = (k.done(n, 40) for k, n in zip(made, (name, name + '_lit')))
        solid.data.materials.append(common.material('MAT_' + name)); lit.data.materials.append(common.material('MAT_Lit_' + name)); fine(solid, size)
        for o in obs: o.hide_render = True
        bake(solid, lit, lamps, power); obs += [solid, lit]
    for o in obs: o.hide_render = False; o.data.calc_loop_triangles(); tris[o.name] = len(o.data.loop_triangles)
    common.export(os.path.join(APP, 'public', 'models', 'training.glb'), obs); print('TRIS', tris)
    at = {'cinema': 0, 'reading': 9, 'practice': 18}
    for o in obs: o.location.x = at[o.name.split('_')[0]]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'training.blend'))
    if '--look' in sys.argv: # three pictures, to check by eye
        sc = bpy.context.scene; cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = math.radians(66); sc.render.resolution_x, sc.render.resolution_y = 900, 560; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'VERTEX'
        for n, x in at.items(): cam.location = V(x, .6, 2.5); cam.rotation_euler = (V(x, -12, 2.3) - V(x, .6, 2.5)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = sys.argv[-1] + n + '.png'; bpy.ops.render.render(write_still=True)
