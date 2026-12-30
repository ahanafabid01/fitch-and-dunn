"""Lantern Row and the Long Wood: autumn trees, crooked houses, and things to knock over, ring, light and climb."""
from kit import *
from make_world import grow, tube, rnd
from heroes import cloth, sheet

wood = cloth("#3e2a22", "#a87c58", 7); dark = cloth("#241a1c", "#6a4c40", 7); brass = metal("#8a6a3c", "#ffd992", "#4a6a58", .3); st = stone("#7a7280", "#8a7a44", .35)
glow = lambda c, g=1: (lambda p, n: (rgb(c), g))


def bark(base, hi, moss="#7a7a3a"):
    b, h, m = rgb(base), rgb(hi), rgb(moss)

    def fn(p, n):
        g = noise.noise(Vector((p.x * 4, p.y * 4, p.z * .9))) * .6 + noise.noise(Vector((p.x * 11, p.y * 11, p.z * 2.2))) * .4
        return mix(mix(b, h, .3 + .3 * n.z + .6 * g), m, max(0, n.z * .8 + g * .5 - .45)), 0
    return fn


def birch(p, n):      # white, with black scars
    g = noise.noise(Vector((p.x * 3, p.y * 3, p.z * 7))); c = mix(rgb("#8d8078"), rgb("#f4e9da"), .55 + .3 * n.x + .25 * n.z)
    return (rgb("#2b2224") if g > .33 or p.z < .3 and g > .1 else c), 0


def crown(c, r, n, cols, size, flat=.6, seed=0):
    """A cloud of leaves: denser and darker inside, sunlit on top, with stray twigs of leaves breaking the outline."""
    c = Vector(c); lo, mid, hi = (rgb(x) for x in cols); q = random.Random(seed); out = []

    def look(p, n):
        k = .5 + .5 * (p - c).z / (r * flat) + .3 * noise.noise(p * 1.3 + Vector((seed, 0, 0))) + .1 * noise.noise(p * 5)
        return (mix(lo, mid, k * 1.7) if k < .59 else mix(mid, hi, (k - .59) * 2)), .015
    out.append(paint(ball(c, (r * .5, r * .5, r * .5 * flat), seg=9, rough=.3, seed=seed), look))
    for i in range(n):
        z = 1 - 2 * (i + .5) / n; a = i * 2.39996; k = math.sqrt(1 - z * z); d = Vector((math.cos(a) * k, math.sin(a) * k, z * flat))
        far = (.5, .72, .86, .98, 1.12)[i % 5] * q.uniform(.94, 1.06); b = c + d * r * far * (1 + .22 * noise.noise(d * 2.2 + Vector((seed, 0, 0))))
        t = b + (d * .7 + Vector((q.uniform(-.7, .7), q.uniform(-.7, .7), q.uniform(-.75, .1)))) * size * q.uniform(1, 1.6)
        out.append(paint(leaf(b, t, size * q.uniform(.5, .68), fold=.3, seg=2), look))
    return out


def autumn(name, h, lean, r0, branches, cr, cols, seed, look, n=150, size=.4, flat=.66, **kw):
    pts, edges, tips = grow(h, lean, r0, branches, seed=seed, **kw); q = random.Random(seed)
    # each big branch forks again, so the crown sits on something
    for k in range(branches):
        e = Vector(pts[f"b{k}e"][0]); m = Vector(pts[f"b{k}m"][0]); d = (e - m).normalized()
        for j in range(2):
            f = e + (d + Vector((q.uniform(-.8, .8), q.uniform(-.8, .8), q.uniform(.1, .7)))).normalized() * h * .11; pts[f"b{k}f{j}"] = (tuple(f), r0 * .05); edges.append((f"b{k}e", f"b{k}f{j}"))
    body = limbs(pts, edges, 2); lo = body.copy(); lo.data = body.data.copy(); bpy.context.collection.objects.link(lo)
    out = [join([paint(slim(body, min(.42, 3000 / len(body.data.polygons))), look)], name), join([paint(slim(lo, min(.1, 450 / len(lo.data.polygons))), look)], name + "_lo")]; parts = []
    for i, t in enumerate(tips): parts += crown(t + Vector((0, 0, cr * .18)), cr * q.uniform(.85, 1.35), n, cols, size, flat, seed * 7 + i)
    return out + [join(parts, name + "_leaf")]


def lit(x, y, z, w, h, frame=dark):      # a window with someone home
    o = [(plate((x, y, z), (w, .06, h), bevel=.01), glow("#ffc56a", .62)), (plate((x, y - .03, z), (.05, .06, h), bevel=.008), frame), (plate((x, y - .03, z), (w, .06, .05), bevel=.008), frame)]
    for a, b, c, d in ((0, h / 2, w + .2, .1), (0, -h / 2, w + .28, .12), (-w / 2, 0, .1, h + .1), (w / 2, 0, .1, h + .1)): o.append((plate((x + a, y - .04, z + b), (c, .14, d), bevel=.015), frame))
    return o


def shut(x, y, z, w, h, col):
    return [(plate((x + s * (w / 2 + .23), y - .07, z), (.36, .05, h), (0, 0, s * .16), bevel=.012, panel=.05), cloth(*col, 9)) for s in (1, -1)]


def roofing(w, d, z, rise, col, sag=.14):
    """Rows of slates on two slopes, sagging a little in the middle: nothing here was built with a level."""
    o = []; look = cloth(*col, 5); rows = 7; was, SEGS[0] = SEGS[0], 0
    for side in (1, -1):
        for r in range(rows):
            t = r / rows; n = max(4, int(w / .5))
            for i in range(n):
                x = (i + .5 + (.5 if r % 2 else 0) - .25) / n * w - w / 2; s = sag * (1 - (2 * x / w) ** 2)
                o.append((plate((x, -side * (d / 2 + .25) * (1 - t), z + rise * t - s + rnd.uniform(-.02, .02)), (w / n * 1.06, (d / 2) / rows * 1.75 + .1, .07), (side * math.atan2(rise, d / 2), 0, rnd.uniform(-.04, .04)), bevel=.012), look))
    for i in range(int(w / .4)): x = -w / 2 + .2 + i * .4; o.append((turned((x - .22, 0, z + rise - sag * (1 - (2 * x / w) ** 2) + .02), [(.1, 0), (.11, .02), (.11, .4), (.09, .42)], (0, math.pi / 2, 0), seg=8 if was else 5, bevel=.01), look))
    SEGS[0] = was; return o


def house(name, *a, **k):      # once for the street, once for far away
    out = []; keep = rnd.getstate()
    for tail, n in (("", 1), ("_lo", 0)): SEGS[0] = n; rnd.setstate(keep); out.append(house_at(name + tail, *a, **k))
    SEGS[0] = 2; return out


def house_at(name, w, h, d, wall, roof, shutters, upper=True, seed=0, door=True, chimney=1):
    """Its front faces -y. A stone foot, plaster between leaning timbers, an upper floor that juts out."""
    global rnd; q = random.Random(seed); wl = cloth(*wall, 2.2); o = []; f = -d / 2; h1 = h * (.52 if upper else 1)
    o.append((plate((0, 0, .28), (w + .16, d + .16, .7), bevel=.06), st)); o.append((plate((0, 0, h1 / 2 + .2), (w, d, h1), bevel=.05), wl))
    if upper: o.append((plate((0, -.16, h1 + (h - h1) / 2 + .15), (w + .34, d + .34, h - h1), bevel=.05), wl)); o.append((plate((0, f - .16, h1 + .2), (w + .5, .3, .2), bevel=.03), dark))
    if upper:
        for i in range(int(w / .8) + 1): o.append((plate((-w / 2 + i * w / int(w / .8), f - .22, h1 + .06), (.13, .5, .13), bevel=.02), dark))
    for x in [-w / 2 + .06, w / 2 - .06] + ([-w / 6, w / 6] if w > 4.5 else [0]):
        o.append((plate((x, f - .02, h1 / 2 + .3), (.15, .1, h1 - .2), (0, q.uniform(-.03, .03), 0), bevel=.015), dark))
        if upper: o.append((plate((x * 1.06, f - .36, (h + h1) / 2 + .15), (.14, .1, h - h1), (0, q.uniform(-.04, .04), 0), bevel=.015), dark))
    if upper:
        for s in (1, -1): o.append((plate((s * w * .33, f - .35, (h + h1) / 2 + .1), (.12, .08, (h - h1) * 1.05), (0, s * .55, 0), bevel=.012), dark))
    # gable ends, then the roof
    rise = d * .62; bm = bmesh.new(); W = (w + (.3 if upper else 0)) / 2 - .04; D = d / 2 + (.15 if upper else 0); vs = [bm.verts.new(v) for v in ((-W, -D, h), (-W, D, h), (-W, 0, h + rise), (W, -D, h), (W, D, h), (W, 0, h + rise))]
    for k in ((0, 2, 1), (3, 4, 5), (0, 3, 5, 2), (1, 2, 5, 4), (0, 1, 4, 3)): bm.faces.new([vs[i] for i in k])
    me = bpy.data.meshes.new("gable"); bm.to_mesh(me); bm.free(); me.update(); o.append((obj(me), wl)); o += roofing(w + .9, d + .6, h + .02, rise + .1, roof)
    if door:
        x = -w * .25; o += [(plate((x, f - .03, 1.05), (.95, .1, 1.75), bevel=.02), cloth(*shutters, 9)), (ball((x, f - .05, 1.92), (.475, .05, .3), seg=16), cloth(*shutters, 9)), (ball((x + .3, f - .11, 1.0), (.045, .045, .045), seg=8), brass), (plate((x, f - .3, .1), (1.3, .6, .22), bevel=.04), st)]
        for s in (1, -1): o.append((plate((x + s * .54, f - .05, 1.05), (.12, .16, 1.9), bevel=.02), dark))
        o.append((plate((x, f - .28, 2.36), (1.6, .75, .09), (.35, 0, 0), bevel=.02), cloth(*roof, 5)))
        o += lit(w * .22, f - .02, 1.25, .9, .95) + shut(w * .22, f, 1.25, .9, .95, shutters)
        o.append((plate((w * .22, f - .2, .68), (1.2, .28, .22), bevel=.02), wood))
        for i in range(9): a = q.uniform(-.5, .5); o.append((ball((w * .22 + a, f - .2 + q.uniform(-.08, .08), .86 + q.uniform(0, .1)), (.075, .075, .07), seg=7), (lambda c: lambda p, n: (rgb(c) * (.7 + .4 * n.z), .03))(q.choice(("#ff8f4c", "#ffd25e", "#d9483c")))))
    if upper:
        for x in ((-w * .24, w * .24) if w > 4 else (0,)): o += lit(x, f - .34, h1 + (h - h1) * .56, .72, .85) + shut(x, f - .32, h1 + (h - h1) * .56, .72, .85, shutters)
        o.append((ball((0, -W * 0 + f - .1, h + rise * .45), (.001, .001, .001), seg=6), dark))
    if chimney:
        x = w * .3 * chimney; z = h + rise * .55
        for i in range(6): o.append((plate((x + q.uniform(-.03, .03), .2, z + i * .3), (.62 - .03 * (i % 2), .62, .28), (0, 0, q.uniform(-.06, .06)), bevel=.03), st))
        o.append((plate((x, .2, z + 1.78), (.8, .8, .12), bevel=.03), st)); o.append((turned((x, .2, z + 1.84), [(.17, 0), (.15, .35), (.18, .38)], seg=12), cloth("#8a4a30", "#d98a5c", 5)))
    return join([paint(a, b) for a, b in o], name)


def props():
    out = []; SEGS[0] = 1
    def one(name, *parts): out.append(join([paint(a, b) for a, b in parts], name))
    T = lambda a, b, r, r1=None, seg=8: tube(a, b, r, r if r1 is None else r1, seg)
    # lamp post, and the flame that Yuno's light brings back
    P = [(turned((0, 0, 0), [(.24, 0), (.24, .12), (.15, .2), (.12, .42)], seg=12), st), (T((0, 0, .35), (0, 0, 2.5), .06, .05), dark), (plate((0, 0, 2.44), (.4, .4, .06), bevel=.015), brass), (turned((0, 0, 3.0), [(.3, 0), (.2, .13), (.05, .22), (.03, .3)], seg=8, bevel=.01), brass)]
    P += [(T((x * .16, y * .16, 2.46), (x * .19, y * .19, 3.02), .016), dark) for x in (1, -1) for y in (1, -1)] + [(plate((0, 0, 2.15), (.62, .04, .05), bevel=.01), dark)]
    one("post", *P); one("post_light", (ball((0, 0, 0), (.1, .1, .17), seg=12, warp=lambda x, y, z: (x * (1 - .5 * max(0, z)), y * (1 - .5 * max(0, z)), z)), glow("#ffd489")))
    # breakables
    one("pot", (turned((0, 0, 0), [(.17, 0), (.3, .16), (.31, .34), (.19, .52), (.17, .56), (.23, .62), (.2, .63)], seg=14, bevel=.012), cloth("#8a452c", "#f0a070", 4)), (turned((0, 0, .27), [(.318, 0), (.322, .015), (.318, .07)], seg=14, bevel=.004), cloth("#efe0c0", "#ffffff", 5)))
    C = [(plate((0, 0, .36), (.64, .64, .64), bevel=.02), dark)] + [(plate((x, y, .36), (.1, .1, .74), bevel=.02), wood) for x in (.31, -.31) for y in (.31, -.31)] + [(plate((0, s * .335, .15 + .21 * i), (.7, .05, .18), (0, rnd.uniform(-.03, .03), 0), bevel=.012), wood) for s in (1, -1) for i in range(3)] + [(plate((s * .335, 0, .15 + .21 * i), (.05, .7, .18), bevel=.012), wood) for s in (1, -1) for i in range(3)] + [(plate((0, .22 * i, .72), (.74, .2, .05), bevel=.012), wood) for i in (-1, 0, 1)]
    one("crate", *C)
    one("shard", (plate((0, 0, 0), (.5, .16, .04), taper=.3, bevel=.01), wood))
    # a heap of leaves to run through
    L = [(ball((0, 0, 0), (.75, .6, .22), seg=12, rough=.4, seed=3, warp=lambda x, y, z: (x, y, max(z, -.1))), cloth("#7a2e18", "#d98a3c", 6))]
    for i in range(75): a, r = i * 2.4, math.sqrt(i / 75); p = Vector((math.cos(a) * r * .95, math.sin(a) * r * .75, .27 * (1 - r * r) + rnd.uniform(0, .05))); c = rnd.choice(("#e8842c", "#f5b43c", "#b8341f", "#d9602a", "#ffd76a")); L.append((leaf(p, p + Vector((rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), rnd.uniform(-.03, .14))), .06, seg=2), (lambda c: lambda p, n: (rgb(c) * (.75 + .35 * abs(n.z)), .01))(c)))
    one("pile_leaf", *L)
    # bells and chimes
    one("bell_frame", *[(T((s * .75, 0, 0), (s * .62, 0, 2.9), .1, .08), wood) for s in (1, -1)], (plate((0, 0, 2.95), (2, .2, .2), bevel=.03), wood), (plate((0, 0, 3.2), (2.3, .9, .08), (.0, 0, 0), bevel=.02), cloth("#5a2a2a", "#c97a5c", 5)), *[(plate((s * .72, 0, .1), (.5, .6, .24), bevel=.05), st) for s in (1, -1)])
    one("bell", (turned((0, 0, -.92), [(.44, 0), (.42, .06), (.33, .2), (.26, .5), (.24, .66), (.14, .78), (.05, .82), (.05, .92)], seg=26, bevel=.01), metal("#a8752e", "#ffe6a0", "#4a8a78", .15)), (ball((0, 0, -.94), (.08, .08, .09), seg=10), brass))
    one("chime", (plate((0, 0, 0), (.6, .1, .06), bevel=.015), wood), *[(T((-.22 + .11 * i, 0, -.06), (-.22 + .11 * i, 0, -.45 - .1 * (i % 3) - .04 * i), .02), metal("#8fb0b8", "#f0ffff", "#5a7a7a", .1)) for i in range(5)], (leaf((0, 0, -.5), (0, 0, -.95), .09, seg=3), glow("#ffb45e", .3)))
    # the wood's own machinery
    log = lambda L, r: (turned((-L / 2, 0, 0), [(r * .94, 0), (r, .06), (r * .96, L * .4), (r * 1.03, L * .7), (r, L - .06), (r * .94, L)], (0, math.pi / 2, 0), seg=14, bevel=.02), wood)
    one("ram", log(2.3, .5), *[(turned((x, 0, 0), [(.52, 0), (.55, .02), (.55, .16), (.52, .18)], (0, math.pi / 2, 0), seg=18, bevel=.012), metal("#3d3f49", "#a5adbd", "#7a4a2c", .5)) for x in (-.95, .75)], *[(turned((s * 1.14, 0, 0), [(.3, 0), (.18, .16), (.02, .3)], (0, s * math.pi / 2, 0), seg=10, bevel=.01), metal("#3d3f49", "#a5adbd", "#7a4a2c", .5)) for s in (1, -1)])
    one("beam", log(6.8, .24), *[(plate((s * 3.05, 0, .2), (2.1, 1.35, .16), bevel=.03, panel=.12), wood) for s in (1, -1)])
    one("prop_rock", (ball((0, 0, .1), (.55, .7, .62), seg=14, rough=.35, seed=6), st))
    # roots and boughs wide enough to walk on. Top at 0, two metres each way
    R = [(limbs({i: ((-2.1 + i * .7, .16 * math.sin(i * 2.1 + s), -.3 + .06 * math.sin(i * 1.7 + s * 2) + s * .0), .26 - .02 * abs(i - 3)) for i in range(7)}, [(i, i + 1) for i in range(6)], 2), bark("#4a332c", "#a88468")) for s in (0,)] + [(limbs({i: ((-2.1 + i * .7, -.42 + .2 * math.sin(i * 1.3), -.28 + .05 * math.sin(i)), .17) for i in range(7)}, [(i, i + 1) for i in range(6)], 1), bark("#4a332c", "#a88468")), (limbs({i: ((-2.1 + i * .7, .45 + .15 * math.cos(i * 1.7), -.27 + .05 * math.cos(i)), .17) for i in range(7)}, [(i, i + 1) for i in range(6)], 1), bark("#4a332c", "#a88468"))]
    for i in range(22): x = rnd.uniform(-1.9, 1.9); y = rnd.uniform(-.55, .55); R.append((leaf((x, y, -.06), (x + rnd.uniform(-.2, .2), y + rnd.uniform(-.3, .3), rnd.uniform(-.02, .1)), .06, seg=2), (lambda c: lambda p, n: (rgb(c), .02))(rnd.choice(("#e8842c", "#f5b43c", "#8a8f3c", "#b8341f")))))
    one("bough", *R)
    # roofs and awnings you can run along. Top at 0
    A = [(plate((0, -.05, -.22), (1, 2.3, .1), (.12, 0, 0), bevel=.02), (lambda p, n: ((rgb("#c8462e") if int((p.x + 9) * 5) % 2 else rgb("#f2dfb8")) * (.75 + .3 * n.z), .02)))]; one("awning", *A)
    one("awning_post", (T((0, -1.05, -2.6), (0, -1.05, -.2), .055), wood), (T((0, -1.05, -.7), (0, -.2, -.22), .035), wood))
    out_roof = roofing(1.0, 2.6, -.72, .72, ("#3a3f58", "#8a94b8"), 0); one("ridge", *out_roof, (plate((0, 0, -1.1), (1, 2.5, .8), bevel=.02), cloth("#a8865c", "#efd9ac", 3)))
    # what stands about
    one("cart", (plate((0, 0, .75), (2, 1.05, .12), bevel=.03), wood), *[(plate((0, s * .52, .98), (2, .07, .36), bevel=.02), wood) for s in (1, -1)], *[(plate((s * 1, 0, .98), (.07, 1.05, .36), bevel=.02), wood) for s in (1, -1)], *[(turned((-.35, s * .62, .5), [(.5, -.04), (.52, -.03), (.52, .03), (.5, .04)], (math.pi / 2, 0, 0), seg=22, bevel=.01), dark) for s in (1, -1)], *[(T((1, s * .4, .75), (2.1, s * .3, .45), .04), wood) for s in (1, -1)],
        *[(ball((-.7 + .3 * (i % 5), -.3 + .3 * (i // 5), 1.05 + .06 * (i % 2)), (.2, .2, .17), seg=10, warp=lambda x, y, z: (x * (1 + .08 * abs(math.sin(4 * math.atan2(y, x)))), y * (1 + .08 * abs(math.sin(4 * math.atan2(y, x)))), z)), cloth("#c2551a", "#ffb04c", 4)) for i in range(14)])
    one("pumpkin", (ball((0, 0, .26), (.36, .36, .27), seg=20, warp=lambda x, y, z: (x * (.93 + .12 * abs(math.sin(4 * math.atan2(y, x)))), y * (.93 + .12 * abs(math.sin(4 * math.atan2(y, x)))), z * (1 - .25 * (1 - min(1, x * x + y * y))))), cloth("#c2551a", "#ffb04c", 3)), (limbs({0: ((0, 0, .48), .05), 1: ((.05, 0, .62), .03)}, [(0, 1)], 1), cloth("#4a5a2a", "#9aa85c", 6)))
    one("fence", *[(plate((-1 + .5 * i, 0, .45), (.13, .07, .95 + .1 * (i % 2)), (0, rnd.uniform(-.06, .06), 0), taper=.12, bevel=.015), wood) for i in range(5)], *[(plate((0, .05, z), (2.2, .06, .1), (0, rnd.uniform(-.02, .02), 0), bevel=.012), wood) for z in (.3, .68)])
    one("bench", (plate((0, 0, .45), (1.6, .42, .08), bevel=.02), wood), *[(plate((s * .6, 0, .22), (.1, .36, .44), bevel=.02), dark) for s in (1, -1)])
    one("table", (plate((0, 0, .78), (2.4, .9, .09), bevel=.025), wood), *[(plate((s * .95, 0, .38), (.12, .7, .76), bevel=.02), dark) for s in (1, -1)], (ball((.2, 0, .95), (.26, .26, .16), seg=16, warp=lambda x, y, z: (x, y, min(z, .5))), brass), (turned((-.6, .1, .82), [(.12, 0), (.16, .08), (.15, .09)], seg=12, bevel=.004), cloth("#e6d8bc", "#ffffff", 8)), (ball((.75, -.1, .9), (.24, .14, .11), seg=12, rough=.2), cloth("#8a5020", "#f0b870", 6)))
    one("campfire", *[(limbs({0: ((math.cos(a) * .55, math.sin(a) * .55, .05), .07), 1: ((-math.cos(a) * .08, -math.sin(a) * .08, .32), .05)}, [(0, 1)], 1), dark) for a in [TAU * k / 5 for k in range(5)]], *[(ball((math.cos(a) * .72, math.sin(a) * .72, .06), (.17, .14, .13), seg=8, rough=.3, seed=k), st) for k, a in enumerate(TAU * k / 9 for k in range(9))])
    one("lantern", (turned((0, 0, -.42), [(.09, 0), (.13, .02), (.13, .05)], seg=10, bevel=.005), brass), (turned((0, 0, -.38), [(.09, 0), (.125, .1), (.125, .2), (.08, .29)], seg=10, bevel=.004), glow("#ffb45e", .8)), (turned((0, 0, -.1), [(.12, 0), (.07, .05), (.02, .1)], seg=10, bevel=.005), brass))
    # a bird: body, and one wing used twice
    one("bird", (ball((0, 0, 0), (.06, .13, .065), seg=12), cloth("#2a2430", "#8a7486", 14)), (ball((0, -.12, .05), (.045, .05, .045), seg=10), cloth("#2a2430", "#8a7486", 14)), (turned((0, -.155, .045), [(.016, 0), (.002, .05)], (math.pi / 2, 0, 0), seg=6, bevel=.001), glow("#ffb04c", .1)), (leaf((0, .1, 0), (0, .27, .02), .045, seg=2), cloth("#2a2430", "#8a7486", 14)))
    one("bird_wing", (leaf((0, 0, 0), (.3, .06, .02), .075, seg=3), cloth("#2a2430", "#8a7486", 14)))
    return out


def build(path, preview):
    G, C = ("#8a3a12", "#f09a2c", "#ffd968"), ("#5e1420", "#c8342a", "#ff8a48"); O = ("#6a2410", "#d9682a", "#ffb85c"); Y = ("#7a5a14", "#e8b83a", "#fff08c")
    br, dk = bark("#33262a", "#8a6a60"), bark("#241d24", "#6f5a5c")
    objs = autumn("maple_a", 8.4, 1.1, .56, 7, 1.5, O, 3, br) + autumn("maple_b", 7.2, -2.4, .5, 6, 1.42, C, 8, dk, wob=.7) + autumn("oak", 9.6, .6, .74, 9, 1.75, G, 14, br, n=165, size=.46, wob=.6, crown=.36) + autumn("birch", 10.5, .9, .24, 8, .95, Y, 21, birch, n=130, size=.27, flat=1.0, wob=.35, roots=4, crown=.45)
    objs += [*house("house_a", 5.2, 5.2, 3.6, ("#a8865c", "#f3dfb4"), ("#6a2a22", "#d9785c"), ("#2f5a66", "#8fc4cc"), seed=1), *house("house_b", 4.2, 5.8, 3.4, ("#8f6a58", "#ecc4a0"), ("#34405a", "#8fa0c8"), ("#6a3a1c", "#e0a050"), seed=4, chimney=-1), *house("house_c", 6.2, 2.9, 3.8, ("#a89a7a", "#fff0cc"), ("#5a4a20", "#c8a850"), ("#5a2f3a", "#d98a94"), upper=False, seed=7), *house("house_d", 4.6, 6.4, 3.4, ("#7c7a6a", "#dcd8b8"), ("#4a2a3a", "#b87a90"), ("#3a5a34", "#a0c880"), seed=11)]
    objs += props()
    for o in objs: print("note:", o.name, len(o.data.polygons))
    if preview:
        for o in objs: o.hide_render = True
        def shot(name, items, size, mid, px, yaw=14):
            for n, x, y in items: q = bpy.data.objects[n]; q.hide_render = False; q.location = (x, y, 0)
            stage(size, mid, px, (.2, .2, .26))(yaw); snap(os.path.join(preview, name + ".png"))
            for n, x, y in items: q = bpy.data.objects[n]; q.hide_render = True; q.location = (0, 0, 0)
        shot("row_trees", [(n + s, x, 0) for n, x in (("maple_a", -11), ("maple_b", -3), ("oak", 5), ("birch", 14)) for s in ("", "_leaf")], 38, 5, (1500, 620))
        shot("row_houses", [("house_a", -9.5, 0), ("house_b", -3, 0), ("house_c", 3.6, 0), ("house_d", 10.5, 0)], 30, 3.6, (1500, 560))
        shot("row_props", [(n, -11 + i * 1.75, 0) for i, n in enumerate(("post", "pot", "crate", "pile_leaf", "bell_frame", "ram", "awning", "ridge", "cart", "pumpkin", "table", "campfire", "bird"))], 26, 1.2, (1500, 330))
    export(path, objs)
