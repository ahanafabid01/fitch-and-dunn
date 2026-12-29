"""The crossing: the old ferry, its landing, what drifts down the river, and what stands along the banks."""
from kit import *
from make_world import tree, rock, bark, tube, rnd

WOOD = lambda lo="#3f2c26", hi="#a9744a": lambda p, n: (mix(rgb(lo), rgb(hi), .3 + .35 * n.z + .45 * noise.noise(Vector((p.x * .7, p.y * 5, p.z * 5)))), 0)
GLOW = lambda p, n: (rgb("#ffc56a"), 1)


def ferry():
    """Deck at z = 0, bow towards +x. The near side is low, so nobody on it is ever hidden."""
    L, br, dk, parts = 4.75, metal(), metal("#33333c", "#8d8fa0", "#5a3a28", .4), []
    half = lambda t: 1.62 * (1 - max(0, abs(t) - .55) ** 2 * 3.6); sheer = lambda t: .1 + .95 * max(0, t) ** 3 + .5 * max(0, -t) ** 4
    bm = bmesh.new(); rows = []
    for i in range(31):
        t = -1 + 2 * i / 30; w, h = half(t), sheer(t); row = []
        for j in range(13):
            a = math.pi * j / 12; c, s = math.cos(a), math.sin(a); row.append(bm.verts.new((t * L * (1.05 if s < .5 else 1), -w * c * (1 - .12 * s), h - (h + 1.15 - .35 * abs(t) ** 3) * s ** .8)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(12): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    for r in (rows[0], rows[-1][::-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new("hull"); bm.to_mesh(me); bm.free(); o = obj(me); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .1; m.offset = -1; bake(o)
    def hull(p, n):
        k = (p.z * 4.3) % 1; c = mix(rgb("#4a2f2a"), rgb("#b9794a"), .35 + .3 * noise.noise(Vector((p.x * .6, p.y * 2, p.z * 6))) + .2 * n.z)
        if p.z < -.5: c = mix(c, rgb("#2f6a5c"), .55)
        return c * (.45 if k < .13 else 1), 0
    parts.append(paint(o, hull))
    for i in range(24):      # deck boards
        x = -L * .95 + i * (L * 1.9 / 23); w = half(x / L) * .96; parts.append(paint(plate((x, 0, -.045), (.37, 2 * w, .09), (0, 0, rnd.uniform(-.012, .012)), .02), WOOD("#54382c", "#c08a58")))
    for t in (-.72, -.3, .14, .58): parts.append(paint(plate((t * L, -half(t) - .03, -.32), (.14, .1, .9), (.22, 0, 0), .03), br)); parts.append(paint(ball((t * L, -half(t) - .09, -.06), (.07, .05, .07), seg=8), dk))
    for i in range(-4, 5):      # far rail
        x = i * L * .215; w = half(x / L); parts.append(paint(plate((x, w - .06, .42), (.12, .12, .86 if i % 4 else 1.05), (0, 0, 0), .03, taper=.1), WOOD()))
        if i < 4: x2 = (i + 1) * L * .215; parts.append(paint(limbs({"a": ((x, w - .06, .76), .035), "m": (((x + x2) / 2, (w + half(x2 / L)) / 2 - .06, .62), .035), "b": ((x2, half(x2 / L) - .06, .76), .035)}, [("a", "m"), ("m", "b")], 1), lambda p, n: (rgb("#c9a876") * (.7 + .3 * n.z), 0)))
    parts.append(paint(limbs({"a": ((L * .93, 0, -.5), .2), "b": ((L * 1.1, 0, .9), .17), "c": ((L * 1.08, 0, 2.1), .13), "d": ((L * .98, 0, 2.75), .1), "e": ((L * .88, 0, 2.7), .06)}, [("a", "b"), ("b", "c"), ("c", "d"), ("d", "e")], 2), WOOD()))      # the bow post, curled over
    parts.append(paint(limbs({"a": ((-L * .95, 0, -.4), .2), "b": ((-L * 1.08, 0, .7), .16), "c": ((-L * 1.06, 0, 1.5), .08)}, [("a", "b"), ("b", "c")], 2), WOOD()))
    M = Vector((-1.0, 1.02, 0)); parts.append(paint(tube(M, M + Vector((.12, .05, 6.6)), .15, .08, 12), WOOD())); parts.append(paint(tube(M + Vector((-2.1, .1, 5.75)), M + Vector((2.3, .1, 5.95)), .06, .06, 8), WOOD()))
    for z in (1.2, 4.2): parts.append(paint(turned(M + Vector((.02 * z, .01 * z, z)), [(.13, -.12), (.2, -.09), (.2, .09), (.13, .12)], seg=14), br))
    for a, b in (((M.x + .1, M.y, 6.4), (L * 1.02, 0, 2.2)), ((M.x + .1, M.y, 6.4), (-L * 1.05, 0, 1.4))): parts.append(paint(tube(a, b, .018, .018, 5), dk))
    # what they own
    add = lambda o, l: parts.append(paint(o, l))
    for x, y, s in ((-3.3, .85, 1), (-2.72, 1.02, .8)):
        add(turned((x, y, 0), [(.26 * s, 0), (.34 * s, .22 * s), (.34 * s, .5 * s), (.26 * s, .74 * s), (.1, .75 * s)], seg=16), WOOD("#4a2c22", "#b06a3c"));
        for z in (.16, .58): add(turned((x, y, z * s), [(.3 * s, -.035), (.35 * s, -.03), (.35 * s, .03), (.3 * s, .035)], seg=16), br)
    add(plate((2.5, .92, .3), (.8, .6, .58), (0, 0, .15), .04, panel=.09, depth=.04), WOOD("#5a3c2c", "#c99860")); add(ball((1.75, 1.0, .22), (.36, .28, .26), rough=.25, seed=3), lambda p, n: (mix(rgb("#5a5a7a"), rgb("#a9a4c8"), .4 + .4 * n.z), 0)); add(turned((.5, .98, 0), [(.12, 0), (.3, .02), (.32, .12), (.3, .22), (.12, .2)], seg=18), lambda p, n: (rgb("#c9a876") * (.55 + .45 * (math.sin(p.z * 80) > -.3)), 0))
    boat = join(parts, "ferry")
    # a patched sail, bellied by the wind
    bm = bmesh.new(); g = [[bm.verts.new((M.x + (-1.95 + 4.05 * u) * (1 - .12 * v), M.y - .06 - .55 * math.sin(math.pi * min(1, v * 1.05)) * math.sin(math.pi * (.1 + .8 * u)), 5.72 + .18 * u - v * 3.3 - .22 * math.sin(math.pi * u) * v)) for v in [j / 10 for j in range(11)]] for u in [i / 12 for i in range(13)]]
    for a, b in zip(g, g[1:]):
        for j in range(10): bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    me = bpy.data.meshes.new("sail"); bm.to_mesh(me); bm.free(); o = obj(me); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .03; bake(o); patch = [(-2.1, 3.6, .5, "#c96a4a"), (.35, 4.7, .55, "#5f8f8a"), (-.6, 2.9, .4, "#e0b25a")]
    def cloth(p, n):
        c = mix(rgb("#b98a5c"), rgb("#f3dcae"), .5 + .3 * noise.noise(p * 1.3) + .15 * math.sin(p.x * 6))
        for x, z, r, h in patch:
            if abs(p.x - x) < r and abs(p.z - z) < r * .8: c = rgb(h) * (.8 + .3 * noise.noise(p * 4))
        return c, 0
    sail = join([paint(o, cloth)], "ferry_sail")
    lx, lz = L * .88, 2.2; lamp = [paint(turned((lx, 0, lz), [(.02, .42), (.2, .34), (.22, .3), (.08, .27)], seg=12), br), paint(turned((lx, 0, lz), [(.1, -.3), (.2, -.27), (.2, -.2), (.05, -.18)], seg=12), br)] + [paint(tube((lx + math.cos(a) * .17, math.sin(a) * .17, lz - .22), (lx + math.cos(a) * .17, math.sin(a) * .17, lz + .32), .014, .014, 5), br) for a in (.5, 2.1, 3.7, 5.2)]
    return [boat, sail, join(lamp, "ferry_lamp"), join([paint(ball((lx, 0, lz + .02), (.13, .13, .2), seg=14), GLOW)], "ferry_light")]


def landing():
    p = []
    for i in range(20): p.append(paint(plate((-3.7 + i * .39, 0, -.07), (.36, 3.5 + rnd.uniform(-.25, .25), .13), (0, rnd.uniform(-.01, .01), rnd.uniform(-.02, .02)), .025), WOOD("#4a342c", "#b08058")))
    for x in (-3.2, -.8, 1.6, 3.6):
        for y in (-1.5, 1.6): h = 1.5 if y > 0 and x in (-3.2, 3.6) else .35; p.append(paint(tube((x, y, -4), (x, y, h), .17, .13, 10), bark)); p.append(paint(turned((x, y, h), [(.0, .12), (.15, .06), (.16, -.06)], seg=10), metal()))
        p.append(paint(plate((x, 0, -.26), (.2, 3.5, .22), bevel=.03), WOOD()))
    p.append(paint(limbs({"a": ((-3.2, 1.6, 1.3), .035), "m": ((.2, 1.6, .75), .035), "b": ((3.6, 1.6, 1.3), .035)}, [("a", "m"), ("m", "b")], 2), lambda q, n: (rgb("#c9a876") * .8, 0)))
    return join(p, "landing")


def drifting():
    jam = []
    for i, (x, y, z, a, b, r, l) in enumerate(((0, 0, .1, 1.45, 0, .42, 5), (-.55, .3, .55, 1.75, .06, .33, 4.4), (.6, -.2, .5, 1.3, -.05, .36, 4.8), (.05, .2, 1.0, 1.6, .1, .3, 4.2), (-.2, -.6, 1.3, .9, .3, .2, 3), (.35, .9, 1.35, 2.3, -.25, .17, 2.8))):
        d = Vector((math.cos(a), math.sin(a), b)); c = Vector((x, y, z)); jam.append(paint(ball(c, (r, r, r), seg=6), bark)); jam.append(paint(tube(c - d * l / 2, c + d * l / 2, r, r * .85, 12), bark))
        for s in (1, -1): e = c + d * (l / 2 * s); jam.append(paint(ball(e, (r * .8, .05, r * .8), (0, 0, a - math.pi / 2), seg=12), lambda p, n: (mix(rgb("#8a5a3a"), rgb("#e0b080"), .5 + .5 * math.sin(p.z * 30)), 0)))
        for k in range(2): q = c + d * rnd.uniform(-l * .35, l * .35); jam.append(paint(limbs({"a": (tuple(q), .08), "b": (tuple(q + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.4, .4), .75))), .02)}, [("a", "b")], 1), bark))
    pts = {"a": ((.1, -6.5, .1), .5), "b": ((-.05, -2.5, .22), .36), "c": ((.05, 1, .3), .33), "d": ((-.1, 5, .5), .4), "e": ((.3, 10, .8), .6), "f": ((.2, 13, 0), .95), "g": ((.5, 4, 2.2), .07), "h": ((-.7, 7, 2.9), .08), "i": ((.9, 9, 3.6), .08)}
    fallen = [paint(limbs(pts, [("a", "b"), ("b", "c"), ("c", "d"), ("d", "e"), ("e", "f"), ("d", "g"), ("e", "h"), ("e", "i")], 3), bark)]
    for i in range(26): y = rnd.uniform(-5, 11); x = rnd.uniform(-.25, .25); fallen.append(paint(leaf((x, y, .5), (x + rnd.uniform(-.3, .3), y + rnd.uniform(-.2, .2), .62 + rnd.random() * .14), .1, seg=2), lambda p, n: (mix(rgb("#2f7a58"), rgb("#8ed08a"), .5 + .4 * n.z), 0)))
    return [join(jam, "logjam"), join(fallen, "fallen")]


def willow():
    pts_h = 8; out = tree("tree_willow", pts_h, 1.6, .55, 7, 1.2, 33, wob=.7, crown=.55, lo="#b0704a", hi="#ffcf8a", n=50); p = []
    for i in range(150):
        a = i * 2.39996; r = 3.9 * math.sqrt((i + .5) / 150); top = Vector((1.5 + math.cos(a) * r, math.sin(a) * r * .8, 8.4 - r * r * .14 + rnd.uniform(-.3, .3))); L = rnd.uniform(2.2, 5.4) * (.45 + .14 * r); q = top
        for k in range(5): e = q + Vector((math.cos(a) * .12, math.sin(a) * .1, -L / 5)); p.append(paint(leaf(q, e, .13, seg=2), lambda v, n: (mix(rgb("#9a4a5c"), rgb("#ffd096"), clamp01((v.z - 1.5) / 7)), 0))); q = e
    out.append(join([o for o in out if o.name.endswith("_leaf")] + p, "tree_willow_leaf")); return [o for i, o in enumerate(out) if i != 2]
clamp01 = lambda v: max(0, min(1, v))


def relics():
    st, br = stone("#6a6a86", "#4f8a6a", .6), metal(); head = []
    head.append(paint(ball((0, 0, 3.2), (2.9, 3.1, 3.9), seg=30, rough=.08, seed=4), st)); head.append(paint(plate((0, -2.55, 4.5), (4.5, 1.1, .75), (.15, 0, 0), .2, taper=.1), st)); head.append(paint(plate((0, -3.05, 3.2), (.85, 1.1, 2.3), (-.16, 0, 0), .16, taper=.35), st))
    for s in (1, -1):
        head.append(paint(ball((s * 1.15, -2.62, 3.7), (.62, .3, .26), seg=14), lambda p, n: (rgb("#1a1a28"), 0))); head.append(paint(ball((s * 1.15, -2.82, 3.68), (.2, .1, .12), seg=10), lambda p, n: (rgb("#ffb35c"), .7))); head.append(paint(plate((s * 2.75, -.3, 3.1), (.5, 1.3, 2.2), (0, 0, 0), .15, panel=.2, depth=.12), st)); head.append(paint(turned((s * 3.0, -.3, 1.7), [(.2, -.3), (.5, -.2), (.5, .2), (.2, .3)], (0, math.pi / 2, 0), seg=18), br))
    head.append(paint(plate((0, -2.7, 1.55), (1.9, .8, .4), (0, 0, 0), .14), st)); head.append(paint(turned((0, 0, 5.4), [(2.6, -.3), (2.95, -.2), (2.95, .25), (2.6, .35)], seg=36, bevel=.05), br))
    for k in range(9): a = TAU * k / 9 - math.pi / 2; head.append(paint(plate((math.cos(a) * 2.75, math.sin(a) * 2.75, 6.1), (.5, .3, 1.3 if k else 2), (0, 0, a - math.pi / 2), .06, taper=.5), br))
    hand = [paint(tube((0, 0, -2), (0, 0, 4), 1.05, .85, 16), st), paint(turned((0, 0, 3.2), [(.95, -.3), (1.15, -.2), (1.15, .2), (.95, .3)], seg=20), br), paint(plate((0, 0, 5.1), (2.3, 1.1, 2.4), (0, 0, 0), .3, taper=-.12), st)]
    for i, (x, h, l) in enumerate(((-.95, 6.2, .1), (-.32, 6.4, -.05), (.32, 6.35, -.1), (.95, 6.1, -.2))):
        a = Vector((x, 0, h)); b = a + Vector((x * .25, -.35, 1.2)); c = b + Vector((x * .05, -.8, .7 if i else .2)); hand += [paint(tube(a, b, .3, .27, 10), st), paint(ball(b, (.3, .3, .3), seg=10), st), paint(tube(b, c, .26, .18, 10), st), paint(ball(c, (.18, .18, .18), seg=8), st)]
    a = Vector((1.2, 0, 4.7)); b = a + Vector((1.0, -.4, .7)); c = b + Vector((.3, -.5, .9)); hand += [paint(tube(a, b, .36, .3, 10), st), paint(ball(b, (.31, .31, .31), seg=10), st), paint(tube(b, c, .28, .18, 10), st)]
    way = []      # one span of a great aqueduct, 14 m from pier to pier
    for s in (-1, 1): way.append(paint(plate((s * 7, 0, 4), (2.2, 3, 12), (0, 0, 0), .18, taper=.12), st)); way.append(paint(plate((s * 7, 0, 9.9), (2.8, 3.5, .7), (0, 0, 0), .1), st)); way.append(paint(plate((s * 7, -1.55, 5), (1, .2, 6), (0, 0, 0), .06), br))
    for k in range(15): a = math.pi * (k + .5) / 15; way.append(paint(plate((math.cos(a) * 6.2, 0, 10 + math.sin(a) * 4.6), (1.35, 2.9, 1.35), (0, -a, 0), .08), st))
    way.append(paint(plate((0, 0, 15.9), (17, 3.4, 1.1), (0, 0, 0), .12, panel=.25, depth=.12), st))
    for x in range(-8, 9, 2): way.append(paint(plate((x, -1.5, 16.9), (.5, .4, 1.1), (0, 0, 0), .05, taper=.2), st if x % 4 else br))
    return [join(head, "head"), join(hand, "hand"), join(way, "aqueduct"), rock("peak", (16, 9, 19), 31, 4, stone("#5a5a86", "#8a6a9a", .5)), rock("islet", (2.6, 1.7, 1.1), 44, 3, stone("#5d6a86", "#6a9a6a", .9))]


def build(path, preview):
    objs = ferry() + [landing()] + drifting() + willow() + tree("tree_pink", 8.5, -1.4, .5, 6, 1.45, 27, lo="#7a3358", hi="#ffb9c4") + relics()
    for o in objs: print("note:", o.name, len(o.data.polygons))
    if preview:
        for o in objs: o.hide_render = True
        for names, size, z in ((("ferry", "ferry_sail", "ferry_lamp", "ferry_light"), 13, 2.6), (("landing",), 9, 0), (("logjam",), 6, .7), (("fallen",), 9, 1), (("tree_willow", "tree_willow_leaf"), 13, 5), (("tree_pink", "tree_pink_leaf"), 13, 5.5), (("head",), 10, 3.5), (("hand",), 11, 3.5), (("aqueduct",), 21, 8)):
            g = [o for o in objs if o.name in names]
            for o in g: o.hide_render = False
            stage(size, z, (420, 380))(22, z); snap(os.path.join(preview, f"r_{names[0]}.png"))
            for o in g: o.hide_render = True
        for o in objs: o.hide_render = False
    for o in bpy.context.scene.objects: o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_texcoords=False)
