"""The three tall places: the lantern tree, the watchtower, the boiler shaft, and the small things that hang in them.
Ledge positions are those of src/level.js: limbs and beams must end where people stand."""
from kit import *
from make_world import tube, rnd
from make_row import bark, crown, wood, dark, brass, st, glow

iron = metal("#4a4650", "#b9a48a", "#6a3a24", .55); rust = metal("#6a3a26", "#d9905c", "#3a3a40", .4)
part = lambda *ps: [paint(a, b) for a, b in ps]


def elder():
    """Origin: on the path at x -69, ground 5. The trunk stands behind the path, every bough comes forward to a ledge."""
    ox, g = -69, 5; q = random.Random(4); br = bark("#33262a", "#94705f")
    pts, edges = {}, []; N = 9; H = 31
    core = lambda z: Vector((math.sin(z * .23) * 1.1 + .4, 5.2 + math.cos(z * .19) * .5, z))
    for i in range(N + 1): z = H * i / N; pts[f"t{i}"] = (tuple(core(z)), .3)
    for k in range(9):
        a = TAU * k / 9 + q.uniform(-.2, .2); L = q.uniform(5, 7.5); c = core(0)
        pts[f"r{k}0"] = ((c.x + math.cos(a) * 1.2, c.y + math.sin(a) * 1.2, 2.2), .8); pts[f"r{k}a"] = ((c.x + math.cos(a) * L * .5, c.y + math.sin(a) * L * .4, .6), .7); pts[f"r{k}b"] = ((c.x + math.cos(a) * L, c.y + math.sin(a) * L * .6, -.5), .25); edges += [(f"r{k}0", f"r{k}a"), (f"r{k}a", f"r{k}b")]
    tips = []
    for k, (x, y, w) in enumerate([(-75.5, 6.6, 3), (-71.5, 8.4, 3), (-64.6, 11.4, 3.6), (-69, 13, 3), (-74.5, 14.2, 5), (-72.5, 18.2, 2.6), (-69.5, 19.5, 5), (-68.6, 28.4, 3.4)]):
        z = y - g; i = max(1, min(N - 1, round((z - 2.4) / H * N))); s = 1 if x - ox > pts[f"t{i}"][0][0] else -1; e = Vector((x - ox, .5, z - .45)); b = Vector(pts[f"t{i}"][0]); m = b.lerp(e, .55) + Vector((0, 0, -.5))
        pts[f"l{k}m"] = (tuple(m), .5); pts[f"l{k}e"] = (tuple(e), .3); far = e + Vector((s * w * .62, .5, .5)); pts[f"l{k}f"] = (tuple(far), .1); edges += [(f"t{i}", f"l{k}m"), (f"l{k}m", f"l{k}e"), (f"l{k}e", f"l{k}f")]; tips.append((far, 1.0))
    for k in range(13):      # and the crown, high and behind
        i = 4 + k % 6; a = k * 2.4 + 1; b = Vector(pts[f"t{i}"][0]); L = q.uniform(5, 9) * (1.1 - i * .05); e = b + Vector((math.cos(a) * L, 1.5 + abs(math.sin(a)) * L * .6, L * q.uniform(.25, .7))); m = b.lerp(e, .5) + Vector((0, 0, .6))
        pts[f"c{k}m"] = (tuple(m), .42); pts[f"c{k}e"] = (tuple(e), .14); edges += [(f"t{i}", f"c{k}m"), (f"c{k}m", f"c{k}e")]; tips.append((e, 2.5))
    tips += [(core(H) + Vector((x, y, z)), 2.9) for x, y, z in ((0, 0, 1), (-3.2, 1, -.6), (3.4, 1.2, -1), (0, 3, 1.6))]
    # every limb is grown by itself, from inside the trunk; the trunk is one skin with ridges that wind upwards
    groups = {}
    for a, b in edges: groups.setdefault(b[:-1], []).append((a, b))
    arms = [limbs({k: pts[k] for e in g for k in e}, g, 1) for g in groups.values()]; vs, fs, S1, S2 = [], [], 36, 70
    for j in range(S2 + 1):
        z = H * 1.02 * j / S2; c = core(z); r = 2.45 * (1 - .8 * (z / H) ** .9) + 1.9 * math.exp(-z * .75)
        for i in range(S1): a = TAU * i / S1; w = a * 9 + z * .55 + 1.4 * noise.noise(Vector((math.cos(a), math.sin(a), z * .22))); k = r * (1 + .075 * math.sin(w) + .16 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, z * .3))) + .22 * math.exp(-z * .6) * math.cos(a * 9)); vs.append((c.x + math.cos(a) * k, c.y + math.sin(a) * k, z - .3))
    for j in range(S2):
        for i in range(S1): i2 = (i + 1) % S1; fs.append((j * S1 + i, j * S1 + i2, (j + 1) * S1 + i2, (j + 1) * S1 + i))
    me = bpy.data.meshes.new("trunk"); me.from_pydata(vs, [], fs); me.update(); body = join([obj(me)] + arms, "body"); body = slim(body, min(1, 15000 / len(body.data.polygons))); leaves, lamps = [], []; G = ("#7a2a10", "#f09a2c", "#ffd968")
    for i, (t, r) in enumerate(tips):
        leaves += crown(t + Vector((0, 0, r * .25)), r, 60 if r < 2 else 170, G if i % 3 else ("#6a1a18", "#d9542a", "#ffb85c"), .42 if r < 2 else .62, .62, i)
        if r > 2 or i % 2:
            for j in range(3): p = t + Vector((q.uniform(-1, 1) * r, -q.uniform(.2, .7) * r, -r * .5 - q.uniform(.3, 1.4))); lamps += part((ball(p, (.2, .2, .27), seg=10), glow("#ffc46b")), (tube(p + Vector((0, 0, .2)), p + Vector((0, 0, 1.6)), .012, .012, 5), dark))
    door = part((ball((-.3, 2.75, 1.9), (.95, .5, 1.6), seg=18), lambda p, n: (rgb("#0d0709"), 0)), (ball((-.3, 2.2, 1.2), (.26, .2, .34), seg=12), glow("#ffb050")))
    return [join([paint(body, br)] + door, "elder"), join(leaves, "elder_leaf"), join(lamps, "elder_lamps")]


def tower():
    """Origin: on the path at x 37, ground -.6. Half a round wall, open to us, broken on the right."""
    ox, g = 37, -.6; q = random.Random(9); P = []; R = 8.3; n = 26
    for row in range(24):
        for i in range(n):
            a = math.pi * (i + .5 * (row % 2)) / n; x, y = -math.cos(a) * R, math.sin(a) * R * .82; z = row * .92
            top = 21 - 9 * max(0, x / R) ** 1.4 + 2.2 * noise.noise(Vector((x * .5, y * .5, 3)))
            hole = any(abs(i - c) < 1.6 and z0 < z < z0 + 3 for c, z0 in ((7, 3.4), (17, 7), (9, 12.4), (15, 1.2)))
            if z > top or hole or q.random() < .012: continue
            P.append((plate((x, y, z + .45), (1.0 * R * math.pi / n * 1.02, .85 + q.uniform(-.1, .12), .88), (0, 0, math.atan2(math.cos(a) * -.82, math.sin(a)) * -1), bevel=.05), st))
    for x, y, w in ((30.5, 1.7, 2.6), (39.4, 4.7, 2.6), (32, 7.6, 5), (32.6, 17, 3.6), (42, 8.7, 2.8), (42, 3.6, 2.8)):      # beams from the wall to every floor
        for s in (-.36, .36): px = x - ox + s * w; back = math.sqrt(max(1, R * R - px * px)) * .82; P.append((plate((px, back / 2 - .3, y - g - .62), (.26, back + .6, .3), bevel=.03), wood)); P.append((tube((px, .5, y - g - .7), (px, back * .9, y - g - 2.6), .1, .12, 8), wood))
    for i in range(34):      # what is left of a winding stair
        a = math.pi * (.06 + .88 * i / 34); r = R - 1.3
        if 9 < i < 13 or i in (20, 21, 27): continue
        P.append((plate((-math.cos(a) * r, math.sin(a) * r * .82, .3 + i * .42), (.95, 1.5, .24), (0, 0, -(math.pi / 2 - a)), bevel=.03), st))
    for i in range(26): a = q.uniform(0, math.pi); r = q.uniform(R - 2.5, R + 2.6); P.append((plate((-math.cos(a) * r, max(1.7, math.sin(a) * r * .8), q.uniform(0, .3)), (q.uniform(.5, 1.1), q.uniform(.5, .9), q.uniform(.4, .8)), (q.uniform(-.5, .5), q.uniform(-.5, .5), q.uniform(0, 3)), bevel=.05), st))
    # the bell, and a banner nobody took down
    P += [(tube((-6.5, 3.6, 19.4), (2, 4.6, 19.8), .16, .16, 8), wood), (turned((-1.4, 4.1, 17.6), [(.95, 0), (.9, .12), (.7, .5), (.56, 1.1), (.5, 1.45), (.3, 1.7), (.1, 1.78), (.1, 2.1)], seg=28), brass)]
    cloth_ = lambda p, n: (mix(rgb("#3a0f12"), rgb("#b8402c"), .5 + .5 * math.sin(p.x * 5 + p.z * 1.2)), 0)
    B = bpy.data.meshes.new("b"); W, L = 8, 20; B.from_pydata([(-5.2 + 1.7 * i / W + .1 * math.sin(j * .7), 5.0 + .22 * math.sin(i * 1.4 + j * .5), 12 - 5.2 * j / L - (.5 * abs(i / W - .5) * 2 if j == L else 0)) for j in range(L + 1) for i in range(W + 1)], [], [(j * (W + 1) + i, j * (W + 1) + i + 1, (j + 1) * (W + 1) + i + 1, (j + 1) * (W + 1) + i) for j in range(L) for i in range(W)]); P.append((obj(B), cloth_))
    return [join(part(*P), "tower")]


def shaft():
    """Origin: on the path at x 540.5, ground -4.1. Two old boilers and everything that fed them."""
    P, L = [], []; q = random.Random(3)
    for x, y, r, h in ((-3.7, 6.6, 2.5, 13), (3, 7.2, 2.9, 17)):
        P.append((turned((x, y, 0), [(r * .8, 0), (r, .5), (r, h - 1), (r * .82, h), (r * .45, h + .7), (.1, h + .9)], seg=40, bevel=.05), rust))
        for z in [.9 + 1.9 * i for i in range(int(h / 1.9))]:
            P.append((turned((x, y, z), [(r + .03, 0), (r + .1, .04), (r + .1, .2), (r + .03, .24)], seg=40, bevel=.02), iron))
            for i in range(15): a = math.pi + math.pi * (i + .5) / 15; P.append((ball((x + math.cos(a) * (r + .1), y + math.sin(a) * (r + .1), z + .12), (.065, .065, .065), seg=6), brass))
        for z in (1.9, 5.6): P.append((turned((x, y - r - .12, z), [(.72, 0), (.72, .16), (.6, .2)], (math.pi / 2, 0, 0), seg=26), iron)); L.append((turned((x, y - r - .3, z), [(.5, 0), (.5, .05)], (math.pi / 2, 0, 0), seg=22), glow("#ff7a2a"))); P += [(plate((x + dx, y - r - .38, z), (.07, .06, 1.02), bevel=.01), iron) for dx in (-.25, 0, .25)]
        P += [(tube((x + r * .5, y, h), (x + r * .5, y, 27), .38, .38, 16), iron), (turned((x + r * .5, y, h + 2), [(.5, 0), (.5, .35)], seg=18), brass)]
    for x, y, w in ((537.5, -2.3, 3), (541.5, -.5, 2.6), (537.5, 6.4, 3.4), (541, 11.3, 2.6), (540.8, 16.4, 3), (540, 19.8, 5)):      # brackets
        for s in (-.36, .36): px = x - 540.5 + s * w; P.append((plate((px, 2.6, y + 4.1 - .55), (.16, 5.6, .2), bevel=.02), iron)); P.append((tube((px, .6, y + 4.1 - .6), (px, 4.6, y + 4.1 - 2.4), .06, .06, 6), iron))
    for i in range(7):      # pipes that run round the wall and give up halfway
        z = 1.5 + i * 3.3; x0, x1 = (-6.6, q.uniform(-1, 1)) if i % 2 else (q.uniform(-1, 1), 6.6); P.append((tube((x0, 3.9, z), (x1, 3.9, z), .2, .2, 12), brass)); P.append((ball((x1, 3.9, z), (.27, .27, .27), seg=12), iron)); P.append((tube((x1, 3.9, z), (x1, 3.9, z + 2.2), .2, .2, 12), brass)); P.append((turned((x0 * .5 + x1 * .5, 3.72, z), [(.42, 0), (.42, .06), (.34, .06), (.34, 0)], (math.pi / 2, 0, 0), seg=20), rust))
    for z in range(1, 48): P.append((tube((6.05, 3.4, z * .5), (6.75, 3.4, z * .5), .035, .035, 6), iron))
    for x in (6.05, 6.75): P.append((tube((x, 3.4, 0), (x, 3.4, 24), .05, .05, 6), iron))
    return [join(part(*P), "boilers"), join(part(*L), "boilers_fire")]


def small():
    out = []
    # a wreath that throws you on. Points along +x: three feathers of light show the way
    bpy.ops.mesh.primitive_torus_add(major_radius=.9, minor_radius=.055, major_segments=44, minor_segments=8, rotation=(math.pi / 2, 0, 0)); t = bpy.context.object; bpy.ops.object.transform_apply(); W = [(t, brass)]
    for i in range(26): a = TAU * i / 26; p = Vector((math.cos(a) * .92, 0, math.sin(a) * .92)); t = p + Vector((math.cos(a + .9), rnd.uniform(-.35, .35), math.sin(a + .9))) * .34; W.append((leaf(p, t, .085, seg=3), lambda p, n: (mix(rgb("#8a3a12"), rgb("#ffcf5c"), .5 + .5 * n.z), .1)))
    out.append(join(part(*W), "ring"))
    out.append(join(part(*[(leaf((-.42 + k * .34, 0, s * .34), (.06 + k * .34, 0, 0), .09, fold=0, curl=0, seg=3), glow("#ffe6a8")) for k in range(3) for s in (1, -1)]), "ring_light"))
    # hanging thorns
    B = []; q = random.Random(8); th = lambda p, n: (mix(rgb("#2a0f1c"), rgb("#7a2a3c"), .4 + .5 * n.z), 0)
    for k in range(5):
        ps, es = {}, []
        for i in range(9): a = i * .8 + k * 1.26; r = .52 + .1 * math.sin(i * 2 + k); v = Matrix.Rotation(k * 1.1, 3, "X") @ Matrix.Rotation(k * .8, 3, "Z") @ Vector((math.cos(a) * r, math.sin(a) * r, .28 * math.sin(a * .5 + k))); ps[i] = (tuple(v), .055); es += [(i - 1, i)] if i else []
        B.append((limbs(ps, es, 1), th))
    for i in range(46): z = 1 - 2 * (i + .5) / 46; a = i * 2.4; r = math.sqrt(1 - z * z); d = Vector((math.cos(a) * r, math.sin(a) * r, z)); s = tube(d * .45, d * q.uniform(.78, .98), .045, .004, 5); B.append((s, lambda p, n: (mix(rgb("#5a1a2c"), rgb("#ff6a5c"), max(0, p.length - .6) * 2.4), max(0, p.length - .7) * .9)))
    B.append((tube((0, 0, .5), (.1, .2, 9), .05, .03, 7), th)); out.append(join(part(*B), "bramble"))
    # a floor that will not take another blow
    C = []; q = random.Random(12)
    for i in range(5):
        for j in range(3): x = -1.2 + .6 * i; y = -.6 + .6 * j; C.append((plate((x + q.uniform(-.02, .02), y, -.22 + q.uniform(-.05, .02)), (.55, .55, .42), (q.uniform(-.07, .07), q.uniform(-.07, .07), q.uniform(-.09, .09)), bevel=.05), st))
    C.append((plate((0, 0, -.27), (2.75, 1.6, .1), bevel=.01), glow("#ff9a3c", .55))); out.append(join(part(*C), "cracked"))
    return out


def build(path, preview):
    objs = elder() + tower() + shaft() + small()
    for o in objs: print("note:", o.name, len(o.data.polygons))
    if preview:
        for o in objs: o.hide_render = True
        def shot(name, items, size, mid, px, yaw=8):
            for n, x in items: q = bpy.data.objects[n]; q.hide_render = False; q.location = (x, 0, 0)
            stage(size, mid, px, (.25, .25, .3))(yaw); snap(os.path.join(preview, name + ".png"))
            for n, x in items: q = bpy.data.objects[n]; q.hide_render = True; q.location = (0, 0, 0)
        shot("climb_elder", [("elder", 0), ("elder_leaf", 0), ("elder_lamps", 0)], 42, 17, (900, 1000)); shot("climb_tower", [("tower", 0)], 27, 10, (900, 1000)); shot("climb_shaft", [("boilers", 0), ("boilers_fire", 0)], 30, 12, (700, 1000)); shot("climb_small", [("ring", -3.4), ("ring_light", -3.4), ("bramble", 0), ("cracked", 3.4)], 9.6, .4, (1200, 420))
    export(path, objs)
