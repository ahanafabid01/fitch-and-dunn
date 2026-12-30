"""The Keeper (modelled in wolf.py), and the valley's workers gone wrong without its heart."""
from kit import *
from make_heroes import export_rigs
from wolf import keeper
from heroes import cloth


def cyc(t, k=0): return math.sin(TAU * (t + k))


def tube(a, b, r0, r1, seg=14):
    """A turned strut between two points."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    o = turned((0, 0, 0), [(r0 * .7, 0), (r0, L * .06), (r0, L * .2), (r0 * .72, L * .24), (r1 * .72, L * .78), (r1, L * .82), (r1, L * .95), (r1 * .7, L)], seg=seg, bevel=.015)
    o.data.transform(Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()); o.data.update()
    return o


def joint(p, r, w):
    """A wheel-like hinge lying across the body."""
    x = Vector(p)
    return turned((x.x - w / 2, x.y, x.z), [(r * .55, -.04), (r * .6, 0), (r, .03), (r, w * .38), (r * .8, w * .44), (r * .8, w * .56), (r, w * .62), (r, w - .03), (r * .6, w), (r * .55, w + .04)], (0, math.pi / 2, 0), seg=22, bevel=.02)


def gloom():
    """A six-legged tinker, small enough to ride in a pocket until it leaps at your face."""
    shell, dark, red = metal("#7a5230", "#e8b070", "#3a5a58", .4), metal("#33343c", "#8f97a8", "#5a3a2a", .5), lambda p, n: (rgb("#ff4a26"), 1)
    bones = {"root": ((0, 0, .28), (0, 0, .5), None), "body": ((0, .2, .3), (0, -.25, .32), "root")}
    parts = [(paint(turned((0, .04, .2), [(.2, 0), (.3, .04), (.33, .1), (.31, .2), (.22, .3), (.08, .34)], seg=22, bevel=.012), shell), "body"), (paint(turned((0, .04, .27), [(.32, 0), (.355, .015), (.355, .045), (.32, .06)], seg=22, bevel=.008), dark), "body"),
             (paint(turned((0, .04, .53), [(.05, 0), (.05, .06), (.08, .07), (.08, .1)], seg=12, bevel=.006), dark), "body"), (paint(turned((0, -.26, .33), [(.09, 0), (.115, .02), (.115, .06), (.085, .075)], (math.pi / 2, 0, 0), seg=18, bevel=.008), dark), "body"), (paint(ball((0, -.325, .33), (.08, .03, .08), seg=14), red), "body")]
    for k in range(8): a = TAU * k / 8; parts.append((paint(ball((math.cos(a) * .35, .04 + math.sin(a) * .35, .3), (.018, .018, .018), seg=6), shell), "body"))
    for s in (1, -1): parts.append((paint(plate((s * .09, -.4, .22), (.04, .2, .05), (.5, 0, s * .3), .01, taper=.4), dark), "body"))      # pincers
    for s in (1, -1):
        for k, y in enumerate((-.2, .03, .25)):
            n = ("L" if s > 0 else "R") + str(k); h, m, f = (s * .24, y, .28), (s * .47, y * 1.25, .44), (s * .56, y * 1.5, 0)
            bones["leg" + n] = (h, m, "body"); bones["tip" + n] = (m, f, "leg" + n)
            parts += [(paint(tube(h, m, .045, .035, 8), dark), "leg" + n), (paint(ball(m, (.05, .05, .05), seg=8), shell), "tip" + n), (paint(limbs({"a": (m, .035), "b": (f, .008)}, [("a", "b")], 0), dark), "tip" + n)]
    R = Rig("gloom", bones, parts, soft=8)

    def crawl(t, k=1):
        p = {"root_loc": (0, 0, .02 * cyc(2 * t)), "body": (3 * cyc(2 * t), 4 * cyc(t), 0)}
        for i, n in enumerate(("L0", "R0", "L1", "R1", "L2", "R2")):
            ph = t + (.5 if i in (1, 2, 5) else 0); s = 1 if n[0] == "L" else -1
            p["leg" + n] = (0, -s * 22 * max(0, cyc(ph)) * k, s * 24 * math.cos(TAU * ph) * k); p["tip" + n] = (0, s * 14 * max(0, cyc(ph)) * k, 0)
        return p
    R.action("crawl", .7, crawl)
    R.action("stun", .5, lambda t: {**crawl(t, 1.3), "root": (0, 172, 0), "root_loc": (0, 0, .1)})
    low = {**crawl(0), "root_loc": (0, .1, -.1), "body": (-16, 0, 0)}
    R.action("wind", .5, lambda t: keys(t, (0, crawl(0)), (.5, low), (.8, {**low, "body": (-20, 5, 0)}), (1, {**low, "body": (-22, 0, 0)})))
    R.action("leap", .5, lambda t: {"body": (26, 0, 0), **{"leg" + n: (0, (-34 if n[0] == "L" else 34), (30 if n[1] == "0" else -30 if n[1] == "2" else 0) * (1 if n[0] == "L" else -1)) for n in ("L0", "R0", "L1", "R1", "L2", "R2")}})
    return R


def husk():
    """A watchman: an overheated core in an iron frame, shut inside plates that Asta can break off one by one."""
    slab, bronze = stone("#5b6470", "#4f8a55", .55), metal()
    ink = metal("#2c2d35", "#8b92a4", "#6a3a24", .5)
    pts = {"hip": ((0, .08, .78), (.24, .2)), "chest": ((0, 0, 1.32), (.4, .3)), "neck": ((0, -.2, 1.62), .17)}
    edges = [("hip", "chest"), ("chest", "neck")]
    bones = {"root": ((0, .08, .78), (0, .06, .95), None), "chest": ((0, .06, .95), (0, -.05, 1.55), "root"), "head": ((0, -.2, 1.6), (0, -.42, 1.92), "chest")}
    for s in (1, -1):
        n = "L" if s > 0 else "R"
        pts |= {"sh" + n: ((s * .52, 0, 1.48), .19), "el" + n: ((s * .78, .06, 1.02), .13), "wr" + n: ((s * .84, -.08, .56), .16), "ha" + n: ((s * .84, -.12, .36), .21), "th" + n: ((s * .2, .06, .7), .17), "kn" + n: ((s * .27, 0, .4), .12), "an" + n: ((s * .28, .06, .1), .13), "to" + n: ((s * .29, -.14, .07), (.14, .07))}
        edges += [("chest", "sh" + n), ("sh" + n, "el" + n), ("el" + n, "wr" + n), ("wr" + n, "ha" + n), ("hip", "th" + n), ("th" + n, "kn" + n), ("kn" + n, "an" + n), ("an" + n, "to" + n)]
        bones |= {"arm" + n: ((s * .52, 0, 1.48), (s * .78, .06, 1.02), "chest"), "fore" + n: ((s * .78, .06, 1.02), (s * .84, -.12, .3), "arm" + n), "thigh" + n: ((s * .2, .06, .72), (s * .27, 0, .4), "root"), "shin" + n: ((s * .27, 0, .4), (s * .28, 0, .05), "thigh" + n)}
    parts = [(paint(limbs(pts, edges, 2), ink), ["root", "chest"] + [b + x for x in "LR" for b in ("arm", "fore", "thigh", "shin")]), (paint(ball((0, -.26, 1.78), (.2, .22, .22), seg=18, rough=.12), ink), "head"),
             (paint(ball((0, -.24, 1.3), (.21, .16, .23), seg=18, rough=.15, seed=2), lambda p, n: (mix(rgb("#ff5a2c"), rgb("#ffd08a"), .4 + .6 * noise.noise(p * 14)), 1)), "chest")]
    for s in (1, -1): parts.append((paint(ball((s * .085, -.455, 1.8), (.045, .02, .024), (0, s * .3, 0), seg=10), lambda p, n: (rgb("#ff8a4c"), 1)), "head"))
    for s in (1, -1):
        parts.append((paint(tube((s * .2, .3, 1.25), (s * .26, .42, 1.85), .07, .06, 10), ink), "chest"))
        for a, b, r, w in (((s * .55, .02, 1.42), (s * .74, .06, 1.1), .17, "arm"), ((s * .22, .05, .68), (s * .26, .01, .46), .17, "thigh")): parts.append((paint(tube(a, b, r, r * .8, 14), ink), w + ("L" if s > 0 else "R")))
    R = Rig("husk", bones, parts, soft=6)
    P = lambda lean=8, z=0, head=0, aL=(-6, 12, 0), aR=(-6, -12, 0), fL=-26, fR=-26, tL=0, tR=0, sL=8, sR=8, roll=0, tw=0: {"root": (0, roll, 0), "root_loc": (0, 0, z), "chest": (lean, 0, tw), "head": (head - lean * .6, 0, -tw * .6), "armL": aL, "armR": aR, "foreL": (fL, 0, 0), "foreR": (fR, 0, 0), "thighL": (tL, 0, 0), "thighR": (tR, 0, 0), "shinL": (sL, 0, 0), "shinR": (sR, 0, 0)}
    R.action("walk", 1.1, lambda t: P(lean=16, z=-.05 + .05 * abs(cyc(t)), aL=(26 * cyc(t), 14, 0), aR=(-26 * cyc(t), -14, 0), tL=-30 * cyc(t) - 6, tR=30 * cyc(t) - 6, sL=14 + 34 * max(0, math.cos(TAU * t + .5)), sR=14 + 34 * max(0, math.cos(TAU * (t + .5) + .5)), roll=6 * cyc(t), tw=9 * cyc(t)))
    R.action("idle", 2.4, lambda t: P(lean=13 + 2.5 * cyc(t), z=-.03, aL=(-4 + 3 * cyc(t), 16, 0), aR=(-4 + 3 * cyc(t), -16, 0)))
    up, hit = P(lean=-24, z=.02, head=-8, aL=(-172, 6, 0), aR=(-172, -6, 0), fL=-44, fR=-44, tL=-14, tR=14), P(lean=52, z=-.24, head=-18, aL=(-74, 2, 0), aR=(-74, -2, 0), fL=-8, fR=-8, tL=-66, tR=-40, sL=92, sR=72)
    R.action("smash", 1.6, lambda t: keys(t, (0, P(lean=13)), (.36, up), (.45, up), (.52, hit), (.74, hit), (1, P(lean=13))))
    R.action("reel", 1.2, lambda t: P(lean=-16 + 5 * cyc(t), z=-.3, head=-20 + 10 * cyc(t, .2), aL=(10 + 8 * cyc(t), 34, 0), aR=(10 - 8 * cyc(t), -34, 0), fL=-10, fR=-10, tL=-80, tR=-4, sL=96, sR=100, roll=7 * cyc(t)))
    # plates, in the order they break
    out, add = {}, lambda k, o, look: out.setdefault(k, []).append(paint(o, look))
    for s in (1, -1):
        k = "husk_1_armL" if s > 0 else "husk_1_armR"
        add(k, plate((s * .6, 0, 1.56), (.56, .6, .24), (0, s * .5, 0), .06, panel=.1, depth=.05, taper=.3), slab); add(k, plate((s * .66, 0, 1.72), (.12, .46, .22), (0, s * .5, 0), .03, taper=.6), bronze)
        k = "husk_2_foreL" if s > 0 else "husk_2_foreR"
        add(k, plate((s * .86, -.1, .5), (.46, .46, .5), (.1, 0, 0), .07, panel=.09, depth=.04, taper=-.25), slab); add(k, turned((s * .85, -.04, .74), [(.2, 0), (.24, .03), (.24, .09), (.2, .12)], seg=16), bronze)
    add("husk_3_head", plate((0, -.33, 1.86), (.46, .5, .5), (.12, 0, 0), .08, panel=.09, depth=.05, taper=.3), slab); add("husk_3_head", plate((0, -.6, 1.8), (.36, .06, .07), (.1, 0, 0), .02), bronze)
    for s in (1, -1): add("husk_3_head", ball((s * .1, -.6, 1.8), (.05, .03, .03), seg=8), lambda p, n: (rgb("#ff8a4c"), 1)); add("husk_3_head", plate((s * .26, -.2, 2.1), (.08, .3, .42), (-.4, s * .3, 0), .02, taper=.7), bronze)
    add("husk_4_chest", plate((0, -.36, 1.3), (.8, .2, .7), (.1, 0, 0), .08, panel=.13, depth=.06, taper=-.15), slab); add("husk_4_chest", turned((0, -.44, 1.32), [(.2, 0), (.22, .04), (.15, .07), (.1, .05)], (math.pi / 2, 0, 0), seg=20), bronze); add("husk_4_chest", plate((0, .32, 1.36), (.76, .18, .7), (-.1, 0, 0), .08, panel=.12, depth=.05), slab)
    R.plates = [join(v, k) for k, v in out.items()]
    return R


def shade():
    """A courier kite: canvas vanes on a brass pod, one lamp, bad temper."""
    ink, canvas = metal("#4d4a50", "#d9b27a", "#3a5a58", .4), cloth("#5a3024", "#d98a58", 6)
    bones = {"root": ((0, 0, .4), (0, 0, .6), None), "body": ((0, .1, .4), (0, -.3, .46), "root"), "tail": ((0, .2, .38), (0, .55, .26), "body"), "tail2": ((0, .55, .26), (0, .95, .2), "tail")}
    parts = [(paint(limbs({"a": ((0, -.24, .46), (.17, .16)), "b": ((0, .08, .42), (.15, .14)), "c": ((0, .5, .27), .07), "d": ((0, .95, .2), .015)}, [("a", "b"), ("b", "c"), ("c", "d")], 2), ink), ["body", "tail", "tail2"])]
    parts += [(paint(turned((0, -.34, .47), [(.12, 0), (.15, .02), (.15, .07), (.11, .09)], (math.pi / 2, 0, 0), seg=20, bevel=.01), ink), "body"), (paint(ball((0, -.425, .47), (.105, .04, .105), seg=16), lambda p, n: (rgb("#ff5a2c"), 1)), "body")]
    for y in (-.18, .06): parts.append((paint(turned((0, y, .44), [(.165, 0), (.19, .015), (.19, .04), (.165, .055)], (math.pi / 2, 0, 0), seg=20, bevel=.008), ink), "body"))
    for s in (1, -1):
        n = "L" if s > 0 else "R"; bones |= {"wing" + n: ((s * .1, 0, .5), (s * .6, .06, .6), "body"), "wingb" + n: ((s * .6, .06, .6), (s * 1.15, .22, .52), "wing" + n)}
        for tip, w in (((1.2, .1, .72), .2), ((1.12, .36, .46), .2), ((.8, .5, .34), .19), ((.5, .5, .3), .15)):
            parts.append((paint(leaf((s * .08, .02, .5), (s * tip[0], tip[1], tip[2]), w, fold=.08, curl=.1, seg=8, up=(0, .2, 1)), canvas), ["wing" + n, "wingb" + n]))
        parts.append((paint(limbs({"a": ((s * .1, 0, .5), .03), "b": ((s * .6, .06, .62), .022), "c": ((s * 1.2, .12, .7), .008)}, [("a", "b"), ("b", "c")], 1), ink), ["wing" + n, "wingb" + n]))
    R = Rig("shade", bones, parts, soft=7)
    P = lambda flap=0, tip=0, body=0, tail=0, z=0: {"root_loc": (0, 0, z), "body": (body, 0, 0), "tail": (tail, 0, 0), "tail2": (tail * 1.4, 0, 0), "wingL": (0, -flap, 0), "wingR": (0, flap, 0), "wingbL": (0, -tip, 0), "wingbR": (0, tip, 0)}
    R.action("fly", .8, lambda t: P(34 * cyc(t), 30 * cyc(t, -.16), 6 + 4 * cyc(t), 10 * cyc(t, -.2), -.05 * cyc(t, .08)))
    R.action("wind", .7, lambda t: keys(t, (0, P(10, 0)), (.6, P(62, 40, -26, -30, .08)), (.92, P(66, 46, -30, -34, .1)), (1, P(-30, -20, 24, 20))))
    R.action("stun", .5, lambda t: P(-24 + 14 * cyc(t), -46, 10, 6 * cyc(t), -.18))
    return R


def thorns():
    """The wall that closes behind you: braided cable and hooked iron, hot at the points."""
    rnd, parts = random.Random(6), []
    for i in range(9):
        a = TAU * i / 9; P = {}
        for k in range(8):
            z = -.3 + k * .82; r = (.5 - .035 * k) * (1 + .3 * math.sin(k * 1.7 + i)); aa = a + k * .75 * (1 if i % 2 else -1); P[k] = ((math.cos(aa) * r, math.sin(aa) * r * 1.6, z), .13 * (1 - k / 9))
        parts.append(paint(limbs(P, [(k, k + 1) for k in range(7)], 2), metal("#2a2b32", "#8a8f9c", "#7a4226", .55)))
        for k in range(26):
            j = rnd.randrange(7); f = rnd.random(); c = Vector(P[j][0]).lerp(Vector(P[j + 1][0]), f); d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.2, .8))).normalized(); L = rnd.uniform(.16, .42)
            parts.append(paint(limbs({"a": (tuple(c), .045), "b": (tuple(c + d * L), .004)}, [("a", "b")], 0), lambda p, n, c=c, L=L: (mix(rgb("#3a2a26"), rgb("#ff7a3c"), min(1, (p - c).length / L)), .75 * max(0, (p - c).length / L - .45))))
    return join(parts, "thorns")


def build(path, preview):
    a, b, c, d, wall = keeper(), gloom(), husk(), shade(), thorns()
    for r in (a, b, c, d):
        for act, n in r.actions: act.name = f"{r.o.name}_{act.name.split(chr(46))[0]}"
    print("note: keeper", len(a.mesh.data.polygons), "gloom", len(b.mesh.data.polygons), "husk", len(c.mesh.data.polygons) + sum(len(p.data.polygons) for p in c.plates), "shade", len(d.mesh.data.polygons), "thorns", len(wall.data.polygons), "faces")
    if preview:
        everyone = [a.mesh, a.skin, a.heart, a.eyes, b.mesh, c.mesh, d.mesh, wall, *c.plates]
        def only(*show_):
            for o in everyone: o.hide_render = o not in show_
        for r, clips, size in ((c, ("idle", "walk", "smash", "reel"), 3.6), (d, ("fly", "wind", "stun"), 3), (b, ("wind", "leap"), 1.6)):
            only(r.mesh)
            for k in clips:
                act, n = next(x for x in r.actions if x[0].name == f"{r.o.name}_{k}"); r.o.animation_data.action = act; bpy.context.scene.frame_set(round(n * .4)); stage(size, size * .3, (360, 360))(58); snap(os.path.join(preview, f"foe_{r.o.name}_{k}.png"))
        c.o.animation_data.action = None
        for pb in c.o.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        only(c.mesh, *c.plates); stage(3.6, 1.1, (360, 360))(40); snap(os.path.join(preview, "foe_husk_armour.png")); only(wall); stage(7, 2.8, (360, 360))(30); snap(os.path.join(preview, "foe_thorns.png")); only(a.mesh, a.skin, a.heart, a.eyes)
        act = lambda k: next(x for x in a.actions if x[0].name.startswith("keeper_" + k)); a.o.animation_data.action = act("idle")[0]; bpy.context.scene.frame_set(0)
        for i, (size, mid, yaw) in enumerate(((18, 5.5, 62), (7, 7.6, 40), (18, 5.5, 90), (18, 5.5, 12))): stage(size, mid, (700, 700))(yaw); snap(os.path.join(preview, f"keeper_{i}.png"))
        for i, (k, at) in enumerate((("chase", .1), ("chase", .35), ("chase", .6), ("chase", .85), ("cry", .5), ("snarl", .4), ("rest", 0), ("bow", 1))):
            clip, n = act(k); a.o.animation_data.action = clip; bpy.context.scene.frame_set(round(n * at)); stage(18, 5.5, (700, 700))(75); snap(os.path.join(preview, f"keeper_{i + 4}.png"))
        only(*everyone)
    export_rigs(path, (a, b, c, d), [a.skin, a.heart, a.eyes, wall, *c.plates])
