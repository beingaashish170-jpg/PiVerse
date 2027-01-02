"""What grows, lies and flies in the valley: trees, shrubs, ground plants, rocks, clouds and birds, each modelled once and planted many times by
client/src/world/nature.ts. Blender is z up. Every plant stands on its origin, near 4 m high at scale 1. `_far` is the same plant for a distance.
Run from client/:  blender -b -P ../blender/environment/nature.py"""
import bpy, math, os, random, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'client'); sys.path[:0] = [os.path.dirname(HERE)]
from mathutils import Matrix, Vector, noise
import common
from common import lin

TAU = math.pi * 2
mix = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))
dim = lambda c, k: tuple(v * k for v in c)
BARK, BARK_DK, BARK_RED, BARK_PALE = lin('#6B4E3A'), lin('#46332A'), lin('#8A5A3C'), lin('#9A8570')

class Grow:
    """One mesh of stems and leaves. Each point has a colour and, where a leaf is, the soft normal of the whole crown, so a crown takes light as one body."""
    def __init__(s, seed): s.v, s.f, s.c, s.n, s.a, s.r = [], [], [], [], [], random.Random(seed)
    def put(s, p, c, n=None, a=1.0): s.v.append(Vector(p)); s.c.append(tuple(c)); s.n.append(None if n is None else Vector(n).normalized()); s.a.append(a); return len(s.v) - 1
    def stem(s, pts, n=6, colour=BARK, cap=False):
        """A limb through (point, radius), a little uneven."""
        rows = []
        for k, (p, r) in enumerate(pts):
            p = Vector(p); d = (Vector(pts[min(k + 1, len(pts) - 1)][0]) - Vector(pts[max(k - 1, 0)][0])).normalized(); u = d.orthogonal().normalized() if abs(d.z) < .98 else Vector((1, 0, 0)); w = d.cross(u).normalized(); u = w.cross(d)
            rows.append([s.put(p + (u * math.cos(t) + w * math.sin(t)) * r * (1 + .16 * math.sin(i * 2.3 + k)), dim(colour, .78 + .36 * ((i * 7 + k * 3) % 5) / 4)) for i, t in enumerate(TAU * i / n for i in range(n))])
        for a, b in zip(rows, rows[1:]):
            for i in range(n): j = (i + 1) % n; s.f.append((a[i], a[j], b[j], b[i]))
        if cap: s.f.append(tuple(rows[-1]))
    def blob(s, c, r, colour, low=.55, seed=0, rough=.22, level=1):
        """The dark inside of a crown: a lump nobody sees through."""
        bm = bpy.data.meshes.new('t'); import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=level, radius=1); base = len(s.v); c = Vector(c)
        for v in b.verts:
            d = v.co.normalized(); k = 1 + rough * noise.noise(d * 1.7 + Vector((seed, 0, 0))); p = c + Vector((d.x * r[0], d.y * r[1], d.z * r[2])) * k; s.put(p, dim(colour, low + (1 - low) * (d.z * .5 + .5)), d)
        for f in b.faces: s.f.append(tuple(base + v.index for v in f.verts))
        b.free(); bpy.data.meshes.remove(bm)
    def leaves(s, c, r, n, size, colours, out=.96, up=0.0, heart=None, fold=.3, flat=0.0, low=-1.0):
        """Single leaves over an egg-shaped crown. Lit from the crown's own heart."""
        c = Vector(c); heart = Vector(heart) if heart is not None else c
        for i in range(n):
            z = 1 - 2 * (i + .5) / n
            if z < low: continue
            t = i * 2.39996 + s.r.random() * .7; q = math.sqrt(1 - z * z); d = Vector((q * math.cos(t), q * math.sin(t), z)); k = out + (s.r.random() - .5) * .13
            p = c + Vector((d.x * r[0], d.y * r[1], d.z * r[2])) * k; n_ = (p - heart).normalized(); face = (n_ + Vector((s.r.gauss(0, .34), s.r.gauss(0, .34), s.r.gauss(0, .3) + up)))
            if flat: face = face.lerp(Vector((0, 0, 1)), flat)
            face.normalize(); u = face.orthogonal().normalized(); u = (Matrix.Rotation(s.r.random() * TAU, 3, face) @ u); w = face.cross(u); L = size * (.75 + s.r.random() * .5)
            shade = (.72 + .3 * (d.z * .5 + .5) + s.r.random() * .16); col = dim(s.r.choice(colours), shade)
            a = s.put(p - u * L * .5, dim(col, .8), n_); b = s.put(p + w * L * .36 + face * L * fold * .3, col, n_); e = s.put(p + u * L * .6, dim(col, 1.12), n_); g = s.put(p - w * L * .36 + face * L * fold * .3, col, n_)
            s.f += [(a, b, e), (a, e, g)]
    def frond(s, a, t, L, drop, wide, c0, c1, steps=3, lift=0.0, teeth=.5, sag=.16):
        """One bough of a conifer: a spine with needles hanging off both sides, darker at the trunk, its edge notched."""
        a = Vector(a); d = Vector((math.cos(t), math.sin(t), 0)); w = Vector((-d.y, d.x, 0)); sp, ed = [], []
        for k in range(steps + 1):
            u = k / steps; p = a + d * L * u + Vector((0, 0, lift * L * u - drop * L * u * u)); wd = wide * L * (math.sin(math.pi * min(1, .12 + u * .88)) ** .7) * (1 if k % 2 else 1 - teeth) if 0 < k < steps else (wide * L * .2 if k == 0 else 0)
            c = mix(c0, c1, u ** .8); n_ = Vector((d.x * .55, d.y * .55, .85)); sp.append(s.put(p + Vector((0, 0, .03 * L)), c, n_)); ed.append([s.put(p + w * wd * q + d * (.1 * L if 0 < k < steps else 0) - Vector((0, 0, wd * sag * 3)), mix(c, c1, .55), n_ + w * q * .55) for q in (1, -1)])
        for k in range(steps):
            s.f += [(sp[k], ed[k][1], ed[k + 1][1], sp[k + 1]), (sp[k], sp[k + 1], ed[k + 1][0], ed[k][0])]
    def skirt(s, z, r, h, n, c0, c1, turn=0.0, notch=.3, top=.06):
        """A tier of a conifer seen from far away: a star-edged cone."""
        tip = s.put((0, 0, z + h), c0, (0, 0, 1)); ring = []
        for i in range(n * 2): t = turn + TAU * i / (n * 2); q = r if i % 2 == 0 else r * (1 - notch); ring.append(s.put((math.cos(t) * q, math.sin(t) * q, z + (0 if i % 2 == 0 else h * .16)), c1 if i % 2 == 0 else mix(c0, c1, .35), (math.cos(t), math.sin(t), .75)))
        for i in range(n * 2): s.f.append((tip, ring[i], ring[(i + 1) % (n * 2)]))
    def obj(s, name, sharp=42):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, (c, a) in enumerate(zip(s.c, s.a)): col.data[i].color = (*(min(1, max(0, v)) for v in c), a)
        me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
        for p in me.polygons: p.use_smooth = True
        if any(n is not None for n in s.n):
            own = [v.normal.copy() for v in me.vertices]; me.normals_split_custom_set_from_vertices([n if n is not None else o for n, o in zip(s.n, own)])
        elif sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

# ---------------------------------------------------------------- trees
def deodar(seed, far=False):
    """Himalayan cedar: one straight mast, long level boughs in shelves that droop at the tips, a nodding top."""
    g = Grow(seed); dk, lt = lin('#234A3C'), lin('#5E8F73')
    g.stem([((0, 0, -.25), .2), ((0, 0, .5), .135), ((.02, .01, 2.2), .085), ((.05, .02, 4.3), .02)], 5 if far else 7, BARK_DK)
    if far:
        for z, r, h in ((.75, 1.45, .75), (1.45, 1.2, .75), (2.15, .92, .75), (2.85, .62, .8), (3.5, .34, .95)): g.skirt(z, r, h, 6, dk, lt, z * 3, .42)
        return g.obj('deodar_far', 0)
    tiers = 11
    for k in range(tiers):
        u = k / (tiers - 1); z = .72 + 3.35 * u ** .92; L = (1.55 * (1 - u) ** .8 + .18); n = 8 if u < .6 else 6
        for i in range(n): t = k * 1.15 + TAU * i / n + g.r.uniform(-.2, .2); g.frond((0, 0, z + g.r.uniform(-.07, .07)), t, L * g.r.uniform(.8, 1.08), .2 + .1 * (1 - u), .3, dk, dim(lt, g.r.uniform(.86, 1.12)), 3, .1, .45)
    g.skirt(3.7, .3, .72, 6, dk, lt, .2, .4)
    return g.obj('deodar')

def fir(seed, far=False):
    """Silver fir of the high slopes: narrow, dense, blue-green, boughs pressed down by snow."""
    g = Grow(seed); dk, lt = lin('#1F4242'), lin('#6C9A90')
    g.stem([((0, 0, -.25), .15), ((0, 0, 1), .1), ((0, 0, 4.4), .015)], 5 if far else 6, BARK_PALE)
    if far:
        for z, r, h in ((.35, .98, .95), (1.1, .8, .95), (1.85, .62, .95), (2.6, .43, .95), (3.35, .24, 1.15)): g.skirt(z, r, h, 6, dk, lt, z * 2, .3)
        return g.obj('fir_far', 0)
    for k in range(15):
        u = k / 14; z = .32 + 3.85 * u; L = 1.02 * (1 - u) ** .85 + .24; n = 7 if u < .7 else 5
        for i in range(n): g.frond((0, 0, z + g.r.uniform(-.04, .04)), k * 1.3 + TAU * i / n + g.r.uniform(-.16, .16), L * g.r.uniform(.84, 1.08), .55, .34, dk, dim(lt, g.r.uniform(.85, 1.15)), 2, .02, .3, .1)
    g.skirt(3.2, .3, .7, 6, dk, lt, .1, .3); g.skirt(3.7, .24, .8, 6, dk, lt, .4, .3); return g.obj('fir')

def pine(seed, far=False):
    """Chir pine: a tall bare red trunk, and only then round tufts of long needles, each on its own crooked arm."""
    g = Grow(seed); dk, lt = lin('#3A6138'), lin('#8FB061')
    g.stem([((0, 0, -.25), .2), ((.03, 0, .6), .14), ((-.02, .04, 1.8), .11), ((.07, .02, 3.1), .075), ((.03, 0, 4), .03)], 5 if far else 8, BARK_RED)
    tufts = [((.05, 0, 4.02), .5), ((.62, .2, 3.5), .46), ((-.52, .36, 3.62), .46), ((.1, -.62, 3.38), .46), ((-.78, -.3, 2.98), .42), ((.84, -.36, 2.86), .42), ((.16, .84, 2.92), .44), ((-.36, -.8, 2.62), .36), ((.62, .72, 2.44), .34), ((-.9, .42, 2.4), .34)]
    for i, (c, r) in enumerate(tufts[:7] if far else tufts):
        if not far: z0 = c[2] - .45; g.stem([((.03, 0, z0), .05), (tuple(v * .55 for v in c[:2]) + (z0 + .16,), .035), ((c[0], c[1], c[2] - .1), .02)], 4, BARK_RED)
        g.blob(c, (r * 1.35, r * 1.35, r * .7) if far else (r * .66, r * .66, r * .38), mix(dk, lt, .55 if far else .15), .5, i + seed, .3, 1)
        if far: continue
        for k in range(26): # needles, in bursts
            z = 1 - 1.55 * (k + .5) / 26; t = k * 2.4 + g.r.random(); q = math.sqrt(max(0, 1 - z * z)); d = Vector((q * math.cos(t), q * math.sin(t), z * .62 + .1)).normalized(); p = Vector(c) + d * r * .3; e = p + d * r * g.r.uniform(.8, 1.12); w = d.orthogonal().normalized() * r * .17; w.rotate(Matrix.Rotation(g.r.random() * 3, 3, d)); n_ = d + Vector((0, 0, .5)); col = dim(lt, g.r.uniform(.8, 1.15))
            a = g.put(p, dk, n_); b = g.put(p.lerp(e, .55) + w, mix(dk, col, .6), n_); h = g.put(e, col, n_); j = g.put(p.lerp(e, .55) - w, mix(dk, col, .6), n_); g.f += [(a, b, h), (a, h, j)]
    return g.obj('pine_far' if far else 'pine')

def broad(name, seed, far, trunk, lumps, colours, core, leaf, per, bark=BARK, extra=None):
    """A broad crown on a forked trunk: dark lumps inside, single leaves all over them."""
    g = Grow(seed); g.stem(trunk + ([(tuple(Vector(trunk[-1][0]).lerp(Vector(lumps[0][0]), .7)), trunk[-1][1] * .6)] if far else []), 5 if far else 8, bark); top = Vector(trunk[-1][0]); heart = sum((Vector(c) for c, _ in lumps), Vector()) / len(lumps) - Vector((0, 0, .35))
    for i, (c, r) in enumerate(lumps):
        if not far: m = top.lerp(Vector(c), .55) + Vector((0, 0, -.12)); g.stem([(top - Vector((0, 0, .25)), trunk[-1][1] * .8), (m, trunk[-1][1] * .55), (Vector(c), .02)], 5, bark)
        k = 1.02 if far else .93; g.blob(c, tuple(v * k for v in r), dim(colours[0], .95) if far else mix(core, colours[0], .45), .42, i * 3 + seed, .34 if far else .24, 2 if i == 0 or not far else 1)
        if not far: g.leaves(c, r, round(per * r[0] * r[1] * 3), leaf * 1.45, colours, .99, .15, heart, low=-.75)
        elif extra: pass
    if extra: extra(g, far, lumps, heart)
    return g.obj(name + ('_far' if far else ''))

def oak(seed, far=False): # khasru and katus: round, heavy, deep green
    return broad('oak', seed, far, [((0, 0, -.25), .24), ((.02, 0, .4), .16), ((-.03, .03, 1.15), .13)], [((0, 0, 2.7), (1.02, 1, .86)), ((.82, .2, 2.12), (.74, .7, .6)), ((-.78, .3, 2.2), (.76, .72, .62)), ((.1, -.82, 2.05), (.72, .66, .56)), ((-.1, .84, 2.02), (.7, .66, .54)), ((.25, .1, 3.3), (.6, .6, .46))],
        [lin('#5E8F45'), lin('#4C7C3E'), lin('#7FAA54'), lin('#93B862')], lin('#2F5230'), .25, 46)
def maple(seed, far=False): # lighter, taller, leaves that let the light through
    return broad('maple', seed, far, [((0, 0, -.25), .17), ((.03, 0, .6), .11), ((-.03, .02, 1.5), .085)], [((.05, 0, 2.6), (.82, .8, .8)), ((.1, -.05, 3.5), (.62, .6, .64)), ((.6, .28, 2.25), (.52, .5, .46)), ((-.58, .1, 2.35), (.54, .5, .5)), ((-.05, -.6, 2.3), (.52, .5, .46))],
        [lin('#8DB65A'), lin('#A9C966'), lin('#7AA650'), lin('#BBD37A')], lin('#4F7A3C'), .2, 52, BARK_PALE)
def rhodo(seed, far=False):
    """Laliguras: a low crooked tree, dark leathery leaves, and the red flowers of Nepal at the end of every twig."""
    red = [lin('#D8323F'), lin('#C4263A'), lin('#EE5B5E')]
    def bloom(g, far, lumps, heart):
        for i, (c, r) in enumerate(lumps):
            for k in range(5 if far else 11):
                z = 1 - 1.2 * (k + .5) / (5 if far else 11); t = k * 2.4 + i; q = math.sqrt(1 - z * z); d = Vector((q * math.cos(t), q * math.sin(t), z)); p = Vector(c) + Vector((d.x * r[0], d.y * r[1], d.z * r[2])) * 1.04; col = red[(k + i) % 3]
                if far: u = d.orthogonal().normalized(); w = d.cross(u); b = [g.put(p + (u * math.cos(j * 2.09 + k) + w * math.sin(j * 2.09 + k)) * .15 - d * .01, dim(col, 1.1 - .1 * j), d) for j in range(3)]; g.f.append(tuple(b))
                else:
                    u = d.orthogonal().normalized(); w = d.cross(u); m = g.put(p + d * .05, dim(col, .7), d); ring = [g.put(p + (u * math.cos(j * TAU / 6) + w * math.sin(j * TAU / 6)) * (.125 if j % 2 else .1) + d * (.1 if j % 2 else .02), dim(col, 1.1 if j % 2 else .9), d) for j in range(6)]; g.f += [(m, ring[j], ring[(j + 1) % 6]) for j in range(6)]
    return broad('rhodo', seed, far, [((0, 0, -.2), .17), ((.12, .04, .35), .12), ((-.06, .08, .9), .1)], [((.1, 0, 1.95), (.76, .74, .56)), ((.66, .3, 1.6), (.54, .5, .4)), ((-.66, .16, 1.66), (.56, .52, .42)), ((.05, -.66, 1.58), (.54, .5, .4)), ((-.1, .7, 1.72), (.5, .5, .4))],
        [lin('#3F6B44'), lin('#55824F'), lin('#34593C')], lin('#26432E'), .19, 44, lin('#7A5548'), bloom)
def cherry(seed, far=False): # painyu, which flowers pink in autumn: the small tree by a door
    return broad('cherry', seed, far, [((0, 0, -.2), .11), ((.05, 0, .5), .08), ((-.02, .03, 1.1), .065)], [((0, 0, 2.1), (.66, .64, .54)), ((.52, .16, 1.8), (.44, .42, .36)), ((-.5, .12, 1.86), (.46, .42, .38)), ((.02, -.5, 1.78), (.44, .42, .34)), ((.05, .5, 1.95), (.42, .42, .36))],
        [lin('#F3B3C2'), lin('#F9D0D6'), lin('#E98FA8'), lin('#FBE3E3')], lin('#B76C80'), .15, 70, lin('#5B4038'))
def bamboo(seed, far=False):
    """A clump of bamboo, each cane bent over by its own leaves."""
    g = Grow(seed); cane, lf = [lin('#9DB257'), lin('#7F9A48'), lin('#C2BD6B')], [lin('#7FAF4E'), lin('#9CC561'), lin('#5F9142')]
    for i in range(6 if far else 13):
        t = i * 2.4; r = .09 + .035 * i; b = Vector((math.cos(t) * r, math.sin(t) * r, -.1)); H = g.r.uniform(3, 4.3); lean = g.r.uniform(.35, .85); tip = Vector((math.cos(t) * lean, math.sin(t) * lean, 0)); P = lambda u: b + tip * u ** 2.3 + Vector((0, 0, H * (u - .12 * u ** 3)))
        g.stem([(P(u), .035 * (1.15 - u)) for u in ((0, .5, 1) if far else (0, .3, .6, .85, 1))], 3 if far else 5, cane[i % 3])
        for k in range(5 if far else 17):
            u = .35 + .65 * (k + .5) / (5 if far else 17); p = P(u); a = g.r.random() * TAU; L = (.62 if far else .36) * g.r.uniform(.8, 1.2); d = Vector((math.cos(a), math.sin(a), g.r.uniform(-.7, .1))).normalized(); w = d.cross(Vector((0, 0, 1))).normalized() * L * (.26 if far else .15); n_ = Vector((p.x, p.y, .8)); col = lf[(k + i) % 3]
            q = [g.put(p, dim(col, .7), n_), g.put(p + d * L * .4 + w, col, n_), g.put(p + d * L, dim(col, 1.15), n_), g.put(p + d * L * .4 - w, col, n_)]; g.f += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
    return g.obj('bamboo_far' if far else 'bamboo')

# ---------------------------------------------------------------- under the trees
def shrub(name, seed, lumps, colours, core, leaf, per, flowers=None, far=False):
    g = Grow(seed); heart = Vector((0, 0, -.2))
    for i, (c, r) in enumerate(lumps):
        g.blob(c, tuple(v * (.98 if far else .93) for v in r), colours[0] if far else mix(core, colours[0], .4), .45, i + seed, .3, 1 if far or i else 2)
        if not far: g.leaves(c, r, round(per * r[0] * r[1] * 10), leaf * 1.5, colours, .99, .2, heart, low=-.35)
        if flowers and not far: g.leaves(c, tuple(v * 1.07 for v in r), 22, leaf * 1.05, flowers, 1, .5, heart, low=.05)
    return g.obj(name + ('_far' if far else ''))
BUSHES = {
    'bush': ([((0, 0, .3), (.52, .48, .4)), ((.4, .14, .22), (.34, .32, .28)), ((-.36, -.12, .24), (.36, .34, .3))], [lin('#6F9E4C'), lin('#5B8A42'), lin('#8DB65C')], lin('#35572F'), .14, 30, None),
    'azalea': ([((0, 0, .26), (.44, .42, .34)), ((.32, -.16, .2), (.3, .28, .24))], [lin('#4E7C45'), lin('#659452')], lin('#2F4F31'), .12, 34, [lin('#F07AA0'), lin('#F7B4C6'), lin('#FFFFFF')]),
    'marigold': ([((0, 0, .17), (.26, .25, .2)), ((.2, .1, .14), (.18, .17, .15))], [lin('#5E8C3F'), lin('#79A650')], lin('#36582C'), .09, 50, [lin('#FF9D1E'), lin('#FFC533'), lin('#F07B2E')]),
}
def fern(seed):
    g = Grow(seed); a, b = lin('#3F7038'), lin('#8DBA55')
    for i in range(9): g.frond((0, 0, .03), TAU * i / 9 + g.r.uniform(-.2, .2), g.r.uniform(.42, .62), .72, .2, a, b, 4, .78, .35, .05)
    return g.obj('fern', 0)
def tuft(name, seed, n, h, cols, tip=None, wide=.028):
    """Grass: bent blades, dark at the root where they stand close, light where the sun gets to them."""
    g = Grow(seed); up = Vector((0, 0, 1))
    for i in range(n):
        t = g.r.random() * TAU; r = g.r.random() ** .6 * .17; b = Vector((math.cos(t) * r, math.sin(t) * r, -.03)); a = t + g.r.uniform(-.9, .9); d = Vector((math.cos(a), math.sin(a), 0)); H = h * g.r.uniform(.6, 1.15); w = Vector((-d.y, d.x, 0)) * wide * g.r.uniform(.8, 1.3); bend = H * g.r.uniform(.15, .55); c = g.r.choice(cols)
        p = [g.put(b - w, dim(c, .5), up), g.put(b + w, dim(c, .5), up), g.put(b + d * bend * .3 + up * H * .6 + w * .75, c, up), g.put(b + d * bend * .3 + up * H * .6 - w * .75, c, up), g.put(b + d * bend + up * H, dim(tip[i % len(tip)] if tip and i % 2 else c, 1.25), up)]
        g.f += [(p[0], p[1], p[2], p[3]), (p[3], p[2], p[4])]
        if tip and i % 2: # a flower on its stalk
            f = b + d * bend + up * H; col = tip[i % len(tip)]; m = g.put(f + up * .012, lin('#FFD75A'), up); ring = [g.put(f + Vector((math.cos(j * TAU / 5), math.sin(j * TAU / 5), .25)) * .042, col, up) for j in range(5)]; g.f += [(m, ring[j], ring[(j + 1) % 5]) for j in range(5)]
    return g.obj(name, 0)

def rock(name, seed, level, size, moss=True):
    """A boulder: split along flat planes, rounded by rain, moss where water sits."""
    import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=level, radius=1); R = random.Random(seed); cuts = [(Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, .8))).normalized(), R.uniform(.55, .86)) for _ in range(11)]; g = Grow(seed)
    for v in b.verts:
        p = v.co.normalized()
        for n, d in cuts:
            k = p.dot(n)
            if k > d: p -= n * (k - d) * .92
        p *= 1 + .07 * noise.noise(p * 3 + Vector((seed, 0, 0))); p = Vector((p.x * size[0], p.y * size[1], p.z * size[2] + size[2] * .45)); v.co = p
    b.normal_update(); grey, warm, green = lin('#8F8C94'), lin('#A79A8C'), lin('#7C9152')
    for v in b.verts:
        n = v.normal; c = mix(grey, warm, .5 + .5 * noise.noise(v.co * 2.1)); c = dim(c, .68 + .34 * (n.z * .5 + .5) + .12 * noise.noise(v.co * 7)); m = max(0, n.z - .35) * (.5 + .5 * noise.noise(v.co * 2.6 + Vector((9, 0, 0)))) * 1.5 if moss else 0; g.put(v.co, mix(c, green, min(.85, m)))
    for f in b.faces: g.f.append(tuple(v.index for v in f.verts))
    b.free(); return g.obj(name, 30)

def cloud(name, seed):
    """A heap cloud: flat below, piled up above."""
    mb = bpy.data.metaballs.new('mb'); mb.resolution = mb.render_resolution = .62; mb.threshold = .35; o = bpy.data.objects.new('mb', mb); bpy.context.scene.collection.objects.link(o); R = random.Random(seed)
    for i in range(20): t = (i / 19 - .5) * 2; h = (1 - t * t) * 2.6; e = mb.elements.new(); e.co = (t * 7.6 + R.uniform(-.6, .6), R.uniform(-1.7, 1.7), R.uniform(0, h)); e.radius = R.uniform(1.5, 2.9) * (1.1 - .45 * abs(t))
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); g = Grow(seed)
    for v in me.vertices: p = v.co.copy(); p.z = p.z if p.z > -.4 else -.4 + (p.z + .4) * .25; k = min(1, max(0, (p.z + .8) / 4.2)); g.put(p, mix(lin('#C3CCE6'), lin('#FFFFFF'), k ** .6))
    g.f = [tuple(p.vertices) for p in me.polygons]; ob = g.obj(name, 0); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 620 / max(1, len(me.polygons) * 2)); return ob

# ---------------------------------------------------------------- birds
def bird(name, body, wing, span, chord, tail, back, belly, tips, head, beak, neck=.0, legs=None):
    """Body, head, beak, fanned tail and two jointed wings. How far out along a wing a point is stands in its alpha: 1 at the body, 0 at the tip; the app's shader beats them by it (nature.ts). Flies toward -y."""
    g = Grow(5); L, r = body
    rows = [(-.5, .1, .04), (-.38, .55, .03), (-.18, .95, 0), (.06, 1, 0), (.28, .7, .02), (.46, .28, .05)]; n = 8; idx = []
    for y, k, z in rows: idx.append([g.put((math.cos(t) * r * k, y * L, math.sin(t) * r * k * .95 + z * L), mix(belly, back, .5 + .5 * math.sin(t))) for t in (TAU * i / n for i in range(n))])
    for a, b in zip(idx, idx[1:]):
        for i in range(n): j = (i + 1) % n; g.f.append((a[i], b[i], b[j], a[j]))
    g.f += [tuple(idx[0]), tuple(reversed(idx[-1]))]
    hy, hz = -L * (.52 + neck), L * (.09 + neck * .25)
    if neck: g.stem([((0, -L * .4, L * .04), r * .5), ((0, -L * (.47 + neck * .5), hz * .9), r * .32), ((0, hy, hz), r * .34)], 6, mix(back, belly, .6))
    g.blob((0, hy, hz), (r * .5, r * .62, r * .5), head, .9, 1, 0, 1); q = r * .2; t = g.put((0, hy - r * (1.15 + neck * 4), hz - r * .12), beak); b = [g.put((math.cos(a) * q, hy - r * .5, hz + math.sin(a) * q), beak) for a in (TAU * i / 4 for i in range(4))]; g.f += [(b[i], t, b[(i + 1) % 4]) for i in range(4)]
    fan = 6; root = g.put((0, L * .36, L * .03), back)
    pts = [g.put((math.sin(a) * tail[0], L * .42 + math.cos(a) * tail[1] * (1 if i % 2 else .9), L * .04), mix(back, tips, .6)) for i, a in enumerate((i / fan - .5) * 1.5 for i in range(fan + 1))]; g.f += [(root, pts[i], pts[i + 1]) for i in range(fan)]
    for s in (1, -1):
        st = len(wing); top, low = [], []
        for k, (u, lead, trail) in enumerate(wing):
            x = s * (r * .6 + span * u); a = 1 - u * .999; c = mix(back, tips, max(0, (u - .45) / .55)); top.append([g.put((x, -lead * chord, r * .45 + .02 * L), dim(c, .92), None, a), g.put((x, (trail - lead) * .32 * chord, r * .45 + .05 * L * (1 - u)), c, None, a), g.put((x + s * (.012 if k % 2 else 0), trail * chord, r * .45), dim(mix(c, tips, .35), 1), None, a)])
        for a, b in zip(top, top[1:]):
            for i in range(2): f = (a[i], a[i + 1], b[i + 1], b[i]); g.f.append(f if s > 0 else f[::-1])
    if legs:
        for s in (1, -1): g.stem([((s * r * .3, L * .2, -r * .7), r * .1), ((s * r * .3, L * (.5 + legs), -r * .3), r * .07)], 3, lin('#3A3A44'))
    return g.obj(name, 50)
ROUND = [(0, .5, .62), (.3, .62, .6), (.55, .58, .5), (.8, .3, .46), (1, -.05, .3)]; BROAD = [(0, .5, .72), (.25, .62, .78), (.5, .6, .76), (.72, .5, .66), (.88, .32, .46), (1, .02, .22)]
def birds():
    return [bird('pigeon', (.34, .075), ROUND, .3, .22, (.07, .15), lin('#7D8798'), lin('#9AA3B4'), lin('#3F4657'), lin('#566B6E'), lin('#D9A05B')),
            bird('griffon', (.95, .19), BROAD, 1.22, .5, (.24, .36), lin('#8A6B49'), lin('#B99A72'), lin('#33271F'), lin('#E4D5BC'), lin('#8C8A80')),
            bird('egret', (.5, .085), ROUND, .46, .27, (.07, .16), lin('#FAF8F2'), lin('#E9E8EE'), lin('#F4F2EE'), lin('#FFFFFF'), lin('#F0A52E'), .22, .5)]

def build():
    obs = []
    for f, seed in ((deodar, 3), (fir, 7), (pine, 11), (oak, 5), (maple, 9), (rhodo, 13), (cherry, 17), (bamboo, 21)): obs += [f(seed), f(seed, True)]
    for i, (k, v) in enumerate(BUSHES.items()): obs += [shrub(k, 40 + i, *v), shrub(k, 40 + i, *v, far=True)]
    green = [lin('#7FA653'), lin('#95B961'), lin('#6B9448'), lin('#AFC772')]
    obs += [fern(60), tuft('grass', 61, 11, .3, green), tuft('meadow', 62, 9, .5, [lin('#B9B765'), lin('#A3B45E'), lin('#CFC47A')]), tuft('wildflower', 63, 8, .3, green, [lin('#F7F2FF'), lin('#B48BE0'), lin('#F28AA8'), lin('#FFD34F')], .022)]
    obs += [rock('rock', 71, 2, (1, .82, .62)), rock('slab', 72, 2, (1.25, .8, .36)), rock('crag', 73, 2, (.78, .7, 1.1)), rock('stone_far', 74, 1, (1, .85, .6))]
    obs += [cloud('cloud_a', 81), cloud('cloud_b', 82), *birds()]
    return obs

def count(o):
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); return len(me.loop_triangles)

if __name__ == '__main__':
    common.fresh(); leaf = common.material('MAT_Nature', rough=.9); leaf.use_backface_culling = False
    obs = build(); tris = {}
    for o in obs: o.data.materials.append(leaf); tris[o.name] = count(o)
    print('TRIS', tris)
    far = [o for o in obs if o.name.endswith('_far') or o.name in ('grass', 'wildflower', 'cloud_a', 'cloud_b', 'pigeon', 'griffon', 'egret')]
    common.export(os.path.join(APP, 'public', 'models', 'nature.glb'), obs); common.export(os.path.join(APP, 'public', 'models', 'nature_lite.glb'), far)
    # the sheet: everything side by side, sorted into collections
    row = {'Trees': 0, 'Undergrowth': -7, 'Rocks': -10.5, 'Birds': -13.5, 'Sky': -24}
    kind = lambda n: 'Sky' if n.startswith('cloud') else 'Birds' if n in ('pigeon', 'griffon', 'egret') else 'Rocks' if n in ('rock', 'slab', 'crag', 'stone_far') else 'Undergrowth' if n.split('_')[0] in (*BUSHES, 'fern', 'grass', 'meadow', 'wildflower') else 'Trees'
    at = {k: 0 for k in row}; col = {}
    for k in row: col[k] = bpy.data.collections.new('COL_' + k); bpy.context.scene.collection.children.link(col[k])
    step = {'Trees': 3.4, 'Undergrowth': 1.6, 'Rocks': 3, 'Birds': 3.2, 'Sky': 22}
    for o in obs: k = kind(o.name); bpy.context.scene.collection.objects.unlink(o); col[k].objects.link(o); o.location = (at[k], row[k], 1.2 if k == 'Birds' else 0); at[k] += step[k]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'nature.blend'))
