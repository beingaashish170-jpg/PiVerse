"""The valley floor: ground, roads, footpaths, river, and the ranges all round. The lie of the land is client/src/world/land.ts's, handed over by
survey.ts; here it gets its thickness, edges, materials and stones. The trek's own mountain is mountain.glb and is not touched.
A colour's alpha says what a surface is, for the app's shader (nature.ts): ground .5 (stony) to 1 (grass); asphalt .4, paving .3, kerb .2, paint .1; water: its depth.
Run from client/:  blender -b -P ../blender/environment/land.py"""
import bpy, json, math, os, random, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'client'); sys.path[:0] = [os.path.dirname(HERE)]
from mathutils import Vector, noise
import common
from common import C, lin
S = json.load(open(os.path.join(HERE, 'survey.json')))
mix = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b)); dim = lambda c, k: tuple(v * k for v in c)
clamp = lambda v, a=0.0, b=1.0: min(b, max(a, v))
def smooth(a, b, v): t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t)
def fbm(x, z, f, o=3, seed=0.0): return sum(noise.noise(Vector((x * f * 2 ** i + seed, z * f * 2 ** i, seed * 1.7 + i * 9))) / 2 ** i for i in range(o))
ASPHALT, PAVING, KERB, PAINT = .4, .3, .2, .1
STEP = 2 # every how many of the survey's points (0.7 m apart) a road is drawn through; a phone takes 3

class Sheet:
    """Points in the app's own directions (x east, y up, z south), faces, colours with what they are."""
    def __init__(s): s.v, s.f, s.c = [], [], []
    def p(s, x, y, z, c, kind=1.0): s.v.append((x, -z, y)); s.c.append((*c[:3], kind)); return len(s.v) - 1
    def obj(s, name, sharp=None):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update(); col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); col.data.foreach_set('color', np.array([[clamp(v) for v in c] for c in s.c], np.float32).ravel()); me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.validate()
        if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

# ---------------------------------------------------------------- the ground
GRASS, LIGHT, DEEP, DRY = lin('#8DB565'), lin('#AACB79'), lin('#6C9A52'), lin('#BDB978'); RICE, MUSTARD, YOUNG = lin('#C3D16E'), lin('#E0C64E'), lin('#86BE5E')
NEEDLES, FOREST, SOIL, CUT, ROCK, GRAVEL, SAND, WET = lin('#7E7350'), lin('#5B8350'), lin('#B08B62'), lin('#96734F'), lin('#9A9298'), lin('#B9A88E'), lin('#CDBB97'), lin('#6F6A62')
def ground(name):
    g = S[name]; xs, zs, y = g['xs'], g['zs'], g['y']; n = len(xs) - 1; s = Sheet()
    for i in range(n + 1):
        for j in range(n + 1):
            x, z, h = xs[i], zs[j], y[i][j]; a, b, c, d = max(0, i - 1), min(n, i + 1), max(0, j - 1), min(n, j + 1)
            steep = math.hypot((y[b][j] - y[a][j]) / (xs[b] - xs[a]), (y[i][d] - y[i][c]) / (zs[d] - zs[c])); f, fine = fbm(x, z, .03), fbm(x, z, .17, 2, 5)
            col = mix(GRASS, LIGHT, clamp(.45 + f * .9)); col = mix(col, DEEP, clamp(-fine * 1.3)); col = mix(col, DRY, smooth(.3, .75, fbm(x, z, .045, 2, 31)) * .7); k = 1.0
            farm = smooth(1.5, 4, abs(h)) * (1 - smooth(14, 21, h)); field = noise.cell(Vector((math.floor(x / 11 + .2 * f) * 1.7 + .3, round(h / 1.5) * 3.1 + .3, math.floor(z / 14 + .35 * f) * 2.3 + .5)))
            if farm > .05: col = mix(col, RICE if field > .55 else MUSTARD if field > .4 else YOUNG if field < -.3 else col, .8 * farm)
            wood = smooth(13, 24, h); col = mix(col, mix(FOREST, NEEDLES, clamp(.4 + fine)), wood * .85); k -= .2 * wood
            bare = smooth(.42, .85, steep + fine * .14); col = mix(col, mix(SOIL, CUT, clamp(.5 + fine)), bare * .85); k -= .42 * bare
            rock = smooth(.95, 1.5, steep + f * .2); col = mix(col, ROCK, rock * .8)
            r = g['road'][i][j]; verge = 1 - smooth(3.3, 5.2, r + fine * 1.6); col = mix(col, GRAVEL, verge * .85); k -= .42 * verge
            l = g['lane'][i][j]; worn = (1 - smooth(1.0, 2.6, l + fine * 1.1)) * .8; col = mix(col, SAND, worn * .7); k -= .36 * worn
            w = g['water'][i][j]; bank = 1 - smooth(4.0, 6.6, w + fine * 1.7); col = mix(col, mix(SAND, GRAVEL, clamp(.5 + fine * 1.4)), bank * .9); col = mix(col, WET, (1 - smooth(2.6, 3.9, w)) * .85); k -= .48 * bank
            s.p(x, h, z, dim(col, 1 + .07 * fine), clamp(k, .5, 1))
    at = lambda i, j: i * (n + 1) + j
    for i in range(n):
        for j in range(n): # split the same way as terrain() in land.ts, so feet stand on what is drawn
            a, b, c, d = at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j); s.f += [(a, b, d), (b, c, d)] if (i + j) % 2 else [(a, b, c), (a, c, d)]
    return s.obj('ground' )
def height(x, z):
    g = S['rich']; xs, zs, y = g['xs'], g['zs'], g['y']; i = int(clamp(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)); j = int(clamp(np.searchsorted(zs, z) - 1, 0, len(zs) - 2)); u = (x - xs[i]) / (xs[i + 1] - xs[i]); v = (z - zs[j]) / (zs[j + 1] - zs[j])
    return (y[i][j] * (1 - v) + y[i][j + 1] * v) * (1 - u) + (y[i + 1][j] * (1 - v) + y[i + 1][j + 1] * v) * u

# ---------------------------------------------------------------- roads
ROADS = {k: {**r, 'p': np.array(r['p'])} for k, r in S['roads'].items()}; LANES = [np.array(l) for l in S['lanes']]; PARKS = np.array([[-11.9, 17], [11.9, 17]])
OWN = {k: r['p'][[bool(v) for v in r['own']]] for k, r in ROADS.items()}
near = lambda pts, x, z: float(np.min(np.hypot(pts[:, 0] - x, pts[:, -1] - z))) if len(pts) else 99.
def side(p, i, loop=False):
    n = len(p); a, b = (p[(i - 1) % (n - 1)], p[(i + 1) % (n - 1)]) if loop else (p[max(0, i - 1)], p[min(n - 1, i + 1)]); dx, dz = b[0] - a[0], b[2] - a[2]; l = math.hypot(dx, dz) or 1; return -dz / l, dx / l
def sweep(s, p, runs, prof, shade, loop=False, caps=True):
    """A cross-section drawn along stretches of a road. prof(i): (across, up, colour, kind), corners given twice so that an edge stays an edge."""
    for run in runs:
        run = [*run]; run = run if len(run) < 5 else run[:-1:STEP] + [run[-1]]; rows = []
        for i in run:
            nx, nz = side(p, i, loop); k = 1 + shade * noise.noise(Vector((i * .37, run[0], 1))); rows.append([s.p(p[i][0] + nx * o, p[i][1] + h, p[i][2] + nz * o, dim(c, k), kind) for o, h, c, kind in prof(i)])
        m = len(rows[0])
        for a, b in zip(rows, rows[1:]):
            for j in range(m - 1): s.f.append((a[j], a[j + 1], b[j + 1], b[j]) if prof(run[0])[0][0] < prof(run[0])[-1][0] else (a[j], b[j], b[j + 1], a[j + 1]))
        if caps: # the ends are closed, not hollow
            for row, turn in ((rows[0], 1), (rows[-1], -1)): q = [s.p(*(lambda v: (v[0], v[2], -v[1]))(s.v[t]), s.c[t], s.c[t][3]) for t in row]; s.f.append(tuple(q[::turn]))
def runs(ok):
    out, cur = [], []
    for i, v in enumerate(ok):
        if v: cur.append(i)
        else: out.append(cur); cur = []
    return [r for r in out + [cur] if len(r) > 1]
TAR, DUST, TOP, SLAB, EARTH = lin('#6E7188'), lin('#8D8894'), lin('#C9C2C4'), lin('#C4AE96'), lin('#A78F6E')
def roads():
    s = Sheet()
    for k, (name, r) in enumerate(ROADS.items()):
        p, n = r['p'], len(r['p']); own = r['own']; loop = name == 'ring'; up = k * .004
        mine = [any(own[min(n - 1, max(0, i + q))] for q in (-4, -3, 0, 3, 4)) for i in range(n)]
        flat = lambda i: r['meets'][i] or near(PARKS, p[i][0], p[i][2]) < 4
        def bed(i): c = 0 if flat(i) else .03; rim = TAR if r['meets'][i] or near(PARKS, p[i][0], p[i][2]) < 6 else DUST; return [(-2.34, .05 + up, rim, ASPHALT), (-1.7, .05 + up + c * .5, TAR, ASPHALT), (-.9, .05 + up + c * .8, dim(TAR, .93), ASPHALT), (0, .05 + up + c, TAR, ASPHALT), (.9, .05 + up + c * .8, dim(TAR, .93), ASPHALT), (1.7, .05 + up + c * .5, TAR, ASPHALT), (2.34, .05 + up, rim, ASPHALT)]
        sweep(s, p, runs(mine), bed, .05, loop, False)
        others = np.concatenate([o for q, o in OWN.items() if q != name] + [np.zeros((0, 3))])
        for e in (1, -1):
            def free(i):
                if not own[i]: return False
                nx, nz = side(p, i, loop); x, z = p[i][0] + nx * 2.45 * e, p[i][2] + nz * 2.45 * e
                return near(others, x, z) > 2.36 and near(PARKS, x, z) > 2.0 and all(near(l, x, z) > 1.6 for l in LANES)
            rise = .13; o = lambda v: v * e
            kerb = lambda i: [(o(2.3), -.02, dim(TOP, .8), KERB), (o(2.3), rise, TOP, KERB), (o(2.33), rise + .02, TOP, KERB), (o(2.5), rise + .02, TOP, KERB), (o(2.53), rise - .01, dim(TOP, .8), KERB)]
            foot = lambda i: [(o(2.53), rise - .03, EARTH, .5), (o(3.1), rise - .07, GRAVEL, .55), (o(3.5), .0, GRAVEL, .6), (o(4.6), -.42, GRAVEL, .7)]
            l = runs([free(i) for i in range(n)]); sweep(s, p, l, kerb, .1, loop); sweep(s, p, l, foot, .08, loop, False)
            # where there is no kerb (a footpath comes in), the edge still runs down into the ground
            gap = runs([own[i] and not free(i) and near(others, *(p[i][[0, 2]] + np.array(side(p, i, loop)) * 2.45 * e)) > 2.36 for i in range(n)]); sweep(s, p, gap, lambda i: [(o(2.3), .045 + up, DUST, ASPHALT), (o(3.0), .0, GRAVEL, .5), (o(4.3), -.4, GRAVEL, .6)], .08, loop, False)
        clean = lambda i: all(not r['meets'][q] and own[q] for q in range(max(0, i - 4), min(n, i + 5)))
        sweep(s, p, [[i, i + 1, i + 2, i + 3] for i in range(0, n - 4, 7) if clean(i) and clean(i + 3)], lambda i: [(-.07, .095 + up, C_WHITE, PAINT), (.07, .095 + up, C_WHITE, PAINT)], 0, loop, False)
    for x, z in PARKS: # where three roads meet by the garden there is no island, just road
        y = float(max(r['p'][np.argmin(np.hypot(r['p'][:, 0] - x, r['p'][:, 2] - z)), 1] for r in ROADS.values() if near(r['p'], x, z) < 3)) + .07; m = s.p(x, y, z, TAR, ASPHALT); ring = [s.p(x + math.cos(t) * 1.9, y, z + math.sin(t) * 1.9, TAR, ASPHALT) for t in (math.tau * i / 12 for i in range(12))]; s.f += [(m, ring[(i + 1) % 12], ring[i]) for i in range(12)]
    stone, warm = lin('#C9B59C'), lin('#AFA4A0')
    for l in LANES:
        lane = lambda i: [(-1.16, -.3, dim(warm, .7), KERB), (-1.13, .07, warm, KERB), (-1.1, .09, warm, KERB), (-.95, .09, warm, KERB), (-.93, .04, dim(warm, .75), KERB), (-.93, .04, stone, PAVING), (0, .055, dim(stone, 1.05), PAVING), (.93, .04, stone, PAVING), (.93, .04, dim(warm, .75), KERB), (.95, .09, warm, KERB), (1.1, .09, warm, KERB), (1.13, .07, warm, KERB), (1.16, -.3, dim(warm, .7), KERB)]
        every = np.concatenate([r['p'] for r in ROADS.values()]); sweep(s, l, runs([near(every, q[0], q[2]) > 2.3 for q in l]), lane, .12)
    return s.obj('roads', 36)
C_WHITE = lin('#F4F1EA')

# ---------------------------------------------------------------- the river
def river():
    s = Sheet(); p = np.array(S['water']); a, b = lin('#7FB7D6'), lin('#3F7FA8')
    def prof(i): return [(o, -1.2, mix(a, b, 1 - abs(o) / 3.9), 1 - (abs(o) / 3.9) ** 2) for o in (-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9)]
    sweep(s, p, [range(0, len(p))], prof, 0, False, False); return s.obj('river')
def stones(lite):
    """What the water brought: cobbles along both banks, a few boulders in the stream."""
    import bmesh; s = Sheet(); p = np.array(S['water']); R = random.Random(8); roads_ = np.concatenate([r['p'] for r in ROADS.values()]); every = np.concatenate(LANES); tones = [lin('#A9A3A6'), lin('#8E8A93'), lin('#B7A894'), lin('#C7C0BC')]
    for q in range(120 if lite else 330):
        i = R.randrange(3, len(p) - 3); nx, nz = side(p, i); inside = q % 11 == 0; o = R.choice((1, -1)) * (R.uniform(.4, 2.6) if inside else 3.1 + abs(R.gauss(0, .9))); x, z = p[i][0] + nx * o, p[i][2] + nz * o
        if near(roads_, x, z) < 4.2 or near(every, x, z) < 2: continue
        r = R.uniform(.32, .75) if inside else R.uniform(.1, .2) * (1 if R.random() < .8 else 2.4); y = p[i][1] - 1.25 if inside else height(x, z); c = R.choice(tones); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=1 if r < .3 or lite else 2, radius=1); base = len(s.v); t = R.random() * 6.3
        for v in b.verts: d = v.co * (1 + .24 * noise.noise(v.co * 1.4 + Vector((q, 0, 0)))); dx, dz = d.x * r * 1.2, d.y * r * .85; s.p(x + dx * math.cos(t) - dz * math.sin(t), y + d.z * r * .62 + r * .15, z + dx * math.sin(t) + dz * math.cos(t), dim(c, .62 + .42 * (v.co.z * .5 + .5)), KERB)
        # z is turned over between the two sets of directions: so are the faces
        s.f += [tuple(base + v.index for v in reversed(f.verts)) for f in b.faces]; b.free()
    return s.obj('stones', 40)

# ---------------------------------------------------------------- the ranges
SNOW, SHADE, CLIFF, SCREE, PINES, PASTURE, TERR = lin('#F7F8FF'), lin('#D5DDF4'), lin('#7D83A6'), lin('#A19CB0'), lin('#5A8468'), lin('#93B27C'), lin('#B9C07C')
def ranges(lite):
    """Foothills, cut by their own streams and terraced low down, and behind them the Himalaya. A gap stays where the trek's mountain stands. Angle 0 is north."""
    NA, NR = (190, 18) if lite else (320, 30); R = random.Random(12); s = Sheet()
    peaks = [(a := -1.5 + 3.0 * i / 14 + R.uniform(-.05, .05), 345 + R.uniform(-28, 34), R.uniform(150, 196), R.uniform(104, 142) + (42 if i % 4 == 1 else 0), R.random() * 99) for i in range(15)]
    peaks += [(math.atan2(x, 10 - z), math.hypot(x, 10 - z), r, h, q) for x, z, r, h, q in ((90, -186, 98, 98, 3), (46, -202, 82, 80, 12), (134, -158, 84, 74, 27))] # the three behind the leaders' podium
    def high(a, d):
        x, z = math.sin(a) * d, -math.cos(a) * d; best = 0
        for pa, pd, r, h, seed in peaks:
            e = math.hypot(x - math.sin(pa) * pd, z + math.cos(pa) * pd) / r
            if e >= 1: continue
            rock, size, wave, keep = 0, .5, 74, 1 # ridges, and on each of them smaller ridges: that is what water and ice leave of a mountain
            for k in range(4): v = (1 - abs(noise.noise(Vector((x / wave + k * 7, z / wave, seed)))) * 1.9) ** 2 * keep; rock += v * size; keep = clamp(v * 1.6); size *= .52; wave *= .47
            best = max(best, h * ((1 - e) ** 1.3 * (.5 + .66 * rock) + .12 * rock * math.sin(math.pi * min(1, e * 1.4)) * (1 - e)))
        return best
    def low(a, d):
        gap = smooth(.3, .52, abs(a)); south = smooth(1.5, 2.3, abs(a)); X, Z = math.sin(a) * d, math.cos(a) * d; ridge = 1 - abs(noise.noise(Vector((X / 78, Z / 78, 3)))) * 2.2; gully = abs(noise.noise(Vector((X / 31, Z / 31, 8)))) * 2; up = smooth(168, 226, d) * (1 - .55 * smooth(232, 300, d)); h = (34 + 25 * ridge - 11 * gully * smooth(170, 215, d)) * up * gap * (1 - .42 * south)
        step = 2.2; return (math.floor(h / step) * step + step * smooth(.55, 1, h / step % 1)) * (1 - smooth(13, 20, h)) + h * smooth(13, 20, h) if h > 1 else h
    H = []
    for i in range(NA):
        for j in range(NR + 1):
            a = -math.pi + math.tau * (i + .36 * noise.noise(Vector((i * 2.1, j * 1.7, 0)))) / NA; u = j / NR; d = 166 + 284 * u ** 1.12 + (5 * noise.noise(Vector((i * 1.3, j * 2.9, 4))) if 0 < j < NR else 0); foot, peak = low(a, d), high(a, d); h = max(foot, peak); H.append((a, d, h, foot, peak)); s.p(math.sin(a) * d, h - (13 if j == 0 else 7), -math.cos(a) * d + 10, SNOW)
    at = lambda i, j: (i % NA) * (NR + 1) + j
    for i in range(NA):
        for j in range(NR):
            a, b, c, d = at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)
            if max(H[q][2] for q in (a, b, c, d)) < .4 and abs(H[a][0]) > .5: continue # nothing but flat ground nobody sees
            s.f += [(a, b, c), (a, c, d)] if (i + j) % 2 else [(a, b, d), (b, c, d)]
    me = bpy.data.meshes.new('t'); me.from_pydata(s.v, [], s.f); me.update(); up = [v.normal.z for v in me.vertices]; bpy.data.meshes.remove(me)
    for q, (a, d, h, foot, peak) in enumerate(H):
        n1 = noise.noise(Vector((a * 31, d * .07, 1))); n2 = noise.noise(Vector((a * 90, d * .21, 7))); slope = up[q]
        if peak > foot: c = mix(mix(PINES, SCREE, smooth(16, 34, h + n2 * 9)), CLIFF, smooth(.85, .55, slope)) # the snow falls in nature.ts, where it can be finer than a triangle
        else: c = mix(PASTURE, TERR, clamp(.5 + n1 * 1.5) * (1 - smooth(13, 20, h))); c = mix(c, PINES, smooth(.0, .35, n1 + .25 * n2 + (h - 16) * .022)); c = mix(c, SCREE, smooth(.62, .4, slope) * .7)
        s.c[q] = (*dim(c, 1 + .1 * n2), smooth(-4, 9, peak - foot))
    return s.obj('ranges', 38)

def tor(lite):
    """The crag the leaders' podium stands on: broken buttresses of rock with turf on the ledges between, and a level top. Its foot runs out to the north-east, as summit.ts has it for the walk map. Alpha: how much of it is rock."""
    s = Sheet(); X, Z, Y = S['summit']; low = height(X, Z) - 6; n, m = (30, 15) if lite else (56, 30); wide = [(0, 33), (.14, 26), (.32, 20.6), (.54, 16.2), (.76, 12.9), (.92, 10.6), (1, 9)]; stone, dark, turf, moss = lin('#A59C9C'), lin('#746C74'), lin('#7FA25A'), lin('#8C9A5B')
    def nz(a, k, y, w): return noise.noise(Vector((math.cos(a) * k, math.sin(a) * k, y + w)))
    for i in range(m + 1):
        t = i / m; fade = smooth(1, .86, t) * smooth(0, .1, t)
        for j in range(n):
            a = math.tau * (j + .5 * (i % 2)) / n; big = nz(a, 1.3, t * 1.1, 3); rib = 1 - abs(nz(a, 3.1, t * .8, 7)) * 2.3; small = nz(a, 7.5, t * 6, 1); steps = 4; u = t * steps + 1.3 * nz(a, 1.1, 0, 20); led = (math.floor(u) + smooth(.3, .9, u % 1) - u) / steps * .62 * fade
            r = next(p[1] + (q[1] - p[1]) * (t - p[0]) / (q[0] - p[0]) for p, q in zip(wide, wide[1:]) if t <= q[0] + 1e-9) * (1 + (.26 * big + .17 * rib + .09 * small) * fade); y = low + (Y - .12 - low) * clamp(t + led) + 1.1 * small * fade; back = 1 - t
            s.p(X + math.cos(a) * r + 9 * back, y, Z + math.sin(a) * r - 12 * back, mix(dark, stone, clamp(.45 + .5 * rib + .3 * small)), 1)
    for i in range(m):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; s.f += [(a, a + n, b), (b, a + n, b + n)] if i % 2 == 0 else [(a, a + n, b + n), (a, b + n, b)]
    c = s.p(X, Y - .1, Z, stone, 1); s.f += [(c, m * n + (j + 1) % n, m * n + j) for j in range(n)]
    me = bpy.data.meshes.new('t'); me.from_pydata(s.v, [], s.f); me.update(); up = [v.normal.z for v in me.vertices]; bpy.data.meshes.remove(me)
    for q, (x, y, z) in enumerate(s.v):
        g = smooth(.5, .74, up[q] + .2 * noise.noise(Vector((x * .22, y * .22, z * .22)))) * (1 - smooth(27, 32, z)); s.c[q] = (*mix(s.c[q][:3], mix(turf, moss, clamp(.5 + noise.noise(Vector((x * .2, y * .2, 4))))), g), 1 - g)
    return s.obj('tor', 42)

if __name__ == '__main__':
    common.fresh(); paint = common.material('MAT_Land', rough=.95); water = common.material('MAT_Water', rough=.15)
    for lite in (True, False):
        [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
        STEP = 3 if lite else 2; obs = [ground('lite' if lite else 'rich'), roads(), river(), stones(lite), ranges(lite), tor(lite)]; tris = {}
        for o in obs: o.data.materials.append(water if o.name.startswith('river') else paint); o.name = o.name.split('.')[0]; o.data.calc_loop_triangles(); tris[o.name] = len(o.data.loop_triangles)
        # finer steps than the other models get: a wheel stands on this. 16 bits over 900 m: 1.4 cm
        bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=os.path.join(APP, 'public', 'models', f"land{'_lite' if lite else ''}.glb"), export_format='GLB', use_selection=True, export_yup=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=16, export_draco_normal_quantization=8, export_draco_color_quantization=8)
        for o in obs: assert o.name.startswith('stones') or sum(f.normal.z * f.area for f in o.data.polygons) > 0, o.name + ' is inside out'
        print('TRIS', tris, 'SUM', sum(tris.values()))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'land.blend'))
