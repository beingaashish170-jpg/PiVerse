"""What every PiVerse Blender script shares. Blender is z up; people and vehicles face -y, which glTF turns into +z, the way the app expects."""
import bpy, math
from mathutils import Vector

def lin(h):
    h = h.lstrip('#')
    return tuple((c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))

def V(x, f, z):
    """Left, forward, up: how one thinks about a person or a bus."""
    return Vector((x, -f, z))

# the valley's own colours (client/src/world/kit.ts)
C = dict(sky='#8DB9F0', snow='#F4F3FC', peach='#F5B69E', night='#17205A', glow='#FFB534', lali='#D32F37', dusk='#3D4BA0', wood='#6B4530', woodDk='#45291C', woodLt='#9A6A45',
         stone='#A9A6B0', stoneDk='#85828F', stoneLt='#C9C5CC', ochre='#D9A05B', cream='#F7EBD3', leaf='#6FA05A', leafDk='#557F48', gold='#E9B23C', hair='#1F1A1E', white='#FBFAF6')

class Shape:
    """Parts with their colours (and bones), gathered into one mesh."""
    def __init__(s): s.v, s.f, s.c, s.w = [], [], [], []
    def grid(s, rows, colour, weigh, close=True, cap=(True, True)):
        """Rows of points, each the same length, skinned into a surface. `colour` and `weigh`: one value, or f(row, i, point)."""
        base, n = len(s.v), len(rows[0])
        for r, row in enumerate(rows):
            for i, p in enumerate(row):
                s.v.append(Vector(p)); s.c.append(lin(colour(r, i, p) if callable(colour) else colour)); s.w.append(weigh(r, i, p) if callable(weigh) else weigh)
        for r in range(len(rows) - 1):
            for i in range(n if close else n - 1):
                a, b = base + r * n + i, base + r * n + (i + 1) % n
                s.f.append((a, b, b + n, a + n))
        if close:
            if cap[0]: s.f.append(tuple(base + i for i in reversed(range(n))))
            if cap[1]: s.f.append(tuple(base + (len(rows) - 1) * n + i for i in range(n)))
    def loft(s, rings, colour, weigh, n=10, cap=(True, True), axis=None):
        """A body through rings (centre, across, deep). Without `axis` every ring lies square to the way it goes."""
        rows = []
        for k, (c, a, b) in enumerate(rings):
            c = Vector(c)
            if axis is None:
                d = (Vector(rings[min(k + 1, len(rings) - 1)][0]) - Vector(rings[max(k - 1, 0)][0])).normalized()
                u = Vector((1, 0, 0)); u = (u - d * u.dot(d)); u = u.normalized() if u.length > .2 else (Vector((0, 0, 1)) - d * d.z).normalized()
            else: d, u = Vector(axis).normalized(), Vector((1, 0, 0))
            w = d.cross(u).normalized()
            rows.append([c + u * math.cos(t) * a + w * math.sin(t) * b for t in (2 * math.pi * i / n for i in range(n))])
        s.grid(rows, colour, weigh, True, cap)
    def ball(s, c, r, colour, weigh, n=12, m=8, cut=(0, 1)):
        """An egg: r = (across, deep, high). `cut` keeps a slice of it, from the bottom (0) to the top (1)."""
        c = Vector(c); rows = []
        for k in range(m + 1):
            a = math.pi * (cut[0] + (cut[1] - cut[0]) * k / m); q = max(1e-4, math.sin(a))
            rows.append([c + Vector((math.cos(t) * q * r[0], math.sin(t) * q * r[1], -math.cos(a) * r[2])) for t in (2 * math.pi * i / n for i in range(n))])
        s.grid(rows, colour, weigh, True, (cut[0] > 0, cut[1] < 1))
    def box(s, c, size, colour, weigh, turn=None, taper=1.0):
        c = Vector(c); x, y, z = (k / 2 for k in size); pts = [Vector((a * x * (taper if h > 0 else 1), b * y * (taper if h > 0 else 1), h * z)) for h in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        if turn: pts = [turn @ p for p in pts]
        for quad in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            base = len(s.v)
            for i in quad: s.v.append(c + pts[i]); s.c.append(lin(colour)); s.w.append(weigh)
            s.f.append((base, base + 1, base + 2, base + 3))
    def strap(s, pts, wide, thick, colour, weigh, across=None):
        """A band of cloth along points: sashes, straps, garlands."""
        rows = []
        for k, p in enumerate(pts):
            p = Vector(p); d = (Vector(pts[min(k + 1, len(pts) - 1)]) - Vector(pts[max(k - 1, 0)])).normalized()
            out = Vector((p.x, p.y, 0)).normalized() if across is None else Vector(across); side = d.cross(out).normalized(); out = side.cross(d).normalized()
            rows.append([p + side * wide / 2 + out * 0, p + side * wide / 2 + out * thick, p - side * wide / 2 + out * thick, p - side * wide / 2 + out * 0])
        s.grid(rows, colour, weigh)
    def mesh(s, name, smooth=50):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, c in enumerate(s.c): col.data[i].color = (*c, 1)
        me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
        me.validate(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(smooth))
        if s.w and s.w[0] is not None:
            groups = {}
            for i, w in enumerate(s.w):
                for b, k in w.items():
                    if k > .004: groups.setdefault(b, {}).setdefault(round(k, 3), []).append(i)
            for b, l in groups.items():
                g = ob.vertex_groups.new(name=b)
                for k, idx in l.items(): g.add(idx, k, 'REPLACE')
        return ob

def material(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree
    bsdf = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; t.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = k.get('rough', .85)
    return m

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def export(path, objects, animated=False, clips=True):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=not animated, export_yup=True, export_texcoords=False, export_tangents=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False,
        export_materials='EXPORT', export_extras=True, export_animations=animated and clips, export_cameras=False, export_lights=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=13, export_draco_normal_quantization=9, export_draco_color_quantization=9, export_draco_generic_quantization=10,
        **(dict(export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True, export_skins=True, export_influence_nb=4, export_anim_slide_to_zero=True, export_reset_pose_bones=True) if animated else {}))
