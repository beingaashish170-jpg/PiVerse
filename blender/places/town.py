"""The buildings of the town: blender -b -P town.py  ->  town.blend and client/public/models/town.glb
tea (chiya pasal), medals (medal pasal), office, temple, centre (the Training Centre), trail (the stone gate to the mountain), podium (the leaderboard's three plinths).
Each stands on z = 0 round its own middle and looks at -y here, which is +z in the app. Names ending in _lit shine by themselves.
Where the app puts something of its own (a painted sign, a medal in its niche, a classroom door that opens, a climber on a plinth) the place is a constant here and in client/src/world/town.ts or summit.ts: keep them alike."""
import bpy, math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import common
from kit import *
APP = os.path.join(HERE, '..', '..', 'client')
TEA, CLAY, STEEL, MILK, VELVET = '#B8682C', '#B4623F', '#B9C2D3', '#F3F0EA', '#232B66'
NICHES = [(-1.9, 2.72), (0, 2.72), (1.9, 2.72), (-1.9, 1.24), (0, 1.24), (1.9, 1.24)]
DOORS = [-6.6, 0, 6.6]

LITE = False # a phone's version: the same shapes with fewer sides
class Kit(Kit):
    def lathe(s, x, f, z, prof, colour, n=10): super().lathe(x, f, z, prof, colour, max(5, round(n * .55)) if LITE else n)
    def ball(s, c, r, colour, weigh, n=12, m=8, cut=(0, 1)): super().ball(c, r, colour, weigh, *((max(4, n // 2), max(3, m // 2)) if LITE else (n, m)), cut)
    def rod(s, a, b, r, colour, n=6): super().rod(a, b, r, colour, 3 if LITE else n)
    def tube(s, pts, r, colour, n=6): super().tube(pts[::2] + pts[-1:] if LITE and len(pts) > 6 else pts, r, colour, 3 if LITE else n)
    def box(s, a, b, colour, r=0.0, turn=None, at=None):
        """As in bus.py, but a small rounding is one chamfer: 28 triangles in place of 92, and from the street nobody can tell."""
        if LITE: r = 0
        if not 0 < r <= .05 or turn: return super().box(a, b, colour, 0 if r <= .05 else r, turn, at)
        lo = [min(p, q) for p, q in zip(a, b)]; hi = [max(p, q) for p, q in zip(a, b)]; e = min(r * .7, *((h - l) * .4 for l, h in zip(lo, hi)))
        ring = lambda z, d: [V(x, f, z) for x, f in ((lo[0] + d, lo[1] + d), (lo[0] + d, hi[1] - d), (hi[0] - d, hi[1] - d), (hi[0] - d, lo[1] + d))]
        s.grid([ring(lo[2], e), ring(lo[2] + e, 0), ring(hi[2] - e, 0), ring(hi[2], e)], colour, None)

def post(m, x, f, z, h, r=.13, n=8):
    """A carved pillar: square foot, a waist with its bands, a spreading capital (the metha) that takes the beam."""
    m.box((x - r * 1.5, f - r * 1.5, z), (x + r * 1.5, f + r * 1.5, z + .2), C['stoneLt'], .03)
    m.lathe(x, f, z + .2, [(r * 1.25, 0), (r * 1.25, h * .1), (r * .85, h * .15), (r * .85, h * .42), (r * 1.2, h * .46), (r * .8, h * .5), (r * .8, h * .72), (r * 1.25, h * .76), (r * .9, h * .8), (r * .9, h - .36)], C['wood'], n)
    for w, a, b, c in ((.34, .36, .24, 'woodDk'), (.52, .24, .12, 'wood'), (.72, .12, 0, 'woodLt')): m.box((x - w / 2, f - r, z + h - a), (x + w / 2, f + r, z + h - b), C[c])

def steps(m, x, f, w, n, rise=.18, tread=.36, top=0.0):
    for i in range(n): m.box((x - w / 2 - i * .16, f, top - (i + 1) * rise - .2), (x + w / 2 + i * .16, f + (i + 1) * tread, top - i * rise), C['stoneLt' if i % 2 == 0 else 'stone'], .025)

def torana(m, x, f, z, r, sun=True):
    """The half-round board over a holy or a proud door: rays, a rim of beads, a face in the middle."""
    n = 13; up = .82; arc = lambda q, k=up: [(x + math.cos(math.pi * i / n) * q, z + math.sin(math.pi * i / n) * q * k) for i in range(n + 1)]
    m.prism(arc(r), f, f + .1, C['wood']); m.prism(arc(r * .86), f + .1, f + .14, C['gold']); m.prism(arc(r * .74), f + .14, f + .17, C['woodDk'])
    for i in range(n): a = math.pi * (i + .5) / n; m.ball(V(x + math.cos(a) * r * .93, f + .12, z + math.sin(a) * r * .93 * up), (r * .06,) * 3, C['gold'], None, 5, 4)
    if sun:
        m.ball(V(x, f + .17, z + r * .3), (r * .17, .07, r * .17), C['gold'], None, 9, 6)
        for i in range(7): a = math.pi * (i + .5) / 7; p = lambda q: (x + math.cos(a) * r * q, f + .19, z + r * .28 + math.sin(a) * r * q * .9); m.rod(p(.24), p(.4), r * .025, C['gold'], 4)

def cup(m, x, f, z, s=1.0): # a glass of milk tea
    m.lathe(x, f, z, [(.045 * s, 0), (.05 * s, .02), (.06 * s, .13 * s)], TEA, 7); m.lathe(x, f, z + .13 * s, [(.06 * s, 0), (.064 * s, .035 * s), (.05 * s, .036 * s)], '#EDE3D0', 7)

def kettle(m, x, f, z, r):
    m.lathe(x, f, z, [(r * .7, 0), (r, r * .25), (r * 1.02, r * .7), (r * .78, r * 1.25), (r * .42, r * 1.48), (r * .44, r * 1.56), (r * .1, r * 1.72)], STEEL, 12); m.ball(V(x, f, z + r * 1.8), (r * .12,) * 3, C['woodDk'], None, 6, 4)
    m.tube([(x + r * .85, f, z + r * .5), (x + r * 1.35, f, z + r * .85), (x + r * 1.55, f, z + r * 1.35)], r * .12, '#98A3B8', 6)
    m.tube([(x - r * .72, f, z + r * 1.2), (x - r * .6, f, z + r * 2.05), (x + r * .6, f, z + r * 2.05), (x + r * .72, f, z + r * 1.2)], r * .07, C['woodDk'], 5)

def stool(m, x, f, z=0.0): # a mudha: bamboo and straw, drawn in at the waist
    m.lathe(x, f, z, [(.27, 0), (.28, .05), (.19, .22), (.28, .4), (.27, .45)], C['ochre'], 11); m.lathe(x, f, z + .45, [(.27, 0), (.24, .05), (.02, .06)], C['lali'], 11)
    for h in (.05, .4): m.lathe(x, f, z + h - .02, [(.285, 0), (.3, .02), (.285, .04)], C['woodLt'], 11)

def marigold(m, x, f, s=1.0, z=0.0): pot(m, x, f, z, 1.5 * s, C['glow']); pot(m, x + .5 * s, f + .25, z, 1.0 * s, '#F07B2E')

def tea():
    """Chiya pasal: a low wall of brick under a tin roof, open to the street, where the kettle never leaves the fire."""
    m, lit = Kit(), Kit(); FL = .34
    m.box((-4.1, -2.9, -.5), (4.1, 2.75, .2), C['stoneDk'], .05); m.box((-3.95, -2.75, .2), (3.95, 2.6, FL), C['stoneLt'], .04); steps(m, 2.1, 2.6, 1.9, 1, .2, .42, .2)
    # walls: red mud below, white lime above, a timber band between them
    for a, b in (((-3.55, -2.45, FL), (3.55, -2.2, 3.5)), ((-3.55, -2.45, FL), (-3.3, 1.9, 3.3)), ((3.3, -2.45, FL), (3.55, 1.9, 3.3))): m.box(a, b, C['lime'] if 'lime' in C else C['cream'])
    for a, b in (((-3.62, -2.52, FL), (3.62, -2.14, 1.3)), ((-3.62, -2.52, FL), (-3.24, 1.95, 1.3)), ((3.24, -2.52, FL), (3.62, 1.95, 1.3))): m.box(a, b, C['ochre'])
    for a, b in (((-3.64, -2.54, 1.3), (3.64, -2.1, 1.4)), ((-3.64, -2.54, 1.3), (-3.2, 1.97, 1.4)), ((3.2, -2.54, 1.3), (3.64, 1.97, 1.4))): m.box(a, b, C['woodDk'])
    for s in (1, -1): m.at(s * 3.55, -.3, 0, 90 * s, lambda: window(m, lit, 0, .03, 1.75, .9, .95, True, 3), lit)
    for x in (-3.42, .95, 3.42): post(m, x, 2.1, FL, 2.95, .12)
    m.box((-3.75, 1.97, 3.28), (3.75, 2.23, 3.5), C['woodDk'], .03)
    # the shelves behind the counter
    for z in (1.72, 2.42): m.box((-3.0, -2.2, z), (2.6, -1.8, z + .06), C['woodLt']); [m.box((x - .03, -2.2, z - .22), (x + .03, -1.9, z), C['wood']) for x in (-2.8, -.9, .9, 2.4)]
    for i in range(16): cup(m, -2.8 + i * .2, -1.98 - (i % 2) * .09, 1.78, 1.5)
    for i, c in enumerate((C['lali'], C['glow'], C['leaf'], '#E8C9A0', C['dusk'], C['glow'])): x = .75 + i * .32; m.lathe(x, -2.0, 1.78, [(.11, 0), (.12, .03), (.12, .24), (.09, .28)], c, 9); m.lathe(x, -2.0, 2.06, [(.1, 0), (.1, .06), (.02, .07)], C['woodDk'], 9)
    for i in range(9): x = -2.7 + i * .6; w = .17 + (i % 3) * .03; m.box((x - w, -2.1, 2.48), (x + w, -1.86, 2.48 + .24 + (i * 7 % 4) * .05), (C['lali'], C['dusk'], C['glow'], C['leaf'], C['peach'])[i % 5], .02)
    m.box((-2.2, -2.19, 2.95), (-1.3, -2.15, 3.42), C['white']); m.box((-2.2, -2.17, 3.28), (-1.3, -2.13, 3.42), C['lali']) # a calendar
    # counter: carved panels, a jar of biscuits, sel roti stacked on a steel plate, the milk can
    m.box((-3.2, .92, FL), (.65, 1.7, 1.38), C['wood']); m.box((-3.32, .8, 1.38), (.77, 1.86, 1.5), C['woodLt'], .03)
    for i in range(5): x = -2.82 + i * .765; m.box((x - .33, 1.7, .5), (x + .33, 1.76, 1.26), C['woodDk']); m.box((x - .25, 1.75, .58), (x + .25, 1.8, 1.18), C['lali'] if i % 2 else C['dusk']); m.ball(V(x, 1.81, .88), (.09, .04, .12), C['gold'], None, 7, 5)
    for i in range(7): cup(m, -2.95 + (i % 4) * .17, 1.25 + (i // 4) * .2, 1.5, 1.35)
    m.lathe(-1.75, 1.3, 1.5, [(.3, 0), (.34, .04), (.34, .05), (.02, .05)], STEEL, 14)
    for i in range(6): a = i * 2.1; m.tube([(-1.75 + math.cos(a) * .07 + math.cos(t) * .17, 1.3 + math.sin(a) * .05 + math.sin(t) * .17, 1.57 + i * .05) for t in (2 * math.pi * k / 9 for k in range(10))], .032, '#C77B35', 5)
    m.lathe(-1.0, 1.3, 1.5, [(.17, 0), (.2, .05), (.2, .34), (.13, .44), (.13, .5), (.16, .54)], STEEL, 12); m.tube([(-1.17, 1.3, 1.95), (-1.17, 1.3, 2.18), (-.83, 1.3, 2.18), (-.83, 1.3, 1.95)], .016, C['iron'], 4)
    m.lathe(-.3, 1.3, 1.5, [(.17, 0), (.19, .03), (.19, .36), (.14, .42)], '#E6D3B0', 11); m.lathe(-.3, 1.3, 1.92, [(.16, 0), (.16, .07), (.03, .09)], C['lali'], 11); m.box((.15, 1.05, 1.5), (.55, 1.5, 1.72), C['brass'], .03)
    # the chulo: a clay stove with its fire, a big kettle and a small one, the pot of milk
    m.grid([[V(2.15 + math.cos(t) * w, 1.1 - math.sin(t) * d, z) for t in (2 * math.pi * i / 14 for i in range(14))] for w, d, z in ((.98, .68, FL), (.94, .64, .7), (.9, .6, 1.2), (.86, .56, 1.26))][::-1], CLAY, None)
    m.prism([(2.15 + math.cos(math.pi * i / 8) * .33, .46 + math.sin(math.pi * i / 8) * .42) for i in range(9)], 1.6, 1.73, C['iron']); lit.prism([(2.15 + math.cos(math.pi * i / 8) * .25, .48 + math.sin(math.pi * i / 8) * .31) for i in range(9)], 1.7, 1.75, '#FF8A2E')
    for k in (-.14, .02, .16): m.rod((2.15 + k, 1.6, .5), (2.15 + k * 2.2, 2.25, .42), .05, C['woodLt'], 6); lit.lathe(2.15 + k, 1.77, .5, [(.06, 0), (.07, .08), (.03, .18), (.003, .28)], '#FFC24A', 5)
    for x, r in ((1.74, .36), (2.56, .25)): m.lathe(x, 1.08, 1.24, [(r * .9, 0), (r * .9, .05)], C['iron'], 10); kettle(m, x, 1.08, 1.29, r)
    for i in range(9): m.rod((3.05 + (i % 3) * .1, .1, .42 + (i // 3) * .12), (3.05 + (i % 3) * .1, 1.5, .42 + (i // 3) * .12), .055, C['woodLt'] if i % 2 else C['wood'], 6)
    # corrugated tin, blue, held down by stones
    def tin():
        for i in range(11): x = -3.9 + 7.8 * i / 10; m.box((x - .05, -3.0, -.17), (x + .05, 3.8, -.06), C['woodLt'])
        n = 52; rows = []
        for f, drop in ((-3.25, 0), (3.95, 0)): rows.append([Vector((-4.35 + 8.7 * i / n, -f, .05 * math.cos(math.pi * i))) for i in range(n + 1)])
        m.grid(rows, lambda r, i, p: '#6FA3DD' if i % 2 else '#8DB9F0', None, False); m.grid([[p - Vector((0, 0, .03)) for p in r[::-1]] for r in rows], '#4F7FB8', None, False)
        m.box((-4.4, 3.9, -.09), (4.4, 4.0, .07), '#5F93CE'); m.box((-4.4, -3.3, -.06), (4.4, -3.2, .1), '#5F93CE')
        for x, f, r in ((-3.1, -1.7, .24), (.5, -.6, .28), (3.0, -2.2, .22), (-1.5, .9, .2), (2.3, .7, .25)): m.ball(V(x, f, .16), (r, r * .8, r * .62), C['stone'], None, 7, 5)
        m.rod((-3.9, -1.2, .1), (3.9, -1.2, .1), .05, C['woodLt'], 6)
    n = len(m.v); tin(); tilt = Matrix.Translation(V(0, .1, 3.83)) @ Matrix.Rotation(.13, 4, 'X')
    for i in range(n, len(m.v)): m.v[i] = tilt @ m.v[i]
    for i in range(14): x = -3.9 + i * .6; m.face([(x - .3, 3.95, 3.3), (x - .3, 4.02, 2.98), (x, 4.03, 2.88), (x + .3, 4.02, 2.98), (x + .3, 3.95, 3.3)], C['white'] if i % 2 else C['lali']); m.face([(x + .3, 3.93, 3.3), (x + .3, 4.0, 2.98), (x, 4.01, 2.88), (x - .3, 4.0, 2.98), (x - .3, 3.93, 3.3)], C['white'] if i % 2 else C['lali']) # a cut valance
    for s in (1, -1): m.rod((s * 3.42, 2.2, 2.5), (s * 3.42, 3.75, 3.28), .05, C['wood'], 6)
    for x in (-2.3, 2.3): lamp(m, lit, x, 2.9, 2.95, .5)
    for k in range(5): m.lathe(-3.1 + k * .11, 2.25, 2.55 - k * .02, [(.05, 0), (.075, .05), (.05, .1)], '#8C9A3C' if k % 2 else C['lali'], 6) # limes and chillies against the evil eye
    # where one sits: a bench, a low table with glasses on it, straw stools
    for x in (-2.45, 2.45):
        m.box((x - 1.1, 4.1, .46), (x + 1.1, 4.52, .54), C['woodLt'], .025)
        for k in (-.85, .85): m.box((x + k - .06, 4.14, 0), (x + k + .06, 4.48, .46), C['wood'])
    m.lathe(0, 4.75, 0, [(.34, 0), (.3, .05), (.09, .12), (.09, .5), (.2, .58)], C['wood'], 10); m.lathe(0, 4.75, .58, [(.55, 0), (.58, .03), (.58, .07), (.02, .07)], C['woodLt'], 16)
    for a in (.4, 2.3, 4.1): cup(m, math.cos(a) * .3, 4.75 + math.sin(a) * .3, .65, 1.3)
    for x, f in ((-.95, 4.95), (.95, 4.6)): stool(m, x, f)
    marigold(m, -4.25, 3.1, 1.1); marigold(m, 3.95, 3.3, .95)
    return {'tea': m, 'tea_lit': lit}

def medals():
    """Medal pasal: a small brick pavilion, open like a stage, its back wall a case of velvet niches under gilt arches."""
    m, lit = Kit(), Kit(); FL = .38
    m.box((-4.2, -3.0, -.5), (4.2, 2.9, .22), C['stoneDk'], .05); m.box((-4.05, -2.85, .22), (4.05, 2.75, FL), C['stoneLt'], .04); steps(m, 0, 2.75, 3.6, 2, .17, .42, FL - .04)
    m.box((-3.75, -2.6, FL), (3.75, -2.2, 4.25), C['brick'])
    for s in (1, -1):
        m.box((s * 3.45, -2.6, FL), (s * 3.8, 2.3, 4.25), C['brick']); m.box((s * 2.95, 1.9, FL), (s * 3.9, 2.4, 4.25), C['brickLt'])
        for z in (1.5, 2.9): m.box((s * 2.9, 1.86, z), (s * 3.95, 2.46, z + .1), C['stoneLt'], .02)
        post(m, s * 2.72, 2.2, FL, 3.55, .15, 10); m.at(s * 3.8, -.2, 0, 90 * s, lambda: window(m, lit, 0, .03, 1.7, .95, 1.25, True, 4), lit)
        lion(m, s * 2.45, 3.45, 0, .82)
    m.box((-3.45, -2.2, FL), (3.45, 2.2, FL + .03), '#8C3B3F'); m.box((-1.1, -1.9, FL + .03), (1.1, 2.75, FL + .05), C['lali']); [m.box((s * .98, -1.9, FL + .05), (s * 1.04, 2.75, FL + .06), C['gold']) for s in (1, -1)]
    m.box((-3.45, -2.22, FL + .03), (3.45, -2.14, 4.15), VELVET)
    for x, z in NICHES: # the app hangs the medals: their middle is at z
        m.box((x - .86, -2.14, z - .74), (x + .86, -1.72, z - .64), C['wood'], .02); m.box((x - .8, -2.14, z - .64), (x + .8, -2.04, z + .6), C['woodLt']); m.box((x - .7, -2.06, z - .6), (x + .7, -2.0, z + .5), '#1A2152')
        for s in (1, -1): m.lathe(x + s * .76, -1.9, z - .64, [(.06, 0), (.06, .08), (.035, .14), (.035, .9), (.06, .98), (.06, 1.06)], C['gold'], 7)
        arc = [(x + math.cos(math.pi * i / 10) * .82, z + .42 + math.sin(math.pi * i / 10) * .3) for i in range(11)]; inner = [(x + math.cos(math.pi * i / 10) * .66, z + .42 + math.sin(math.pi * i / 10) * .2) for i in range(11)]
        for i in range(10): m.solid([[V(a[0], f, a[1]) for a in (arc[i], arc[i + 1], inner[i + 1], inner[i])] for f in (-2.04, -1.84)], C['gold'] if i % 2 else C['brass'])
        lit.box((x - .5, -1.98, z + .47), (x + .5, -1.93, z + .5), C['lit'])
    # two glass-topped cases: ribbons in one, coins in the other, and the cup on the right one
    for s in (1, -1):
        m.box((s * 1.72, .35, FL), (s * 3.2, 1.15, 1.2), C['wood'], .03); m.box((s * 1.64, .27, 1.2), (s * 3.28, 1.23, 1.32), C['woodLt'], .03); m.box((s * 1.76, .39, 1.32), (s * 3.16, 1.11, 1.36), VELVET)
        for i in range(3): x = s * 2.46 + (i - 1) * .44; m.box((x - .18, 1.15, .55), (x + .18, 1.19, 1.1), C['woodDk']); m.face([(x - .07, 1.2, 1.05), (x, 1.2, .72), (x + .07, 1.2, 1.05)][::-1], (C['lali'], C['glow'], C['dusk'])[i]); m.lathe(x, .62, 1.36, [(.1, 0), (.1, .03), (.02, .04)], ('#CD8B4F', C['gold'], STEEL)[i], 10)
    m.lathe(2.46, .85, 1.36, [(.22, 0), (.22, .1), (.14, .13), (.05, .18), (.05, .34), (.1, .4), (.27, .58), (.31, .86), (.3, .9), (.24, .88), (.05, .6)], C['gold'], 14); [m.tube([(2.46 + s * .27, .85, 2.16), (2.46 + s * .45, .85, 2.14), (2.46 + s * .44, .85, 1.95), (2.46 + s * .22, .85, 1.86)], .025, C['gold'], 5) for s in (1, -1)]
    # the front: a carved beam, its joist ends, the sign's board, two roofs
    m.box((-3.95, 1.95, 3.93), (3.95, 2.4, 4.28), C['woodDk'], .04); m.box((-3.0, 2.38, 3.96), (3.0, 2.46, 4.06), C['gold']); joists(m, 7.6, 4.9, 4.14, .2, .46); garland(m, (-2.6, 2.52, 3.9), (0, 2.52, 3.92), .32, 15); garland(m, (0, 2.52, 3.92), (2.6, 2.52, 3.9), .32, 15)
    for x in (-1.5, 1.5): m.rod((x, 2.4, 4.5), (x, 3.72, 4.5), .045, C['iron'], 5)
    struts(m, 7.6, 4.9, 3.55, .95, 1.0, 1.25, clear=2.1); roof(m, 10, 7.4, 4.5, 1.6, hole=.34)
    m.box((-1.75, -.9, 5.7), (1.75, .9, 6.9), C['brick']); [m.at(0, 0, 0, t, lambda: [window(m, lit, x, .9, 6.05, .5, .5, True, 2) for x in (-.9, 0, .9)], lit) for t in (0, 180)]
    struts(m, 3.5, 1.8, 6.15, .6, .7, 1.1); roof(m, 5.3, 3.5, 6.85, 1.05); gajur(m, 0, 0, 7.95, .85); [gajur(m, s * 1.1, 0, 7.92, .5) for s in (1, -1)]
    for s in (1, -1): lamp(m, lit, s * 1.9, 2.75, 3.3, .7)
    marigold(m, -4.25, 3.35, 1.1); marigold(m, 3.95, 3.5, 1.1)
    return {'medals': m, 'medals_lit': lit}

def office():
    """The ward office: two brick floors, a great carved window over the door, a gallery on pillars, and the desk out where the light is good."""
    m, lit = Kit(), Kit(); W, D, H, B = 8.4, 5.2, 2.7, .35; F = D / 2
    m.box((-W / 2 - .4, -F - .4, -.6), (W / 2 + .4, F + .3, B - .1), C['stoneDk'], .04); m.box((-4.7, F - .1, -.6), (4.7, 4.75, -.02), C['stoneDk'], .05); m.box((-4.55, F - .1, -.02), (4.55, 4.6, .06), C['stoneLt'], .03); steps(m, 0, 4.6, 3, 1, .16, .4, 0)
    m.box((-W / 2, -F, B), (W / 2, F, B + 2 * H), C['brickLt']); joists(m, W, D, B + H - .16, .14)
    door(m, 0, F, B, 1.35, 1.95, C['dusk'])
    for x in (-3.1, -1.75, 1.75, 3.1): window(m, lit, x, F, B + .72, .72, 1.05, x in (-3.1, 1.75))
    U = B + H; bay(m, lit, 0, F, U + .7, 2.7, 1.35)
    for x in (-3.2, -2.15, 2.15, 3.2): window(m, lit, x, F, U + .72, .58, 1.05, x in (-2.15, 3.2))
    for s in (1, -1): m.at(s * W / 2, 0, 0, 90 * s, lambda: [window(m, lit, x, 0, z, .62, 1.0, (x > 0) == (z > 2), 3) for x in (-1.3, 1.3) for z in (B + .75, U + .75)], lit)
    m.at(0, 0, 0, 180, lambda: [window(m, lit, x, F, z, .62, 1.0, x < 0, 3) for x in (-2.8, 0, 2.8) for z in (B + .8, U + .8)], lit)
    # the gallery
    for x in (-4.05, -1.55, 1.55, 4.05): post(m, x, 3.85, .06, 2.84, .13)
    m.box((-4.35, F, 2.9), (4.35, 4.05, 3.06), C['wood'], .02); m.box((-4.4, 3.72, 2.82), (4.4, 4.0, 2.98), C['woodDk'], .03)
    for i in range(19): x = -4.14 + 8.28 * i / 18; m.box((x - .05, 3.98, 2.98), (x + .05, 4.14, 3.08), C['woodLt']); m.lathe(x, 3.92, 3.06, [(.05, 0), (.05, .08), (.03, .14), (.055, .34), (.03, .54), (.05, .62), (.05, .7)], C['woodLt'], 6)
    m.box((-4.3, 3.84, 3.76), (4.3, 4.02, 3.88), C['wood'], .03); [m.box((s * 4.12, F, 3.76), (s * 4.3, 3.9, 3.88), C['wood'], .02) for s in (1, -1)]; [m.box((s * 4.19, f - .035, 3.06), (s * 4.25, f + .035, 3.76), C['woodLt']) for s in (1, -1) for f in (2.95, 3.3, 3.62)]
    for x in (-3.6, -2.4, 2.4, 3.6): m.box((x - .32, 3.95, 3.9), (x + .32, 4.15, 4.02), CLAY, .03); [m.ball(V(x + k * .15, 4.05, 4.1 + (k % 2) * .05), (.11, .1, .1), C['leafDk'] if k % 2 else ('#F07B2E' if x < 0 else C['glow']), None, 6, 4) for k in (-2, -1, 0, 1, 2)]
    struts(m, W, D, B + 2 * H - 1.0, .95, .95, 1.4); r = roof(m, W + 2.6, D + 2.6, B + 2 * H - .05, 1.55, hole=.36)
    m.box((-1.7, -.75, r - .45), (1.7, .75, r + .7), C['brickLt']); [m.at(0, 0, 0, t, lambda: [window(m, lit, x, .75, r + .08, .5, .42, True, 2) for x in (-.95, 0, .95)], lit) for t in (0, 180)]
    q = roof(m, 5, 3.1, r + .62, .95); gajur(m, 0, 0, q + .1, .6)
    # the desk: ledgers, a form and its pen, the stamp on its pad, a brass bell
    m.box((1.72, 3.78, .8), (3.68, 4.62, .88), C['woodLt'], .02); [m.box((x - .05, f - .05, .06), (x + .05, f + .05, .8), C['wood']) for x in (1.84, 3.56) for f in (3.9, 4.5)]; m.box((1.84, 3.86, .5), (3.56, 3.9, .8), C['wood']); m.box((3.0, 3.9, .5), (3.5, 4.5, .78), C['woodDk'])
    for i, (c, t) in enumerate(((C['lali'], 3), (C['dusk'], -8), (C['leafDk'], 5))): m.at(2.12, 4.15, .88 + i * .09, t, lambda: (m.box((-.25, -.17, 0), (.25, .17, .085), c), m.box((-.23, .155, .012), (.245, .175, .073), C['cream'])))
    m.at(2.8, 4.28, .885, 8, lambda: (m.box((-.19, -.25, 0), (.19, .25, .008), C['white']), [m.box((-.14, .14 - k * .07, .008), (.14 - .05 * (k % 2), .15 - k * .07, .011), C['stoneDk']) for k in range(5)], m.rod((.22, -.2, .02), (.26, .1, .02), .011, C['night'], 5)))
    m.box((3.16, 4.1, .88), (3.44, 4.3, .91), C['night']); m.lathe(3.3, 4.2, .91, [(.06, 0), (.06, .04), (.025, .07), (.045, .14), (.03, .18)], C['wood'], 8); m.lathe(3.42, 3.98, .88, [(.08, 0), (.075, .05), (.03, .09), (.015, .12)], C['brass'], 9)
    # the board of notices, and a bench for who waits
    for x in (-3.72, -2.08): m.box((x - .05, 3.98, .06), (x + .05, 4.08, 2.3), C['woodDk'])
    m.box((-3.78, 3.96, .92), (-2.02, 4.1, 2.18), C['wood'], .02); m.box((-3.68, 4.08, 1.0), (-2.12, 4.13, 2.08), '#4E7457'); m.box((-3.9, 3.86, 2.26), (-1.9, 4.24, 2.34), C['tileDk'], .02)
    for i, (x, z, w, h, c) in enumerate(((-3.42, 1.7, .17, .24, C['white']), (-2.95, 1.66, .16, .2, C['peach']), (-2.48, 1.7, .2, .26, C['cream']), (-3.3, 1.22, .2, .15, C['sky']), (-2.62, 1.2, .22, .16, C['glow']))): m.box((x - w, 4.13, z - h), (x + w, 4.145, z + h), c); m.ball(V(x, 4.15, z + h - .04), (.022, .015, .022), C['lali'], None, 5, 3)
    return {'office': m, 'office_lit': lit}

def temple():
    """Three roofs over one shrine, in the way of Nyatapola: guardians up the stair, gilt doors on four sides, bells under every eave."""
    m, lit = Kit(), Kit()
    for i in range(4): h = 4.5 - i * .58; m.box((-h, -h, i * .5 - .4), (h, h, i * .5 + .3), C['brick'] if i % 2 else C['brickDk']); m.box((-h - .07, -h - .07, i * .5 + .28), (h + .07, h + .07, i * .5 + .42), C['stoneLt'], .03)
    for i in range(8): m.box((-.95, 2.6, -.3), (.95, 3.02 + (7 - i) * .3, .02 + i * .24), C['stoneLt'] if i % 2 else C['stone'])
    for s in (1, -1): m.box((s * .95, 2.6, -.3), (s * 1.3, 5.2, .5), C['stone'], .04); m.box((s * .95, 2.6, .5), (s * 1.3, 4.3, 1.1), C['stone'], .04); lion(m, s * 1.12, 4.85, .5, .7); lion(m, s * 1.12, 3.9, 1.1, .62)
    z = 1.92
    for k, (w, h, r) in enumerate(((3.9, 2.7, 7), (2.7, 1.5, 5.1), (1.6, 1.1, 3.4))):
        a = w / 2; m.box((-a, -a, z - .1), (a, a, z + h + .3), C['brick']); m.box((-a - .09, -a - .09, z + h * .6), (a + .09, a + .09, z + h * .6 + .13), C['woodDk'])
        for t in range(4):
            def side():
                if k == 0:
                    door(m, 0, a, z, .95, 1.62, C['lali'], False); torana(m, 0, a + .02, z + 1.9, .74); [window(m, lit, s * 1.38, a, z + .55, .34, .75, True, 2) for s in (1, -1)]
                    for s in (1, -1): post(m, s * 1.72, a + .42, z - .1, 2.62, .1)
                    m.box((-1.95, a + .3, z + 2.5), (1.95, a + .54, z + 2.66), C['wood'], .02); garland(m, (-1.66, a + .56, z + 2.5), (1.66, a + .56, z + 2.5), .3, 17, .055)
                elif k == 1: [window(m, lit, x, a, z + .42, .4, .62, True, 2) for x in (-.72, 0, .72)]
                else: window(m, lit, 0, a, z + .3, .5, .46, True, 2)
                for i in range(0 if LITE else 5): x = -r / 2 + .3 + (r - .6) * i / 4; m.lathe(x, r / 2 - .1, z + h - .36, [(.07, 0), (.05, .1), (.01, .2)], C['brass'], 5)
            m.at(0, 0, 0, t * 90, side, lit)
        struts(m, w, w, z + h - .85, (r - w) / 2 - .32, .82, .95 if k < 2 else .7); q = roof(m, r, r, z + h - .05, 1.28, flare=.3, ridge=k == 2, hole=(.38, .34, 0)[k])
        m.grid([[V(s0 * (r / 2 + e), f0 * (r / 2 + e), z + h - .2 + y) for s0, f0 in ((1, 1), (-1, 1), (-1, -1), (1, -1))][::-1] for e, y in ((-.02, 0), (.05, .03), (.05, .1), (-.02, .13))], C['gold'], None, True, (False, False)); z += h + 1.15
    gajur(m, 0, 0, z - .05, 1.15)
    m.box((-.035, r / 2 - 1.3, z - 2.2), (.035, r / 2 + .12, z - 2.16), C['gold']) # the pataka, a gilt ribbon from the finial down the front, for the god to come along
    return {'temple': m, 'temple_lit': lit}

def centre():
    """The Training Centre: a long timber school on the hill, three lit classrooms behind a deep verandah, a clock tower of two roofs in the middle."""
    m, lit = Kit(), Kit(); FL = .36; W0, W1 = -3.8, 1.8
    m.box((-11.5, -4.1, -.7), (11.5, 5.0, .18), C['stoneDk'], .06); m.box((-11.25, -3.9, .18), (11.25, 4.85, FL - .04), C['stoneLt'], .04); m.box((-11.0, 1.8, FL - .04), (11.0, 4.6, FL - .01), C['brickLt']); steps(m, 0, 4.85, 5.4, 4, .2, .5, .18)
    m.box((-10.5, W0, FL), (10.5, W1, 4.3), C['cream']); m.box((-10.58, W0 - .08, FL), (10.58, W1 + .07, 1.32), C['brick']); m.box((-10.62, W0 - .12, 1.32), (10.62, W1 + .11, 1.44), C['woodDk'], .0); m.box((-10.62, W0 - .12, 3.5), (10.62, W1 + .11, 3.64), C['woodDk'])
    for x in DOORS: # the app hangs the door leaves here, and the lit room stands behind them
        for s in (1, -1): m.box((x + s * 1.02, 1.78, FL), (x + s * 1.32, 2.04, 3.0), C['wood'], .02); m.lathe(x + s * 1.44, 2.0, FL, [(.11, 0), (.11, .14), (.065, .24), (.065, 1.5), (.1, 1.58), (.065, 1.68), (.065, 2.4), (.1, 2.6)], C['woodLt'], 8)
        m.box((x - 1.75, 1.78, 2.86), (x + 1.75, 2.12, 3.06), C['wood'], .03); torana(m, x, 1.95, 3.06, .86)
        lit.face([(x - 1.02, 1.93, FL), (x + 1.02, 1.93, FL), (x + 1.02, 1.93, 2.88), (x - 1.02, 1.93, 2.88)], C['lit']); m.box((x - .7, 1.94, 1.3), (x + .7, 1.97, 2.12), '#2E5B4C'); m.box((x - .76, 1.94, 1.24), (x + .76, 1.99, 1.3), C['woodLt'])
        for z, a, b in ((1.92, -.5, .1), (1.74, -.5, .38), (1.56, -.5, .22)): m.box((x + a, 1.97, z), (x + b, 1.98, z + .035), C['white'])
    for x in (-9.5, -3.95, -2.68, 2.68, 3.95, 9.5): window(m, lit, x, W1 + .05, 1.62, .8, 1.35, True, 4)
    for s in (1, -1): m.at(s * 10.5, -1, 0, 90 * s, lambda: [window(m, lit, x, .04, 1.62, .8, 1.35, True, 4) for x in (-1.6, 0, 1.6)], lit)
    m.at(0, W0 + W1, 0, 180, lambda: [window(m, lit, x, W1 + .05, 1.7, .8, 1.25, i % 2 == 0, 3) for i, x in enumerate((-9, -6, -3, 0, 3, 6, 9))], lit)
    xs = [-10.8 + i * 3.085 for i in range(8)]
    for x in xs: post(m, x, 4.35, FL - .04, 3.62, .15)
    m.box((-11.3, 4.16, 3.9), (11.3, 4.54, 4.16), C['woodDk'], .04); joists(m, 22.2, 8.9, 4.12, .16, .55)
    for a, b in ((0, 1), (1, 2), (5, 6), (6, 7)): # a rail between the pillars, open before the stair and each door
        if any(xs[a] - .1 < d < xs[b] + .1 for d in DOORS): continue
        m.box((xs[a], 4.3, 1.1), (xs[b], 4.42, 1.2), C['wood'], .02); [m.lathe(xs[a] + .3 + k * .33, 4.36, FL, [(.04, 0), (.028, .1), (.05, .36), (.028, .6), (.04, .76)], C['woodLt'], 6) for k in range(8)]
    for s in (1, -1): bench(m, s * 3.9, 2.55, FL - .02, 0, 2.3)
    struts(m, 21, 5.6, 3.5, .8, .8, 2.1, clear=99); rf = roof(m, 25, 12.6, 4.28, 2.1, flare=.34, hole=.42)
    # the tower in the middle, so the school can be told from anywhere
    m.box((-3.1, -1.9, 6.0), (3.1, 2.1, 8.35), C['brick']); joists(m, 6.2, 4.0, 6.5, .12)
    m.at(0, .1, 0, 0, lambda: [m.at(0, 0, 0, t, lambda: [window(m, lit, x, 2.0, 7.0, .7, .9, True, 3) for x in ((-2.1, 2.1) if t == 0 else (-1.8, 0, 1.8))], lit) for t in (0, 180)], lit)
    m.disc((0, 2.1, 7.5), .66, .1, C['gold'], 20); m.disc((0, 2.18, 7.5), .56, .05, C['white'], 20) # its clock says ten, when school begins
    for i in range(12): a = math.pi * i / 6; m.box((math.sin(a) * .46 - .022, 2.22, 7.5 + math.cos(a) * .46 - .035), (math.sin(a) * .46 + .022, 2.245, 7.5 + math.cos(a) * .46 + .035), C['night'])
    for a, l, w in ((0, .36, .022), (-math.pi / 3, .25, .03)): m.rod((0, 2.25, 7.5), (math.sin(a) * l, 2.25, 7.5 + math.cos(a) * l), w, C['night'], 5)
    struts(m, 6.2, 4.0, 7.55, .85, .85, 1.3, clear=.9); n = len(m.v); q = roof(m, 8.6, 6.4, 8.3, 1.5); [v.__setitem__(1, v.y - .1) for v in m.v[n:]]
    gajur(m, 0, .1, q + .1, .9); [gajur(m, s * 1.0, .1, q + .08, .5) for s in (1, -1)]
    for s in (1, -1): [gajur(m, s * (4.9 + k * 2.2), .1, rf - .55 * k - .55, .42) for k in (0,)]
    for x in (-8.15, -5.05, 5.05, 8.15): lamp(m, lit, x, 4.35, 3.25, .62)
    b = (9.2, 3.35); m.tube([(b[0], b[1], 3.9), (b[0], b[1], 3.2)], .02, C['iron'], 4); m.lathe(b[0], b[1], 2.8, [(.2, 0), (.17, .1), (.13, .28), (.08, .4), (.02, .42)], C['brass'], 11) # the bell that is rung between lessons
    for x in (-3.0, 3.0): marigold(m, x, 5.5, 1.1, -.05)
    return {'centre': m, 'centre_lit': lit}

def trail():
    """The stone gate where the climb begins: dry-laid piers, a carved lintel, a low roof, and prayer wheels one turns in passing."""
    m, lit = Kit(), Kit(); rnd = random.Random(8); grey = [C['stone'], C['stoneLt'], C['stoneDk'], '#B7B0B4', '#9E98A4']
    for s in (1, -1):
        m.box((s * 2.85, -1.2, -.5), (s * 5.15, 1.2, .3), C['stoneDk'], .07)
        z = .3
        while z < 4.95: # courses of stones, no two alike
            h = min(5.1 - z, .36 + rnd.random() * .2); x = 3.1;
            while x < 4.9: w = min(4.9 - x, .42 + rnd.random() * .5); w = w if 4.9 - x - w > .25 else 4.9 - x; j = rnd.random() * .05; m.box((s * x + .01 * s, -.86 - j, z + .01), (s * (x + w) - .01 * s, .86 + j, z + h - .01), rnd.choice(grey), .045); x += w
            z += h
        m.box((s * 2.95, -1.0, 5.05), (s * 5.05, 1.0, 5.25), C['stoneLt'], .04)
        def niche(): m.box((-.34, .84, 1.7), (.34, 1.0, 2.7), C['woodDk'], .02); m.box((-.24, .98, 1.78), (.24, 1.02, 2.55), C['iron']); lit.lathe(0, 1.0, 1.84, [(.07, 0), (.085, .08), (.035, .2), (.004, .3)], C['lit'], 7); m.box((-.48, .84, 1.58), (.48, 1.12, 1.7), C['wood'], .02); m.box((-.48, .84, 2.7), (.48, 1.06, 2.82), C['wood'], .02)
        m.at(s * 4, 0, 0, 0, niche, lit)
        # the wall of wheels
        m.box((s * 5.2, -.5, -.5), (s * 10.6, .2, 1.35), C['stone'], .05); m.box((s * 5.1, -.62, 1.35), (s * 10.7, .95, 1.47), C['woodDk'], .03); m.box((s * 5.2, .1, -.4), (s * 10.6, .95, .1), C['stoneLt'], .04)
        for i in range(5): x = s * (5.75 + i * 1.05); c = C['gold'] if i % 2 else C['lali']; m.lathe(x, .55, .12, [(.05, 0), (.05, .06), (.34, .08), (.37, .13), (.34, .18)], C['brass'], 14); m.lathe(x, .55, .3, [(.33, 0), (.33, .7)], c, 14); m.lathe(x, .55, 1.0, [(.34, 0), (.37, .05), (.34, .1), (.05, .14), (.05, .24)], C['brass'], 14); [m.box((x + math.sin(a) * .335 - .03, .55 + math.cos(a) * .335 - .01, .5), (x + math.sin(a) * .335 + .03, .55 + math.cos(a) * .335 + .012, .8), C['brass'] if i % 2 == 0 else C['lali']) for a in (-.9, -.45, 0, .45, .9)]
        g = [(s * 5.1, .2, 1.47), (s * 5.1, 1.15, 1.5), (s * 10.7, 1.15, 1.5), (s * 10.7, .2, 1.47)]; roof_ = lambda f0, f1, a, b: m.face([(5.0 * s, f0, a), (5.0 * s, f1, b), (10.8 * s, f1, b), (10.8 * s, f0, a)][:: 1 if s > 0 else -1], C['tile']); roof_(-.2, 1.2, 2.0, 1.5); roof_(-1.0, -.2, 1.5, 2.0); m.box((s * 5.0, -.26, 1.95), (s * 10.8, -.14, 2.05), C['tileDk'])
        lion(m, s * 2.35, 1.95, 0, .95); marigold(m, s * 11.1, .5, 1)
    m.box((-5.6, -.66, 5.25), (5.6, .66, 5.75), C['woodDk'], .05); m.box((-5.3, -.72, 5.75), (5.3, .72, 6.05), C['lali'], .03)
    for i in range(15): x = -4.9 + 9.8 * i / 14; m.ball(V(x, .73, 5.9), (.13, .05, .12), C['gold'], None, 8, 5); m.ball(V(x, -.73, 5.9), (.13, .05, .12), C['gold'], None, 8, 5)
    joists(m, 10.8, 1.36, 6.03, .18, .5); struts(m, 10.4, 1.3, 5.6, .8, .75, 1.3, clear=2.6); r = roof(m, 13.4, 4.1, 6.3, 1.25, flare=.34)
    gajur(m, 0, 0, r + .1, .9); [gajur(m, s * 3.1, 0, r + .05, .55) for s in (1, -1)]; garland(m, (-2.9, .74, 5.2), (0, .74, 5.22), .4, 18); garland(m, (0, .74, 5.22), (2.9, .74, 5.2), .4, 18)
    return {'trail': m, 'trail_lit': lit}

def podium():
    """The three plinths of the Hall of Achievers before a gilt sun, as a torana stands behind a god. x and heights: SIDE and TALL in summit.ts."""
    m, lit = Kit(), Kit(); tall = (2.9, 2.2, 1.6)
    rnd = random.Random(3)
    for i in range(-5, 6):
        for j in range(-2, 4):
            if (i / 5.6) ** 2 + ((j - .5) / 3.4) ** 2 < 1.02: m.box((i * 1.3 - .63, j * 1.3 - .63, -.25), (i * 1.3 + .63, j * 1.3 + .63, rnd.random() * .03), rnd.choice((C['stoneLt'], '#CFC4C9', '#BDB2BC', '#C6BBC4')), .025)
    for i, (x, h) in enumerate(zip((0, -2.95, 2.95), tall)):
        a = lambda w, d, z0, z1, c, r=0.0: m.box((x - w / 2, -d / 2, z0), (x + w / 2, d / 2, z1), c, r)
        a(2.94, 2.74, 0, .22, C['stoneDk'], .04); a(2.78, 2.58, .22, .42, C['stone'], .04); a(2.5, 2.36, .42, h - .34, C['brick'] if i == 0 else C['brickDk']); a(2.62, 2.48, h - .34, h - .2, C['gold'] if i == 0 else C['ochre'], .02); a(2.84, 2.64, h - .18, h, C['stoneLt'], .04)
        for k in range(11): u = x - 1.15 + .23 * k; m.box((u - .05, 1.2, h - .44), (u + .05, 1.29, h - .34), C['woodLt'])
        for s in (1, -1): m.lathe(x + s * 1.18, 1.2, .42, [(.1, 0), (.1, .1), (.06, .18), (.06, h - 1.16), (.1, h - 1.06), (.1, h - .98)], C['wood'], 8)
        m.box((x - .5, 1.18, .55), (x + .5, 1.22, h - 1.0), C['woodDk'], .01) if h > 2 else None
        if h > 2: torana(m, x, 1.2, h - 1.0, .5, i == 0)
        for s in (1, -1): m.lathe(x + s * 1.28, 1.34, h, [(.07, 0), (.03, .04), (.03, .1), (.1, .16), (.1, .19)], C['brass'], 8); lit.lathe(x + s * 1.28, 1.34, h + .19, [(.04, 0), (.055, .05), (.02, .13), (.003, .2)], C['lit'], 6)
    garland(m, (-1.38, 1.4, 2.82), (1.38, 1.4, 2.82), .3, 17, .085)
    # the sun behind the first place: a tall torana on two pillars
    for s in (1, -1): post(m, s * 2.15, -1.75, 0, 4.6, .17, 10)
    m.box((-2.7, -1.95, 4.6), (2.7, -1.55, 4.85), C['wood'], .04)
    for k, (r, d, c) in enumerate(((2.35, .16, C['wood']), (2.12, .22, C['gold']), (1.86, .27, C['woodDk']), (1.5, .31, C['lali']), (1.32, .34, VELVET))): m.prism([(math.cos(math.pi * i / 24) * r, 4.85 + math.sin(math.pi * i / 24) * r * .92) for i in range(25)], -1.84, -1.84 + d, c)
    for i in range(13): a = math.pi * (i + .5) / 13; p = lambda q, w=0.0: (math.cos(a + w) * q, 4.85 + math.sin(a + w) * q * .92); m.prism([p(.62, -.09), p(1.24), p(.62, .09)], -1.5, -1.44, C['gold']) if True else None; m.ball(V(math.cos(a) * 2.0, -1.6, 4.85 + math.sin(a) * 1.84), (.1, .08, .1), C['gold'], None, 7, 5)
    m.ball(V(0, -1.48, 5.3), (.44, .16, .44), C['gold'], None, 14, 9); gajur(m, 0, -1.7, 7.0, .8)
    for s in (1, -1): # flag poles, and a cairn by each
        m.lathe(s * 5.6, -1.6, -.3, [(.2, 0), (.2, .5), (.1, .6), (.07, 6.4)], C['wood'], 8); m.ball(V(s * 5.6, -1.6, 6.2), (.17,) * 3, C['gold'], None, 9, 6)
        for i in range(5): m.ball(V(s * 6.4 + i * .03, 1.9, .14 + i * .27), (.5 - i * .085, .42 - i * .07, .19), C['stoneLt'] if i % 2 else C['stone'], None, 8, 5)
    return {'podium': m, 'podium_lit': lit}

if __name__ == '__main__':
    common.fresh(); paint, shine = common.material('MAT_Place'), common.material('MAT_Lit')
    def build():
        tris, obs = {}, []
        for made in (tea(), medals(), office(), temple(), centre(), trail(), podium()):
            for name, k in made.items(): o = k.done(name, 40); o.data.materials.append(shine if name.endswith('_lit') else paint); obs.append(o); o.data.calc_loop_triangles(); tris[name] = len(o.data.loop_triangles)
        common.export(os.path.join(APP, 'public', 'models', 'town_lite.glb' if LITE else 'town.glb'), obs); print('TRIS', tris, 'SUM', sum(tris.values())); return obs
    LITE = True; [bpy.data.objects.remove(o) for o in build()]; LITE = False; obs = build()
    where = {'tea': 0, 'medals': 14, 'office': 28, 'temple': 42, 'centre': 64, 'trail': 92, 'podium': 114}
    for o in obs: o.location.x = where[o.name.split('_')[0]]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'town.blend'))
