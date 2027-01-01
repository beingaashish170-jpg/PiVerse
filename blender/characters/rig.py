"""The one skeleton everybody shares, and how it moves. Feet are placed on the ground and the legs follow (inverse kinematics), so nobody slides."""
import bpy, math
from mathutils import Matrix, Vector
from common import V

S38, C38 = math.sin(math.radians(38)), math.cos(math.radians(38))
def arm_at(side, t): return Vector((side * (.165 + S38 * t), 0, 1.365 - C38 * t))
UP, FORE, THIGH, SHIN = .265, .235, .41, .405
HEAD = {'hips': V(0, 0, .92), 'spine': V(0, 0, 1.03), 'chest': V(0, 0, 1.18), 'neck': V(0, 0, 1.40), 'head': V(0, 0, 1.47)}
TAIL = {'hips': HEAD['spine'], 'spine': HEAD['chest'], 'chest': HEAD['neck'], 'neck': HEAD['head'], 'head': V(0, 0, 1.75)}
UNDER = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
for n, s in (('L', 1), ('R', -1)):
    a = lambda t: arm_at(s, t)
    HEAD.update({f'upper{n}': a(0), f'fore{n}': a(UP), f'hand{n}': a(UP + FORE), f'thigh{n}': V(s * .092, 0, .90), f'shin{n}': V(s * .092, 0, .49), f'foot{n}': V(s * .092, 0, .085)})
    TAIL.update({f'upper{n}': a(UP), f'fore{n}': a(UP + FORE), f'hand{n}': a(.66), f'thigh{n}': V(s * .092, 0, .49), f'shin{n}': V(s * .092, 0, .085), f'foot{n}': V(s * .092, .15, .03)})
    UNDER.update({f'upper{n}': 'chest', f'fore{n}': f'upper{n}', f'hand{n}': f'fore{n}', f'thigh{n}': 'hips', f'shin{n}': f'thigh{n}', f'foot{n}': f'shin{n}'})

def skeleton():
    d = bpy.data.armatures.new('Folk'); o = bpy.data.objects.new('Folk', d); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    for b in HEAD: e = d.edit_bones.new(b); e.head, e.tail = HEAD[b], TAIL[b]; e.roll = 0
    for b, p in UNDER.items():
        if p: d.edit_bones[b].parent = d.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in o.pose.bones: b.rotation_mode = 'QUATERNION'
    return o

def turn(pitch=0, yaw=0, roll=0):
    """Degrees: forward, to the left, leaning to the left."""
    r = math.radians; return Matrix.Rotation(r(yaw), 3, 'Z') @ Matrix.Rotation(r(pitch), 3, 'X') @ Matrix.Rotation(r(roll), 3, 'Y')
def onto(a, b): return Vector(a).normalized().rotation_difference(Vector(b).normalized()).to_matrix()
def joint(a, b, l1, l2, hint):
    """Where the knee or the elbow goes."""
    d = b - a; n = min(d.length, (l1 + l2) * .9985); u = d.normalized(); h = (hint - u * hint.dot(u)).normalized(); k = (l1 * l1 - l2 * l2 + n * n) / (2 * n)
    return a + u * k + h * math.sqrt(max(0, l1 * l1 - k * k)), a + u * n

# A pose: every value a tuple, so that two poses can be mixed.
# hip: offset (left, forward, up). hr, sp, ch, nk, hd: turns. upL.. foreL: directions (outward, forward, up) in the chest's space.
# haL: a place for the left wrist (left, forward, up) and how much it counts. ftL: the ankle (left, forward, up), the pitch of the foot and how far it points outward.
STAND = dict(hip=(0, 0, -.006), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), nk=(0, 0, 0), hd=(0, 0, 0), upL=(.2, -.03, -1), upR=(.2, -.03, -1), foreL=(.1, .2, -1), foreR=(.1, .2, -1), haL=(.3, .2, 1, 0), haR=(-.3, .2, 1, 0), hnL=(0, 0, 0), hnR=(0, 0, 0), ftL=(.1, 0, .085, 0, 9), ftR=(-.1, -.0, .085, 0, 9))
def put(base=STAND, **k): return {**base, **k}
def mix(a, b, t): return {k: tuple(x + (y - x) * t for x, y in zip(a[k], b[k])) for k in a}

def solve(p):
    R, P = {}, {}
    def at(b): P[b] = P[UNDER[b]] + R[UNDER[b]] @ (HEAD[b] - HEAD[UNDER[b]])
    P['hips'] = HEAD['hips'] + V(*p['hip']); R['hips'] = turn(*p['hr'])
    for b, k in (('spine', 'sp'), ('chest', 'ch'), ('neck', 'nk'), ('head', 'hd')): at(b); R[b] = R[UNDER[b]] @ turn(*p[k])
    for n, s in (('L', 1), ('R', -1)):
        rest = Vector((s * S38, 0, -C38)); at(f'upper{n}')
        o, f, u = p[f'up{n}']; d1 = R['chest'] @ V(s * o, f, u).normalized(); o, f, u = p[f'fore{n}']; d2 = R['chest'] @ V(s * o, f, u).normalized()
        *w, k = p[f'ha{n}']
        if k > 0:
            e, h = joint(P[f'upper{n}'], V(*w), UP, FORE, V(s * .55, -.35, -1)); i1, i2 = (e - P[f'upper{n}']).normalized(), (h - e).normalized(); d1, d2 = d1.lerp(i1, k).normalized(), d2.lerp(i2, k).normalized()
        R[f'upper{n}'] = onto(rest, d1); at(f'fore{n}'); R[f'fore{n}'] = onto(rest, d2); at(f'hand{n}'); R[f'hand{n}'] = R[f'fore{n}'] @ turn(*p[f'hn{n}'])
        x, f, z, pitch, out = p[f'ft{n}']; at(f'thigh{n}'); hint = V(s * math.sin(math.radians(out)) * .6, 1, 0)
        knee, ankle = joint(P[f'thigh{n}'], V(x, f, z), THIGH, SHIN, hint); down = Vector((0, 0, -1))
        R[f'thigh{n}'] = onto(down, knee - P[f'thigh{n}']); at(f'shin{n}'); R[f'shin{n}'] = onto(down, ankle - knee); at(f'foot{n}'); R[f'foot{n}'] = turn(pitch, s * out)
    return R, P

def key(o, p, frame):
    R, P = solve(p); B = o.data.bones; M = {}
    for b in HEAD:
        rest = B[b].matrix_local; M[b] = Matrix.Translation(P[b]) @ (R[b] @ rest.to_3x3()).to_4x4(); up = UNDER[b]
        base = M[up] @ B[up].matrix_local.inverted() @ rest if up else rest
        m = base.inverted() @ M[b]; q = m.to_quaternion(); pb = o.pose.bones[b]
        if frame and pb.rotation_quaternion.dot(q) < 0: q.negate()
        pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=frame, group=b)
        if b == 'hips': pb.location = m.to_translation(); pb.keyframe_insert('location', frame=frame, group=b)

# ---------------------------------------------------------------- the clips: seconds, and the pose at a time from 0 to 1
T = 2 * math.pi
sin = lambda x: math.sin(T * x); cos = lambda x: math.cos(T * x)
ease = lambda k: (k := max(0, min(1, k))) * k * (3 - 2 * k)
def bump(t, a, b, c, d): return ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)))

def gait(t, speed, secs, duty, ahead, strike, push, lift, wide=.085):
    """One foot through a stride: on the ground it goes back exactly as fast as the body goes on."""
    t %= 1; way = speed * secs * duty
    def ground(k):
        f = ahead - way * k; a = strike * (1 - ease(k / .2)); b = push * ease((k - .55) / .45) ** 1.3
        pitch, px = (-a, -.06) if a > b else (b, .105); r = math.radians(pitch); y, z = -px, .085 # the ankle, seen from the heel or the ball
        return f + px + y * math.cos(r) + z * math.sin(r), z * math.cos(r) - y * math.sin(r), pitch
    if t < duty: f, z, pitch = ground(t / duty)
    else:
        k = (t - duty) / (1 - duty); a, b = ground(1), ground(0); m = k * k * (3 - 2 * k); dv = speed * secs * (1 - duty) * .55
        f = a[0] + (b[0] - a[0]) * m - dv * (k * (1 - k) ** 2 - k * k * (1 - k) * .6); z = a[1] + (b[1] - a[1]) * m + lift * math.sin(math.pi * min(1, k * 1.12)) ** 1.2 * (1 if k < .9 else max(0, (1 - k) / .1)); pitch = a[2] + (b[2] - a[2]) * ease(k * 1.15) + 8 * math.sin(math.pi * k)
    return f, z, pitch
WALK, RUN = (1.25, .98), (3.7, .66)

def walk(t):
    p = put(hip=(cos(t - .31) * .017, 0, -.034 - .016 * math.cos(2 * T * (t - .05))), hr=(2, -5 * cos(t), 2.2 * sin(t - .06)), sp=(1, 4 * cos(t), -1.5 * sin(t - .06)), ch=(1, 5 * cos(t), -1 * sin(t)), nk=(-1, -2 * cos(t), 0), hd=(-2, -2 * cos(t), 0))
    for n, s, o in (('L', 1, 0), ('R', -1, .5)):
        f, z, a = gait(t + o, *WALK, .62, .335, 16, 40, .055); p[f'ft{n}'] = (s * .078, f, z, a, 7); w = cos(t + o)
        p[f'up{n}'] = (.17, -.04 - .36 * w, -1); p[f'fore{n}'] = (.05, .2 - .36 * w + .1 * (1 - w), -1)
    return p
def run(t):
    p = put(hip=(cos(t - .18) * .012, 0, -.055 - .035 * math.cos(2 * T * (t - .16))), hr=(9, -8 * cos(t), 0), sp=(3, 6 * cos(t), 0), ch=(2, 9 * cos(t), 0), nk=(-5, -3 * cos(t), 0), hd=(-6, -4 * cos(t), 0))
    for n, s, o in (('L', 1, 0), ('R', -1, .5)):
        f, z, a = gait(t + o, *RUN, .34, .36, 6, 46, .25); p[f'ft{n}'] = (s * .07, f, z, a, 5); w = cos(t + o)
        p[f'up{n}'] = (.34, -.2 - .6 * w, -.85); p[f'fore{n}'] = (-.02, .85 - .45 * w, .12 - .42 * w)
    return p
def idle(t):
    w = sin(t); b = sin(2 * t)
    return put(hip=(.012 * w, 0, -.012 + .002 * b), hr=(0, 0, 1.4 * w), sp=(.6 * b, 0, -1.2 * w), ch=(.8 * b, 2 * sin(t - .1), -.3 * w), nk=(0, 3 * sin(t + .2), 0), hd=(1 + .8 * b, 7 * bump(t, .2, .35, .5, .62) - 5 * bump(t, .68, .78, .88, .97), 0), upL=(.2 + .01 * b, -.03, -1), upR=(.2 + .01 * b, -.02, -1), ftL=(.105, .02, .085, 0, 11), ftR=(-.1, -.03, .085, 0, 12))
def look(t): # taking in a building or a notice board: hands behind the back, the head wanders
    p = idle(t); k = bump(t, .05, .2, .42, .55); m = bump(t, .55, .7, .88, .98)
    return put(p, hd=(-9 - 6 * k + 4 * m, 16 * k - 15 * m, 3 * k), nk=(-4, 6 * k - 6 * m, 0), haL=(.03, -.17, .93, 1), haR=(-.03, -.19, .95, 1), ch=(-2, 0, 0))
def talk(t):
    a = bump(t, .02, .1, .24, .32); b = bump(t, .36, .46, .6, .68); c = bump(t, .72, .78, .9, .98); p = idle(t)
    return put(p, hd=(2 + 5 * math.sin(T * t * 4) * (a + c) * .6, 6 * b - 4 * a, 3 * sin(2 * t)), ch=(1.5 * b, 5 * a - 5 * b, 0), upR=(.25 + .1 * a, .1 + .35 * a + .2 * b, -1), foreR=(.15 + .35 * a - .2 * b, .3 + .9 * a + .6 * b + .5 * c, -1 + 1.25 * a + .9 * b + .6 * c + .18 * math.sin(T * t * 5) * a), upL=(.22, .02 + .35 * b + .1 * c, -1), foreL=(.12 + .35 * b, .25 + .9 * b + .4 * c, -1 + 1.15 * b + .5 * c + .15 * math.sin(T * t * 6) * b))
def wave(t): return put(idle(0), hd=(-2, 0, 4), ch=(0, 0, 3), upR=(.75, .12, .5), foreR=(.15 + .36 * sin(t), .2, 1), hnR=(0, 0, 10 * sin(t - .1)))
def cheer(t):
    j = max(0, sin(t)) * .1; c = max(0, -sin(t)) * .07
    return put(hip=(0, 0, j - c - .01), sp=(-3, 0, 0), ch=(-5, 0, 0), hd=(-9, 0, 0), upL=(.5, .15, .95), upR=(.5, .15, .95), foreL=(.15 + .1 * sin(t), .1, 1), foreR=(.15 + .1 * sin(t), .1, 1), ftL=(.13, 0, .085 + j * .9, 22 * j / .1, 10), ftR=(-.13, 0, .085 + j * .9, 22 * j / .1, 10))
def reach(t): # handing something over a counter: money, a glass, a packet
    k = bump(t, .08, .25, .42, .55); m = bump(t, .5, .64, .8, .95); p = idle(t)
    return put(p, sp=(5 * k, 0, 0), ch=(4 * k, 8 * k - 6 * m, 0), hd=(6 * k + 8 * m, 0, 0), haR=(-.14, .2 + .27 * k, .98 + .17 * k + .05 * m, max(k, m * .8)), haL=(.1, .22, 1.02, m * .9))
def pray(t):
    b = ease(bump(t, .2, .4, .62, .82)); g = bump(t, .0, .01, .99, 1) * 0 + 1
    return put(idle(0), hip=(0, -.05 * b, -.012), hr=(9 * b, 0, 0), sp=(9 * b, 0, 0), ch=(5 * b, 0, 0), nk=(5 * b, 0, 0), hd=(8 + 9 * b, 0, 0), haL=(.022, .235 + .10 * b, 1.21 - .1 * b, g), haR=(-.022, .235 + .10 * b, 1.21 - .1 * b, g), hnL=(-52, 0, 8), hnR=(-52, 0, -8), ftL=(.075, 0, .085, 0, 5), ftR=(-.075, 0, .085, 0, 5))
SEAT = put(hip=(0, 0, -.205), hr=(-7, 0, 0), sp=(6, 0, 0), ch=(4, 0, 0), hd=(0, 0, 0), ftL=(.12, .37, .085, 0, 8), ftR=(-.12, .34, .085, 0, 8), haL=(.13, .27, .86, 1), haR=(-.13, .26, .86, 1))
def sit(t): b = sin(2 * t); return put(SEAT, ch=(4 + .8 * b, 3 * sin(t), 0), hd=(1, 14 * bump(t, .1, .25, .42, .55) - 12 * bump(t, .6, .72, .85, .96), 0))
def sitdown(t):
    k = ease(t); d = math.sin(math.pi * k); p = mix(idle(0), sit(0), k); return put(p, sp=(p['sp'][0] + 20 * d, 0, 0), hd=(p['hd'][0] - 8 * d, 0, 0), hip=(0, .05 * d, p['hip'][2]), ftL=(.11, .37 * ease(t * 1.25), .085 + .03 * math.sin(math.pi * min(1, t * 1.25)), 0, 9), ftR=(-.11, .34 * ease(t * 1.25 - .2), .085 + .03 * math.sin(math.pi * max(0, min(1, t * 1.25 - .2))), 0, 9))
def drink(t):
    k = bump(t, .25, .38, .5, .62); p = sit(t); return put(p, haR=(-.1 + .05 * k, .25 - .03 * k, .98 + .30 * k, 1), hnR=(-20 - 35 * k, 0, 0), hd=(3 - 9 * k, 9 * bump(t, .7, .8, .9, .98), 0))
def read(t): # the newspaper, held open in both hands
    return put(SEAT, haL=(.2, .36, .98, 1), haR=(-.2, .36, .98 + .012 * sin(t), 1), hnL=(-35, 0, 0), hnR=(-35, 0, 0), nk=(6, 0, 0), hd=(10 + 2 * sin(t), 7 * sin(t), 0), ch=(4 + .7 * sin(2 * t), 0, 0))
def drive(t):
    a = 10 * sin(t) + 5 * sin(2 * t); r = math.radians(a); return put(SEAT, haL=(.19 * math.cos(r), .46, .82 + .19 * math.sin(r), 1), haR=(-.19 * math.cos(r), .46, .82 - .19 * math.sin(r), 1), hd=(0, 1.2 * a, 0), ftR=(-.14, .5, .12, -18, 6), ftL=(.14, .44, .1, -8, 6))
def pivot(t): # turning on the spot: small steps
    p = put(idle(0), hip=(.02 * cos(t - .25), 0, -.02)); 
    for n, s, o in (('L', 1, 0), ('R', -1, .5)): u = max(0, sin(t + o)); p[f'ft{n}'] = (s * .1, .01, .085 + .05 * u, 10 * u, 10)
    return p
def carry(t): return put(idle(0), upR=(.16, .12, -1), foreR=(-.12, 1, -.1))

# the exam story: one student, a bad paper, and a light. The paper is in the right hand all the way through.
WEARY = (.78, 1.3)
def weary(t): # no spring in the step, the eyes on the road, the paper hanging
    p = put(hip=(cos(t - .31) * .022, 0, -.045 - .01 * math.cos(2 * T * (t - .05))), hr=(3, -3 * cos(t), 2.4 * sin(t - .06)), sp=(5, 2 * cos(t), -1.5 * sin(t - .06)), ch=(8, 3 * cos(t), -1 * sin(t)), nk=(9, 0, 0), hd=(15 + 2 * sin(2 * t), 3 * sin(t - .1), 2 * sin(t)))
    for n, s, o in (('L', 1, 0), ('R', -1, .5)):
        f, z, a = gait(t + o, *WEARY, .68, .3, 9, 30, .03); p[f'ft{n}'] = (s * .085, f, z, a, 9); w = cos(t + o) * (1 if s > 0 else .45)
        p[f'up{n}'] = (.14, .02 - .16 * w, -1); p[f'fore{n}'] = (.02, (.16 if s > 0 else .42) - .16 * w, -1)
    return p
SLUMP = put(hip=(.018, 0, -.03), hr=(1, 0, 1.6), sp=(5, 0, -1), ch=(8, 0, 0), nk=(9, 0, 0), hd=(17, -5, 0), ftL=(.1, .03, .085, 0, 12), ftR=(-.1, -.04, .085, 0, 14))
def ponder(t): # the mark, again: held in front of him, and a slow shake of the head
    b = sin(2 * t); k = bump(t, .5, .6, .8, .92)
    return put(SLUMP, ch=(8 + .8 * b, 0, 0), hd=(19, -4 + 7 * k * math.sin(T * t * 6), 2), haR=(-.1, .27, 1.02 + .006 * b, 1), hnR=(-24, 0, 0), haL=(.13, .25, 1.03 + .006 * b, .96), hnL=(-20, 0, 0))
def despair(t): # why: the face to the sky, the free hand open; then the hand to the brow
    a = bump(t, .04, .2, .42, .54); b = bump(t, .56, .68, .9, .99); w = sin(2 * t)
    return put(SLUMP, sp=(5 - 8 * a + 2 * b, 0, 0), ch=(8 - 15 * a + 3 * b + .7 * w, 4 * a, 0), nk=(9 - 15 * a + 4 * b, 0, 0), hd=(17 - 32 * a + 8 * b, -5 + 9 * a + 5 * b * math.sin(T * t * 5), 3 * b),
               haL=(.34 * a + .06 * b + .2 * (1 - a - b), .3 * a + .185 * b + .1 * (1 - a - b), 1.16 * a + 1.5 * b + .9 * (1 - a - b), max(a, b)), hnL=(-30 * a + 30 * b, 0, 0), upR=(.17 + .1 * a, .02 + .12 * a, -1), foreR=(.05 + .15 * a, .4 + .35 * a, -1 + .25 * a))
def behold(t): # the light: he straightens, a hand against the brightness, then lets it sink
    k = 1 - bump(t, .55, .7, .92, 1); w = sin(2 * t)
    return put(idle(0), sp=(-3, 0, 0), ch=(-6 + .8 * w, 0, 0), nk=(-5, 0, 0), hd=(-15 + .8 * w, 3 * sin(t), 0), haL=(.12 + .16 * (1 - k), .31 - .1 * (1 - k), 1.56 - .6 * (1 - k), .97), hnL=(20 * k, 0, 0), upR=(.17, .06, -1), foreR=(.06, .5, -1))
def offer(t): # the ticket, held out over the counter until it is taken
    w = sin(2 * t); return put(idle(0), sp=(5, 0, 0), ch=(4 + .5 * w, 6, 0), hd=(3 + .8 * w, 4 * sin(t), 0), haR=(-.1, .46, 1.14 + .004 * w, 1), hnR=(-14, 0, 0))

CLIPS = {'weary': (WEARY[1], weary), 'ponder': (6, ponder), 'despair': (8, despair), 'behold': (6, behold), 'offer': (4, offer),
         'idle': (4, idle), 'look': (5, look), 'walk': (WALK[1], walk), 'run': (RUN[1], run), 'turn': (.8, pivot), 'talk': (5, talk), 'wave': (.9, wave), 'cheer': (.9, cheer), 'reach': (3.5, reach), 'pray': (5, pray),
         'sitdown': (1.1, sitdown), 'sit': (5, sit), 'drink': (5, drink), 'read': (4, read), 'drive': (4, drive), 'carry': (.2, carry)}
FPS = 20
def animate(o):
    bpy.context.scene.render.fps = FPS; o.animation_data_create()
    for name, (secs, f) in CLIPS.items():
        act = bpy.data.actions.new(name); act.use_fake_user = True; o.animation_data.action = act; n = round(secs * FPS)
        for i in range(n + 1): key(o, f(i / n), i)
        for s in act.slots: s.name_display = 'Folk'
    o.animation_data.action = bpy.data.actions['idle']
