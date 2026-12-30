"""Shared Blender helpers for Hollowbright: organic meshes, vertex paint, rigs, animation, export.

Vertex colour carries everything the game shader needs: rgb = linear paint, a = how much it glows.
Characters face -Y; +rx on a spine leans it forward, -rx on a limb swings it forward.
"""
import math, os, random, time
import bpy, bmesh
from mathutils import Matrix, Vector, noise

TAU = math.tau
LIVE = False


def show(pause=0):
    if LIVE:
        bpy.ops.wm.redraw_timer(type="DRAW_WIN_SWAP", iterations=1)
        time.sleep(pause)


def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Vector([((v + .055) / 1.055) ** 2.4 if v > .04 else v / 12.92 for v in c])


def mix(a, b, k):
    k = max(0, min(1, k))
    return a * (1 - k) + b * k


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for block in (bpy.data.meshes, bpy.data.armatures, bpy.data.actions, bpy.data.curves):
        for b in list(block):
            block.remove(b)


def paint_mat():
    m = bpy.data.materials.get("paint")
    if not m:
        m = bpy.data.materials.new("paint")
        m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links
        bsdf = next(x for x in n if x.type == "BSDF_PRINCIPLED")
        at = n.new("ShaderNodeVertexColor"); at.layer_name = "Color"
        l.new(at.outputs[0], bsdf.inputs["Base Color"])
        l.new(at.outputs[0], bsdf.inputs["Emission Color"]); l.new(at.outputs[1], bsdf.inputs["Emission Strength"])
        bsdf.inputs["Roughness"].default_value = .8
    return m


def obj(mesh, name="part"):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    return o


def paint(o, fn, smooth=True):
    """fn(position, normal) -> (colour, glow)"""
    me = o.data
    at = me.color_attributes.get("Color") or me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    normals = [v.normal.copy() for v in me.vertices]
    for i, v in enumerate(me.vertices):
        c, g = fn(v.co, normals[i])
        at.data[i].color = (c[0], c[1], c[2], g)
    me.color_attributes.active_color = at
    pb = me.attributes.get("_pbr") or me.attributes.new("_pbr", "FLOAT2", "POINT"); v = getattr(fn, "pbr", (0, 0)); pb.data.foreach_set("vector", list(v) * len(me.vertices))      # how much it is metal, how smooth it is
    me.materials.clear(); me.materials.append(paint_mat())
    for p in me.polygons:
        p.use_smooth = smooth
    show(.02)
    return o


def surf(fn, metal=0, smooth=0):
    """The same paint on another material."""
    g = lambda p, n: fn(p, n)
    g.pbr = (metal, smooth); return g


def flat(h, glow=0, dark=.55):
    """One colour, falling into shade underneath."""
    c = rgb(h)
    return lambda p, n: (mix(c * dark, c, .5 + .5 * n.z), glow)


def bake(o):
    """Apply every modifier."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data
    o.modifiers.clear(); o.data = me
    bpy.data.meshes.remove(old)
    return o


def limbs(points, edges, sub=2, name="limbs"):
    """Organic body from a stick figure: points = {key: (pos, radius)}, grown with the Skin modifier."""
    keys = list(points)
    me = bpy.data.meshes.new(name)
    me.from_pydata([points[k][0] for k in keys], [(keys.index(a), keys.index(b)) for a, b in edges], [])
    o = obj(me, name)
    bpy.context.view_layer.objects.active = o
    o.modifiers.new("skin", "SKIN")
    for i, k in enumerate(keys):
        r = points[k][1]
        me.skin_vertices[0].data[i].radius = r if isinstance(r, tuple) else (r, r)
        me.skin_vertices[0].data[i].use_root = i == 0
    s = o.modifiers.new("sub", "SUBSURF"); s.levels = s.render_levels = sub
    return bake(o)


def ball(loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=16, rough=0, seed=0, warp=None):
    me = bpy.data.meshes.new("ball")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg * 2 // 3), radius=1)
    m = Matrix.LocRotScale(Vector(loc), __import__("mathutils").Euler(rot), Vector(scale))
    for v in bm.verts:
        p = v.co.copy()
        if warp: p = Vector(warp(*p))
        if rough: p *= 1 + rough * noise.noise(p * 1.7 + Vector((seed, seed * 2.3, 0)))
        v.co = m @ p
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    return obj(me)


def leaf(root, tip, width, fold=.25, curl=.15, seg=5, up=(0, 0, 1)):
    """A folded, pointed blade from root to tip."""
    a, b = Vector(root), Vector(tip)
    d = b - a; L = d.length; f = d.normalized()
    side = f.cross(Vector(up))
    side = side.normalized() if side.length > .01 else Vector((1, 0, 0))
    n = side.cross(f)
    vs, fs = [], []
    for i in range(seg + 1):
        t = i / seg
        w = width * math.sin(math.pi * min(1, t * .92 + .08)) ** .8 * (1 - t ** 4)
        c = a + d * t - n * curl * L * t * t
        vs += [c - side * w + n * w * fold, c, c + side * w + n * w * fold]
        if i:
            k = 3 * i
            fs += [(k - 3, k - 2, k + 1, k), (k - 2, k - 1, k + 2, k + 1)]
    me = bpy.data.meshes.new("leaf"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
    return obj(me)


def features(parts, bones, at, wide, eye, mouth, iris="#c98a3a", brow="#2c1c18", lift=.06, dark="#140d0c"):
    """Eyes, brows and a mouth, each on its own small bone, so the game can blink, frown and speak with them.
    at = between the eyes; wide = eye to middle; eye = (w, h) of one eye; mouth = (width, how far below, how far in)"""
    x0, y, z = at; w, h = eye
    for s, n in ((1, "L"), (-1, "R")):
        x = x0 + s * wide; bones["eye" + n] = ((x, y, z), (x, y, z + .05), "head"); bones["brow" + n] = ((x, y, z + h + lift * .5), (x, y - .05, z + h + lift * .5), "head")
        parts.append((paint(ball((x, y, z), (w, w * .42, h), (0, 0, s * .22), seg=16), lambda p, q: (mix(rgb(iris), rgb(dark), max(0, min(1, .9 + (p.z - z) / h * 1.5))), .12)), "eye" + n))
        parts.append((paint(ball((x + w * .3, y - w * .4, z + h * .42), (w * .3, w * .14, h * .26), seg=8), lambda p, q: (rgb("#ffffff"), .8)), "eye" + n))
        parts.append((paint(leaf((x - s * w * .95, y + .004, z + h + lift * .42), (x + s * w * 1.35, y + .016, z + h + lift * .5), h * .2, fold=.1, curl=-.12, seg=5, up=(0, -1, 0)), flat(brow)), "brow" + n))
    if mouth:
        mw, md, mi = mouth; mz = z - md; bones["mouth"] = ((x0, y + mi, mz), (x0, y + mi, mz + .05), "head")
        parts.append((paint(ball((x0, y + mi, mz), (mw, mw * .5, mw * .7), seg=14, warp=lambda a, b, c: (a, b, c + .55 * a * a - .2)), lambda p, q: (rgb("#c9554a") if p.z < mz - mw * .22 else rgb("#4a1512"), .1)), "mouth"))


def join(parts, name):
    parts = [p for p in parts if p]
    for o in bpy.context.selected_objects: o.select_set(False)
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    o.select_set(False)
    return o


def slim(o, ratio):
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = ratio
    return bake(o)


# ------------------------------------------------------------------ rigs
class Rig:
    """bones = {name: (head, tail, parent)}; parts = [(object, bone name | list of candidate bones)]"""

    def __init__(self, name, bones, parts, soft=5, girth=None, skin=None):
        """girth: how thick the body is round a bone. skin: a mesh of its own on the same bones, as (object, candidate bones)"""
        girth = girth or {}
        arm = bpy.data.armatures.new(name)
        self.o = bpy.data.objects.new(name, arm)
        bpy.context.collection.objects.link(self.o)
        bpy.context.view_layer.objects.active = self.o
        bpy.ops.object.mode_set(mode="EDIT")
        for b, (h, t, p) in bones.items():
            e = arm.edit_bones.new(b); e.head, e.tail = h, t
            if p: e.parent = arm.edit_bones[p]
        bpy.ops.object.mode_set(mode="OBJECT")
        self.bones, self.rest = bones, {b.name: b.matrix_local.to_3x3() for b in arm.bones}
        for o, who in parts + ([skin] if skin else []):
            cand = [who] if isinstance(who, str) else who
            groups = {b: o.vertex_groups.new(name=b) for b in cand}
            for v in o.data.vertices:
                w = {}
                for b in cand:
                    h, t = Vector(bones[b][0]), Vector(bones[b][1]); d = t - h
                    k = max(0, min(1, (v.co - h).dot(d) / d.length_squared))
                    w[b] = 1 / max(.02, (v.co - h - d * k).length / (girth.get(b, 1) if o is (skin or [0])[0] else 1)) ** soft
                top = sorted(w.items(), key=lambda x: -x[1])[:4]; s = sum(x[1] for x in top)
                for b, x in top:
                    if x / s > .02: groups[b].add([v.index], x / s, "REPLACE")
        self.mesh = join([p[0] for p in parts], name + "_mesh")
        self.mesh.parent = self.o
        m = self.mesh.modifiers.new("arm", "ARMATURE"); m.object = self.o
        if skin: skin[0].parent = self.o; skin[0].modifiers.new("arm", "ARMATURE").object = self.o; self.skin = skin[0]
        self.o.animation_data_create()
        for pb in self.o.pose.bones: pb.rotation_mode = "QUATERNION"

    def pose(self, p):
        """p = {bone: (rx, ry, rz) degrees about the character's own axes, "root": (x, y, z)}"""
        for pb in self.o.pose.bones:
            x, y, z = (math.radians(v) for v in p.get(pb.name, (0, 0, 0)))
            R = Matrix.Rotation(z, 3, "Z") @ Matrix.Rotation(x, 3, "X") @ Matrix.Rotation(y, 3, "Y")
            rest = self.rest[pb.name]
            q = (rest.inverted() @ R @ rest).to_quaternion()
            if pb.name in self._last and self._last[pb.name].dot(q) < 0: q.negate()
            self._last[pb.name] = q.copy()
            pb.rotation_quaternion = q
        root = self.o.pose.bones[0]
        root.location = self.rest[root.name].inverted() @ Vector(p.get("root_loc", (0, 0, 0)))

    def action(self, name, seconds, fn, fps=24):
        """fn(t 0..1) -> pose. Loops when fn(0) == fn(1)."""
        a = bpy.data.actions.new(name); a.use_fake_user = True
        self.o.animation_data.action = a
        self._last = {}
        n = max(1, round(seconds * fps))
        for i in range(n + 1):
            self.pose(fn(i / n))
            for pb in self.o.pose.bones:
                pb.keyframe_insert("rotation_quaternion", frame=i)
            self.o.pose.bones[0].keyframe_insert("location", frame=i)
            if i % 3 == 0:
                bpy.context.view_layer.update(); show(.01)
        self.actions = getattr(self, "actions", []) + [(a, n)]


def ease(a, b, t):
    k = max(0, min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k)


def keys(t, *ks):
    """Piecewise-eased pose track: ks = (time, pose), ..."""
    if t <= ks[0][0]: return dict(ks[0][1])
    for (t0, p0), (t1, p1) in zip(ks, ks[1:]):
        if t <= t1:
            k = ease(t0, t1, t)
            return {b: tuple(x + (y - x) * k for x, y in zip(p0.get(b, (0, 0, 0)), p1.get(b, (0, 0, 0)))) for b in {**p0, **p1}}
    return dict(ks[-1][1])


def export(path, objects):
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in objects:
        o.select_set(True)
        for c in o.children_recursive: c.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_animation_mode="ACTIONS",
                              export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_attributes=True, export_normals=True, export_texcoords=False,
                              export_force_sampling=True, export_optimize_animation_size=True, export_skins=True, export_apply=False)
    print("exported", path, os.path.getsize(path) // 1024, "KB")


# ------------------------------------------------------------------ look-dev previews
def stage(size=2.6, mid=.8, px=(420, 420), bg=(.03, .07, .09)):
    s = bpy.context.scene
    ids = [e.identifier for e in s.render.bl_rna.properties["engine"].enum_items]
    s.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in ids else "BLENDER_EEVEE"
    s.eevee.taa_render_samples = 8
    s.view_settings.view_transform = "Standard"
    s.world = s.world or bpy.data.worlds.new("w"); s.world.use_nodes = True
    b = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND"); b.inputs[0].default_value = (*bg, 1); b.inputs[1].default_value = 3
    for n, e, r, c in (("key", 3.5, (50, 0, 40), (1, .95, .85)), ("rim", 4, (-60, 0, -150), (.5, .9, 1))):
        l = bpy.data.objects.get(n)
        if not l:
            l = bpy.data.objects.new(n, bpy.data.lights.new(n, "SUN")); s.collection.objects.link(l)
        l.data.energy, l.data.color, l.rotation_euler = e, c, [math.radians(v) for v in r]
    cam = bpy.data.objects.get("cam")
    if not cam:
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam)
    s.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = size
    s.render.resolution_x, s.render.resolution_y = px
    return lambda yaw=60, m=None: (setattr(cam, "location", (20 * math.sin(math.radians(yaw)), -20 * math.cos(math.radians(yaw)), (mid if m is None else m) + 2)),
                           setattr(cam, "rotation_euler", (math.pi / 2 - .1, 0, math.radians(yaw))))


def snap(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------ hard surface
SEGS = [2]      # how finely edges are rounded; 0 leaves them sharp, for things seen small or in great numbers


def machined(o, bevel=.03, segs=None):
    """Crisp bevelled edges with flat faces: a bevel plus weighted normals."""
    if segs is None: segs = SEGS[0]
    if not segs:
        for p in o.data.polygons: p.use_smooth = False
        return o
    b = o.modifiers.new("bevel", "BEVEL"); b.width = bevel; b.segments = segs; b.limit_method = "ANGLE"; b.angle_limit = math.radians(35); b.harden_normals = False
    o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    for p in o.data.polygons: p.use_smooth = True
    return bake(o)


def plate(loc, size, rot=(0, 0, 0), bevel=.04, panel=0, depth=.03, taper=0, shear=0):
    """A machined slab. panel = inset margin for a recessed panel on every broad face."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if v.co.z > 0: v.co.x *= 1 - taper; v.co.y *= 1 - taper
        v.co.x += shear * v.co.z
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if panel:
        big = max(f.calc_area() for f in bm.faces)
        faces = [f for f in bm.faces if f.calc_area() > big * .55]
        bmesh.ops.inset_individual(bm, faces=faces, thickness=panel, depth=-depth)
    m = Matrix.LocRotScale(Vector(loc), __import__("mathutils").Euler(rot), None)
    bm.transform(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("plate"); bm.to_mesh(me); bm.free()
    return machined(obj(me), bevel)


def turned(loc, profile, rot=(0, 0, 0), seg=20, bevel=.02, teeth=0, tooth=.12):
    """A lathe-cut part. profile = [(radius, height), ...]; teeth makes it a gear."""
    vs, fs = [], []
    for r, h in profile:
        for i in range(seg):
            a = TAU * i / seg; k = r + (tooth if teeth and (i * teeth * 2 // seg) % 2 else 0) * (r > .5 * max(p[0] for p in profile))
            vs.append((math.cos(a) * k, math.sin(a) * k, h))
    n = len(profile)
    for j in range(n - 1):
        for i in range(seg):
            i2 = (i + 1) % seg; fs.append((j * seg + i, j * seg + i2, (j + 1) * seg + i2, (j + 1) * seg + i))
    fs += [tuple(reversed(range(seg))), tuple((n - 1) * seg + i for i in range(seg))]
    me = bpy.data.meshes.new("turned"); me.from_pydata(vs, [], fs)
    me.transform(Matrix.LocRotScale(Vector(loc), __import__("mathutils").Euler(rot), None)); me.update()
    return machined(obj(me), bevel, 1)


def metal(base="#8a6a3c", hi="#e6c27a", patina="#2f6f68", grime=.5):
    """Old bronze: bright worn edges, verdigris settled in the hollows."""
    b, h, g = rgb(base), rgb(hi), rgb(patina)
    def fn(p, n):
        w = noise.noise(p * 2.3) * .6 + noise.noise(p * 7) * .4
        c = mix(b * .45, b, .5 + .5 * n.z)
        c = mix(c, h, max(0, n.z - .55) * 1.1 + max(0, w - .25) * .5)
        return mix(c, g, max(0, grime * (.55 - n.z * .5) + w * .7 - .12)), 0
    return surf(fn, 1, .72)


def stone(base="#5d6a78", moss="#3f7a52", amt=.7):
    b, m = rgb(base), rgb(moss)
    def fn(p, n):
        w = noise.noise(p * 1.4) * .6 + noise.noise(p * 5) * .4
        return mix(mix(b * .4, b * (1.1 + .3 * w), .5 + .5 * n.z), m, amt * max(0, n.z - .25 + w * .6)), 0
    return surf(fn, 0, .35)