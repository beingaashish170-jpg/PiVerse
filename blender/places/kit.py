"""The pieces every Newari building here is put together from. Left (x), forward (f, toward whoever looks at the front), up (z); standing on z = 0.
Studied from Bhaktapur, Patan and Kathmandu: fair-faced red brick, a timber band with joist ends at each floor, windows whose sill and lintel run far past
the opening, a lattice (tikijhya) in each, a bay that leans out of the top floor (sanjhya), struts (tundal) under deep eaves, small clay tiles (jhingati)."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'vehicles')]
from mathutils import Matrix, Vector
from common import C, V, lin
from bus import Part

C = {**C, 'brick': '#CC6F50', 'brickDk': '#AE563F', 'brickLt': '#DC8765', 'tile': '#B4614A', 'tileDk': '#94493A', 'lime': '#F1E8DA', 'soil': '#B08B62', 'lit': '#FFDC96', 'glass': '#33406F', 'brass': '#C98F2E', 'iron': '#3A3A48'}
# what a surface is made of, told to the app's shader by the colour's alpha: the same numbers as MADE in client/src/world/kit.ts
MADE = {c: k for k, l in ((.9, ('brick', 'brickDk', 'brickLt')), (.8, ('tile', 'tileDk')), (.7, ('wood', 'woodDk', 'woodLt')), (.6, ('stone', 'stoneDk', 'stoneLt'))) for c in (tuple(round(v, 4) for v in lin(C[n])) for n in l)}

class Kit(Part):
    """One mesh of many coloured parts, put down in a frame that can be moved and turned."""
    def __init__(s): super().__init__(); s.stack = []
    def at(s, x, f, z, turn, draw, *also):
        """What `draw` adds, to this kit and to the others named, stands here, turned by `turn` degrees (to the left, seen from above)."""
        kits = (s, *also); n = [len(k.v) for k in kits]; draw(); m = Matrix.Translation(V(x, f, z)) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
        for k, a in zip(kits, n):
            for i in range(a, len(k.v)): k.v[i] = m @ k.v[i]
    def face(s, pts, colour):
        n = len(s.v)
        for p in pts: s.v.append(V(*p)); s.c.append(lin(colour)); s.w.append(None)
        s.f.append(tuple(range(n, n + len(pts))))
    def solid(s, rows, colour):
        """A closed body through rows of points, whichever way round they were written."""
        n = len(s.f); s.grid(rows, colour, None); vol = 0
        for f in s.f[n:]:
            for i in range(1, len(f) - 1): vol += s.v[f[0]].dot(s.v[f[i]].cross(s.v[f[i + 1]]))
        if vol < 0: s.f[n:] = [tuple(reversed(f)) for f in s.f[n:]]
    def prism(s, line, f0, f1, colour, side=None):
        """A flat outline (x, z), counter-clockwise from the front, made solid from f0 (back) to f1 (front)."""
        k = len(line); s.face([(x, f1, z) for x, z in line], colour); s.face([(x, f0, z) for x, z in reversed(line)], colour)
        for i in range(k): (x0, z0), (x1, z1) = line[i], line[(i + 1) % k]; s.face([(x0, f1, z0), (x0, f0, z0), (x1, f0, z1), (x1, f1, z1)], side or colour)
    def lathe(s, x, f, z, prof, colour, n=10):
        """A turned thing: posts, finials, pots. prof: (radius, height)."""
        s.grid([[V(x + math.cos(t) * r, f - math.sin(t) * r, z + h) for t in (2 * math.pi * i / n for i in range(n))] for r, h in prof], colour, None)
    def done(s, name, smooth=32):
        for i in range(len(s.w)): s.w[i] = None
        o = s.mesh(name, smooth); col = o.data.color_attributes['Color']
        for d in col.data: d.color = (*d.color[:3], MADE.get(tuple(round(v, 4) for v in d.color[:3]), 1))
        return o

def joists(m, w, d, z, out=.16, step=.42, colour=C['woodLt']):
    """The ends of the floor beams, showing in a row along the front and back, and a board over them."""
    for s in (1, -1):
        n = max(2, round(w / step))
        for i in range(n): x = -w / 2 + .12 + (w - .24) * i / (n - 1); m.box((x - .055, s * d / 2, z), (x + .055, s * (d / 2 + out), z + .12), colour)
    e = out * .55; m.box((-w / 2 - e, -d / 2 - e, z + .12), (w / 2 + e, d / 2 + e, z + .24), C['woodDk'])

def window(m, lit, x, f, z, w=.85, h=1.1, on=False, lattice=3):
    """A carved window, its lattice in front of the pane; sill and lintel run out past it like arms."""
    t = .1
    (lit if on else m).face([(x - w / 2, f + .01, z), (x + w / 2, f + .01, z), (x + w / 2, f + .01, z + h), (x - w / 2, f + .01, z + h)], C['lit'] if on else C['glass'])
    for s in (1, -1): m.box((x + s * w / 2, f - .02, z - .02), (x + s * (w / 2 + .13), f + .13, z + h + .02), C['woodDk']); m.box((x + s * (w / 2 + .15), f, z + .1), (x + s * (w / 2 + .24), f + .07, z + h - .08), C['wood'])
    m.box((x - w / 2 - .42, f - .02, z - .15), (x + w / 2 + .42, f + .2, z - .02), C['wood'], .03); m.box((x - w / 2 - .5, f - .02, z + h), (x + w / 2 + .5, f + .17, z + h + .14), C['wood'], .03)
    m.box((x - w / 2 - .22, f - .02, z + h + .14), (x + w / 2 + .22, f + .1, z + h + .22), C['woodDk'])
    for i in range(lattice): a = x - w / 2 + w * (i + 1) / (lattice + 1); m.box((a - .025, f + .02, z), (a + .025, f + .07, z + h), C['wood'])
    n = max(2, round(h / .3))
    for i in range(1, n): b = z + h * i / n; m.box((x - w / 2, f + .03, b - .02), (x + w / 2, f + .06, b + .02), C['woodLt'])

def bay(m, lit, x, f, z, w=2.3, h=1.35):
    """A sanjhya: the great window of the top floor, three lights wide, leaning out over the street."""
    lean = .42; a, b = f + .12, f + lean
    m.face([(x - w / 2, a, z), (x + w / 2, a, z), (x + w / 2, b, z + h), (x - w / 2, b, z + h)], C['woodDk'])
    for s in (1, -1): q = [(x + s * w / 2, f, z), (x + s * w / 2, a, z), (x + s * w / 2, b, z + h), (x + s * w / 2, f, z + h)]; m.face(q if s > 0 else q[::-1], C['wood'])
    m.box((x - w / 2 - .25, f - .02, z - .2), (x + w / 2 + .25, a + .1, z), C['wood'], .03); m.box((x - w / 2 - .25, f - .02, z + h), (x + w / 2 + .25, b + .12, z + h + .16), C['wood'], .03)
    for i in range(5): u = x - w / 2 + .2 + (w - .4) * i / 4; m.box((u - .06, f, z - .42), (u + .06, a + .02, z - .2), C['woodLt'])
    for i in range(3):
        u = x + (i - 1) * w / 3.05; p = .36; t = lambda k: a + (b - a) * k
        lit.face([(u - p * .72, t(.2) + .02, z + h * .2), (u + p * .72, t(.2) + .02, z + h * .2), (u + p * .72, t(.86) + .02, z + h * .86), (u - p * .72, t(.86) + .02, z + h * .86)], C['lit'])
        for j in range(4): g = u - p * .72 + p * 1.44 * j / 3; m.rod((g, t(.16) + .04, z + h * .16), (g, t(.9) + .04, z + h * .9), .03, C['woodLt'], 4)
        for k in (.38, .56, .73): m.rod((u - p * .8, t(k) + .05, z + h * k), (u + p * .8, t(k) + .05, z + h * k), .022, C['woodLt'], 4)
    for i in range(4): u = x - w / 2 + .05 + (w - .1) * i / 3; m.rod((u, a + .03, z), (u, b + .03, z + h), .055, C['wood'], 6)

def door(m, x, f, z, w=1.15, h=1.95, colour=C['dusk'], arch=True):
    """Two carved leaves between turned posts; over them the half-round torana."""
    for s in (1, -1):
        m.box((x + s * w / 2, f - .02, z), (x + s * (w / 2 + .16), f + .16, z + h + .1), C['woodDk']); m.lathe(x + s * (w / 2 + .24), f + .13, z, [(.1, 0), (.1, .12), (.065, .2), (.065, h * .55), (.095, h * .6), (.06, h * .66), (.07, h)], C['wood'], 7)
        c = x + s * w / 4; m.box((c - w / 4 + .015, f + .02, z), (c + w / 4 - .015, f + .07, z + h), colour)
        for a, b in ((.08, .44), (.52, .92)): m.box((c - w / 4 + .1, f + .07, z + h * a), (c + w / 4 - .1, f + .1, z + h * b), C['woodLt'])
        m.ball(V(x + s * .07, f + .13, z + h * .48), (.03, .03, .03), C['gold'], None, 6, 4)
    m.box((x - w / 2 - .5, f - .02, z + h + .08), (x + w / 2 + .5, f + .24, z + h + .24), C['wood'], .03); m.box((x - w / 2 - .35, f, z - .18), (x + w / 2 + .35, f + .6, z), C['stoneLt'], .03)
    if arch:
        n = 9; r = w * .62; top = z + h + .24
        m.prism([(x + math.cos(math.pi * i / n) * r, top + math.sin(math.pi * i / n) * r * .72) for i in range(n + 1)], f, f + .12, C['wood'])
        m.prism([(x + math.cos(math.pi * i / n) * r * .74, top + .02 + math.sin(math.pi * i / n) * r * .5) for i in range(n + 1)], f + .12, f + .15, C['gold'])

def struts(m, w, d, z, out, up, step=1.55, clear=0):
    """Tundal: carved struts leaning from the wall to the eaves. clear: none within this far of the middle of the front, where a sign hangs."""
    for s in (1, -1):
        for along, half, n in (('x', d / 2, max(2, round(w / step))), ('f', w / 2, max(2, round(d / step)))):
            L = w if along == 'x' else d
            for i in range(n + 1):
                u = -L / 2 + .18 + (L - .36) * i / n; rows = []
                if along == 'x' and abs(u) < clear: continue
                for k, wide in ((0, .07), (.25, .1), (.55, .085), (.8, .11), (1, .07)): rows.append((half + .03 + out * k ** 1.15, z + up * k, wide))
                pts = [[((u + a * b), s * o, h) if along == 'x' else (s * o, (u + a * b), h) for a, o2 in ((-1, 0), (1, 0), (1, .09), (-1, .09)) for o in (o0 + o2,)] for o0, h, b in rows]
                m.solid([[V(*p) for p in row] for row in pts], C['woodLt'] if i % 2 else C['wood'])

def roof(m, w, d, z, h, c0=.12, flare=.22, colour=C['tile'], ridge=True, hole=0.0):
    """A hipped roof whose slopes sink a little and whose corners lift, as tiled roofs in the valley do. w and d at the eaves. hole: how much of it an upper storey stands in."""
    levels = 6; top = max(hole, .1); rows = []; short = min(w, d)
    for j in range(levels + 1):
        k = j / levels; a = 1 - (1 - top) * k; hw = w / 2 - (short / 2) * (1 - a); hd = d / 2 - (short / 2) * (1 - a); y = z + h * (k ** 1.14); row = []
        for (x0, f0), (x1, f1) in (((hw, -hd), (hw, hd)), ((hw, hd), (-hw, hd)), ((-hw, hd), (-hw, -hd)), ((-hw, -hd), (hw, -hd))):
            for i in range(4): t = i / 4; lift = flare * (abs(2 * t - 1) ** 3) * (1 - k) ** 2; row.append(Vector((x0 + (x1 - x0) * t, f0 + (f1 - f0) * t, y + lift)))
        rows.append(row)
    under = [Vector((p.x * .985, p.y * .985, p.z - c0)) for p in rows[0]]; m.grid([under, rows[0]], C['woodDk'], None, True, (False, False)); m.grid(rows, colour, None, True, (False, False)) # eaves board, then the slopes
    inner = [Vector((p.x * .55, p.y * .55, z + h * .22)) for p in rows[0]]; m.grid([inner, under], C['woodDk'], None, True, (False, False)) # the boards one sees from below
    for q in range(4): m.tube([tuple((r[q * 4].x, -r[q * 4].y, r[q * 4].z + .05)) for r in rows], .09, C['tileDk'], 6)
    if ridge:
        hw, hd = w / 2 - (short / 2) * (1 - top), d / 2 - (short / 2) * (1 - top); m.box((-hw - .1, -hd - .1, z + h - .06), (hw + .1, hd + .1, z + h + .14), C['tileDk'], .05)
    return z + h

def gajur(m, x, f, z, s=1.0): # the gilt finial
    m.lathe(x, f, z, [(r * s, h * s) for r, h in ((.3, 0), (.34, .1), (.2, .18), (.3, .34), (.3, .48), (.14, .62), (.19, .72), (.08, .86), (.05, 1.15), (.005, 1.4))], C['gold'], 10)

def lion(m, x, f, z, s=1.0, turn=0):
    """One of the stone lions that sit in pairs at a door."""
    def draw():
        c, k = C['stoneLt'], C['stone']; b = lambda p, r, col=c: m.ball(V(*(v * s for v in p)), tuple(v * s for v in r), col, None, 9, 6)
        m.box((-.38 * s, -.5 * s, 0), (.38 * s, .5 * s, .34 * s), C['stoneDk'], .04 * s); b((0, -.18, .62), (.27, .34, .3)); b((0, .05, .86), (.24, .24, .34)); b((0, .17, 1.24), (.25, .24, .25)); b((0, .1, 1.24), (.33, .2, .33), k); b((0, .37, 1.17), (.14, .12, .1))
        for a in (1, -1): m.rod((a * .15 * s, .24 * s, .34 * s), (a * .15 * s, .18 * s, .9 * s), .075 * s, c, 7); b((a * .15, .3, .38), (.09, .13, .06)); b((a * .11, .36, 1.3), (.035, .03, .04), C['iron']); b((a * .2, .08, 1.48), (.07, .05, .09)); b((a * .24, -.1, .46), (.12, .24, .14))
        m.tube([(0, -.46 * s, .5 * s), (0, -.62 * s, .8 * s), (0, -.5 * s, 1.1 * s)], .05 * s, k, 6)
    m.at(x, f, z, turn, draw)

def garland(m, a, b, sag, n=16, r=.07):
    """Marigolds on a string."""
    for i in range(n + 1): t = i / n; p = [a[k] + (b[k] - a[k]) * t for k in range(3)]; p[2] -= sag * 4 * t * (1 - t); m.ball(V(*p), (r, r, r * .85), C['glow'] if i % 3 else '#F07B2E', None, 6, 4)

def pot(m, x, f, z, s=1.0, flower='#F07B2E'):
    m.lathe(x, f, z, [(r * s, h * s) for r, h in ((.14, 0), (.21, .18), (.22, .3), (.25, .32), (.25, .37), (.2, .37))], C['brickDk'], 9)
    rnd = random.Random(round(x * 31 + f * 17))
    for i in range(9): a = rnd.random() * 6.28; q = rnd.random() * .17 * s; m.ball(V(x + math.cos(a) * q, f + math.sin(a) * q, z + (.46 + rnd.random() * .16) * s), (.1 * s, .1 * s, .08 * s), C['leafDk'] if i % 2 else flower, None, 6, 4)

def lamp(m, lit, x, f, z, drop=.5): # a brass lamp on a chain
    m.rod((x, f, z), (x, f, z + drop), .012, C['iron'], 4); m.lathe(x, f, z - .34, [(.04, 0), (.15, .05), (.17, .1)], C['brass'], 9); lit.lathe(x, f, z - .24, [(.13, 0), (.14, .1), (.1, .2)], C['lit'], 9); m.lathe(x, f, z - .06, [(.2, 0), (.1, .1), (.02, .14)], C['brass'], 9)

def shelf(m, x, f, z, w, h, turn, seed, rows=6):
    """A case of books. No two shelves are alike."""
    rnd = random.Random(seed); cloth = ['#B4373C', '#3D4BA0', '#17205A', '#557F48', '#D9A05B', '#8A4B32', '#E9B23C', '#F1E8DA', '#6D7690', '#9C5A86', '#2E7F86']
    def draw():
        D = .36
        for s in (1, -1): m.box((s * w / 2, 0, 0), (s * (w / 2 - .06), D, h), C['woodDk'])
        m.box((-w / 2, 0, 0), (w / 2, .04, h), C['woodDk']); m.box((-w / 2 - .07, -.02, h), (w / 2 + .07, D + .07, h + .12), C['wood'], .02); m.box((-w / 2, 0, 0), (w / 2, D + .02, .12), C['wood'])
        step = (h - .14) / rows
        for r in range(rows):
            y = .12 + r * step; m.box((-w / 2 + .06, .04, y), (w / 2 - .06, D - .01, y + .035), C['woodLt']); y += .035; u = -w / 2 + .09
            while u < w / 2 - .16:
                if rnd.random() < .1: u += .1 + rnd.random() * .2; continue
                t = .045 + rnd.random() * .05; k = step * (.58 + rnd.random() * .28); deep = D - .05 - rnd.random() * .06; c = rnd.choice(cloth)
                for q in ([(u, deep, y), (u + t, deep, y), (u + t, deep, y + k), (u, deep, y + k)], [(u, deep, y + k), (u + t, deep, y + k), (u + t, .08, y + k), (u, .08, y + k)], [(u + t, deep, y), (u + t, .08, y), (u + t, .08, y + k), (u + t, deep, y + k)], [(u, .08, y), (u, deep, y), (u, deep, y + k), (u, .08, y + k)]): m.face(q, c)
                u += t + .006
    m.at(x, f, z, turn, draw)

def chair(m, x, f, z, turn):
    def draw():
        for a in (1, -1): m.box((a * .2, .2, 0), (a * .155, .155, .45), C['wood']); m.box((a * .2, -.2, 0), (a * .155, -.155, .95), C['wood'])
        m.box((-.23, -.22, .43), (.23, .24, .48), C['woodLt'], .015)
        for h in (.62, .76, .9): m.box((-.18, -.2, h - .03), (.18, -.165, h + .035), C['woodLt'])
    m.at(x, f, z, turn, draw)

def bench(m, x, f, z, turn, w=1.9):
    def draw():
        for a in (1, -1): m.box((a * (w / 2 - .2), -.2, 0), (a * (w / 2 - .32), .22, .42), C['stone'], .02); m.rod((a * (w / 2 - .26), -.19, .42), (a * (w / 2 - .26), -.3, .9), .03, C['iron'], 5)
        for i in range(3): m.box((-w / 2, -.2 + i * .15, .42), (w / 2, -.07 + i * .15, .47), C['woodLt'], .012)
        for i in range(2): m.box((-w / 2, -.27 - i * .03, .6 + i * .17), (w / 2, -.235 - i * .03, .73 + i * .17), C['woodLt'], .012)
    m.at(x, f, z, turn, draw)

# the PiVerse emblem, its outline taken from public/images/PiVerseLogo.png (374 x 427 px), so its proportions are the brand's own
def _round(line, r, n=4):
    out = []; k = len(line)
    for i in range(k):
        p = Vector(line[i]); a, b = Vector(line[i - 1]) - p, Vector(line[(i + 1) % k]) - p; rr = min(r, a.length * .45, b.length * .45); p0, p1 = p + a.normalized() * rr, p + b.normalized() * rr
        for j in range(n + 1): t = j / n; out.append(tuple(p0 * (1 - t) ** 2 + p * 2 * t * (1 - t) + p1 * t * t))
    return out
def emblem(m, x, f, z, high, deep=.1):
    """Standing on z, in the middle of x, its back against f."""
    k = high / 410; to = lambda l: [(x + (px - 187.5) * k, z + (418 - py) * k) for px, py in l]
    peak = _round([(14, 173), (115, 52), (152, 92), (204, 2), (363, 173)], 13)
    arc = [(187.5 + 178 * math.cos(a), 240 + 178 * math.sin(a)) for a in (math.radians(192 - 204 * i / 30) for i in range(31))] # round underneath, from the left rim to the right
    foot = [(215 + 40 - 40 * math.cos(a), 296 + 43 * math.sin(a)) for a in (math.radians(8 * i) for i in range(1, 12))]; ball = [(259 + 19 * math.cos(a), 320 + 19 * math.sin(a)) for a in (math.radians(85 - 17 * i) for i in range(11))]
    bowl = arc + [(364, 204), (254, 204), (254, 296)] + ball[::-1] + foot[::-1] + [(215, 296), (215, 204), (161, 204), (161, 320)] + [(141.5 + 19.5 * math.cos(a), 320 + 19.5 * math.sin(a)) for a in (math.radians(20 * i) for i in range(1, 9))] + [(122, 320), (122, 204), (11, 204)]
    for l, c in ((peak, '#FFB534'), (bowl, '#17205A')):
        pts = to(l); area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])); m.prism(pts if area > 0 else pts[::-1], f, f + deep, c)

def words(m, text, x, f, z, size, deep, colour, font):
    """Raised letters in the app's own display face."""
    import bpy
    c = bpy.data.curves.new('words', 'FONT'); c.font = font; c.body = text; c.size = size; c.align_x = 'CENTER'; c.extrude = deep / 2; c.offset = size * .012; c.resolution_u = 3
    o = bpy.data.objects.new('words', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = o.to_mesh(); n = len(m.v)
    for v in me.vertices: m.v.append(V(x + v.co.x, f + deep / 2 + v.co.z, z + v.co.y)); m.c.append(lin(colour)); m.w.append(None)
    for p in me.polygons: m.f.append(tuple(n + i for i in p.vertices))
    o.to_mesh_clear(); bpy.data.objects.remove(o)
