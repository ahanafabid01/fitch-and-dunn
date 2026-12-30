"""Everything that stands in the world. Names ending _leaf use the translucent, wind-blown material."""
from kit import *

rnd = random.Random(11)
BARK, BARKHI = rgb("#33303f"), rgb("#7d7285")


def bark(p, n):
    g = noise.noise(Vector((p.x * 3.2, p.y * 3.2, p.z * .8)))
    c = mix(BARK, BARKHI, .28 + .4 * n.z + .45 * g)
    return mix(c, rgb("#3f8a5e"), max(0, n.z * .9 + g * .5 - .25)), 0


def foliage(lo, hi, c0, r, glow=0):
    """Clumps are lit by position in the crown, not by leaf normal: soft, painterly masses."""
    lo, hi, c0 = rgb(lo), rgb(hi), Vector(c0)
    return lambda p, n: (mix(lo, hi, .42 + .5 * (p - c0).z / r + .16 * noise.noise(p * 1.7)), glow)


def clump(c, r, n, lo="#154a4a", hi="#7fcf8a", size=.34, squash=.72, glow=0, seg=2):
    c = Vector(c); look = foliage(lo, hi, c, r, glow); out = [paint(ball(c, (r * .8, r * .8, r * .74 * squash), seg=10, rough=.55, seed=c.x), foliage(lo, lo, c, r))]
    for i in range(n):
        z = 1 - 2 * (i + .5) / n; a = i * 2.39996; k = math.sqrt(1 - z * z)
        d = Vector((math.cos(a) * k, math.sin(a) * k, z * squash)); b = c + d * r * rnd.uniform(.72, .9)
        t = b + (d + Vector((0, 0, -.35 + .3 * rnd.random())) + Vector((rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), 0))) * size * rnd.uniform(1, 1.7)
        out.append(paint(leaf(b, t, size * .5, seg=seg), look))
    return out


def grow(h, lean, r0, branches, wob=.5, roots=5, seed=0, crown=.45):
    """A twisted trunk with splayed roots; returns (skeleton points, edges, branch tips)."""
    q = random.Random(seed); pts, edges, tips = {}, [], []; N = 7; prev = None; path = []
    for i in range(N + 1):
        t = i / N; p = Vector((lean * t * t + wob * math.sin(t * 5 + seed) * t, wob * .7 * math.cos(t * 4 + seed) * t, h * t)); path.append(p)
        pts[f"t{i}"] = (tuple(p), r0 * (1 - .78 * t) * (1.25 if i == 0 else 1));
        if prev: edges.append((prev, f"t{i}"))
        prev = f"t{i}"
    tips.append(path[-1])
    for k in range(roots):
        a = TAU * k / roots + q.uniform(-.3, .3); L = r0 * q.uniform(2.6, 4)
        pts[f"r{k}a"] = ((math.cos(a) * L * .45, math.sin(a) * L * .45, r0 * .42), r0 * .42); pts[f"r{k}b"] = ((math.cos(a) * L, math.sin(a) * L, -.12), r0 * .14)
        edges += [("t0", f"r{k}a"), (f"r{k}a", f"r{k}b")]
    for k in range(branches):
        i = min(N - 1, int(N * (crown + (1 - crown) * k / branches))) ; b = path[i]; a = k * 2.4 + seed; L = h * q.uniform(.2, .36)
        m = b + Vector((math.cos(a) * L * .5, math.sin(a) * L * .38, L * .22)); e = b + Vector((math.cos(a) * L, math.sin(a) * L * .7, L * q.uniform(.4, .8)))
        r = r0 * .34; pts[f"b{k}m"] = (tuple(m), r * .7); pts[f"b{k}e"] = (tuple(e), r * .25); edges += [(f"t{i}", f"b{k}m"), (f"b{k}m", f"b{k}e")]; tips.append(e)
    return pts, edges, tips


def tree(name, h, lean, r0, branches, crown_r, seed, ratio=.4, lo="#134646", hi="#7ccf8b", n=78, **kw):
    pts, edges, tips = grow(h, lean, r0, branches, seed=seed, **kw)
    out = [join([paint(slim(limbs(pts, edges, 2), k), bark)], n) for n, k in ((name, ratio), (name + "_lo", ratio * .22))]   # _lo stands far away
    if crown_r:
        parts = []
        for t in tips: parts += clump(t + Vector((0, 0, crown_r * .2)), crown_r * rnd.uniform(1, 1.45), n, lo, hi, size=crown_r * .34)
        out.append(join(parts, name + "_leaf"))
    return out


def rock(name, size, seed, cuts=3, look=None):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=cuts, radius=1)
    for v in bm.verts:
        p = v.co.copy(); k = 1 + .5 * noise.noise(p * .9 + Vector((seed, 0, 0))) + .16 * noise.noise(p * 2.8 + Vector((0, seed, 0)))
        q = p * k; f = .22; q = Vector([round(x / f) * f * .55 + x * .45 for x in q])        # chiselled planes
        v.co = Vector((q.x * size[0], q.y * size[1], q.z * size[2]))
    lowest = min(v.co.z for v in bm.verts)
    for v in bm.verts: v.co.z -= lowest * .8
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.update()
    o = obj(me); m = o.modifiers.new("b", "BEVEL"); m.width = .02; m.segments = 1; m.limit_method = "ANGLE"; bake(o)
    return join([paint(o, look or stone())], name)


def plants():
    out = []
    def one(name, parts): out.append(join(parts, name))
    p = []
    for i in range(16):
        a = rnd.uniform(0, TAU); r = rnd.uniform(0, .2); h = rnd.uniform(.25, .62); b = Vector((math.cos(a) * r, math.sin(a) * r, 0))
        p.append(paint(leaf(b, b + Vector((math.cos(a) * h * .5, math.sin(a) * h * .5, h)), .022, fold=.2, curl=.25, seg=3), lambda q, n: (mix(rgb("#0f3d3c"), rgb("#8edc8f"), q.z / .6), .02)))
    one("grass_leaf", p)
    p = []
    for i in range(9):
        a = TAU * i / 9 + rnd.uniform(-.2, .2); d = Vector((math.cos(a), math.sin(a), 0)); L = rnd.uniform(.8, 1.15)
        for k in range(9):
            t = (k + 1) / 10; c = d * L * t + Vector((0, 0, L * (1.15 * t - .95 * t * t))); w = .24 * math.sin(math.pi * (.15 + .8 * t))
            for s in (1, -1): p.append(paint(leaf(c, c + d.cross(Vector((0, 0, 1))) * s * w + d * w * .5 - Vector((0, 0, w * .2)), .035, seg=2), lambda q, n: (mix(rgb("#0f4242"), rgb("#74d293"), q.z * 1.6), .02)))
    one("fern_leaf", p)
    p = []
    for i in range(8):
        a = TAU * i / 8 + rnd.uniform(-.25, .25); L = rnd.uniform(.7, 1.3); p.append(paint(leaf((0, 0, .02), (math.cos(a) * L * .7, math.sin(a) * L * .7, L * .8), .2, fold=.3, curl=.35, seg=6), lambda q, n: (mix(rgb("#0d3a44"), rgb("#5fbf9a"), q.z), .03)))
    one("broad_leaf", p)
    one("bush_leaf", clump((0, 0, .45), .75, 46, "#103f44", "#77cb88", .26) + clump((.7, .1, .3), .5, 26, "#103f44", "#77cb88", .22))
    p = [paint(limbs({k: ((.1 * math.sin(k * 1.3), .06 * math.cos(k), -k * .55), .022) for k in range(9)}, [(k, k + 1) for k in range(8)], 1), bark)]
    for i in range(34):
        z = -rnd.uniform(.1, 4.4); a = rnd.uniform(0, TAU); p.append(paint(leaf((0, 0, z), (math.cos(a) * .2, math.sin(a) * .2, z - .16), .06, seg=2), lambda q, n: (mix(rgb("#17504c"), rgb("#83d58c"), rnd.random()), .02)))
    one("vine_leaf", p)
    p = []
    for i in range(12):
        x, y, h = rnd.uniform(-.4, .4), rnd.uniform(-.3, .3), rnd.uniform(1, 2); p.append(paint(leaf((x, y, -.3), (x + rnd.uniform(-.3, .3), y, h), .03, curl=.12, seg=4), lambda q, n: (mix(rgb("#123f49"), rgb("#7fcab0"), q.z / 2), .02)))
        if i % 3 == 0: p.append(paint(ball((x, y, h), (.04, .04, .13), seg=8), lambda q, n: (rgb("#ffd79a"), .5)))
    one("reed_leaf", p)
    one("lily_leaf", [paint(ball((0, 0, 0), (1, 1, .06), seg=24, warp=lambda x, y, z: (x * (1 - .35 * max(0, math.cos(4 * (math.atan2(y, x) - .4)) - .9) * 10 * (x * x + y * y)), y, z + .9 * (x * x + y * y) ** 3)), lambda q, n: (mix(rgb("#2a7d6b"), rgb("#93e0a0"), q.length), .06))])

    def cap(c, r, h, col, g=.75):
        c = Vector(c); q = [paint(limbs({"a": (tuple(c), r * .28), "b": (tuple(c + Vector((r * .12, 0, h * .55))), r * .18), "c": (tuple(c + Vector((0, 0, h))), r * .2)}, [("a", "b"), ("b", "c")], 1), lambda p, n: (rgb("#cfe9e0") * .8, .22))]
        q.append(paint(ball(c + Vector((0, 0, h)), (r, r, r * .72), seg=18, warp=lambda x, y, z: (x * (1.06 if z < 0 else 1), y * (1.06 if z < 0 else 1), max(z, -.12 + .1 * (1 - x * x - y * y)))), lambda p, n: (rgb(col) * (1.1 if n.z < .2 else .8), g if n.z < .3 else g * .45)))
        for i in range(5): a = i * 2.4; q.append(paint(ball(c + Vector((math.cos(a) * r * .55, math.sin(a) * r * .55, h + r * .56)), (r * .12, r * .12, r * .06), seg=6), lambda p, n: (rgb("#eafff4"), .9)))
        return q
    one("mush", cap((0, 0, 0), .2, .42, "#54e0cf") + cap((.3, .1, 0), .13, .26, "#54e0cf") + cap((-.24, -.08, 0), .1, .2, "#8ff0c8") + cap((.08, -.22, 0), .07, .13, "#8ff0c8"))
    one("bouncer", cap((0, 0, 0), .95, .85, "#ff9d6e", .55))
    # the blossom that opens for Yuno: shut, then open wide enough to stand on
    for name, spread, L in (("bud_leaf", .22, .8), ("bloom_leaf", 1.35, 1.25)):
        p = [paint(limbs({"a": ((0, 0, -1.3), .07), "b": ((.08, 0, -.6), .06), "c": ((0, 0, 0), .1)}, [("a", "b"), ("b", "c")], 1), lambda q, n: (rgb("#2f7a62"), .05))]
        for ringi, m in ((0, 9), (1, 7)):
            for i in range(m):
                a = TAU * i / m + ringi * .3; s = spread * (1 - .3 * ringi); d = Vector((math.cos(a) * math.sin(s), math.sin(a) * math.sin(s), math.cos(s) + (.06 if spread > 1 else 0)))
                p.append(paint(leaf((0, 0, 0), d * L * (1 - .2 * ringi), .3 * (1 if spread > 1 else .62), fold=.22, curl=-.12, seg=6), lambda q, n: (mix(rgb("#ff8fb0"), rgb("#ffe6c4"), q.length / L), .4 if spread > 1 else .12)))
        p.append(paint(ball((0, 0, .1), (.2, .2, .13), seg=12), lambda q, n: (rgb("#ffe08a"), 1 if spread > 1 else .3)))
        one(name, p)
    p = [paint(limbs({0: ((0, 0, 0), .016), 1: ((.05, 0, -.7), .014), 2: ((0, 0, -1.4), .02)}, [(0, 1), (1, 2)], 1), bark), paint(ball((0, 0, -1.62), (.09, .09, .12), seg=10), lambda q, n: (rgb("#ffe3a0"), 1))]
    for i in range(6): a = TAU * i / 6; p.append(paint(leaf((0, 0, -1.4), (math.cos(a) * .22, math.sin(a) * .22, -1.78), .11, fold=.3, curl=-.3, seg=4), lambda q, n: (mix(rgb("#ffb45e"), rgb("#fff0c4"), (-q.z - 1.4) * 3), .6)))
    one("lamp_leaf", p)
    p = []
    for i in range(7):
        a = rnd.uniform(0, TAU); r = rnd.uniform(0, .3); h = rnd.uniform(.5, 1.7) * (1.2 - r); d = Vector((math.cos(a) * .35, math.sin(a) * .35, 1)).normalized(); w = h * .13
        c = turned((0, 0, 0), [(w * .7, -.1), (w, h * .3), (w * .9, h * .78), (w * .06, h)], seg=6, bevel=.012); c.data.transform(Matrix.Translation((math.cos(a) * r, math.sin(a) * r, 0)) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
        p.append(paint(c, lambda q, n: (mix(rgb("#5a4bd6"), rgb("#9ff2ff"), .35 + .4 * n.x + q.z * .3), .34)))
    one("crystal", p)
    p = []
    for i in range(5):
        x, y, L, w = rnd.uniform(-.7, .7), rnd.uniform(-.4, .4), rnd.uniform(.8, 2.6), rnd.uniform(.14, .3); p.append(paint(turned((x, y, 0), [(w * 1.5, .25), (w, -.1), (w * .6, -L * .5), (w * .06, -L)], seg=8, bevel=.02), stone("#4b4a68", "#3f7a72", .3)))
    one("stalactite", p)
    return out


def ruins():
    """Hard-surface: bevelled stone, inset panels, turned bronze, real gears."""
    out = []; st, br, dk = stone("#66758a"), metal(), metal("#3d3838", "#8a6f4c", "#24504e", .4)
    glow = lambda c, g=1: (lambda p, n: (rgb(c), g))
    def one(name, *parts): out.append(join([paint(o, l) for o, l in parts], name))
    def shaft(n):
        P = [(turned((0, 0, 0), [(.62, 0), (.62, .22), (.5, .3), (.5, .42), (.4, .5)], seg=8), st)]
        for i in range(n): P.append((turned((0, 0, .5 + i * .92), [(.4, 0), (.43, .05), (.41, .86), (.37, .9)], seg=16, bevel=.025), st)); P.append((turned((0, 0, .46 + i * .92), [(.44, 0), (.46, .03), (.44, .08)], seg=16), br))
        return P
    P = shaft(4) + [(plate((0, 0, 4.4), (1.1, 1.1, .3), panel=.12), st), (plate((0, 0, 4.66), (1.3, 1.3, .2)), st)]
    one("pillar", *P)
    one("pillar_broken", *shaft(2), (rock_part(.42, 2.7), st))
    A = []
    for s in (1, -1):
        for i in range(4): A.append((plate((s * 2.1, 0, .55 + i * 1.05), (.9 - .02 * i, .95, 1), (0, 0, 0), .06, panel=.14 if i % 2 else 0), st))
        A.append((plate((s * 2.1, 0, 4.35), (1.15, 1.15, .2), bevel=.04), br))
    for i in range(9):
        a = math.pi * (i + .5) / 9; A.append((plate((math.cos(a) * 2.1, 0, 4.5 + math.sin(a) * 2.1), (.78, .9, .92), (0, -(a - math.pi / 2), 0), .06, taper=.0, panel=.12 if i == 4 else 0), st))
    A.append((turned((0, -.5, 6.62), [(.34, 0), (.34, .05), (.22, .08)], (math.pi / 2, 0, 0), seg=20), br)); A.append((ball((0, -.56, 6.62), (.16, .05, .16), seg=12), glow("#7fe8ff", .6)))
    one("arch", *A)
    one("slab", (plate((0, 0, -.25), (3, 1.8, .5), bevel=.06, panel=.16, depth=.05), st), (plate((0, 0, -.52), (2.5, 1.4, .14)), br), *[(turned((x, -.93, -.25), [(.09, 0), (.09, .05), (.05, .07)], (math.pi / 2, 0, 0), seg=10), br) for x in (-1.25, 1.25)])
    one("wall", *[(plate((-1.5 + 1.5 * (i % 3) + (.35 if (i // 3) % 2 else -.2), 0, .5 + i // 3), (1.42, 1.2 - .06 * (i % 2), .94), bevel=.06, panel=.13 if i in (4, 6) else 0), st) for i in range(12)])
    G = [(plate((x, 0, 1.75), (.17, .2, 3.4), bevel=.03), br) for x in (-.9, -.45, 0, .45, .9)] + [(plate((0, 0, z), (2.2, .3, .24), bevel=.04, panel=.06), dk) for z in (.3, 1.75, 3.3)]
    G += [(turned((0, -.18, 1.75), [(.5, 0), (.5, .1), (.36, .16)], (math.pi / 2, 0, 0), seg=24), br), (ball((0, -.32, 1.75), (.2, .06, .2), seg=14), glow("#ffc46b", .5))] + [(plate((x, 0, -.02), (.12, .14, .3), taper=.7, rot=(math.pi, 0, 0)), br) for x in (-.9, -.45, 0, .45, .9)]
    one("gate", *G)
    gear = [(turned((0, 0, -.15), [(1.5, 0), (1.52, .04), (1.52, .26), (1.5, .3)], seg=128, teeth=16, tooth=.26), br), (turned((0, 0, -.22), [(.42, 0), (.45, .05), (.45, .4), (.3, .46)], seg=20), dk), (turned((0, 0, -.18), [(1.15, 0), (1.15, .36), (1.05, .36), (1.05, 0)], seg=40), dk)]
    gear += [(plate((math.cos(a) * .75, math.sin(a) * .75, .1), (.7, .16, .22), (0, 0, a), .03, taper=.1), dk) for a in [TAU * k / 6 for k in range(6)]]
    one("gear", *gear)
    one("button", (plate((0, 0, .03), (1.7, 1.5, .16), bevel=.04), st)); one("button_top", (turned((0, 0, 0), [(.66, 0), (.66, .14), (.56, .2)], seg=24), br), (turned((0, 0, .19), [(.36, 0), (.36, .03), (.3, .04)], seg=24), glow("#7fe8ff", .5)))
    # a bowl that drinks light: Yuno's pulse fills it and the machine it feeds wakes
    one("bowl", (turned((0, 0, 0), [(.5, 0), (.5, .14), (.3, .24), (.16, .5), (.14, .95), (.26, 1.1)], seg=16), st), *[(plate((math.cos(a) * .42, math.sin(a) * .42, 1.36), (.09, .24, .62), (0, .42, a), .02, taper=.4), br) for a in [TAU * k / 7 for k in range(7)]])
    one("bowl_light", (ball((0, 0, 1.38), (.27, .27, .27), seg=16), glow("#ffe6a8", 1)))
    one("boulder", (turned((0, 0, 0), [(.7, .0), (.86, .2), (.9, .55), (.9, 1.1), (.86, 1.45), (.7, 1.65)], seg=10, bevel=.05), st), (turned((0, 0, .74), [(.93, 0), (.95, .04), (.95, .15), (.93, .19)], seg=20), br), *[(plate((math.cos(a) * .94, math.sin(a) * .94, .83), (.06, .2, .34), (0, 0, a), .02), glow("#7fe8ff", .4)) for a in [TAU * k / 5 for k in range(5)]])
    one("lift", (plate((0, 0, -.2), (3, 1.7, .4), bevel=.06, panel=.18, depth=.05), br), (turned((0, 0, -.75), [(.5, 0), (.55, .06), (.55, .26), (.9, .36)], seg=24), dk), (turned((0, 0, -.93), [(.28, 0), (.42, .06), (.42, .16)], seg=20), glow("#7fe8ff", .8)))
    one("plank", *[(plate((-.8 + .4 * i, rnd.uniform(-.05, .05), -.07), (.36, 1.7 + rnd.uniform(-.15, .15), .12), (0, rnd.uniform(-.04, .04), rnd.uniform(-.04, .04)), .02), lambda p, n: (mix(rgb("#4a3a3a"), rgb("#92765f"), .4 + .4 * n.z + .4 * noise.noise(p * 5)), 0)) for i in range(5)])
    # carved panels: the story, for anyone who stops to look. Drawn as raised light on dark stone.
    def mural(name, alive):
        q = [(plate((0, 0, 2), (5.4, .5, 4), bevel=.08), st), (plate((0, -.2, 2), (5, .2, 3.6), bevel=.04), lambda p, n: (rgb("#1c2433"), 0))]
        on = lambda c, k=.9: glow(c if alive else "#47566b", k if alive else .05)
        bar = lambda a, b, w, look: q.append((plate(((a[0] + b[0]) / 2, -.33, (a[1] + b[1]) / 2), (w, .07, math.dist(a, b)), (0, math.atan2(b[0] - a[0], b[1] - a[1]), 0), .015), look))
        dot = lambda x, z, r, look: q.append((ball((x, -.33, z), (r, .05, r), seg=12), look))
        # the wheel
        for i in range(12): a = TAU * i / 12; dot(-1.35 + math.cos(a) * .95, 2.35 + math.sin(a) * .95, .1, on("#ffe2a0"))
        for i in range(4): a = math.pi * i / 4 + .13; bar((-1.35 - math.cos(a) * .85, 2.35 - math.sin(a) * .85), (-1.35 + math.cos(a) * .85, 2.35 + math.sin(a) * .85), .07, on("#ffe2a0", .5))
        bar((-1.9, .4), (-1.35, 2.3), .1, on("#ffe2a0", .3)); bar((-.8, .4), (-1.35, 2.3), .1, on("#ffe2a0", .3))
        # the wolf: standing guard with the coal in its chest, or crouched to spring with a hole there
        body = glow("#8fd8e8", .45); dz = 0 if alive else -.35; P = lambda *q: [bar(a, b, w, body) for a, b, w in zip(q[0], q[0][1:], q[1])]
        P(((.75, 1.95 + dz), (1.5, 2.05 + dz), (1.8, 2.5 + dz * 2), (2.2, 2.4 + dz * 2.4), (2.42, 2.28 + dz * 2.6)), (.3, .22, .17, .1))
        P(((.75, 1.95 + dz), (.42, 1.75 + dz if alive else 2.2), (.2, 1.4 if alive else 2.45)), (.12, .08)); P(((2.0, 2.3 + dz * 2.4), (2.3, 2.12 + dz * 2.9)), (.06,))
        for x, kn, ft in (((.72, .92, .8), (.95, 1.12, 1.0), (1.42, 1.42, 1.44), (1.62, 1.62, 1.64)) if alive else ((.72, 1.05, .7), (.95, 1.25, .95), (1.42, 1.75, 1.6), (1.6, 2.0, 1.9))): P(((x, 1.9 + dz), (kn, 1.15 + dz * .6), (ft, .42)), (.12, .08))
        for x in (1.78, 1.92): bar((x, 2.55 + dz * 2), (x - (.03 if alive else .2), 2.85 + dz * 2), .07, body)
        for i in range(5): bar((.75 + .17 * i, 2.08 + dz), (.66 + .17 * i, 2.28 + dz), .035, body)
        if alive: dot(1.36, 1.92, .17, glow("#ff9a4c", 1))
        else:     # an empty chest, drawn as a ring
            for i in range(8): a = TAU * i / 8; dot(1.36 + math.cos(a) * .17, 1.62 + math.sin(a) * .17, .03, glow("#ff5a3c", .8))
        for k, x in enumerate((-.35, .05, .4, 2.0) if alive else (-.4, .15)):    # the small workers, busy or fallen
            r = .1; dot(x, .55 if alive else .47, r, on("#ffd98a", .7)); [bar((x + d * .06, .52), (x + d * .17, .4), .03, on("#ffd98a", .4)) for d in (1, -1)]
        one(name, *q)
    mural("mural_a", True)      # with its heart, the keeper turns the wheel and the wheel feeds everyone
    mural("mural_b", False)     # and this is what they had always feared
    return out


def rock_part(r, h):
    o = ball((0, 0, h - .5), (r * .95, r * .95, .5), seg=10, rough=.5, seed=4)
    return o


def tube(a, b, r0, r1, seg=14):
    a, b = Vector(a), Vector(b); d = b - a
    o = turned((0, 0, 0), [(r0, 0), (r1, d.length)], seg=seg, bevel=.05); o.data.transform(Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()); o.data.update()
    return o


def heart():
    """The great wheel that drives the valley. The tower stands; heart_wheel turns about its own centre, 17 m up."""
    br, dk, st = metal(), metal("#3d3f49", "#a5adbd", "#7a4a2c", .5), stone("#5d6a78", "#3f7a52", .5)
    base, wheel, lamps, R = [], [], [], 13
    for y in (-2.6, 2.6):
        for s in (1, -1):
            base += [paint(tube((s * 8.5, y * 1.5, 0), (s * .9, y, 17), .95, .6, 12), dk)] + [paint(turned(Vector((s * 8.5, y * 1.5, 0)).lerp(Vector((s * .9, y, 17)), f), [(1.02, -.3), (1.2, -.2), (1.2, .2), (1.02, .3)], (0, -s * .42, 0), seg=18, bevel=.04), br) for f in (.16, .42, .68)]
            base.append(paint(plate((s * 8.7, y * 1.55, .6), (4, 3, 3.4), bevel=.2, panel=.35, depth=.15, taper=.2), st))
        base.append(paint(plate((0, y * 1.25, 6.2), (11.6, .7, 1), bevel=.1, panel=.2, depth=.1), dk)); base.append(paint(turned((0, y * 1.15, 17), [(1.5, -.5), (1.9, -.4), (1.9, .4), (1.5, .5)], (math.pi / 2, 0, 0), seg=28, bevel=.06), br))
    n = 30
    for i in range(n):
        a = TAU * i / n; c, s = math.cos(a), math.sin(a); L = TAU * R / n
        wheel.append(paint(plate((c * R, 0, s * R), (1.5, 2.3, L * 1.03), (0, -a, 0), .1, panel=.22, depth=.14), br if i % 5 else dk)); wheel.append(paint(plate((c * (R + 1.1), 0, s * (R + 1.1)), (1.1, 1.8, L * .46), (0, -a, 0), .1, taper=0), dk))
        lamps.append(paint(ball((c * R, -1.25, s * R), (.3, .16, .3), seg=12), lambda p, n: (rgb("#ffcf7a"), 1)))
        q = (R - 3.4); wheel.append(paint(plate((c * q, 0, s * q), (.45, 1.2, TAU * q / n * 1.05), (0, -a, 0), .06), dk))
    for i in range(10):
        a = TAU * i / 10; c, s = math.cos(a), math.sin(a)
        wheel.append(paint(tube((c * 1.6, 0, s * 1.6), (c * (R - .6), 0, s * (R - .6)), .5, .3, 10), dk)); wheel.append(paint(plate((c * 6.2, -.45, s * 6.2), (6.4, .16, .34), (0, -a, 0), .05), br))
        lamps.append(paint(plate((c * 6.2, -.58, s * 6.2), (5.4, .08, .12), (0, -a, 0), .02), lambda p, n: (rgb("#ffb35c"), 1)))
    wheel.append(paint(turned((0, 1.7, 0), [(1.4, 0), (2.4, .2), (2.4, 1.1), (1.7, 1.3), (1.7, 2.6), (1.2, 2.9), (1.2, 3.3)], (math.pi / 2, 0, 0), seg=32, bevel=.06), br))
    lamps.append(paint(ball((0, -1.62, 0), (.95, .2, .95), seg=24), lambda p, n: (rgb("#ffd890"), 1)))
    return [join(base, "heart"), join(wheel, "heart_wheel"), join(lamps, "heart_lamps")]


def build(path, preview):
    objs = []
    objs += tree("tree_a", 9, 1.2, .62, 6, 1.5, 1) + tree("tree_b", 13, -.8, .5, 7, 1.35, 5, crown=.55, hi="#69c79c") + tree("tree_c", 7.5, 4.2, .5, 5, 1.25, 9, wob=.8, hi="#9adf86")
    objs += tree("tree_dead", 8, 1.6, .48, 7, 0, 13, wob=.9, crown=.3)
    objs += [rock("rock_a", (.8, .6, .6), 1), rock("rock_b", (1.5, 1, 1.1), 5), rock("rock_c", (.5, .45, .8), 8), rock("cliff", (3.6, 2.2, 4.2), 12, 4), rock("cave", (3.4, 2, 2.6), 21, 4, stone("#4a4768", "#37706e", .35))]
    objs += plants() + ruins() + heart()
    for o in objs: print("note:", o.name, len(o.data.polygons))
    if preview:
        for o in objs: o.hide_render = True
        done = {}
        for o in objs:
            base = o.name.replace("_leaf", "").replace("_top", "").replace("_light", "").replace("_wheel", "").replace("_lamps", ""); done.setdefault(base, []).append(o)
        for base, group in done.items():
            lo = [min(v.co[i] for o in group for v in o.data.vertices) for i in range(3)]; hi = [max(v.co[i] for o in group for v in o.data.vertices) for i in range(3)]
            for o in group: o.hide_render = False
            size = max(hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1]) * 1.15; mid = (hi[2] + lo[2]) / 2
            stage(size, mid - (2 if size < 20 else 0) + (2 if size < 20 else 0), (260, 260))(18, mid + .0); snap(os.path.join(preview, f"w_{base}.png"))
            for o in group: o.hide_render = True
        for o in objs: o.hide_render = False
    for o in bpy.context.scene.objects: o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_texcoords=False)
