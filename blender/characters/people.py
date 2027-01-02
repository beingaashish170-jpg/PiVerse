"""Makes everybody who lives in the valley: blender -b -P people.py  ->  people.blend and client/public/models/people.glb, outfits.glb
Each look is clothes, hair and things on one body; the looks below are all there is to edit to dress somebody differently."""
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
from mathutils import Vector
import common, rig
from common import C, Shape, V

lerp = lambda a, b, t: a + (b - a) * max(0, min(1, t))
def spine_w(z):
    """Which bones a height of the trunk belongs to."""
    if z < .97: return {'hips': 1}
    if z < 1.11: k = (z - .97) / .14; return {'hips': 1 - k, 'spine': k}
    if z < 1.25: k = (z - 1.11) / .14; return {'spine': 1 - k, 'chest': k}
    if z < 1.39: return {'chest': 1}
    k = min(1, (z - 1.39) / .07); return {'chest': 1 - k, 'neck': k}
trunk = lambda r, i, p: spine_w(p[2])
def leg_w(n, z):
    if z > .8: k = min(1, (z - .8) / .16); return {'hips': k * .75, f'thigh{n}': 1 - k * .75}
    if z > .56: return {f'thigh{n}': 1}
    if z > .42: k = (z - .42) / .14; return {f'thigh{n}': k, f'shin{n}': 1 - k}
    return {f'shin{n}': 1}
def cloth_w(r, i, p):
    """A skirt hangs between both legs."""
    x, _, z = p; side = min(1, max(0, x / .22 + .5)); side = side * side * (3 - 2 * side); h = max(.12, min(1, (z - .5) / .4)); out = {'hips': h}
    for n, k in (('L', side), ('R', 1 - side)):
        for b, w in leg_w(n, min(z, .79)).items(): out[b] = out.get(b, 0) + w * k * (1 - h)
    return out

class Body(Shape):
    def __init__(s, skin, wide=1.0, hs=1.0): super().__init__(); s.skin, s.k, s.hs = skin, wide, hs
    # ------------------------------------------------ clothes
    def shirt(s, colour, to=.9, loose=0.0, flare=0.0, neck='round', bust=0.0):
        k = s.k; L = loose
        rings = [(.90, .157, .116), (.99, .143, .102), (1.08, .138, .1), (1.18, .152, .108 + bust), (1.27, .168, .113 + bust), (1.335, .172, .102), (1.375, .142, .088), (1.405, .078, .068)]
        if to < .88: rings = [(z, lerp(.157, .18 + flare, (.9 - z) / .1), lerp(.116, .136 + flare * .8, (.9 - z) / .1)) for z in ([to, (to + .88) / 2] if to < .8 else [to])] + rings
        s.loft([(V(0, 0, z), a * k + L, b + L) for z, a, b in rings], colour, (lambda r, i, p: cloth_w(r, i, p) if p[2] < .9 else spine_w(p[2])), 14, axis=(0, 0, 1))
    def throat(s): s.loft([(V(0, .0, 1.36), .058, .056), (V(0, .004, 1.43), .05, .05), (V(0, .01, 1.5), .05, .052)], s.skin, trunk, 10, axis=(0, 0, 1))
    def collar(s, colour): s.loft([(V(0, .002, 1.395), .078, .072), (V(0, .004, 1.425), .066, .064)], colour, trunk, 12, axis=(0, 0, 1), cap=(False, False))
    def arms(s, colour, length=.47, loose=0.0, cuff=None):
        for n, q in (('L', 1), ('R', -1)):
            def w(r, i, p, n=n):
                t = (1.365 - p[2]) / rig.C38
                if t < .07: k = max(0, .55 - t * 7); return {'chest': k, f'upper{n}': 1 - k}
                if t < .22: return {f'upper{n}': 1}
                if t < .31: k = (t - .22) / .09; return {f'upper{n}': 1 - k, f'fore{n}': k}
                return {f'fore{n}': 1}
            R = [(-.03, .026), (.005, .05), (.05, .0575), (.09, .058), (.15, .054), (.225, .048), (.265, .047), (.305, .045), (.38, .041), (.5, .032)]
            at = lambda t: rig.arm_at(q, t)
            rad = lambda t: next(lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])) for a, b in zip(R, R[1:]) if t <= b[0] + 1e-6)
            if length < .46: s.loft([(at(t), rad(t) * .93, rad(t) * .93) for t in (max(.02, length - .04), *(x for x in (.15, .225, .265, .305, .38) if x > length), .5)], s.skin, w, 8)
            s.loft([(at(t), rad(t) + .006 + loose * max(0, t) * 2, rad(t) + .006 + loose * max(0, t) * 2) for t in [x for x, _ in R if x < length - .02] + [length]], colour, w, 9)
            if cuff: s.loft([(at(length - .025), rad(length) + .012 + loose, rad(length) + .012 + loose), (at(length + .004), rad(length) + .012 + loose, rad(length) + .012 + loose)], cuff, w, 9)
            h = {f'hand{n}': 1}
            s.loft([(at(.487), .024, .029), (at(.525), .021, .038), (at(.575), .019, .041), (at(.625), .016, .034), (at(.66), .008, .016)], s.skin, h, 8)
            s.loft([(at(.515) + V(0, .028, 0), .012, .012), (at(.55) + V(0, .055, 0), .012, .013), (at(.585) + V(0, .062, 0), .006, .007)], s.skin, h, 6)
    def legs(s, colour, to=.11, wide=0.0, tight=0.0):
        s.loft([(V(0, 0, .835), .08, .075), (V(0, 0, .88), .14 * s.k, .1), (V(0, 0, .97), .138 * s.k, .098), (V(0, 0, 1.02), .13 * s.k, .092)], colour, trunk, 12, axis=(0, 0, 1))
        for n, q in (('L', 1), ('R', -1)):
            R = [(.92, .062), (.84, .076), (.76, .08), (.68, .073), (.56, .062), (.49, .06), (.42, .058), (.30, .055), (.14, .046), (.10, .045)]
            s.loft([(V(q * lerp(.09, .078, (z - .6) / .3), 0, z), r + wide * (1 - z) - tight, r + wide * (1 - z) - tight) for z, r in reversed(R) if z > to - .01], colour, lambda r, i, p, n=n: leg_w(n, p[2]), 9, axis=(0, 0, 1))
            if to > .12: s.shins(n, q, to)
    def shins(s, n, q, to=.5, colour=None): s.loft([(V(q * .09, 0, z), r, r) for z, r in ((.08, .036), (.14, .038), (.3, .05), (.42, .05), (.5, .052)) if z < to + .05], colour or s.skin, lambda r, i, p: leg_w(n, p[2]), 8, axis=(0, 0, 1))
    def skirt(s, colour, top=1.04, hem=.12, out=.2, hemc=None, ins=.012, n=16, folds=0.0):
        def row(z, a, b): return [V(math.cos(t) * (a + folds * (1 if i % 2 else -1) * (1.05 - z)), -math.sin(t) * (b + folds * (1 if i % 2 else -1) * (1.05 - z)), z) for i, t in enumerate(2 * math.pi * i / n for i in range(n))][::-1]
        zs = [hem, hem + .05, .32, .46, .6, .76, .9, top]; zs = [z for i, z in enumerate(zs) if i < 2 or z > hem + .1]
        size = lambda z: (lerp(.142 * s.k + ins, out, (1.0 - z) / .88), lerp(.104 + ins, out * .88, (1.0 - z) / .88))
        s.grid([row(z, *size(z)) for z in zs], (lambda r, i, p: hemc if hemc and p[2] < hem + .03 else colour(r, i, p) if callable(colour) else colour), cloth_w, True, (True, True))
    def shoes(s, colour, sole='#2A2430', open_=False):
        for n, q in (('L', 1), ('R', -1)):
            w = {f'foot{n}': 1}; x = q * .092
            if open_: # sandals: the foot, a sole, a strap
                s.loft([(V(x, -.05, .05), .028, .032), (V(x, .0, .052), .034, .036), (V(x, .07, .04), .038, .024), (V(x, .135, .03), .036, .016), (V(x, .165, .026), .018, .008)], s.skin, w, 8, axis=(0, -1, 0)); s.box(V(x, .05, .012), (.088, .25, .024), colour, w); s.strap([V(x - .044, .075, .02), V(x - .02, .075, .066), V(x + .02, .075, .066), V(x + .044, .075, .02)], .03, .006, colour, w, across=(0, 0, 1)); continue
            s.loft([(V(x, -.078, .05), .026, .036), (V(x, -.045, .054), .04, .05), (V(x, .02, .05), .043, .046), (V(x, .09, .038), .046, .032), (V(x, .15, .03), .04, .022), (V(x, .178, .026), .018, .012)], colour, w, 10, axis=(0, -1, 0))
            s.box(V(x, .048, .009), (.092, .25, .018), sole, w)
    # ------------------------------------------------ the head: z is 0 at the chin and 1 at the crown
    def h(s, x, f, z): return V(x * s.hs, .012 + f * s.hs, 1.462 + z * .295 * s.hs)
    def face(s, brow=C['hair'], mustache=None, glasses=False, tika=None, old=False, lips='#9A4B42', beard=None, lash=False):
        W = {'head': 1}; q = s.hs; H = s.h
        prof = [(0, .03, .034, .042), (.05, .062, .066, .03), (.16, .091, .098, .014), (.3, .110, .118, .005), (.46, .119, .127, 0), (.62, .121, .131, -.003), (.78, .107, .118, -.006), (.91, .070, .080, -.008), (1, .012, .014, -.008)]
        s.loft([(H(0, f, z), a * q, b * q) for z, a, b, f in prof], s.skin, W, 16, axis=(0, 0, 1))
        for x in (-1, 1):
            s.ball(H(x * .119, -.005, .45), (.014 * q, .024 * q, .034 * q), s.skin, W, 7, 5)
            s.ball(H(x * .043, .112, .465), (.0215 * q, .011 * q, .0185 * q), '#F7F3EE', W, 9, 6); s.ball(H(x * .042, .1185, .463), (.0125 * q, .0075 * q, .0155 * q), '#241815', W, 8, 6); s.ball(H(x * .042 + .004, .1262, .482), (.0032 * q,) * 3, '#FFFFFF', W, 5, 4)
            s.loft([(H(x * .02, .124, .575), .002, .006 * q), (H(x * .043, .121, .598), .004, .0075 * q), (H(x * .07, .104, .575), .002, .004 * q)], brow, W, 5)
            if lash: s.loft([(H(x * .02, .1225, .512), .002, .003), (H(x * .043, .1215, .535), .003, .0045), (H(x * .068, .105, .515), .002, .003)], C['hair'], W, 4)
            if old: s.loft([(H(x * .03, .123, .28), .0015, .002), (H(x * .052, .106, .2), .0015, .002)], '#8A5A3C', W, 4)
            if glasses:
                n = 12; c = H(x * .045, .131, .463); ring = [c + Vector((math.cos(a) * .031 * q, 0, math.sin(a) * .027 * q)) for a in (2 * math.pi * i / n for i in range(n + 1))]
                s.grid([[p + Vector((0, 0, .0)), p + Vector((0, -.006, 0)), c + (p - c) * .84 + Vector((0, -.006, 0)), c + (p - c) * .84] for p in ring], C['night'], W); s.box(H(x * .098, .07, .48), (.005, .13 * q, .007), C['night'], W)
            if mustache: s.loft([(H(x * .002, .136, .278), .008, .009), (H(x * .024, .129, .262), .007, .008), (H(x * .046, .113, .225), .002, .003)], mustache, W, 6)
        if glasses: s.box(H(0, .135, .475), (.032 * q, .005, .006), C['night'], W)
        s.loft([(H(0, .126, .49), .008, .006), (H(0, .137, .4), .0125, .012), (H(0, .144, .335), .019, .015), (H(0, .128, .305), .014, .007)], s.skin, W, 7, axis=(0, 0, -1))
        s.loft([(H(-.031, .111, .207), .002, .002), (H(-.014, .1235, .19), .005, .0065), (H(0, .1265, .187), .005, .0068), (H(.014, .1235, .19), .005, .0065), (H(.031, .111, .207), .002, .002)], lips, W, 6)
        if tika: s.ball(H(0, .129, .655), (.009, .005, .0125), tika, W, 7, 5)
        if beard: s.loft([(H(0, .05, -.05), .03, .04), (H(0, .046, .06), .072, .078), (H(0, .024, .19), .101, .1), (H(0, .0, .3), .113, .1)], beard, W, 12, axis=(0, 0, 1))
    def hair(s, kind, c=C['hair'], c2=None, c3=None):
        W = {'head': 1}; q = s.hs; H = s.h; B = lambda x, f, z, r, col=c, n=12, m=8: s.ball(H(x, f, z), tuple(k * q for k in r), col, W, n, m)
        if kind == 'shaved': B(0, -.014, .6, (.1265, .1365, .122), c, 16, 10); return
        if kind != 'bald': B(0, -.016, .69, (.129, .137, .103), c, 14, 9)
        B(0, -.034, .5, (.1235, .112, .125), c, 14, 9) # the back and sides
        if kind in ('short', 'side'): B(.03, .055, .93, (.085, .07, .035)); B(-.055, .07, .87, (.05, .045, .03))
        if kind == 'mop': B(-.03, .075, .87, (.08, .055, .045)); B(.05, .07, .85, (.06, .055, .05)); B(0, .0, 1.0, (.1, .1, .04))
        if kind == 'parted':
            for x in (-1, 1): B(x * .058, .055, .8, (.066, .075, .055)); B(x * .108, .01, .55, (.02, .05, .07))
        if kind in ('bun', 'pony', 'long', 'braids'): # a middle parting, drawn back over the ears
            for x in (-1, 1): B(x * .056, .062, .8, (.07, .066, .06)); B(x * .104, .012, .56, (.026, .066, .1))
        if kind == 'bun': B(0, .05, .84, (.1, .07, .05)); B(0, -.145, .78, (.062, .055, .06)); s.strap([H(.05 * math.cos(a), -.145 + .0 * a, .78 + .17 * math.sin(a)) for a in (2 * math.pi * i / 8 for i in range(9))], .014, .008, c2 or C['lali'], W, across=(0, 1, 0))
        if kind == 'pony': B(0, .05, .84, (.1, .07, .05)); s.loft([(H(0, -.13, .72), .03, .03), (H(0, -.175, .62), .044, .04), (H(0, -.18, .35), .04, .036), (H(0, -.16, .05), .012, .012)], c, W, 9); B(0, -.135, .72, (.036, .03, .036), c2 or C['lali'], 9, 6)
        if kind in ('long', 'veil'):
            back = lambda r, i, p: {'head': max(0, min(1, (p[2] - 1.3) / .17)), 'chest': 1 - max(0, min(1, (p[2] - 1.3) / .17))}; top = c if kind == 'long' else c2
            if kind == 'long': B(0, .05, .84, (.1, .07, .05))
            s.loft([(V(0, -.05, 1.62), .125 * q, .09 * q), (V(0, -.068, 1.5), .132, .078), (V(0, -.095, 1.37), .135, .05), (V(0, -.118, 1.22), .11, .03), (V(0, -.125, 1.12), .06, .014)], top, back, 12, axis=(0, 0, 1))
            if kind == 'veil': B(0, -.024, .7, (.143, .149, .118), c2, 14, 9); s.strap([H(math.sin(a) * .143, .0 + math.cos(a) * .105, .72 + .3 * (math.cos(a) - .2)) for a in (-1.5, -1, -.5, 0, .5, 1, 1.5)], .018, .006, c3 or C['glow'], W)
        if kind in ('braids', 'plaits'): # plaits: only what hangs out from under a hat
            if kind == 'braids': B(0, .05, .84, (.1, .07, .05))
            for x in (-1, 1):
                w = lambda r, i, p: {'head': max(.0, min(1, (p[2] - 1.34) / .2)), 'chest': 1 - max(.0, min(1, (p[2] - 1.34) / .2))}
                s.loft([(H(x * .11, -.05, .5), .028, .028), (H(x * .14, -.035, .25), .03, .03), (V(x * .132, .03, 1.39), .024, .024), (V(x * .125, .085, 1.28), .024, .022), (V(x * .122, .1, 1.2), .008, .008)], c, w, 8)
                s.ball(H(x * .133, -.04, .32), (.046, .022, .03), c2, w, 8, 5); s.ball(V(x * .125, .092, 1.255), (.038, .02, .024), c2, w, 8, 5)
        if kind == 'topi': # Dhaka cloth: woven diamonds, higher on one side
            pal = [c2, c2, c3, C['cream'], c3]; n = 20
            rows = [[H(math.cos(a) * r * 1.0, -.008 + math.sin(a) * r * 1.06, z + (.05 * math.cos(a) if k > 2 else 0) + .03 * math.sin(a)) for a in (-2 * math.pi * i / n for i in range(n))] for k, (z, r) in enumerate(((.7, .131), (.77, .133), (.86, .129), (.98, .121), (1.09, .113), (1.13, .082), (1.11, .01)))]
            s.grid([r[::-1] for r in rows], lambda r, i, p: pal[0] if r == 0 or r > 4 else pal[1 + (i + (r % 2) * 2) % 4], W)
        if kind == 'cap': B(0, -.01, .8, (.136, .143, .098), c2, 14, 9); s.loft([(H(0, .1, .79), .1, .012), (H(0, .165, .775), .092, .008), (H(0, .21, .755), .05, .005)], c3 or c2, W, 10, axis=(0, -1, 0))
        if kind == 'beanie': B(0, -.012, .76, (.137, .145, .125), c2, 14, 9); s.loft([(H(0, -.01, .68), .139 * q, .146 * q), (H(0, -.01, .78), .144 * q, .151 * q)], c3, W, 14, axis=(0, 0, 1)); B(0, -.01, 1.24, (.032,) * 3, c3, 9, 6)
        if kind == 'hat': s.loft([(H(0, -.005, .735), .21 * q, .22 * q), (H(0, -.005, .76), .212 * q, .222 * q), (H(0, -.005, .78), .136 * q, .143 * q), (H(0, -.005, 1.02), .118 * q, .124 * q), (H(0, -.005, 1.07), .07 * q, .075 * q)], c2, W, 16, axis=(0, 0, 1)); s.loft([(H(0, -.005, .785), .138 * q, .146 * q), (H(0, -.005, .84), .136 * q, .143 * q)], c3, W, 16, axis=(0, 0, 1))
        if kind == 'paag': # the turban of Mithila, wound, with its crest
            for k in range(4): z = .74 + k * .1; s.loft([(H(0, -.008, z - .05), (.128 - k * .008) * q, (.134 - k * .008) * q), (H(0, -.008, z), (.145 - k * .009) * q, (.152 - k * .009) * q), (H(0, -.008, z + .06), (.128 - k * .012) * q, (.134 - k * .012) * q)], c2 if k % 2 else c3, W, 14, axis=(0, 0, 1))
            s.loft([(H(0, .09, .95), .055, .03), (H(0, .1, 1.15), .05, .018), (H(0, .085, 1.32), .006, .006)], c2, W, 8)
    # ------------------------------------------------ things
    def sash(s, colour, wide=.07, side=1, low=.96, back=True, r=.0):
        k = s.k; f = [V(side * .1, .07 + r, 1.395), V(side * .075, .112 + r, 1.32), V(side * .03, .126 + r, 1.22), V(-side * .04, .118 + r, 1.1), V(-side * .1, .09 + r, low)]
        s.strap(f, wide, .012, colour, trunk, across=(0, -1, 0))
        if back: s.strap([V(p.x, p.y, p.z) * 1 if False else Vector((p.x, -p.y * .98, p.z)) for p in f], wide, .012, colour, trunk, across=(0, 1, 0)); s.strap([Vector((side * .1, -.07 - r, 1.395)), Vector((side * .11, 0, 1.415)), Vector((side * .1, .07 + r, 1.395))], wide, .012, colour, trunk, across=(0, 0, 1))
    def belt(s, colour, z=1.02, tall=.09, r=.012): s.loft([(V(0, 0, z - tall / 2), .152 * s.k + r, .111 + r), (V(0, 0, z + tall / 2), .145 * s.k + r, .106 + r)], colour, trunk, 14, axis=(0, 0, 1))
    def vest(s, colour, to=.9, trim=None):
        """An open waistcoat over the shirt."""
        k = s.k; n = 15; rows = []
        for z, a, b in ((to, .178, .134), (.99, .163, .122), (1.08, .154, .116), (1.18, .166, .124), (1.27, .18, .128), (1.345, .178, .114), (1.39, .124, .092)):
            gap = .42 if z < 1.2 else .42 + (z - 1.2) * 1.2; rows.append([V(math.sin(t) * (a * k + .006), math.cos(t) * (b + .006), z) for t in (gap + (2 * math.pi - 2 * gap) * i / (n - 1) for i in range(n))][::-1])
        s.grid(rows, lambda r, i, p: trim if trim and i in (0, n - 1) else colour, trunk, False)
    def shawl(s, colour, stripe=None): s.loft([(V(0, 0, 1.12), .215 * s.k, .152), (V(0, .0, 1.2), .212 * s.k, .15), (V(0, 0, 1.3), .196 * s.k, .138), (V(0, 0, 1.375), .142, .108), (V(0, .0, 1.425), .085, .08)], (lambda r, i, p: stripe if r in (0, 3) else colour) if stripe else colour, lambda r, i, p: {'chest': .8, 'upperL' if p[0] > 0 else 'upperR': .2} if abs(p[0]) > .12 else {'chest': 1}, 16, axis=(0, 0, 1))
    def scarf(s, colour, tail=True):
        s.loft([(V(0, .005, 1.385), .09, .085), (V(0, .008, 1.415), .098, .094), (V(0, .01, 1.455), .078, .076)], colour, trunk, 12, axis=(0, 0, 1))
        if tail: s.strap([V(.05, .085, 1.4), V(.065, .125, 1.3), V(.068, .13, 1.16)], .065, .014, colour, trunk, across=(0, -1, 0))
    def beads(s, colour, drop=1.2, r=.011, n=15):
        for i in range(n): a = math.pi * (i / (n - 1) * 1.0 - .5); x = math.sin(a) * .07; z = 1.4 - (1.4 - drop) * math.cos(a); s.ball(V(x, lerp(.07, .135, (1.4 - z) / .1), z), (r, r, r), colour if not isinstance(colour, tuple) else colour[i % len(colour)], spine_w(z), 6, 4)
    def pack(s, colour, trim, big=1.0):
        W = {'chest': 1}; b = big
        s.loft([(V(0, -.19 * 1, 1.02 - .1 * (b - 1)), .11 * b, .05), (V(0, -.195, 1.1), .135 * b, .075 * b), (V(0, -.195, 1.28), .13 * b, .075 * b), (V(0, -.18, 1.37 + .1 * (b - 1)), .095 * b, .05 * b)], colour, W, 12, axis=(0, 0, 1)); s.loft([(V(0, -.265 * b ** .6, 1.05), .075, .02), (V(0, -.28 * b ** .6, 1.12), .085, .03), (V(0, -.265 * b ** .6, 1.19), .075, .02)], trim, W, 10, axis=(0, 0, 1))
        for x in (-1, 1): s.strap([V(x * .095, -.13, 1.33), V(x * .105, -.05, 1.405), V(x * .1, .06, 1.38), V(x * .1, .122, 1.27), V(x * .125, .09, 1.13), V(x * .14, -.06, 1.06)], .034, .012, trim, trunk)
    def held(s, f):
        """Something in the right hand: f(part, colour) draws around the palm with the arm as `carry` holds it."""
        f({'handR': 1}, rig.arm_at(-1, .59))
    def book(s, a, b): s.held(lambda W, c: (s.box(c + V(.005, .045, -.03), (.035, .2, .15), a, W), s.box(c + V(.005, .05, -.03), (.027, .2, .142), C['cream'], W), s.box(c + V(-.012, .045, -.03), (.006, .204, .154), b, W)))
    def glass(s): s.held(lambda W, c: (s.loft([(c + V(.0, .03, -.035), .022, .022), (c + V(0, .03, .05), .028, .028)], '#B8743A', W, 9, axis=(0, 0, 1)), s.loft([(c + V(0, .03, .05), .03, .03), (c + V(0, .03, .066), .03, .03)], '#E9DCC4', W, 9, axis=(0, 0, 1))))
    def board(s, a): s.held(lambda W, c: (s.box(c + V(.01, .07, -.02), (.016, .25, .19), a, W), s.box(c + V(.021, .07, -.02), (.006, .22, .165), C['white'], W)))
    def paper(s):
        for n, q in (('L', 1), ('R', -1)):
            c = rig.arm_at(q, .6); W = {f'hand{n}': 1}; s.box(c + V(-q * .085, .035, .03), (.20, .008, .30), '#F1ECDD', W)
            for i in range(5): s.box(c + V(-q * .085, .041, .11 - i * .04), (.15, .004, .012 if i else .03), '#8A8070' if i else C['lali'], W)

def wear(name, skin, wide=1.0, hs=1.0):
    def deco(f): LOOKS[name] = (f, skin, wide, hs); return f
    return deco
LOOKS = {}
STRIPE = lambda a, b: (lambda r, i, p: a if r % 2 else b)

@wear('gurung', '#D09A6C', .9, 1.02)
def _(b): b.shirt('#7A1E3A', .94, bust=.012); b.arms('#7A1E3A', cuff=C['glow']); b.throat(); b.skirt('#2F7D55', hem=.13, out=.21, hemc=C['glow']); b.belt(C['glow'], tall=.11); b.sash(C['lali'], .1); b.beads((C['glow'], C['lali']), 1.17, .013); b.shoes('#3B2A2A'); b.face(tika=C['lali'], lash=True); b.hair('veil', c2='#8E2A4A', c3=C['glow'])
@wear('bahun', '#C68A5A')
def _(b): b.shirt(C['white'], .66, .006, .02); b.legs(C['white'], wide=-.012); b.vest('#2F3550'); b.arms(C['white']); b.throat(); b.collar(C['white']); b.shoes('#2B211E'); b.belt(C['cream'], tall=.07, r=.016); b.face(tika=C['lali']); b.hair('topi', c2='#3A2440', c3=C['lali']); b.book(C['dusk'], C['glow'])
@wear('newar', '#B97A4E', .9, 1.02)
def _(b): b.shirt('#23202B', .94, bust=.012); b.arms('#23202B', .3, cuff=C['lali']); b.throat(); b.skirt('#23202B', hem=.14, out=.205, hemc=C['lali']); b.belt(C['cream'], tall=.13, r=.016); b.sash(C['cream'], .11, -1); b.beads((C['gold'],), 1.2, .012); b.shoes(C['lali'], open_=True); b.face(tika=C['lali'], lash=True); b.hair('bun', c2=C['glow'])
@wear('madhesi', '#946038')
def _(b): b.shirt(C['white'], .56, .01, .03); b.legs('#EFEAE0', wide=.01); b.arms(C['white'], loose=.012); b.throat(); b.scarf(C['lali']); b.strap([V(-.05, .085, 1.4), V(-.065, .13, 1.28), V(-.07, .14, 1.05)], .07, .014, C['lali'], trunk, across=(0, -1, 0)); b.shoes('#5A3A22', open_=True); b.face(mustache=C['hair']); b.hair('paag', c2='#B0242B', c3=C['glow'])
@wear('driver', '#B07448', 1.06)
def _(b): b.shirt('#B8863A', .86, .012); b.legs('#3A3F55'); b.arms('#B8863A', .2, .02); b.throat(); b.collar('#B8863A'); b.scarf(C['lali'], False); b.shoes('#2B211E'); b.face(mustache=C['hair']); b.hair('cap', c2='#2F5BB7', c3='#244688'); b.box(V(.075, .128, 1.25), (.06, .012, .06), '#8A5F22', {'chest': 1})
@wear('chiya', '#B9784C', 1.08)
def _(b): b.shirt('#7A4A2E', .86, .006); b.legs('#4B5480'); b.arms('#8C5636', .3, .01); b.throat(); b.scarf('#C0504D'); b.shoes('#5A3A22', open_=True); b.face(mustache=C['hair']); b.hair('side'); b.glass(); b.strap([V(0, .13, 1.22), V(0, .125, 1.0), V(0, .13, .8), V(0, .135, .62)], .22, .014, C['cream'], cloth_or_trunk, across=(0, -1, 0)); b.belt(C['cream'], tall=.03, r=.014)
@wear('uncle', '#C68A5A', 1.04)
def _(b): b.shirt('#8FA0BC', .84, .01); b.legs('#D9D5C9'); b.vest('#5B6C8C', .87); b.arms('#8FA0BC'); b.throat(); b.collar('#8FA0BC'); b.shoes('#3B2A2A'); b.face('#9A9A9A', '#A8A8A8', True, old=True); b.hair('topi', '#9A9A9A', C['lali'], C['night']); b.paper()
@wear('medal', '#D09A6C', .9, 1.02)
def _(b): b.shirt('#2F5BB7', .88, .004, bust=.012); b.legs('#33406F', tight=.006); b.arms('#2F5BB7', .3, .006); b.throat(); b.collar('#F4F3FC'); b.shoes('#E9E8F8'); b.face(lash=True); b.hair('pony', c2=C['glow']); b.strap([V(-.055, .085, 1.4), V(-.02, .13, 1.27), V(0, .14, 1.2)], .02, .006, C['lali'], trunk, across=(0, -1, 0)); b.strap([V(.055, .085, 1.4), V(.02, .13, 1.27), V(0, .14, 1.2)], .02, .006, C['lali'], trunk, across=(0, -1, 0)); b.loft([(V(0, .138, 1.175), .036, .036), (V(0, .152, 1.175), .036, .036)], C['gold'], {'chest': 1}, 12, axis=(0, -1, 0))
@wear('didi', '#C99064', .93)
def _(b): b.shirt('#3E8E6A', .55, .004, .035, bust=.012); b.legs(C['cream'], wide=.01); b.arms('#3E8E6A'); b.throat(); b.strap([V(-.06, .08, 1.405), V(-.085, .125, 1.28), V(-.09, .125, 1.02)], .07, .012, '#E9DCC4', trunk, across=(0, -1, 0)); b.strap([V(.06, .08, 1.405), V(.085, .125, 1.28), V(.09, .125, 1.02)], .07, .012, '#E9DCC4', trunk, across=(0, -1, 0)); b.shoes('#6B3F27'); b.face(glasses=True, tika=C['lali'], lash=True); b.hair('bun', c2='#3E8E6A'); b.board('#F2C14E')
@wear('schoolboy', '#C48D61', .92, 1.1)
def _(b): b.shirt('#BFD4F2', .9, .004); b.legs('#2E3A63'); b.arms('#BFD4F2', .2, .01); b.throat(); b.collar('#BFD4F2'); b.strap([V(0, .078, 1.39), V(0, .124, 1.28), V(0, .118, 1.06)], .042, .01, '#7A1E2C', trunk, across=(0, -1, 0)); b.belt('#2B211E', tall=.03, r=.007); b.shoes('#1E1A1E'); b.face(); b.hair('mop'); b.pack('#D9622B', '#2E3A63')
@wear('schoolgirl', '#CF9A70', .88, 1.1)
def _(b): b.shirt('#BFD4F2', .94, .003); b.skirt('#2E3A63', hem=.5, out=.24, n=20, folds=.008); [b.shins(n, q, .5, '#F4F3FC' if False else None) for n, q in (('L', 1), ('R', -1))]; [b.loft([(V(q * .09, 0, .08), .042, .042), (V(q * .09, 0, .3), .054, .054), (V(q * .09, 0, .4), .055, .055)], '#F4F3FC', lambda r, i, p, n=n: leg_w(n, p[2]), 8, axis=(0, 0, 1)) for n, q in (('L', 1), ('R', -1))]; b.arms('#BFD4F2', .2, .01); b.throat(); b.collar('#BFD4F2'); b.strap([V(0, .078, 1.39), V(0, .124, 1.28), V(0, .118, 1.08)], .042, .01, '#7A1E2C', trunk, across=(0, -1, 0)); b.shoes('#1E1A1E'); b.face(lash=True); b.hair('braids', c2=C['lali']); b.pack('#3E8E6A', '#1F5B44')
@wear('monk', '#BE8558')
def _(b): b.shirt('#8E2A1E', .94, .006); b.skirt('#8E2A1E', hem=.13, out=.19); b.arms('#8E2A1E', .1, .02); b.throat(); b.shawl('#7A2018'); b.sash(C['glow'], .09, 1, r=.022); b.shoes('#5A3A22', open_=True); b.face('#5A463C'); b.hair('shaved', '#8C6248')
@wear('grandma', '#B98560', 1.0)
def _(b): b.shirt('#5B2A4A', .92, .012); b.arms('#5B2A4A'); b.throat(); b.skirt('#3A2C52', hem=.13, out=.21, hemc='#B9527A'); b.belt(C['cream'], tall=.14, r=.02); b.shawl('#B9A3C9', '#7A5E94'); b.beads((C['lali'], C['gold']), 1.24, .012); b.shoes('#6B3F27'); b.face('#C9C5C4', old=True, tika=C['lali']); b.hair('bun', '#CFCBC8', '#7A5E94')
@wear('trekker', '#E0AC86', 1.02)
def _(b): b.shirt('#E8743B', .84, .014); b.legs('#6F6A55', wide=.004); b.arms('#E8743B', loose=.006, cuff='#3A3F55'); b.throat(); b.collar('#3A3F55'); b.shoes('#7A4A2E', '#E9DCC4'); b.face('#7A4A2E', beard='#7A4A2E'); b.hair('beanie', '#7A4A2E', '#2F7D8C', '#F4F3FC'); b.pack('#2F5BB7', '#F2C14E', 1.32); b.loft([(V(-.17, -.2, 1.0), .05, .05), (V(.17, -.2, 1.0), .05, .05)], '#8FA05A', {'chest': .5, 'spine': .5}, 10)
@wear('office', '#C08A60', 1.0)
def _(b): b.shirt('#F4F3FC', .9); b.legs('#454B5C'); b.vest('#454B5C', .84); b.arms('#454B5C', cuff='#F4F3FC'); b.throat(); b.collar('#F4F3FC'); b.strap([V(0, .078, 1.395), V(0, .126, 1.28), V(0, .12, 1.03)], .05, .008, '#2F5BB7', trunk, across=(0, -1, 0)); b.belt('#2B211E', tall=.03, r=.006); b.shoes('#2B211E'); b.face(glasses=True); b.hair('side'); b.held(lambda W, c: (b.box(c + V(-.005, .03, -.17), (.09, .36, .25), '#5A3A22', W), b.box(c + V(-.005, .03, -.03), (.02, .12, .03), '#2B211E', W)))
@wear('clerk', '#C28B5E', 1.0) # at the bus counter
def _(b): b.shirt('#9CC2F0', .88, .008); b.legs('#33406F'); b.arms('#9CC2F0', .22, .016); b.throat(); b.collar('#7FAAE0'); b.strap([V(0, .078, 1.395), V(0, .128, 1.28), V(0, .122, 1.05)], .045, .008, C['lali'], trunk, across=(0, -1, 0)); b.belt('#2B211E', .98, .04, .01); b.shoes('#2B211E'); b.face(mustache=C['hair'], tika=C['lali']); b.hair('topi', c2='#C9566B', c3=C['cream']); b.box(V(.075, .132, 1.25), (.075, .01, .03), C['gold'], {'chest': 1})
@wear('hoodie', '#CB9468', .98, 1.03)
def _(b): b.shirt('#8DB9F0', .86, .02); b.legs('#3A4A78', wide=.006); b.arms('#8DB9F0', loose=.01, cuff='#6E9BD6'); b.throat(); b.loft([(V(0, -.02, 1.38), .125, .11), (V(0, -.035, 1.43), .118, .11), (V(0, -.06, 1.47), .07, .06)], '#7AA8E4', trunk, 12, axis=(0, 0, 1)); b.belt('#6E9BD6', .88, .05, .026); b.shoes('#F4F3FC', C['lali']); b.face(); b.hair('mop'); b.strap([V(-.035, .1, 1.39), V(-.04, .142, 1.27)], .01, .006, C['white'], trunk, across=(0, -1, 0)); b.strap([V(.035, .1, 1.39), V(.04, .142, 1.25)], .01, .006, C['white'], trunk, across=(0, -1, 0))
@wear('sari', '#C28B5E', .94)
def _(b): b.shirt('#B8324A', .96, .003, bust=.014); b.arms('#B8324A', .17, .004, C['gold']); b.throat(); b.skirt('#D84A5F', hem=.1, out=.2, hemc=C['gold'], folds=.004); b.sash('#D84A5F', .16, 1, .98, r=.012); b.strap([V(.11, -.1, 1.39), V(.115, -.16, 1.25), V(.12, -.17, 1.0), V(.12, -.19, .72)], .2, .012, '#D84A5F', cloth_or_trunk, across=(0, 1, 0)); b.beads((C['leaf'], C['gold']), 1.22, .011); b.shoes(C['gold'], open_=True); b.face(tika=C['lali'], lash=True, lips='#B03A3A'); b.hair('long')
@wear('porter', '#A96F46', 1.02)
def _(b): # a doko, the basket every hill path knows, carried from the forehead
    b.shirt('#6C7F5B', .8, .008); b.legs('#8A7A66', .42, .004); b.arms('#6C7F5B', .3, .008); b.throat(); b.vest('#4A3B33', .88); b.shoes('#5A3A22', open_=True); b.face(mustache=C['hair']); b.hair('topi', c2='#4A5A3A', c3=C['ochre'])
    W = {'chest': 1}; n = 14; b.grid([[V(math.cos(a) * r, -.33 + math.sin(a) * r * .85, z) for a in (-2 * math.pi * i / n for i in range(n))][::-1] for z, r in ((.86, .09), (1.0, .135), (1.16, .175), (1.32, .21), (1.46, .235))], lambda r, i, p: C['woodLt'] if (r + i) % 2 else '#B88A5A', W, True, (True, False))
    for x, f, z, r, c in ((-.08, -.34, 1.48, .12, C['leaf']), (.1, -.3, 1.49, .11, C['leafDk']), (.01, -.42, 1.5, .1, '#7FAE62'), (.02, -.28, 1.53, .08, C['glow'])): b.ball(V(x, f, z), (r, r, r * .8), c, W, 8, 5)
    for x in (-1, 1): b.strap([b.h(x * .02, .145, .74), b.h(x * .11, .06, .72), b.h(x * .15, -.06, .6), V(x * .17, -.24, 1.35)], .035, .008, C['cream'], lambda r, i, p: {'head': 1} if p[2] > 1.55 else {'chest': 1})

# What the four may wear instead of their own people's clothes, chosen in the office: <who>_school and <who>_trek. They go into
# outfits.glb, fetched only by a student who wears one. Faces, skin and build stay theirs.
WHO = { # skin, wide, head, girl, face, hair at school, hair on the trail, jacket, trim
    'gurung': ('#D09A6C', .9, 1.02, True, dict(tika=C['lali'], lash=True), ('braids', dict(c2=C['lali'])), ('beanie', dict(c2='#8E2A4A', c3=C['glow'])), '#B8324A', '#7A1E3A'),
    'bahun': ('#C68A5A', 1.0, 1.0, False, dict(tika=C['lali']), ('topi', dict(c2='#3A2440', c3=C['lali'])), ('beanie', dict(c2='#2F3550', c3='#F2C14E')), '#2F5BB7', '#2F3550'),
    'newar': ('#B97A4E', .9, 1.02, True, dict(tika=C['lali'], lash=True), ('pony', dict(c2=C['lali'])), ('bun', dict(c2=C['glow'])), '#2F7D8C', '#1F4F5A'),
    'madhesi': ('#946038', 1.0, 1.0, False, dict(mustache=C['hair']), ('side', {}), ('cap', dict(c2='#E8743B', c3='#3A3F55')), '#E8A33B', '#3A3F55')}
def school(b, girl, face, hair, jacket, trim): # the sky-blue shirt and navy of the village's own school
    b.shirt('#BFD4F2', .94 if girl else .9, .003)
    if girl:
        b.skirt('#2E3A63', hem=.46, out=.23, n=20, folds=.008)
        for n, q in (('L', 1), ('R', -1)): b.shins(n, q, .5); b.loft([(V(q * .09, 0, .08), .042, .042), (V(q * .09, 0, .3), .054, .054), (V(q * .09, 0, .4), .055, .055)], '#F4F3FC', lambda r, i, p, n=n: leg_w(n, p[2]), 8, axis=(0, 0, 1))
    else: b.legs('#2E3A63'); b.belt('#2B211E', tall=.03, r=.007)
    b.arms('#BFD4F2', .2, .01); b.throat(); b.collar('#BFD4F2'); b.strap([V(0, .078, 1.39), V(0, .124, 1.28), V(0, .118, 1.07)], .042, .01, '#7A1E2C', trunk, across=(0, -1, 0))
    b.shoes('#1E1A1E'); b.face(**face); b.hair(hair[0], **hair[1]); b.pack(jacket, trim)
def trek(b, girl, face, hair, jacket, trim): # a warm jacket, walking trousers and boots, and a bigger pack
    b.shirt(jacket, .84, .014, bust=.01 if girl else 0.0); b.legs('#6F6A55' if not girl else '#4A4F63', wide=.002, tight=.0); b.arms(jacket, loose=.006, cuff=trim); b.throat(); b.scarf(C['cream'], False); b.belt(trim, .95, .05, .018)
    b.strap([V(0, .085, 1.36), V(0, .142, 1.26), V(0, .136, .97)], .016, .006, C['cream'], trunk, across=(0, -1, 0))
    b.shoes('#7A4A2E', '#E9DCC4'); b.face(**face); [b.hair('plaits', c2=C['glow']) for _ in range(girl and hair[0] == 'beanie')]; b.hair(hair[0], **hair[1]); b.pack(trim, C['glow'], 1.2); b.loft([(V(-.16, -.2, 1.0), .045, .045), (V(.16, -.2, 1.0), .045, .045)], '#8FA05A', {'chest': .5, 'spine': .5}, 10)
for who, (skin, wide, hs, girl, face, at_school, on_trail, jacket, trim) in WHO.items():
    for kind, dress, hair in (('school', school, at_school), ('trek', trek, on_trail)):
        wear(f'{who}_{kind}', skin, wide, hs)(lambda b, d=dress, a=(girl, face, hair, jacket, trim): d(b, *a))

def cloth_or_trunk(r, i, p): return cloth_w(r, i, p) if p[2] < .95 else spine_w(p[2])

def build():
    common.fresh(); o = rig.skeleton(); mat = common.material('MAT_Folk'); out = []
    for name, (f, skin, wide, hs) in LOOKS.items():
        b = Body(skin, wide, hs); f(b); me = b.mesh(name); me.data.materials.append(mat); me.parent = o; out.append(me)
        low = me.copy(); low.data = me.data.copy(); low.name = f'{name}_far'; bpy.context.scene.collection.objects.link(low); m = low.modifiers.new('far', 'DECIMATE'); m.ratio = .3; bpy.context.view_layer.objects.active = low; bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.ops.object.modifier_apply(modifier='far'); low.data.validate(); low.parent = o; out.append(low)
        for k in (me, low): a = k.modifiers.new('Folk', 'ARMATURE'); a.object = o
    rig.animate(o); return o, out

def portraits():
    """The four in each of their clothes, standing as they do in the valley: client/public/images/characters/<who>_<clothes>.webp, for the office."""
    sc = bpy.context.scene; cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.0; cam.location = V(0, 6, .93); cam.rotation_euler = (math.pi / 2, 0, math.pi if V(0, 1, 0).y > 0 else 0)
    o = next(x for x in bpy.data.objects if x.type == 'ARMATURE'); turned = o.rotation_euler.z; o.rotation_euler.z += .3; sc.frame_set(12); folk = [m for m in bpy.data.objects if m.type == 'MESH']; before = {m: m.hide_render for m in folk}
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'VERTEX'; sc.display.shading.show_specular_highlight = False; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = .55; sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 260, 440, 100; sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 82
    for who in WHO:
        for kind in ('own', 'school', 'trek'):
            for m in folk: m.hide_render = m.name != (who if kind == 'own' else f'{who}_{kind}')
            sc.render.filepath = os.path.join(HERE, '..', '..', 'client', 'public', 'images', 'characters', f'{who}_{kind}.webp'); bpy.ops.render.render(write_still=True)
    for m, h in before.items(): m.hide_render = h
    o.rotation_euler.z = turned; bpy.data.objects.remove(cam)

if __name__ == '__main__':
    o, out = build()
    for m in out: m.data.calc_loop_triangles()
    print('TRIS', {m.name: len(m.data.loop_triangles) for m in out})
    bpy.context.scene['pace'] = [*rig.WALK, *rig.RUN]; o['walk'] = rig.WALK[0]; o['run'] = rig.RUN[0]; o['weary'] = rig.WEARY[0]
    for m in out: m.hide_render = m.name.endswith('_far')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'people.blend'))
    for m in out: m.hide_render = False
    common.export(os.path.join(HERE, '..', '..', 'client', 'public', 'models', 'people.glb'), [o, *(m for m in out if '_' not in m.name.removesuffix('_far'))], True)
    common.export(os.path.join(HERE, '..', '..', 'client', 'public', 'models', 'outfits.glb'), [o, *(m for m in out if '_' in m.name.removesuffix('_far'))], True, clips=False)
    portraits()
