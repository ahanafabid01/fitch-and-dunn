"""The Keeper, a walking engine whose heart was stolen, and the valley's workers gone wrong without it."""
from kit import *
from make_heroes import export_rigs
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


def keeper():
    bronze, dark, slab = metal(), metal("#3a3434", "#8a6f4c", "#24504e", .35), stone("#6b7480", "#4f8a55", .8)
    ink = lambda p, n: (mix(rgb("#0c0f18"), rgb("#2b3550"), .4 + .5 * n.z), 0)
    parts, rnd = [], random.Random(2)
    add = lambda o, look, who: parts.append((paint(o, look), who))
    bones = {"root": ((0, .4, 8.6), (0, .4, 9.6), None), "body": ((0, .9, 9.2), (0, -1.3, 9.9), "root"),
             "neck1": ((0, -1.3, 9.9), (0, -2.5, 11.1), "body"), "neck2": ((0, -2.5, 11.1), (0, -2.9, 12.6), "neck1"), "neck3": ((0, -2.9, 12.6), (0, -3.6, 13.8), "neck2"),
             "head": ((0, -3.6, 13.8), (0, -5.4, 13.5), "neck3"), "jaw": ((0, -3.9, 13.6), (0, -5.6, 13.1), "head"), "tail": ((0, 1.6, 9.3), (0, 3.6, 8.2), "body")}
    # cables and hoses show between the armour
    pts = {"b0": ((0, 1.9, 9.1), .24), "b1": ((0, .9, 9.75), .36), "b2": ((0, -.4, 10.15), .36), "b3": ((0, -1.4, 10.05), .33), "n1": ((0, -2.5, 11.1), .26), "n2": ((0, -2.9, 12.6), .21), "n3": ((0, -3.6, 13.8), .24)}
    ks = list(pts); add(limbs(pts, list(zip(ks, ks[1:])), 2), ink, ["body", "neck1", "neck2", "neck3"])
    # armoured spine: overlapping plates, each with a recessed panel
    for i in range(7):
        t = i / 6; y = 1.75 - 3.1 * t; z = 9.55 + 1.0 * math.sin(math.pi * (.15 + .6 * t))
        add(plate((0, y, z), (1.25 - .5 * abs(t - .45), .62, .2), (.42 - .75 * t, 0, 0), .05, panel=.1, depth=.05, taper=.25), slab if i % 2 else bronze, "body")
        add(plate((0, y + .1, z + .22), (.12, .42, .34), (.42 - .75 * t, 0, 0), .03, taper=.55), bronze, "body")
    # neck: turned rings
    for who, a, b, n in (("neck1", (0, -1.45, 10.0), (0, -2.5, 11.1), 4), ("neck2", (0, -2.55, 11.25), (0, -2.9, 12.55), 4), ("neck3", (0, -2.98, 12.75), (0, -3.5, 13.6), 3)):
        a, b = Vector(a), Vector(b); d = (b - a).to_track_quat("Z", "Y").to_euler()
        for k in range(n):
            c = a.lerp(b, (k + .5) / n); r = .47 - .05 * int(who[-1]) - .012 * k
            add(turned(c, [(r * .8, -.12), (r, -.09), (r * 1.04, .02), (r * .9, .1), (r * .72, .13)], tuple(d), seg=18), bronze if k % 2 else dark, who)
    for s in (1, -1):
        n = "L" if s > 0 else "R"
        H, K, A, F = (s * 1.0, .5, 8.95), (s * 1.12, -.5, 5.4), (s * 1.12, .55, 1.5), (s * 1.12, -.05, .22)
        bones |= {"thigh" + n: (H, K, "root"), "shin" + n: (K, A, "thigh" + n), "foot" + n: (A, F, "shin" + n)}
        add(joint(H, .62, .55), bronze, "thigh" + n); add(tube(H, K, .36, .24), dark, "thigh" + n)
        add(plate((s * 1.32, .1, 7.5), (.16, .72, 2.1), (.27, 0, 0), .05, panel=.12, depth=.05, taper=.3), slab, "thigh" + n)
        add(joint(K, .4, .46), bronze, "shin" + n); add(tube(K, A, .22, .17), dark, "shin" + n)
        add(tube((s * 1.12, -.2, 5.2), (s * 1.12, .72, 2.6), .07, .05, 8), bronze, "shin" + n)      # piston
        add(plate((s * 1.12, -.42, 4.1), (.34, .13, 1.7), (.28, 0, 0), .04, panel=.07, depth=.03, taper=.35), slab, "shin" + n)
        add(joint(A, .27, .36), bronze, "foot" + n); add(tube(A, F, .16, .14), dark, "foot" + n)
        for dx, dy in ((-.45, -1.15), (0, -1.45), (.45, -1.15), (0, .75)):
            f = Vector(F); e = f + Vector((dx, dy, -.14)); add(tube(f, f.lerp(e, .55) + Vector((0, 0, .1)), .13, .1, 8), dark, "foot" + n)
            add(plate(f.lerp(e, .78), (.17, .62, .15), (.12, 0, math.atan2(dx, -dy) if dy < 0 else 0), .03, taper=.4), bronze, "foot" + n)
        # the cage: six hinged bronze ribs a side
        for i in range(6):
            y = 1.3 - i * .5; r = 1.2 - .13 * abs(i - 2.3); top = 9.72 + .06 * i
            q = [Vector((s * r * math.sin(math.pi * k / 6), y - .1 * k, top - (1 - math.cos(math.pi * k / 6)) * r)) for k in range(7)]
            for a, b in zip(q, q[1:]):
                m = (a + b) / 2; d = b - a
                add(plate(m, (.1, .15, d.length * 1.06), tuple(d.to_track_quat("Z", "Y").to_euler()), .025), bronze, "body")
            add(joint(q[0] + Vector((0, 0, .02)), .13, .2), dark, "body"); add(ball(q[3], (.09, .1, .09), seg=8), dark, "body")
    # the neck is an arm, and ends in a hand: a palm with one great lens, two fingers and a thumb
    add(turned((0, -3.45, 13.8), [(.34, 0), (.5, .06), (.5, .2), (.62, .26), (.62, .52), (.5, .6), (.44, .54)], (math.pi / 2, 0, 0), seg=28), bronze, "head")
    add(ball((0, -3.98, 13.8), (.42, .14, .42), seg=22), lambda p, n: (mix(rgb("#ff3a1c"), rgb("#ffd0a0"), max(0, 1 - ((p.x) ** 2 + (p.z - 13.8) ** 2) / .05)), 1 if (p.x ** 2 + (p.z - 13.8) ** 2) < .05 else .12), "head")
    for k in range(6): a = TAU * k / 6 + .5; add(ball((math.cos(a) * .55, -4.0, 13.8 + math.sin(a) * .55), (.05, .04, .05), seg=8), dark, "head")
    add(plate((0, -3.3, 14.2), (.8, .9, .3), (.1, 0, 0), .06, panel=.1, depth=.04, taper=.25), slab, "head")
    for who, q in (("head", [(.42, -3.8, 14.2), (.74, -4.9, 14.42), (.5, -6.0, 13.85), (.14, -6.75, 13.2)]), ("head", [(-.42, -3.8, 14.2), (-.74, -4.9, 14.42), (-.5, -6.0, 13.85), (-.14, -6.75, 13.2)]), ("jaw", [(0, -3.75, 13.25), (0, -4.8, 12.72), (0, -5.9, 12.75), (0, -6.65, 13.1)])):
        q = [Vector(v) for v in q]
        for i, (a, b) in enumerate(zip(q, q[1:])):
            r = .19 - .04 * i; add(joint(a, r * 1.25, r * 2), bronze, who); d = b - a
            if i < 2: add(tube(a, b, r * .8, r * .62, 12), dark, who); add(plate(a.lerp(b, .52) + Vector((0, 0, r * (.8 if who == "head" else -.8))), (r * 1.9, r * .7, d.length * .72), tuple(d.to_track_quat("Z", "Y").to_euler()), .03, taper=.2), slab, who)
            else: add(plate(a.lerp(b, .5), (r * 1.7, r * 1.5, d.length * 1.05), tuple(d.to_track_quat("Z", "Y").to_euler()), .03, taper=.75), bronze, who)
    for s in (1, -1):     # two smokestacks lean from its back, over a counterweight
        add(tube((s * .5, 1.7, 9.3), (s * .62, 2.9, 11.5), .3, .24, 18), dark, "tail"); d = (Vector((s * .62, 2.9, 11.5)) - Vector((s * .5, 1.7, 9.3))).to_track_quat("Z", "Y").to_euler()
        for f in (.25, .6, 1.0): add(turned(Vector((s * .5, 1.7, 9.3)).lerp(Vector((s * .62, 2.9, 11.5)), f), [(.27, -.08), (.35, -.04), (.35, .06), (.27, .1)], tuple(d), seg=18), bronze, "tail")
    add(plate((0, 2.35, 8.9), (1.5, 1.0, .9), (.4, 0, 0), .1, panel=.14, depth=.07, taper=-.1), slab, "tail"); add(joint((0, 2.9, 8.7), .34, 1.7), bronze, "tail")
    for i in range(70):  # centuries of moss and vine have grown over it
        t = rnd.random(); y = 1.7 - 3.1 * t; z = 9.75 + 1.0 * math.sin(math.pi * (.15 + .6 * t)); x = rnd.uniform(-.5, .5)
        if i < 26: q = rnd.uniform(.1, .22); add(ball((x, y, z + .06), (q, q, q * .5), seg=8, rough=.35, seed=i), lambda p, n: (mix(rgb("#24583c"), rgb("#8cc46a"), .3 + .5 * n.z), .02), "body")
        else: L = rnd.uniform(.6, 1.9); sx = 1 if x > 0 else -1; add(leaf((sx * (.5 + abs(x) * .3), y, z - .1), (sx * (.85 + abs(x) * .4), y + .1, z - .1 - L), .07, seg=5), lambda p, n: (rgb("#3f7a52") * .8, .02), "body")
    # its heart: a furnace coal in a brass cradle. Gone for most of the story.
    heart = join([paint(ball((0, .1, 8.75), (.5, .5, .6), seg=24, rough=.2, seed=3), lambda p, n: (mix(rgb("#ff5a24"), rgb("#ffd890"), .5 + .7 * noise.noise(p * 3.4)), 1))]
                 + [paint(turned((0, .1, 8.75 + z), [(r, -.05), (r + .07, 0), (r, .05)], seg=24), metal()) for z, r in ((-.42, .42), (0, .56), (.42, .42))], "keeper_heart")
    R = Rig("keeper", bones, parts, soft=6)

    def P(z=0, y=0, body=0, n1=0, n2=0, n3=0, head=0, jaw=0, tail=0, L=(0, 0, 0), Rr=(0, 0, 0), roll=0, yaw=0):
        return {"root_loc": (0, y, z), "root": (0, roll, 0), "body": (body, 0, 0), "neck1": (n1, 0, yaw * .3), "neck2": (n2, 0, yaw * .3), "neck3": (n3, 0, yaw * .4), "head": (head, 0, 0), "jaw": (-jaw, 0, 0), "tail": (tail, 0, 0),
                "thighL": (L[0], 0, 0), "shinL": (L[1], 0, 0), "footL": (L[2], 0, 0), "thighR": (Rr[0], 0, 0), "shinR": (Rr[1], 0, 0), "footR": (Rr[2], 0, 0)}
    # Legs are posed by the game (it picks its own footholds), so these move only body, neck and head.
    R.action("walk", 3.4, lambda t: P(body=3 * cyc(2 * t), n1=5 * cyc(2 * t, .1), n2=-5 * cyc(2 * t, .15), n3=4 * cyc(2 * t, .2), head=6 + 4 * cyc(2 * t, .3), tail=5 * cyc(2 * t), roll=3 * cyc(t)))
    R.action("chase", 1.5, lambda t: P(body=14 + 4 * cyc(2 * t), n1=34 + 6 * cyc(2 * t, .1), n2=22 - 6 * cyc(2 * t, .15), n3=8, head=-38 + 6 * cyc(2 * t), jaw=16, tail=-10, roll=4 * cyc(t)))
    R.action("idle", 5, lambda t: P(n1=3 * cyc(t), n2=-4 * cyc(t, .1), n3=3 * cyc(t, .2), head=8 + 5 * cyc(t, .3), tail=4 * cyc(t), yaw=26 * cyc(t, .1)))
    R.action("peer", 4, lambda t: P(body=24, n1=56 + 2 * cyc(t), n2=52, n3=30, head=-70 + 5 * cyc(t), tail=-14, yaw=16 * cyc(t)))
    low = P(body=30, n1=78, n2=62, n3=22, head=-34, jaw=4, tail=-18)
    R.action("strike", 1.6, lambda t: keys(t, (0, P()), (.34, P(body=-14, n1=-26, n2=-20, n3=-10, head=34, jaw=24, tail=12)), (.5, low), (.68, low), (1, P())))
    R.action("cry", 2.8, lambda t: keys(t, (0, P()), (.3, P(body=-12, n1=-20, n2=-24, n3=-20, head=-30, jaw=38)), (.75, P(body=-14, n1=-22, n2=-28, n3=-20, head=-36, jaw=42)), (1, P())))
    rest = lambda t: P(body=2, n1=64, n2=60 + 1.5 * cyc(t), n3=36, head=-58, tail=-6)
    R.action("bow", 4, lambda t: keys(t, (0, P()), (.45, low), (1, rest(0))))
    R.action("rest", 6, rest)
    R.heart = heart     # exported unparented; the game hangs it on the body bone
    return R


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
    """A watchman: an overheated core in an iron frame, shut inside plates that Dunn can break off one by one."""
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
        everyone = [a.mesh, a.heart, b.mesh, c.mesh, d.mesh, wall, *c.plates]
        def only(*show_):
            for o in everyone: o.hide_render = o not in show_
        for r, clips, size in ((c, ("idle", "walk", "smash", "reel"), 3.6), (d, ("fly", "wind", "stun"), 3), (b, ("wind", "leap"), 1.6)):
            only(r.mesh)
            for k in clips:
                act, n = next(x for x in r.actions if x[0].name == f"{r.o.name}_{k}"); r.o.animation_data.action = act; bpy.context.scene.frame_set(round(n * .4)); stage(size, size * .3, (360, 360))(58); snap(os.path.join(preview, f"foe_{r.o.name}_{k}.png"))
        c.o.animation_data.action = None
        for pb in c.o.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        only(c.mesh, *c.plates); stage(3.6, 1.1, (360, 360))(40); snap(os.path.join(preview, "foe_husk_armour.png")); only(wall); stage(7, 2.8, (360, 360))(30); snap(os.path.join(preview, "foe_thorns.png")); only(a.mesh, a.heart)
        a.o.animation_data.action = next(x for x, n in a.actions if x.name.startswith("keeper_idle")); 
        bpy.context.scene.frame_set(0)
        for i, (size, mid, yaw) in enumerate(((17, 7.5, 62), (6.5, 9.6, 62), (17, 7.5, 90), (6.5, 9.6, 25))):
            stage(size, mid, (700, 700))(yaw); snap(os.path.join(preview, f"keeper_{i}.png"))
        a.heart.hide_render = True
        for i, nm in enumerate(("keeper_strike", "keeper_cry", "keeper_chase", "keeper_rest")):
            act, n = next(x for x in a.actions if x[0].name.startswith(nm)); a.o.animation_data.action = act
            bpy.context.scene.frame_set(round(n * .55)); stage(17, 7.5, (700, 700))(70); snap(os.path.join(preview, f"keeper_{i + 4}.png"))
        only(*everyone)
    export_rigs(path, (a, b, c, d), [a.heart, wall, *c.plates])
