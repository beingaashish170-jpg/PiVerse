"""The places of the one take: blender -b -P places.py  ->  places.blend and client/public/models/places.glb
gate, library (its roof, its rooms and its glass apart), the open book, the ticket counter, the pipal tree, the exam paper, the ticket, a street lamp and pole.
Every one stands on z = 0 round its own middle and looks at -y here, which is +z in the app. Names ending in _lit shine by themselves; _glass is see-through."""
import bpy, math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import common
from kit import *
APP = os.path.join(HERE, '..', '..', 'client'); TOP = 1.5 + 6 * math.sqrt(3) # the tree: seen from 6 m away at 1.5 m, its top stands at 60 degrees

def gate(font):
    """The main entrance: two brick piers, a carved beam with the PiVerse board, two tiled roofs. The road goes through; a bus is 3.3 m high."""
    m, lit = Kit(), Kit(); G = 3.35 # half the way through
    for s in (1, -1):
        a = lambda p, q: ((s * p[0], p[1], p[2]), (s * q[0], q[1], q[2]))
        m.box(*a((G, -1.15, -.6), (G + 1.9, 1.15, .55)), C['stoneDk'], .06); m.box(*a((G + .08, -1.05, .55), (G + 1.82, 1.05, .85)), C['stoneLt'], .05)
        m.box(*a((G + .2, -.9, .85), (G + 1.7, .9, 6.1)), C['brick']); m.box(*a((G + .1, -1, 3.1), (G + 1.8, 1, 3.3)), C['woodDk'], .03); m.box(*a((G + .1, -1, 5.3), (G + 1.8, 1, 5.5)), C['woodDk'], .03)
        for f in (1, -1): # a niche with a lamp in each pier, front and back
            def niche():
                m.box((-.42, .88, 1.5), (.42, 1.0, 2.75), C['woodDk'], .02); m.box((-.28, .98, 1.62), (.28, 1.03, 2.5), C['iron']); m.box((-.55, .88, 1.36), (.55, 1.2, 1.5), C['wood'], .03); m.box((-.58, .88, 2.75), (.58, 1.12, 2.88), C['wood'], .03)
                m.lathe(0, 1.1, 1.5, [(.13, 0), (.05, .06), (.05, .16), (.15, .24), (.15, .28)], C['brass'], 9); lit.lathe(0, 1.1, 1.78, [(.06, 0), (.075, .08), (.03, .18), (.004, .26)], C['lit'], 7)
                window(m, lit, 0, .9, 3.75, .62, .95, True, 3)
            m.at(s * (G + .95), 0, 0, 0 if f > 0 else 180, niche, lit)
        m.lathe(s * (G - .02), .78, .0, [(.24, 0), (.24, .3), (.15, .4), (.15, 1.9), (.21, 2.0), (.14, 2.15), (.14, 3.6), (.22, 3.75), (.17, 3.9), (.17, 4.2)], C['wood'], 8); m.lathe(s * (G - .02), -.78, .0, [(.24, 0), (.24, .3), (.15, .4), (.15, 1.9), (.21, 2.0), (.14, 2.15), (.14, 3.6), (.22, 3.75), (.17, 3.9), (.17, 4.2)], C['wood'], 8)
        lion(m, s * (G + 1.0), 2.0, 0, 1.15); pot(m, s * (G + 2.35), 1.4, 0, 1.3, '#F07B2E' if s > 0 else '#FFB534')
    for f in (1, -1): m.box((-G - .3, f * .62, 4.2), (G + .3, f * .95, 4.62), C['wood'], .04); m.box((-G - .2, f * .6, 5.95), (G + .2, f * .98, 6.25), C['wood'], .04)
    for i in range(9): x = -G + 2 * G * i / 8; m.box((x - .07, -1.12, 4.62), (x + .07, 1.12, 4.76), C['woodLt'])
    m.box((-G - .2, -.55, 4.62), (G + .2, .55, 5.95), C['woodDk'])
    for f in (1, -1): # the signboard, on both sides: a carved frame, a warm board, the emblem and the name raised on it
        def sign():
            m.box((-2.85, .55, 4.5), (2.85, .98, 6.12), C['wood'], .05); m.box((-2.68, .95, 4.64), (2.68, 1.06, 5.98), C['gold'], .03); m.box((-2.6, 1.0, 4.72), (2.6, 1.1, 5.9), '#FBF3E2', .02)
            emblem(m, -1.92, 1.1, 4.81, 1.0, .09); words(m, 'PiVerse', .55, 1.1, 5.02, 1.02, .09, '#17205A', font)
        m.at(0, 0, 0, 0 if f > 0 else 180, sign)
        for x in (-2.2, 2.2): m.tube([(x, f * .98, 6.2), (x, f * 1.5, 6.32), (x, f * 1.78, 6.16)], .025, C['iron'], 5); m.lathe(x, f * 1.78, 5.98, [(.16, 0), (.08, .14), (.02, .2)], C['brass'], 9); lit.lathe(x, f * 1.78, 5.95, [(.1, 0), (.12, .05)], C['lit'], 9) # two lamps lean over it
        garland(m, (-G, f * 1.02, 4.3), (0, f * 1.02, 4.36), .3, 22); garland(m, (0, f * 1.02, 4.36), (G, f * 1.02, 4.3), .3, 22)
    struts(m, 2 * G + 3.4, 1.9, 5.35, 1.05, 1.05, 1.1, clear=3.2); roof(m, 2 * G + 6, 4.6, 6.5, 1.55, hole=.34)
    m.box((-2.5, -.62, 7.4), (2.5, .62, 8.75), C['brick']); [m.at(0, 0, 0, t, lambda: [window(m, lit, x, .62, 7.85, .55, .55, True, 3) for x in (-1.5, 0, 1.5)], lit) for t in (0, 180)]
    struts(m, 5, 1.24, 8.05, .7, .75, 1.3); roof(m, 7, 3.1, 8.85, 1.15)
    for x in (-1.9, 0, 1.9): gajur(m, x, 0, 10.05, .72 if x else .95)
    return {'gate': m, 'gate_lit': lit}

def library():
    """A public library after the brick palaces of Patan, its nave open from the street door to the garden door, wide enough for a camera to fly through."""
    W, D, NAVE, FL, EAVE = 8.0, 10.5, 3.3, .4, 5.3; m, lit, rf, inn, gl = Kit(), Kit(), Kit(), Kit(), Kit(); brick = C['brick']
    m.box((-W - .7, -D - .7, -.8), (W + .7, D + .7, .1), C['stoneDk'], .05); m.box((-W - .35, -D - .35, .1), (W + .35, D + .35, FL - .02), C['stoneLt'], .05)
    for i in range(3): m.box((-2.6 - i * .35, D + .35, .1 - i * .18 - .2), (2.6 + i * .35, D + 1.0 + i * .4, FL - .1 - i * .13), C['stoneLt'] if i % 2 else C['stone'], .03); m.box((-2.6 - i * .35, -D - .35, .1 - i * .18 - .2), (2.6 + i * .35, -D - 1.0 - i * .4, FL - .1 - i * .13), C['stone'], .03)
    # floor: brick paving in the aisles, a long polished way down the nave
    inn.box((-W + .2, -D + .2, FL - .1), (W - .2, D - .2, FL), '#B98A62'); rnd = random.Random(5)
    for i in range(-12, 13):
        for j in range(4): x0 = -2.4 + j * 1.2; inn.box((x0 + .02, i * .84 - .4, FL), (x0 + 1.18, i * .84 + .4, FL + .012), ['#D9B48A', '#CFA678', '#E0BE97'][rnd.randrange(3)])
    inn.box((-1.5, -7.2, FL + .012), (1.5, 6.4, FL + .03), '#8E2F38'); inn.box((-1.32, -7.0, FL + .03), (1.32, 6.2, FL + .036), '#A63A42'); [inn.box((-1.24, f, FL + .036), (1.24, f + .1, FL + .04), '#E9B23C') for f in (-6.85, 5.95)]
    # the long walls: piers and real openings with lattice windows
    bays = [-8.1, -4.9, -1.65, 1.65, 4.9, 8.1]
    def wall(x0, x1, f0, f1, z0, z1, c=brick): m.box((x0, f0, z0), (x1, f1, z1), c)
    for s in (1, -1):
        X0, X1 = s * (W - .35), s * W; edge = [-D] + [v for b in bays for v in (b - .75, b + .75)] + [D]
        for a, b in zip(edge[::2], edge[1::2]): wall(X0, X1, a, b, FL, EAVE)
        wall(X0, X1, -D, D, FL, 1.5); wall(X0, X1, -D, D, 3.6, EAVE); m.box((s * (W - .4), -D - .05, 3.95), (s * (W + .1), D + .05, 4.15), C['woodDk'], .03)
        for b in bays:
            def light(): # the lattice stands in the opening, seen from both sides
                for k in (1, -1): m.box((k * .75, -.4, 1.45), (k * .88, .1, 3.65), C['woodDk']); m.box((k * .9, 0, 1.6), (k * 1.02, .09, 3.5), C['wood'])
                m.box((-1.2, -.42, 1.33), (1.2, .2, 1.5), C['wood'], .03); m.box((-1.3, -.42, 3.6), (1.3, .17, 3.76), C['wood'], .03); gl.face([(-.75, -.2, 1.5), (.75, -.2, 1.5), (.75, -.2, 3.6), (-.75, -.2, 3.6)], '#DDEBFF')
                for i in range(1, 5): u = -.75 + .3 * i; m.box((u - .022, -.17, 1.5), (u + .022, -.12, 3.6), C['wood'])
                for i in range(1, 7): z = 1.5 + .3 * i; m.box((-.75, -.18, z - .018), (.75, -.13, z + .018), C['woodLt'])
            m.at(s * W, b, 0, 90 if s > 0 else -90, light, gl)
    # the front and the garden end
    for s, half, high in ((1, 1.7, 3.75), (-1, 2.5, 5.0)):
        f0, f1 = s * (D - .35), s * D
        for k in (1, -1): wall(k * half, k * W, f0, f1, FL, EAVE)
        wall(-half, half, f0, f1, high, EAVE); m.box((-W - .1, s * (D - .4), 3.95), (-half - .2, s * (D + .1), 4.15), C['woodDk'], .03); m.box((W + .1, s * (D - .4), 3.95), (half + .2, s * (D + .1), 4.15), C['woodDk'], .03)
        def way():
            for k in (1, -1):
                m.box((k * half, -.45, FL), (k * (half + .22), .14, high + .1), C['woodDk'], .03); m.lathe(k * (half + .34), .2, FL, [(.17, 0), (.17, .25), (.1, .34), (.1, high * .45), (.16, high * .5), (.1, high * .56), (.1, high * .86), (.17, high * .9)], C['wood'], 8)
                def leafdoor(): m.box((0, -.04, FL + .02), (k * half * .94, .04, high - .03), C['wood']); [m.box((k * half * .12, sgn * .04, FL + high * a), (k * half * .82, sgn * .07, FL + high * b), C['woodLt'], .0) for sgn in (1, -1) for a, b in ((.06, .36), (.42, .78))]; m.ball(V(k * half * .86, .1, FL + 1.3), (.06, .06, .06), C['gold'], None, 7, 5)
                m.at(k * half, .1, 0, k * 104, leafdoor) # the leaves stand open
            m.box((-half - .75, -.45, high), (half + .75, .26, high + .2), C['wood'], .04)
            if s > 0:
                n = 12; r = half * .95; t = high + .2; m.prism([(math.cos(math.pi * i / n) * r, t + math.sin(math.pi * i / n) * r * .62) for i in range(n + 1)], 0, .16, C['wood']); m.prism([(math.cos(math.pi * i / n) * r * .8, t + .03 + math.sin(math.pi * i / n) * r * .48) for i in range(n + 1)], .16, .2, C['gold'])
        m.at(0, s * D, 0, 0 if s > 0 else 180, way)
        for k in (1, -1): m.at(0, 0, 0, 0 if s > 0 else 180, lambda: [window(m, lit, k * x, D + .01, 1.7, .95, 1.7, True, 4) for x in ((3.6, 6.2) if s > 0 else (4.3, 6.5))], lit)
    m.box((-2.45, D + .06, 4.42), (2.45, D + .3, 5.16), C['wood'], .04) # the name board; the app letters it
    for s in (1, -1): lion(m, s * 2.75, D + 1.35, 0, 1.15); lamp(m, lit, s * 2.35, D + .75, 3.3, 1.5); pot(m, s * 4.9, D + .85, .1, 1.5, '#D32F37'); pot(m, s * 6.9, D + .85, .1, 1.5, '#FFB534')
    joists(m, 2 * W, 2 * D, EAVE - .3, .2, .5)
    # the nave: turned columns, brackets, beams; above them a clerestory that lets the day in
    cols = [-8.6, -5.2, -1.8, 1.8, 5.2, 8.6]; HI = 7.4
    for s in (1, -1):
        for f in cols:
            inn.lathe(s * NAVE, f, FL, [(.34, 0), (.34, .3), (.22, .42), (.19, 1.5), (.27, 1.62), (.19, 1.76), (.17, 3.6), (.3, 3.78), (.22, 3.95)], C['wood'], 9); inn.box((s * NAVE - .2, f - .85, FL + 3.95), (s * NAVE + .2, f + .85, FL + 4.2), C['woodLt'], .05); inn.box((s * NAVE - .18, f - .5, FL + 3.8), (s * NAVE + .18, f + .5, FL + 3.96), C['wood'], .04)
        inn.box((s * NAVE - .18, -D + .3, FL + 4.2), (s * NAVE + .18, D - .3, FL + 4.5), C['wood']); inn.box((s * (NAVE - .12), -D + .3, FL + 4.5), (s * (NAVE + .12), D - .3, FL + 5.3), C['brickLt'])
        for i in range(14): f = -D + .9 + i * (2 * D - 1.8) / 13; rf.box((s * NAVE - .09, f - .07, 5.7), (s * NAVE + .09, f + .07, HI), C['woodDk']); i < 13 and lit.face([(s * NAVE, f + .07, 5.75), (s * NAVE, f + 1.4, 5.75), (s * NAVE, f + 1.4, HI - .1), (s * NAVE, f + .07, HI - .1)][::s], '#FFF1CF')
    for f in cols + [0]: rf.box((-NAVE, f - .12, 6.9), (NAVE, f + .12, 7.2), C['woodDk'])
    for i in range(9): x = -NAVE + .3 + i * (2 * NAVE - .6) / 8; rf.box((x - .06, -D + .3, 7.2), (x + .06, D - .3, 7.36), C['woodLt'])
    rf.face([(-NAVE, -D + .3, 7.37), (NAVE, -D + .3, 7.37), (NAVE, D - .3, 7.37), (-NAVE, D - .3, 7.37)], '#E7D3B0') # the boarded ceiling
    struts(rf, 2 * W, 2 * D, EAVE - 1.0, 1.0, 1.0, 1.7, clear=2.9); roof(rf, 2 * W + 2.7, 2 * D + 2.7, EAVE + .05, 1.5, hole=.585, ridge=False, flare=.34)
    for s in (1, -1): rf.box((-NAVE - .1, s * (D - .5), 5.3), (NAVE + .1, s * (D - .2), HI), C['brick']); rf.at(0, 0, 0, 0 if s > 0 else 180, lambda: bay(rf, lit, 0, D - .2, 5.95, 2.9, 1.1), lit)
    struts(rf, 2 * NAVE, 2 * D - .8, HI - .95, .9, .95, 1.5); roof(rf, 2 * NAVE + 2.6, 2 * D + 1.6, HI + .05, 2.1, flare=.34)
    for f in (-7.2, -3.6, 0, 3.6, 7.2): gajur(rf, 0, f, HI + 2.2, .95 if f == 0 else .7)
    # what is in it: cases between the windows, tables with lamps under them, a globe, a card index, people's bags
    k = 0
    for s in (1, -1):
        for f in (-9.35, -6.5, -3.28, 0, 3.28, 6.5, 9.35): shelf(inn, s * (W - .37), f, FL, 1.6, 3.3, 90 if s < 0 else -90, 100 + k); k += 1
        for f in (-7.0, 7.0): shelf(inn, s * 5.1, f + .2, FL, 2.3, 2.5, 0, 200 + k, 5); shelf(inn, s * 5.1, f - .2, FL, 2.3, 2.5, 180, 300 + k, 5); k += 1
        for f in (-3.3, 0.0, 3.3):
            inn.box((s * 4.15, f - .95, FL + .74), (s * 6.0, f + .95, FL + .81), '#8A5A3A', .03)
            for a in (4.3, 5.85):
                for b in (-.8, .8): inn.lathe(s * a, f + b, FL, [(.05, 0), (.035, .2), (.055, .4), (.035, .74)], C['woodDk'], 6)
            for b in (-.5, .5): chair(inn, s * 4.5, f + b * 2.55, FL, 180 if b > 0 else 0); chair(inn, s * 5.55, f + b * 2.55, FL, 180 if b > 0 else 0)
            inn.lathe(s * 5.05, f, FL + .81, [(.12, 0), (.03, .04), (.02, .34)], C['brass'], 8); lit.lathe(s * 5.05, f, FL + 1.13, [(.19, 0), (.13, .12), (.06, .16)], '#FFE2A0', 9)
            for a, b, t, c in ((4.45, .45, 12, '#F7EFDD'), (5.6, -.42, -20, '#F7EFDD'), (4.7, -.5, 30, '#3D4BA0'), (5.5, .5, 8, '#B4373C')):
                def page(): inn.box((-.19, -.13, .0), (.19, .13, .025), c); c == '#F7EFDD' and inn.box((-.005, -.13, .025), (.005, .13, .03), C['woodLt'])
                inn.at(s * a, f + b, FL + .81, t, page)
        for f in (-3.3, 0.0, 3.3): lamp(inn, lit, s * 5.05, f, FL + 2.95, 1.6)
        lamp(inn, lit, s * 1.9, 4.2, FL + 3.9, 2.4); lamp(inn, lit, s * 1.9, -6.6, FL + 3.9, 2.4)
    inn.lathe(2.55, 7.7, FL, [(.36, 0), (.3, .06), (.05, .12), (.05, .62), (.3, .72), (.33, .76)], C['woodDk'], 10); inn.ball(V(2.55, 7.7, FL + 1.12), (.4, .4, .4), lambda r, i, p: '#6FA05A' if math.sin(i * 1.9 + r * 1.3) + math.sin(r * 2.1 + i * .7) > .55 else '#5E97E3', None, 16, 10); inn.tube([(2.55 + math.cos(a) * .46, 7.7, FL + 1.12 + math.sin(a) * .46) for a in (math.pi * 2 * i / 18 for i in range(19))], .022, C['brass'], 5)
    inn.box((-3.05, 7.2, FL), (-2.1, 8.2, FL + 1.1), C['wood'], .03)
    for i in range(4):
        for j in range(3): inn.box((-2.1, 7.25 + j * .31, FL + .12 + i * .24), (-2.07, 7.52 + j * .31, FL + .32 + i * .24), C['woodLt']); inn.ball(V(-2.05, 7.385 + j * .31, FL + .22 + i * .24), (.018, .018, .018), C['gold'], None, 5, 3)
    return {'library': m, 'library_lit': lit, 'library_roof': rf, 'library_in': inn, 'library_glass': gl}

def book():
    """The great open book on its lectern. Its pages lie in the plane through (0, 0) leaning back 24 degrees from upright; the app writes on them."""
    m, pg = Kit(), Kit(); W, H = 2.05, 2.5; LEAN = math.radians(24); MID = 2.35
    def on(x, up, out): # a point on the page plane: to the right, up the page, out of it
        return (x, out * math.cos(LEAN) - up * math.sin(LEAN), MID + up * math.cos(LEAN) + out * math.sin(LEAN))
    def slab(x0, x1, u0, u1, o0, o1, c, t=m):
        q = [on(x, u, o) for o in (o0, o1) for x, u in ((x0, u0), (x1, u0), (x1, u1), (x0, u1))]
        for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): t.face([q[i] for i in f], c)
    slab(-W - .12, W + .12, -H / 2 - .1, H / 2 + .1, -.34, -.27, '#7E2A33'); [slab(s * a if s > 0 else -b, s * b if s > 0 else -a, c, d, -.275, -.255, C['gold']) for s in (1, -1) for a, b in ((W - .12, W + .12),) for c, d in ((-H / 2 - .1, -H / 2 + .16), (H / 2 - .16, H / 2 + .1))]
    for s in (1, -1): # the paper: layers one sees at the edges, the top sheet swelling a little beside the spine
        for i in range(9): e = .012 * i; slab(min(0, s * (W - e)), max(0, s * (W - e)), -H / 2 + e * .5, H / 2 - e * .5, -.27 + i * .028, -.27 + i * .028 + .024, '#EFE6D0' if i % 2 else '#DDD1B5')
        cols = [(0, -.075), (.05, -.02), (.16, .016), (.4, .03), (.9, .022), (W - .1, .0), (W - .1, -.03)]; rows = [[V(*on(s * x, u, o)) for x, o in cols] for u in (-H / 2 + .05, 0, H / 2 - .05)]
        pg.grid(rows if s > 0 else [r[::-1] for r in rows], lambda r, i, p: '#FBF7EC' if abs(p.x) > .3 else '#E8DEC6', None, False)
    m.tube([on(.03, u, .05 - .0 * abs(u)) for u in (H / 2 - .02, 0, -H / 2 + .1, -H / 2 - .42)], .022, C['lali'], 5); slab(-.0, .12, -H / 2 - .62, -H / 2 - .36, .04, .055, C['lali'])
    # the lectern: a carved foot, a ledge, lamps
    for s in (1, -1): m.tube([on(s * .95, -.1, -.4), (s * .95, -.95, 1.0), (s * 1.1, -1.05, .1)], .11, C['wood'], 7); m.tube([on(s * .95, -H / 2 + .1, -.4), (s * .95, .15, .6), (s * 1.1, .75, .1)], .11, C['wood'], 7); m.box((s * 1.1 - .18, -1.2, 0), (s * 1.1 + .18, 1.0, .16), C['woodDk'], .05)
    m.rod((-.95, -.4, .62), (.95, -.4, .62), .08, C['wood'], 7); slab(-W + .1, W - .1, -H / 2 + .1, H / 2 - .3, -.46, -.36, C['wood']); slab(-W - .2, W + .2, -H / 2 - .26, -H / 2 - .12, -.46, .1, C['woodLt'])
    return {'book': m, 'pages': pg}

def counter():
    """The bus ticket counter: a brick booth with its window, the clerk's desk behind it, and a tiled waiting place at its side."""
    m, lit, gl = Kit(), Kit(), Kit(); FL = .3
    m.box((-3.4, -2.6, -.7), (6.6, 2.9, .1), C['stoneDk'], .05); m.box((-3.25, -2.45, .1), (6.45, 2.75, FL), C['stoneLt'], .04)
    X0, X1, F0, F1, T = -2.9, 2.1, -2.1, 1.3, 3.3; brick = C['brick']
    m.box((X0, F0, FL), (X1, F0 + .25, T), brick); m.box((X0, F0, FL), (X0 + .25, F1, T), brick); m.box((X1 - .25, F0, FL), (X1, F1, T), brick)
    A, B, LO, HI = -2.05, .95, 1.32, 2.72 # the opening of the window
    m.box((X0, F1 - .25, FL), (A, F1, T), brick); m.box((B, F1 - .25, FL), (X1, F1, T), brick); m.box((A, F1 - .25, FL), (B, F1, LO), brick); m.box((A, F1 - .25, HI), (B, F1, T), brick)
    m.box((X0 + .25, F0 + .25, FL), (X1 - .25, F1 - .25, FL + .02), '#B98A62'); m.face([(X0 + .25, F0 + .26, FL), (X1 - .25, F0 + .26, FL), (X1 - .25, F0 + .26, T), (X0 + .25, F0 + .26, T)], '#EBD9BC'); m.face([(X0, F1, T), (X1, F1, T), (X1, F0, T), (X0, F0, T)], C['woodLt'])
    for s, x in ((1, B), (-1, A)): m.box((x, F1 - .3, LO - .1), (x + s * .16, F1 + .12, HI + .12), C['woodDk'], .02); m.box((x + s * .18, F1, LO + .1), (x + s * .29, F1 + .08, HI - .1), C['wood'])
    m.box((A - .5, F1 - .3, HI), (B + .5, F1 + .18, HI + .16), C['wood'], .03); m.box((A - .4, F1 - .45, LO - .1), (B + .4, F1 + .5, LO), '#8A5A3A', .03) # the shelf one leans on
    for u in (A + .2, -.55, B - .2): m.tube([(u, F1, LO - .5), (u, F1 + .2, LO - .42), (u, F1 + .38, LO - .1)], .045, C['wood'], 5)
    for i in range(1, 4): u = A + (B - A) * i / 4; i != 2 and m.rod((u, F1 - .12, LO + .46), (u, F1 - .12, HI), .018, C['brass'], 5)
    m.rod((A, F1 - .12, LO + .46), (B, F1 - .12, LO + .46), .018, C['brass'], 5); gl.face([(A, F1 - .12, LO + .46), (B, F1 - .12, LO + .46), (B, F1 - .12, HI), (A, F1 - .12, HI)], '#DDEBFF') # glass above, open below for hands and tickets
    # behind it: a desk, ticket books, the little printer, a cash box, a rack of destinations, a calendar, a fan
    m.box((A - .1, .25, LO - .17), (B + .1, .95, LO - .1), '#9A6A45', .02)
    for i, c in enumerate(('#D32F37', '#3D4BA0', '#557F48')): [m.box((-1.85 + i * .27, .42, LO - .1 + j * .03), (-1.63 + i * .27, .78, LO - .075 + j * .03), c if j % 2 == 0 else '#F7EFDD') for j in range(3 + i)]
    m.box((.18, .36, LO - .1), (.66, .82, LO + .16), '#E8E4DC', .04); m.box((.25, .79, LO + .05), (.59, .84, LO + .08), C['iron']); m.box((.3, .8, LO + .06), (.54, .96, LO + .067), '#FBF7EC'); m.box((.24, .42, LO + .16), (.44, .6, LO + .175), C['night'])
    for i in range(4):
        for j in range(3): x = -2.35 + i * .62; z = 1.75 + j * .42; m.box((x, F0 + .25, z), (x + .54, F0 + .34, z + .34), C['woodDk']); m.box((x + .05, F0 + .33, z + .04), (x + .49, F0 + .36, z + .26), ['#FFDC96', '#8DB9F0', '#F5B69E', '#F1E8DA'][(i + j) % 4])
    m.box((.5, F0 + .25, 1.7), (1.3, F0 + .29, 2.75), '#FBF7EC'); m.box((.5, F0 + .28, 2.35), (1.3, F0 + .31, 2.75), C['lali']); [m.box((.58 + (i % 5) * .14, F0 + .285, 2.2 - (i // 5) * .13), (.66 + (i % 5) * .14, F0 + .295, 2.27 - (i // 5) * .13), C['dusk']) for i in range(15)]
    lit.box((-1.6, -.5, T - .1), (.5, -.38, T - .04), '#FFF1CF'); lamp(m, lit, -2.35, F1 + .45, 2.85, .4); lamp(m, lit, 1.3, F1 + .45, 2.85, .4)
    # the signboard over the window: the app letters it
    m.box((X0 + .1, F1 + .02, 3.02), (X1 - .1, F1 + .2, 3.82), C['wood'], .04)
    # waiting place: posts, benches, a timetable, a queue rail
    for x in (2.35, 6.1):
        for f in (-1.75, 2.1): m.lathe(x, f, FL, [(.2, 0), (.2, .26), (.11, .34), (.1, 1.5), (.16, 1.58), (.1, 1.68), (.09, 2.9), (.16, 3.05), (.16, 3.2)], C['wood'], 8)
    for f in (-1.75, 2.1): m.box((2.1, f - .11, 3.4), (6.4, f + .11, 3.66), C['wood'], .03)
    for x in (2.35, 6.1): m.box((x - .11, -2.0, 3.24), (x + .11, 2.4, 3.42), C['woodLt'], .03)
    m.box((2.2, -1.95, FL), (6.25, -1.72, 1.15), C['brick']); m.box((2.1, -2.0, 1.15), (6.35, -1.66, 1.27), C['stoneLt'], .02)
    bench(m, 4.3, -1.15, FL, 0, 2.4); bench(m, 5.45, .55, FL, 90, 1.9)
    m.box((3.0, -1.7, 1.75), (5.4, -1.62, 2.95), C['woodDk'], .02); m.box((3.08, -1.63, 1.83), (5.32, -1.59, 2.87), '#F7EFDD')
    for i in range(6): z = 2.74 - i * .155; [m.box((3.18, -1.6, z - .05), (3.34, -1.575, z + .05), [C['lali'], C['dusk'], C['glow'], C['leafDk'], C['sky'], C['peach']][i])]; m.box((3.45, -1.6, z - .018), (4.35 + (i % 3) * .1, -1.58, z + .018), C['night']); m.box((4.75, -1.6, z - .018), (5.15, -1.58, z + .018), C['lali'])
    for x in (-2.5, 1.55): m.lathe(x, 2.45, FL, [(.13, 0), (.13, .03), (.025, .06), (.025, .92), (.05, .95), (.02, 1.0)], C['brass'], 9)
    m.tube([(-2.5 + 4.05 * i / 8, 2.45, FL + .9 - .22 * math.sin(math.pi * i / 8)) for i in range(9)], .03, C['lali'], 6)
    pot(m, -3.0, 2.35, FL, 1.4); pot(m, 6.1, 2.55, FL, 1.4, '#D32F37'); pot(m, 2.45, 2.62, FL, 1.1, '#FFB534')
    m.at(1.6, .15, 0, 0, lambda: (roof(m, 11, 6.6, 3.9, 1.8, flare=.3), [gajur(m, x, 0, 5.78, .8 if x == 0 else .6) for x in (-2.2, 0, 2.2)]))
    m.box((X0, F0, T), (X1, F1, 4.0), C['brick'])
    for s in (-1, 1): garland(m, (-2.9 if s < 0 else -.4, F1 + .24, 3.0), (-.4 if s < 0 else 2.1, F1 + .24, 3.0), .22, 15, .055)
    return {'counter': m, 'counter_lit': lit, 'counter_glass': gl}

def pipal():
    """The great pipal on the meadow. Its highest leaf is at exactly TOP, for the sum the slide asks."""
    wood, lv = Kit(), Kit(); rnd = random.Random(21); ends = []
    def limb(p, d, r, n, seg):
        pts = [p]; rs = [r]
        for i in range(seg): d = (d + Vector((rnd.uniform(-.28, .28), rnd.uniform(-.28, .28), rnd.uniform(-.02, .24)))).normalized(); p = p + d * (r * 4.4 + .24); r *= .8; pts.append(p.copy()); rs.append(r)
        wood.loft([(q, a, a) for q, a in zip(pts, rs)], lambda k, i, q: '#8B7566' if (i + k) % 3 else '#7A6557', None, 9 if n < 2 else 6); ends.append((pts[-1], r))
        if n < 3:
            for k in range(3 if n else 5): a = 6.283 * k / (3 if n else 5) + rnd.random(); j = len(pts) - 1 - (k % 2); limb(pts[j], (Vector((math.cos(a), math.sin(a), .55 + rnd.random() * .5)) + d * .35).normalized(), rs[j] * .7, n + 1, 3)
    rows = [] # a fluted foot, grown together out of many stems
    for h, r in ((-.3, 1.35), (.1, 1.0), (.5, .78), (1.1, .64), (1.9, .58), (2.6, .6)): rows.append([Vector((math.cos(a) * r * (1 + .2 * math.sin(a * 6 + h) * max(.25, 1 - h / 3)) , math.sin(a) * r * (1 + .2 * math.sin(a * 6 + h) * max(.25, 1 - h / 3)), h)) for a in (6.28319 * i / 24 for i in range(24))])
    wood.grid(rows, lambda k, i, p: '#8B7566' if i % 4 < 2 else '#75604F', None, True, (False, True))
    for k in range(5): a = 6.283 * k / 5; limb(Vector((math.cos(a) * .2, math.sin(a) * .2, 2.3)), Vector((math.cos(a) * .85, math.sin(a) * .85, .95)).normalized(), .36, 1, 3)
    limb(Vector((0, 0, 2.4)), Vector((.05, 0, 1)), .42, 1, 4)
    tips = [p for p, r in ends]; hi = max(p.z for p in tips); mid = Vector((0, 0, 6.6)); crowns = []
    for p in tips: crowns.append((p + (p - mid) * .1, 1.05 + rnd.random() * .5))
    for i in range(16): a = 2.39996 * i; q = math.sqrt(i / 16) * 3.3; crowns.append((Vector((math.cos(a) * q, math.sin(a) * q, 9.3 - q * .55 + rnd.random() * .5)), 1.25 + rnd.random() * .35))
    crowns = [c for i, c in enumerate(crowns) if all((c[0] - d[0]).length > .95 for d in crowns[:i])]
    ico = bpy.data.meshes.new('i'); import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=1); b.to_mesh(ico); b.free()
    greens = ['#7FAE62', '#6FA05A', '#5F9150', '#557F48', '#8CBA6C']
    for c, r in crowns:
        n = len(lv.v); seed = rnd.random() * 9; tone = rnd.randrange(3)
        for v in ico.vertices: k = 1 + .17 * math.sin(v.co.x * 5 + seed) * math.cos(v.co.y * 5 - seed) + .1 * math.sin(v.co.z * 7 + seed); q = c + Vector((v.co.x * r * k, v.co.y * r * k, v.co.z * r * k * .78)); lv.v.append(q); lv.c.append(lin(greens[min(4, tone + (1 if v.co.z < -.2 else 0))] if v.co.z < .55 else greens[4 if tone else 0])); lv.w.append(None)
        for p in ico.polygons: lv.f.append(tuple(n + i for i in p.vertices))
        for i in range(64): # heart-shaped leaves at its edge, each with its long tip
            a, h = rnd.random() * 6.283, rnd.uniform(-.75, .95); d = Vector((math.cos(a) * math.sqrt(1 - h * h), math.sin(a) * math.sqrt(1 - h * h), h)); p = c + Vector((d.x * r, d.y * r, d.z * r * .78)) * 1.03; t = d.cross(Vector((0, 0, 1))).normalized(); w = (d * .55 + Vector((0, 0, -.8))).normalized(); s = .2 + rnd.random() * .13; n = len(lv.v); g = rnd.choice(greens)
            for u, e in ((0, 0), (.6, .35), (.34, .95), (0, 1.75), (-.34, .95), (-.6, .35)): lv.v.append(p + t * u * s + w * e * s); lv.c.append(lin(g)); lv.w.append(None)
            lv.f.append((n, n + 1, n + 2, n + 3, n + 4, n + 5))
    top = max(v.z for v in lv.v); k = TOP / top
    for kit in (wood, lv): kit.v = [Vector((v.x * k, v.y * k, v.z * k)) for v in kit.v]
    st = Kit() # the stone seat round it, as under every village pipal
    for i in range(14): a = 360 * i / 14; st.at(0, 0, 0, a, lambda: (st.box((-.46, 1.62, -.25), (.46, 2.15, .42), C['stoneLt'] if i % 2 else C['stone'], .05), st.box((-.5, 1.55, .42), (.5, 2.28, .54), C['stoneLt'], .03)))
    return {'pipal': wood, 'pipal_leaves': lv, 'pipal_seat': st}

def sheet(w, h, bow, n=8):
    m = Kit()
    for s in (1, -1): rows = [[Vector((-w / 2 + w * i / n, -s * .0006 - bow * math.sin(math.pi * i / n) * (1 - .5 * j / 4), -h / 2 + h * j / 4)) for i in range(n + 1)] for j in range(5)]; m.grid(rows if s > 0 else [r[::-1] for r in rows], '#FFFFFF' if s > 0 else '#EFE7D6', None, False)
    return m

def street():
    m, lit = Kit(), Kit(); m.lathe(0, 0, -.3, [(.24, 0), (.24, .55), (.15, .68), (.1, .8), (.075, 2.2), (.12, 2.28), (.06, 2.4), (.05, 3.4)], C['night'], 9); m.tube([(0, 0, 3.0), (.3, 0, 3.35), (.62, 0, 3.3), (.7, 0, 3.08)], .035, C['night'], 6)
    m.lathe(.7, 0, 2.94, [(.24, 0), (.2, .1), (.05, .22)], C['brass'], 9); lit.lathe(.7, 0, 2.72, [(.08, 0), (.16, .08), (.17, .22)], C['lit'], 9); m.lathe(0, 0, 3.1, [(.05, 0), (.09, .07), (.01, .2)], C['gold'], 8)
    p = Kit(); p.lathe(0, 0, -.5, [(.17, 0), (.15, 3), (.11, 8)], '#8E8A90', 8) # an electricity pole as they stand along every road
    for z, w in ((6.9, 1.0), (6.3, .8)): p.box((-w, -.06, z), (w, .06, z + .12), '#6B6770'); [p.lathe(s * w * k, 0, z + .12, [(.05, 0), (.07, .05), (.05, .09), (.07, .13), (.02, .18)], '#F1E8DA', 7) for s in (1, -1) for k in (.9, .45)]
    p.lathe(.34, 0, 4.6, [(.24, 0), (.26, .05), (.26, .75), (.1, .85)], '#77808C', 10); p.box((-.2, .14, 1.6), (.2, .3, 2.2), '#6D7690', .02); p.tube([(0, .17, 2.2), (.02, .17, 3.4), (.2, .1, 4.6)], .02, C['iron'], 4)
    return {'lamp': m, 'lamp_lit': lit, 'pole': p, 'seat': (lambda b: (bench(b, 0, 0, 0, 0, 2.0), b)[1])(Kit())}

def house(w, d, floors, seed):
    """A town house. Its wall is brick and its door blue; the app paints other walls and doors over them."""
    m, lit = Kit(), Kit(); rnd = random.Random(seed); H = 2.7; base = .35; m.box((-w / 2 - .4, -d / 2 - .4, -.6), (w / 2 + .4, d / 2 + .4, base - .1), C['stoneDk'], .04); m.box((-w / 2 - .15, -d / 2 - .15, base - .1), (w / 2 + .15, d / 2 + .15, base + .02), C['stoneLt'], .03)
    n = max(2, round(w / 2)); xs = [-w / 2 + 1.05 + (w - 2.1) * i / (n - 1) for i in range(n)]; way = (n - 1) // 2; top = base + floors * H
    m.box((-w / 2, -d / 2, base), (w / 2, d / 2, top), C['brick'])
    for f in range(floors):
        y = base + f * H
        if f: m.at(0, 0, 0, 0, lambda: joists(m, w, d, y - .14))
        great = f == floors - 1 and w < 7
        for t, span, at in ((0, w, d / 2), (180, w, d / 2), (90, d, w / 2), (-90, d, w / 2)):
            def side():
                if t == 0:
                    if great: bay(m, lit, 0, at, y + .72, min(2.5, w * .48), 1.28); [window(m, lit, s * (w / 2 - .62), at, y + .95, .4, .7, rnd.random() < .4, 2) for s in (1, -1) if w > 4.5]
                    else:
                        for i, x in enumerate(xs):
                            if f == 0 and i == way: door(m, x, at, y, 1.1, 1.85)
                            elif f == 0 and n > 2: window(m, lit, x, at, y + .75, .62, .95, rnd.random() < .5)
                            else: window(m, lit, x, at, y + .7, .72, 1.1, rnd.random() < .5)
                elif t != 180 or f: [window(m, lit, x, at, y + .8, .55, .9, rnd.random() < .35, 2) for x in ((-span * .24, span * .24) if span < 7 else [v for v in xs])]
            m.at(0, 0, 0, t, side, lit)
    struts(m, w, d, top - 1.0, .85, .95); r = roof(m, w + 2.2, d + 2.2, top - .05, 1.95, flare=.26); gajur(m, 0, 0, r + .1, .5)
    if floors > 2: m.box((w * .18, d * .12, top + .9), (w * .18 + .5, d * .12 + .5, top + 2.1), C['brickDk']); m.box((w * .18 - .06, d * .12 - .06, top + 2.1), (w * .18 + .56, d * .12 + .56, top + 2.22), C['stoneLt'])
    return m, lit
HOMES = [(5, 4.6, 3), (5, 4.6, 2), (4.6, 4.6, 2), (6, 4.6, 3), (4.4, 4, 3), (5.6, 4.6, 3), (6.4, 4.6, 3), (5.4, 4.6, 2), (5.2, 4.6, 2), (5.2, 4.4, 3), (12, 4.6, 3), (8.4, 5.2, 2)]

if __name__ == '__main__':
    common.fresh(); font = bpy.data.fonts.load(os.path.normpath(os.path.join(APP, 'node_modules', '@fontsource-variable', 'space-grotesk', 'files', 'space-grotesk-latin-wght-normal.woff2')))
    paint, shine, pane = common.material('MAT_Place'), common.material('MAT_Lit'), common.material('MAT_Glass', rough=.1); parts = {}
    for made in (gate(font), library(), book(), counter(), pipal(), street()): parts.update(made)
    parts['paper'] = sheet(.21, .297, .012); parts['ticket'] = sheet(.44, .2, .008)
    sets = [parts, {}]
    for i, (w, d, f) in enumerate(HOMES): a, b = house(w, d, f, 40 + i); sets[1][f'house_{w}_{d}_{f}'] = a; sets[1][f'house_{w}_{d}_{f}_lit'] = b
    tris = {}
    for file, group in zip(('places', 'houses'), sets):
        obs = []
        for name, k in group.items(): o = k.done(name, 40 if 'leaves' not in name else 75); o.data.materials.append(shine if name.endswith('_lit') else pane if name.endswith('_glass') else paint); obs.append(o); o.data.calc_loop_triangles(); tris[name] = len(o.data.loop_triangles)
        common.export(os.path.join(APP, 'public', 'models', file + '.glb'), obs)
    print('TRIS', tris, 'SUM', sum(tris.values())); print('TREE', max((bpy.data.objects['pipal_leaves'].matrix_world @ v.co).z for v in bpy.data.objects['pipal_leaves'].data.vertices), TOP)
    # laid out side by side for looking at in Blender
    where = {'gate': (0, 0), 'library': (26, 8), 'book': (44, 0), 'pages': (44, 0), 'counter': (-16, 0), 'pipal': (-30, 4), 'paper': (47, -4), 'ticket': (48, -4), 'lamp': (9, -6), 'pole': (11, -6), 'seat': (7, -8)}
    for o in list(bpy.context.scene.objects):
        k = o.name.split('_')[0]
        if k == 'house': i = [f'house_{w}_{d}_{f}' for w, d, f in HOMES].index(o.name.replace('_lit', '')); o.location = (-50 + i * 11, 40, 0)
        elif k in where: o.location = (*where[k], 0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'places.blend'))
