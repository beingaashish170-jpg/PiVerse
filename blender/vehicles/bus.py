"""The village bus: blender -b -P bus.py  ->  bus.blend and client/public/models/bus.glb
8.2 m long, 2.5 m wide, its door on the left behind the front wheel arch, standing on z = 0 with its middle at the origin: the sizes the app's roads, stops and films are made for.
Parts that move are objects of their own: wheel (one, drawn four times), doorF and doorB (hinged at their outer edge), steering (turns about its own y). lamps holds every lamp, each lamp's points marked by colour alpha."""
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from mathutils import Matrix, Vector
import common
from common import C, Shape, V, lin

L, W = 8.2, 2.5; H = L / 2; X = W / 2
SKY, LALI, GLOW, SNOW, NIGHT, CHROME = C['sky'], C['lali'], C['glow'], C['snow'], C['night'], C['stoneLt']
DOOR = (2.42, 3.48); WHEELS = (2.0, -2.55); FLOOR = .84

def section(z_list):
    return z_list
class Part(Shape):
    def box(s, a, b, colour, r=0.0, turn=None, at=None):
        """From corner a to corner b (left, forward, up), its edges rounded by r."""
        lo = Vector([min(p, q) for p, q in zip(a, b)]); hi = Vector([max(p, q) for p, q in zip(a, b)])
        if r <= 0:
            pts = [V(x, f, z) for z in (lo.z, hi.z) for x, f in ((lo.x, lo.y), (lo.x, hi.y), (hi.x, hi.y), (hi.x, lo.y))]; faces = ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))
            c = V(*(at or (0, 0, 0)))
            if turn: pts = [turn @ (p - c) + c for p in pts]
            for q in faces:
                n = len(s.v)
                for i in q: s.v.append(pts[i]); s.c.append(lin(colour)); s.w.append(None)
                s.f.append((n, n + 1, n + 2, n + 3))
            return
        # rounded upright edges, and a chamfer at top and bottom
        def ring(z, d): return [V(cx + math.cos(t) * (r - d), cf + math.sin(t) * (r - d), z) for cx, cf, t0 in ((hi.x - r, hi.y - r, 0), (lo.x + r, hi.y - r, 90), (lo.x + r, lo.y + r, 180), (hi.x - r, lo.y + r, 270)) for t in (math.radians(t0 + k * 45) for k in range(3))]
        e = min(r * .6, (hi.z - lo.z) * .45); rows = [ring(lo.z, e), ring(lo.z + e, 0), ring(hi.z - e, 0), ring(hi.z, e)]
        s.grid([row[::-1] for row in rows], colour, None)
    def rod(s, a, b, r, colour, n=6): s.loft([(V(*a), r, r), (V(*b), r, r)], colour, None, n)
    def tube(s, pts, r, colour, n=6): s.loft([(V(*p), r, r) for p in pts], colour, None, n)
    def disc(s, c, r, deep, colour, n=16, axis=(0, -1, 0)): c = V(*c); d = Vector(axis); s.loft([(c, r, r), (c + d * deep * .7, r, r), (c + d * deep, r * .86, r * .86)], colour, None, n, axis=axis)

def outline(z, f0, f1, half, r): # a level slice of the body with round corners, front first
    return [(sx * (half - r + math.cos(t) * r), (f1 - r if sf > 0 else f0 + r) + sf * math.sin(t) * r, z) for sx, sf, ts in ((1, 1, (0, 30, 60, 90)), (-1, 1, (90, 60, 30, 0)), (-1, -1, (0, 30, 60, 90)), (1, -1, (90, 60, 30, 0))) for t in map(math.radians, ts)]
def arch(f, z):
    """Is this point of the side inside a wheel arch?"""
    return any(math.hypot(f - w, z - .5) < .63 for w in WHEELS)

def hull():
    m = Part()
    # sides as panels between uprights, so that arches, door and windows are real openings
    bands = [(.45, SKY), (.62, SKY), (.96, LALI), (1.14, GLOW), (1.2, SKY), (1.58, None)] # from this height up
    for s in (1, -1):
        cuts = [f for w in WHEELS for f in (w + .63 * math.cos(math.radians(a)) for a in range(0, 181, 15))] + [-H + .28, H - .28, *([DOOR[0], DOOR[1]] if s > 0 else [])]
        cuts = sorted(set(round(c, 3) for c in cuts))
        for f0, f1 in zip(cuts, cuts[1:]):
            if s > 0 and f0 >= DOOR[0] - .001 and f1 <= DOOR[1] + .001: continue
            def low(f): return max([.45] + [.5 + math.sqrt(max(0, .63 ** 2 - (f - w) ** 2)) for w in WHEELS if abs(f - w) < .63])
            a, b = low(f0), low(f1)
            for (z0, col), (z1, _) in zip(bands, bands[1:]):
                za, zb = max(z0, min(a, z1)), max(z0, min(b, z1))
                if za >= z1 and zb >= z1: continue
                x = s * (X + (.012 if col in (LALI, GLOW) else 0)); q = [V(x, f0, za), V(x, f1, zb), V(x, f1, z1), V(x, f0, z1)]; n = len(m.v)
                for p in (q if s > 0 else q[::-1]): m.v.append(p); m.c.append(lin(col)); m.w.append(None)
                m.f.append((n, n + 1, n + 2, n + 3))
            if a > .46 or b > .46: # the lining of the arch, and its dark rim
                q = [V(s * X, f0, a), V(s * X, f1, b), V(s * (X - .42), f1, b), V(s * (X - .42), f0, a)]; n = len(m.v)
                for p in (q[::-1] if s > 0 else q): m.v.append(p); m.c.append(lin('#20202C')); m.w.append(None)
                m.f.append((n, n + 1, n + 2, n + 3)); r0 = [(f, z) for f, z in ((f0, a), (f1, b))]; m.tube([(s * (X + .012), f0, a), (s * (X + .012), f1, b)], .028, NIGHT, 5)
    # round corners, front and back, from the skirt to the sills
    for (z0, col), (z1, _) in zip(bands, bands[1:]):
        o = .012 if col in (LALI, GLOW) else 0
        for sf in (1, -1):
            arcs = [[(sx * (X - .28 + math.cos(t) * (.28 + o)), sf * (H - .28 + math.sin(t) * (.28 + o))) for t in map(math.radians, (0, 30, 60, 90))] for sx in (1, -1)]; line = arcs[0] + arcs[1][::-1]
            rows = [[V(x, f, z) for x, f in line] for z in (z0, z1)]; m.grid(rows if sf > 0 else [r[::-1] for r in rows], col, None, False)
    # roof: a shallow vault, with the red brow of every highway bus
    rows = [[V(*p) for p in outline(z, -H + i, H - i, X - i, .28)][::-1] for z, i in ((2.6, 0), (2.86, .0), (2.98, .07), (3.05, .22), (3.08, .5))]; m.grid(rows, lambda r, i, p: C['peach'] if r == 0 else SNOW, None, True, (False, True))
    m.grid([[V(*p) for p in outline(z, -H + .05, H - .05, X - .05, .24)] for z in (2.6, 2.84, 2.86)], '#E6DFD2', None, True, (False, True)) # the ceiling
    m.box((-1.08, H - .12, 2.64), (1.08, H + .2, 3.1), LALI, .09); m.box((-1.1, H + .17, 2.62), (1.1, H + .215, 2.67), GLOW)
    # window posts and sills
    posts = [-H + .30, -2.72, -1.6, -.48, .64, 1.76]
    for s in (1, -1):
        for f in posts + ([2.9] if s < 0 else []): m.box((s * (X - .075), f - .065, 1.56), (s * X, f + .065, 2.62), SNOW)
        m.box((s * (X - .09), (DOOR[1] if s > 0 else 3.4), 1.56), (s * X, H - .2, 2.62), SNOW); m.box((s * (X - .075), -H + .2, 1.55), (s * (X + .02), (DOOR[0] if s > 0 else H - .2), 1.61), SNOW)
        for sf in (1, -1): m.tube([(s * (X - .10), sf * (H - .10), 1.56), (s * (X - .10), sf * (H - .10), 2.64)], .085, SNOW, 8)
        for i, f in enumerate(posts[:-1]): m.box((s * (X - .03), f + .065, 2.13), (s * (X - .015), posts[i + 1] - .065, 2.16), CHROME); [m.box((s * (X - .045), f + .07, z), (s * (X - .03), posts[i + 1] - .07, z + .018), CHROME) for z in (1.74, 1.86)] # sliding panes, and bars for elbows
        for i in range(17): # painted diamonds along the side
            f = -3.66 + i * .44
            if (s > 0 and f > DOOR[0] - .2) or f > 3.7: continue
            c = V(s * (X + .006), f, 1.39); pts = [c + Vector((0, math.cos(t) * .115, math.sin(t) * .115)) for t in (0, math.pi / 2, math.pi, 3 * math.pi / 2)]; k = [c + (p - c) * .5 for p in pts]; col = GLOW if i % 2 else SNOW
            for a in range(4): q = [pts[a], pts[(a + 1) % 4], k[(a + 1) % 4], k[a]]; n = len(m.v); [(m.v.append(p), m.c.append(lin(col)), m.w.append(None)) for p in (q if s < 0 else q[::-1])]; m.f.append((n, n + 1, n + 2, n + 3))
    # the doorway: frame and steps
    for f in DOOR: m.box((X - .1, f - .035, .5), (X + .015, f + .035, 2.62), SNOW)
    m.box((X - .08, DOOR[0], 2.5), (X + .01, DOOR[1], 2.64), SNOW)
    m.box((X - .36, DOOR[0] + .03, .40), (X + .03, DOOR[1] - .03, .46), C['woodLt']); m.box((X - .68, DOOR[0] + .03, .46), (X - .36, DOOR[1] - .03, .65), '#5A5866'); m.box((X + .02, DOOR[0] + .03, .385), (X + .045, DOOR[1] - .03, .465), GLOW); m.box((X - .69, DOOR[0] + .03, .64), (X - .36, DOOR[1] - .03, .66), C['woodLt'])
    m.box((-X + .05, -H + .25, FLOOR - .04), (X - .68, H - .25, FLOOR), '#7C6A5E'); m.box((X - .69, -H + .25, FLOOR - .04), (X - .05, DOOR[0], FLOOR), '#7C6A5E'); m.box((X - .69, DOOR[1], FLOOR - .04), (X - .05, H - .1, FLOOR), '#7C6A5E'); m.box((X - .69, DOOR[0], .46), (X - .67, DOOR[1], FLOOR), '#5A5866')
    for s in (1, -1): m.box((s * (X - .05), -H + .3, FLOOR), (s * (X - .02), DOOR[0] if s > 0 else H - .3, 1.57), '#DCCDB4') # the lining inside
    m.box((-X + .3, -H + .03, .5), (X - .3, -H + .07, 1.57), '#DCCDB4')
    # underneath: frame, axles, tank, springs, exhaust
    for s in (1, -1):
        m.box((s * .42, -H + .3, .46), (s * .56, H - .25, .62), '#2A2A35')
        for w in WHEELS: m.tube([(s * .72, w - .62, .62), (s * .72, w, .5), (s * .72, w + .62, .62)], .035, '#3B3B48', 5)
    for w in WHEELS: m.rod((-.98, w, .5), (.98, w, .5), .07, '#2A2A35', 8)
    m.disc((0, -2.42, .5), .19, -.3, '#3B3B48', 10); m.box((-1.1, -.9, .42), (-.62, .5, .74), '#3B3B48', .08); m.tube([(.3, -2.9, .42), (.3, -H - .06, .38)], .045, '#5D5A66', 8)
    # the face
    m.box((-.66, H - .02, .62), (.66, H + .035, 1.1), NIGHT, .04)
    for i in range(5): m.box((-.6, H + .03, .69 + i * .08), (.6, H + .06, .715 + i * .08), CHROME)
    for sf in (1, -1): m.box((-X + .02, sf * (H - .02), .36), (X - .02, sf * (H + .16), .58), SNOW, .07)
    m.box((-.27, H + .15, .40), (.27, H + .175, .53), C['white']); m.box((-.24, H + .17, .445), (.24, H + .18, .485), '#B3262E'); m.box((-.27, -H - .175, .40), (.27, -H - .15, .53), C['white']); m.box((-.24, -H - .18, .445), (.24, -H - .17, .485), '#B3262E')
    for s in (1, -1):
        m.disc((s * .92, H - .02, 1.0), .205, .055, CHROME); m.disc((s * 1.03, H - .06, .74), .09, .06, CHROME, 10)
        m.box((s * .93, -H - .025, .68), (s * 1.17, -H + .05, 1.16), CHROME, .03)
        m.tube([(s * (X - .06), H - .16, 2.5), (s * (X + .2), H + .12, 2.5), (s * (X + .25), H + .2, 2.34)], .022, NIGHT); m.box((s * (X + .17), H + .17, 1.92), (s * (X + .33), H + .225, 2.34), NIGHT, .025); m.box((s * (X + .185), H + .163, 1.945), (s * (X + .315), H + .172, 2.315), '#BFD0E8')
        m.rod((s * .5, H + .005, 1.62), (s * .14, H + .05, 2.14), .014, NIGHT); m.rod((s * .36, H + .05, 1.78), (s * .06, H + .05, 2.3), .011, '#2A2A35')
    m.box((-.028, H - .09, 1.57), (.028, H - .02, 2.62), SNOW)
    for i in range(19): x = -1.05 + i * 2.1 / 18; k = x / 1.05; m.ball(V(x, H + .07, 1.66 - .22 * (1 - k * k)), (.06, .05, .06), GLOW if i % 2 else '#F07B2E', None, 7, 5) # marigolds
    for x in (-.5, .5): m.rod((x, H + .12, 3.08), (x, H + .1, 3.4), .01, CHROME, 4); [m.ball(V(x + k * .05, H + .1, 3.38 - abs(k) * .05), (.04, .015, .04), (LALI, GLOW, C['leaf'])[k + 1], None, 6, 4) for k in (-1, 0, 1)] # tassels
    # behind: window frame, ladder, and the rack with what travels on it
    m.box((-.92, -H - .008, 1.6), (.92, -H + .06, 1.66), SNOW); m.box((-X + .2, -H, 1.56), (-.9, -H + .06, 2.62), SNOW); m.box((.66, -H, 1.56), (X - .2, -H + .06, 2.62), SNOW)
    for x in (.74, 1.04): m.tube([(x, -H - .11, .62), (x, -H - .11, 2.96), (x, -H + .2, 3.2)], .022, CHROME)
    for i in range(8): m.rod((.74, -H - .11, .72 + i * .3), (1.04, -H - .11, .72 + i * .3), .016, CHROME)
    for s in (1, -1):
        m.tube([(s * 1.02, -3.65, 3.06), (s * 1.02, -3.6, 3.36), (s * 1.02, 1.95, 3.36), (s * 1.02, 2.05, 3.06)], .022, CHROME)
        for i in range(6): m.rod((s * 1.02, -3.3 + i * 1.0, 3.04), (s * 1.02, -3.3 + i * 1.0, 3.36), .014, CHROME, 5)
    for f in (-3.6, 1.95): m.rod((-1.02, f, 3.36), (1.02, f, 3.36), .02, CHROME)
    for i in range(9): m.box((-1.0, -3.5 + i * .67, 3.07), (1.0, -3.4 + i * .67, 3.1), C['wood'])
    m.box((-.92, -3.2, 3.1), (.12, -2.45, 3.56), '#B4623F', .07); m.box((-.94, -2.88, 3.1), (.14, -2.78, 3.575), C['woodDk']); m.box((.25, -3.0, 3.1), (.93, -2.1, 3.46), C['dusk'], .06); m.box((-.5, -1.9, 3.1), (.78, -1.2, 3.42), C['ochre'], .09)
    for k in (-.3, .05): m.box((k, -1.92, 3.1), (k + .05, -1.18, 3.435), C['woodDk'])
    m.rod((-.9, -.85, 3.27), (.4, -.85, 3.27), .17, C['leaf'], 10); m.ball(V(.68, -.6, 3.28), (.24, .24, .2), '#C9A877', None, 10, 7); m.ball(V(-.45, .25, 3.24), (.3, .3, .18), C['woodLt'], None, 10, 6); [m.ball(V(-.45 + .15 * math.cos(a), .25 + .15 * math.sin(a), 3.4), (.09, .09, .08), C['leaf'] if int(a * 2) % 2 else GLOW, None, 7, 5) for a in (0, 1.25, 2.5, 3.77, 5)]; m.box((.2, .1, 3.1), (.9, .75, 3.5), LALI, .05); m.tube([(-.3, 1.2, 3.13), (.2, 1.5, 3.13), (.5, 1.1, 3.13), (0, .95, 3.15)], .05, '#E9DCC4', 6)
    # ------------------------------------------------ inside
    def seat(x0, x1, f, col):
        for x in (x0 + .08, x1 - .08): m.rod((x, f, FLOOR), (x, f, FLOOR + .36), .018, CHROME, 5)
        m.box((x0, f - .2, FLOOR + .34), (x1, f + .24, FLOOR + .46), col, .05); t = Matrix.Rotation(math.radians(-8), 3, 'X'); n0 = len(m.v); m.box((x0, f - .26, FLOOR + .42), (x1, f - .16, FLOOR + 1.06), col, .045); m.box((x0 + .05, f - .275, FLOOR + .9), (x1 - .05, f - .15, FLOOR + 1.09), SNOW, .04)
        for i in range(n0, len(m.v)): c = V(0, f - .2, FLOOR + .42); m.v[i] = t @ (m.v[i] - c) + c
        m.tube([(x0 + .04, f - .3, FLOOR + 1.06), (x0 + .04, f - .31, FLOOR + 1.14), (x1 - .04, f - .31, FLOOR + 1.14), (x1 - .04, f - .3, FLOOR + 1.06)], .014, CHROME, 5)
    for i in range(6):
        f = -3.3 + i * .92; col = '#B3423E' if i % 2 else '#2F5BA8'; seat(-X + .08, -.34, f, col)
        if f < 1.6: seat(.34, X - .08, f, col)
    seat(-.3, .3, -3.5, '#B3423E'); seat(-.98, -.44, 2.72, '#3A3F55') # the last seat in the aisle, and the driver's (behind the wheel, on the right)
    for s in (1, -1):
        m.rod((s * .36, -3.5, 2.42), (s * .36, 2.2, 2.42), .018, CHROME)
        for i in range(8): f = -3.1 + i * .7; m.rod((s * .36, f, 2.42), (s * .36, f, 2.28), .008, '#2A2A35', 4); m.tube([(s * .36 - .05, f, 2.28), (s * .36 - .06, f, 2.18), (s * .36 + .06, f, 2.18), (s * .36 + .05, f, 2.28)], .01, GLOW, 4)
    for x, f in ((.44, DOOR[0] - .04), (.44, DOOR[1] - .02), (-.3, 2.2)): m.rod((x, f, FLOOR), (x, f, 2.8), .02, GLOW)
    m.box((-X + .06, 3.42, FLOOR), (.5, H - .09, 1.36), '#39405E', .05); m.box((-X + .1, 3.36, 1.34), (.46, H - .1, 1.46), '#2B3150', .05) # dashboard
    for i, (x, r) in enumerate(((-.9, .065), (-.72, .085), (-.53, .065))): m.disc((x, 3.39, 1.41), r, -.03, CHROME, 12); m.disc((x, 3.385, 1.41), r * .8, -.035, C['white'], 12); m.rod((x, 3.345, 1.41), (x + r * .5, 3.345, 1.41 + r * .5), .006, LALI, 4)
    for i in range(5): m.box((-.3 + i * .09, 3.35, 1.385), (-.25 + i * .09, 3.37, 1.42), (LALI, GLOW, C['leaf'], SNOW, SKY)[i])
    m.ball(V(.1, 3.62, 1.55), (.07, .06, .09), C['gold'], None, 9, 7); m.box((.02, 3.54, 1.46), (.18, 3.7, 1.49), LALI) # the small gods who watch the road
    m.rod((-.71, 3.42, 1.22), (-.71, 3.2, 1.46), .025, '#2A2A35'); m.rod((-.34, 3.0, FLOOR), (-.3, 2.92, 1.32), .014, CHROME); m.ball(V(-.3, 2.92, 1.35), (.035,) * 3, NIGHT, None, 8, 6)
    for x in (-.84, -.64, -.5): m.box((x - .035, 3.36, FLOOR + .06), (x + .035, 3.4, FLOOR + .17), '#2A2A35')
    return m

def glass():
    m = Part()
    def pane(a, b, c, d, tint):
        n = len(m.v)
        for p in (a, b, c, d): m.v.append(V(*p)); m.c.append(lin(tint)); m.w.append(None)
        m.f.append((n, n + 1, n + 2, n + 3))
    for s in (1, -1):
        x = s * (X - .035); e = DOOR[0] if s > 0 else H - .2; q = [(x, -H + .25, 1.58), (x, e, 1.58), (x, e, 2.62), (x, -H + .25, 2.62)]; pane(*(q if s > 0 else q[::-1]), '#7C95C8')
    pane((X - .2, H - .045, 1.58), (-X + .2, H - .045, 1.58), (-X + .2, H - .045, 2.62), (X - .2, H - .045, 2.62), '#9DB4E0'); pane((-X + .3, -H + .035, 1.58), (X - .3, -H + .035, 1.58), (X - .3, -H + .035, 2.62), (-X + .3, -H + .035, 2.62), '#7C95C8')
    return m

def leaf(s):
    """Half the door, hinged at x = 0, f = 0 and reaching toward the other half (s: +1 the front one, reaching back)."""
    m = Part(); w = (DOOR[1] - DOOR[0]) / 2 - .035; a, b = sorted((0, -s * w)); z1 = 1.98
    m.box((-.025, a, .0), (.025, b, .78), SKY); m.box((-.032, a, .44), (.032, b, .58), LALI); m.box((-.032, a, .58), (.032, b, .63), GLOW)
    for f in (a, b - .05): m.box((-.025, f, .78), (.025, f + .05, z1), SKY)
    m.box((-.025, a, z1 - .07), (.025, b, z1), SKY); m.box((-.006, a + .05, .78), (.006, b - .05, z1 - .07), '#86A3DA'); m.rod((.045, -s * (w - .1), .75), (.045, -s * (w - .1), 1.15), .014, CHROME); return m

def wheel():
    """About the y axis (the way the bus goes is at right angles to it in the app's hands): rolled by the code."""
    m = Part(); n = 24; prof = [(-.15, .30), (-.15, .43), (-.12, .485), (-.07, .5), (.07, .5), (.12, .485), (.15, .43), (.15, .30)]
    rows = [[Vector((x, math.cos(t) * (r - (.012 if r > .49 and i % 2 else 0)), math.sin(t) * (r - (.012 if r > .49 and i % 2 else 0)))) for i, t in enumerate(2 * math.pi * k / n for k in range(n))] for x, r in prof]; m.grid(rows, lambda r, i, p: '#2A2A35' if 1 < r < 6 else '#35353F', None, True, (False, False))
    for s in (1, -1): m.loft([(Vector((s * .15, 0, 0)), .302, .302), (Vector((s * .135, 0, 0)), .30, .30), (Vector((s * .158, 0, 0)), .30, .30), (Vector((s * .158, 0, 0)), .26, .26), (Vector((s * .10, 0, 0)), .22, .22)], CHROME, None, 20, axis=(1, 0, 0)); m.loft([(Vector((s * .09, 0, 0)), .10, .10), (Vector((s * .185, 0, 0)), .085, .085), (Vector((s * .2, 0, 0)), .05, .05)], LALI, None, 12, axis=(1, 0, 0)); [m.loft([(Vector((s * .1, math.cos(a) * .165, math.sin(a) * .165)), .02, .02), (Vector((s * .15, math.cos(a) * .165, math.sin(a) * .165)), .018, .018)], NIGHT, None, 6, axis=(1, 0, 0)) for a in (2 * math.pi * k / 8 for k in range(8))]
    return m

def steering():
    m = Part(); n = 20; R = .21; m.tube([(math.cos(t) * R, 0, math.sin(t) * R) for t in (2 * math.pi * i / n for i in range(n + 1))], .016, '#1E1A1E', 6)
    for a in (90, 210, 330): a = math.radians(a); m.rod((0, 0, 0), (math.cos(a) * R, 0, math.sin(a) * R), .012, '#3B3B48', 5)
    m.disc((0, .02, 0), .05, -.05, LALI, 10); return m

KIND = {'head': .9, 'tail': .7, 'left': .5, 'right': .3, 'room': .1} # the alpha of a lamp's points says which one it is
def lamps():
    m = Part(); kinds = []
    def mark(k): kinds.extend([KIND[k]] * (len(m.v) - len(kinds)))
    for s in (1, -1):
        side = 'left' if s > 0 else 'right'
        m.disc((s * .92, H + .03, 1.0), .165, .05, '#FFF6DA', 14); mark('head'); m.disc((s * 1.03, H - .0, .74), .065, .03, '#FFB84A', 10); mark(side)
        m.box((s * .955, -H - .045, .94), (s * 1.145, -H - .02, 1.14), '#FF5A48'); mark('tail'); m.box((s * .955, -H - .045, .70), (s * 1.145, -H - .02, .90), '#FFB03A'); mark(side)
        m.box((s * X, 3.62, 1.44), (s * (X + .03), 3.76, 1.5), '#FFB03A'); mark(side)
    m.box((X - .5, DOOR[0] + .15, 2.8), (X - .16, DOOR[1] - .15, 2.835), '#FFE2A8'); m.box((-.14, -2.9, 2.81), (.14, -2.2, 2.84), '#FFE2A8'); m.box((-.14, -.6, 2.81), (.14, .1, 2.84), '#FFE2A8'); mark('room')
    return m, kinds

if __name__ == '__main__':
    common.fresh(); paint, pane, lit = common.material('MAT_Bus', rough=.5), common.material('MAT_Glass', rough=.1), common.material('MAT_Lamps')
    lamp, kinds = lamps(); parts = {'hull': (hull(), paint, None), 'glass': (glass(), pane, None), 'doorF': (leaf(1), paint, (X - .03, DOOR[1] - .035, .5)), 'doorB': (leaf(-1), paint, (X - .03, DOOR[0] + .035, .5)), 'wheel': (wheel(), paint, None), 'steering': (steering(), paint, (-.71, 3.18, 1.485)), 'lamps': (lamp, lit, None)}
    obs = []
    for name, (m, mat, at) in parts.items():
        for i in range(len(m.w)): m.w[i] = None
        o = m.mesh(name, 35); o.data.materials.append(mat); obs.append(o)
        if at: o.location = V(*at)
    bpy.data.objects['steering'].rotation_euler.x = math.radians(-42)
    col = bpy.data.objects['lamps'].data.color_attributes['Color']
    for i, k in enumerate(kinds): c = col.data[i].color; col.data[i].color = (c[0], c[1], c[2], k)
    for o in obs: o.data.calc_loop_triangles()
    print('TRIS', {o.name: len(o.data.loop_triangles) for o in obs})
    common.export(os.path.join(HERE, '..', '..', 'client', 'public', 'models', 'bus.glb'), obs)
    # for looking at it in Blender: the other three wheels
    w = bpy.data.objects['wheel']
    for i, (s, f) in enumerate(((1, 2.0), (-1, 2.0), (1, -2.55), (-1, -2.55))): c = w if i == 0 else w.copy(); c.location = V(s * 1.06, f, .5); i and bpy.context.scene.collection.objects.link(c)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'bus.blend'))
