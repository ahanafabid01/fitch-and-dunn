"""Yuno, a small hooded thief with an umbrella, and Asta, who carries everything else."""
from kit import *


def cyc(t, k=0): return math.sin(TAU * (t + k))


def mirror(p):
    """The same pose with left and right swapped."""
    out = {}
    for b, (x, y, z) in p.items(): out[b[:-1] + {"L": "R", "R": "L"}[b[-1]] if b[-1] in "LR" else b] = (x, -y, -z)
    r = p.get("root_loc", (0, 0, 0)); out["root_loc"] = (-r[0], r[1], r[2]); return out


def cycle(t, *ps):
    """A smooth closed curve through poses, evenly spaced in time."""
    n = len(ps); i = int(t * n) % n; k = t * n - int(t * n); a, b, c, d = (ps[(i + j) % n] for j in (-1, 0, 1, 2)); z = (0, 0, 0)
    return {q: tuple(.5 * (2 * B + (C - A) * k + (2 * A - 5 * B + 4 * C - D) * k * k + (3 * B - A - 3 * C + D) * k ** 3) for A, B, C, D in zip(a.get(q, z), b.get(q, z), c.get(q, z), d.get(q, z))) for q in b}


def gait(t, *half): return cycle(t, *half, *map(mirror, half))


def settle(p, legs, lift=0):
    """Put the lower foot exactly on the ground: legs = (thigh, shin, toe, sole) lengths. No sliding hips, no floating feet."""
    th, sh, toe, sole = legs; r = math.radians; low = 0
    for s in "LR":
        a = p["root"][0] + p["thigh" + s][0]; b = a + p["shin" + s][0]; c = b + p["foot" + s][0]
        low = max(low, th * math.cos(r(a)) + sh * math.cos(r(b)) + sole * math.cos(r(c)) + max(toe * math.sin(r(c)), -toe * .35 * math.sin(r(c))))
    x, y, _ = p["root_loc"]; return {**p, "root_loc": (x, y, low - th - sh - sole + lift)}


def hop(t, h, at=.74):
    """Both feet off the ground at the end of each step."""
    u = t * 2 % 1; return h * math.sin(math.pi * (u - at) / (1 - at)) if u > at else 0


def cloth(base, hi, k=6):
    b, h = rgb(base), rgb(hi)
    return lambda p, n: (mix(b * .55, h, max(0, min(1, .32 + .42 * n.z + .3 * noise.noise(p * k)))), 0)


def tube(a, b, r0, r1, seg=14):
    """A turned part between two points."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    o = turned((0, 0, 0), [(r0 * .85, 0), (r0, L * .08), (r0, L * .3), (r0 * .9, L * .34), (r1 * .9, L * .66), (r1, L * .7), (r1, L * .92), (r1 * .85, L)], seg=seg, bevel=.008)
    o.data.transform(Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()); o.data.update()
    return o


def sheet(fn, nu, nv):
    """Cloth: a grid of points fn(u, v)."""
    vs = [tuple(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
    me = bpy.data.meshes.new("sheet"); me.from_pydata(vs, [], [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]); me.update()
    return obj(me)


# ------------------------------------------------------------------ Yuno
RIBS = 8


def fitch():
    red, redhi, brass = "#7d231f", "#e0644a", metal("#8a6a3c", "#ffd992", "#5a4a3a", .25)
    S = lambda s: "L" if s > 0 else "R"
    pts = {"hip": ((0, .01, .43), (.066, .058)), "belly": ((0, 0, .5), (.062, .054)), "chest": ((0, -.005, .6), (.076, .06)), "neck": ((0, -.01, .69), .034)}
    edges = [("hip", "belly"), ("belly", "chest"), ("chest", "neck")]
    bones = {"root": ((0, 0, .43), (0, 0, .5), None), "chest": ((0, 0, .52), (0, 0, .68), "root"), "head": ((0, -.01, .7), (0, -.02, .98), "chest")}
    for s in (1, -1):
        n = S(s)
        pts |= {"sh" + n: ((s * .08, 0, .635), .036), "el" + n: ((s * .165, .005, .53), .027), "wr" + n: ((s * .245, -.01, .425), .024), "ha" + n: ((s * .275, -.015, .385), .036),
                "th" + n: ((s * .046, .005, .385), .048), "kn" + n: ((s * .054, -.012, .215), .034), "an" + n: ((s * .056, .012, .07), .037), "to" + n: ((s * .06, -.075, .028), (.036, .028))}
        edges += [("chest", "sh" + n), ("sh" + n, "el" + n), ("el" + n, "wr" + n), ("wr" + n, "ha" + n), ("hip", "th" + n), ("th" + n, "kn" + n), ("kn" + n, "an" + n), ("an" + n, "to" + n)]
        bones |= {"arm" + n: ((s * .075, 0, .635), (s * .165, .005, .53), "chest"), "fore" + n: ((s * .165, .005, .53), (s * .28, -.015, .38), "arm" + n),
                  "thigh" + n: ((s * .042, .005, .4), (s * .052, -.012, .215), "root"), "shin" + n: ((s * .052, -.012, .215), (s * .055, .012, .05), "thigh" + n),
                  "foot" + n: ((s * .055, .012, .05), (s * .057, -.07, .02), "shin" + n),
                  "scarf" + n: ((s * .03, .07, .71), (s * .06, .24, .67), "chest"), "scarfb" + n: ((s * .06, .24, .67), (s * .1, .48, .6), "scarf" + n),
                  "cape" + n: ((s * .05, .05, .66), (s * .12, .15, .44), "chest"), "capeb" + n: ((s * .12, .15, .44), (s * .16, .2, .22), "cape" + n)}

    def clothes(p, n):
        c = rgb("#4a4238") if abs(p.x) > .235 else rgb("#4d3324") if p.z < .16 else rgb("#d0a860") if .155 < p.z < .18 and abs(p.x) < .2 else rgb("#2f3650") if p.z < .45 else rgb("#8a6b45") if p.z < .475 else rgb("#6f7f8c")
        return c * (.55 + .5 * max(0, n.z) + .25 * abs(n.x)), 0
    parts = [(paint(limbs(pts, edges, 2), clothes), ["root", "chest"] + [b + x for x in "LR" for b in ("arm", "fore", "thigh", "shin", "foot")])]
    # face: large eyes, a fringe, freckles; the goggles are for flying and sit on her hood
    fc = rgb("#e0a27c")
    parts.append((paint(ball((0, -.03, .855), (.135, .135, .135), seg=24, warp=lambda x, y, z: (x * (1 + .1 * z) if z < 0 else x, y, z)), lambda p, n: (mix(fc * (.8 + .3 * n.z), rgb("#e8745c"), max(0, .55 - ((abs(p.x) - .078) ** 2 + (p.z - .822) ** 2) * 900) if p.y < -.1 else 0), .05)), "head"))
    parts.append((paint(ball((0, -.17, .832), (.015, .017, .013), seg=10), lambda p, n: (rgb("#d98a68"), .05)), "head"))
    features(parts, bones, (0, -.151, .862), .05, (.027, .037), (.024, .078, .012), iris="#2fa79a", brow="#3a1a14", lift=.03)
    for i, (x, l, r) in enumerate(((-.085, .09, -.5), (-.05, .1, -.25), (-.012, .085, .1), (.03, .1, .3), (.068, .1, .5), (.1, .07, .8))):
        parts.append((paint(leaf((x * .75, -.125, .985), (x + .035 * r, -.172, .985 - l), .022, fold=.3, curl=-.12, seg=5, up=(0, -1, 0)), cloth("#2c120f", "#8a3f2a", 20)), "head"))
    for s in (1, -1):
        parts.append((paint(leaf((s * .115, -.1, .9), (s * .118, -.13, .755), .02, fold=.3, seg=5, up=(0, -1, 0)), cloth("#2c120f", "#8a3f2a", 20)), "head"))
        gog = [turned((s * .062, 0, 0), [(.05, 0), (.056, .012), (.056, .036), (.046, .044)], (math.pi / 2, 0, s * .24), seg=20, bevel=.006), ball((s * .067, -.034, 0), (.043, .013, .043), (0, 0, s * .24), seg=16)]
        for g, c in zip(gog, (brass, lambda p, n: (mix(rgb("#0e4a52"), rgb("#9ff4e6"), max(0, min(1, .4 + (p.z - 1.0) * 8))), .3))):
            g.data.transform(Matrix.Translation((0, -.135, 1.005)) @ Matrix.Rotation(-.62, 4, "X")); g.data.update(); parts.append((paint(g, c), "head"))
    # hood: open at the front, its point falling to one side
    hood = ball((0, .005, .875), (.187, .19, .182), seg=28, warp=lambda x, y, z: (x * (1 + .06 * z), y + .1 * max(0, z) ** 2, z * 1.02))
    bm = bmesh.new(); bm.from_mesh(hood.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda c: c.y < -.06 and (c.x / .135) ** 2 + ((c.z - .85) / .125) ** 2 < 1)(f.calc_center_median())], context="FACES")
    bm.to_mesh(hood.data); bm.free(); parts.append((paint(hood, cloth(red, redhi, 9)), "head"))
    parts.append((paint(limbs({"a": ((0, .1, .98), .1), "b": ((.03, .2, 1.03), .065), "c": ((.07, .29, .99), .035), "d": ((.09, .33, .9), .012)}, [("a", "b"), ("b", "c"), ("c", "d")], 2), cloth(red, redhi, 9)), "head"))
    parts.append((paint(sheet(lambda u, v: Vector((math.cos(TAU * u) * (.128 + .02 * v), -.125 - .03 * (1 - abs(math.cos(TAU * u))) + .02 * v, .85 + math.sin(TAU * u) * (.122 + .02 * v))), 24, 1), cloth("#a8432f", "#ffb07a", 12)), "head"))
    # scarf, long and striped
    parts.append((paint(turned((0, -.005, .665), [(.085, 0), (.105, .02), (.105, .05), (.08, .07)], seg=18, bevel=.012), cloth("#8a5a1c", "#ffcf6e", 14)), "chest"))
    for s in (1, -1):
        a, b, c = Vector((s * .03, .07, .7)), Vector((s * .06, .24, .67)), Vector((s * .1, .48, .6))
        parts.append((paint(sheet(lambda u, v: (a.lerp(b, v * 2) if v < .5 else b.lerp(c, v * 2 - 1)) + Vector((s * .01, 0, (u - .5) * (.075 + .02 * v))), 2, 12), lambda p, n: (rgb("#ffd27a") if int((p.y + 1) * 17) % 2 else rgb("#a8481f"), 0)), ["scarf" + S(s), "scarfb" + S(s)]))
        # a short patched cape in two halves
        cape = sheet(lambda u, v: (lambda A, r: Vector((s * math.cos(A) * r, .01 + math.sin(A) * r * .92, .68 - .45 * v - .03 * math.sin(u * 9) * v)))(math.radians(-12 + 104 * u), .085 + .15 * v ** .8 + .016 * math.sin(u * 15) * v), 12, 8)
        parts.append((paint(cape, lambda p, n: ((rgb("#c9953c") if (abs(p.x) - .16) ** 2 + (p.z - .38) ** 2 < .0032 else mix(rgb(red) * .7, rgb(redhi), max(0, min(1, .25 + (p.z - .22) * .7 + .35 * noise.noise(p * 11))))) * (1 if p.z > .26 else .6), 0)), ["cape" + S(s), "capeb" + S(s)]))
    # what they stole, in a lantern cage on her back
    for z in (.47, .69): parts.append((paint(turned((0, .25, z), [(.07, -.012), (.088, 0), (.088, .018), (.06, .03)], seg=18, bevel=.006), brass), "chest"))
    for k in range(6): a = TAU * k / 6; parts.append((paint(tube((math.cos(a) * .08, .25 + math.sin(a) * .08, .485), (math.cos(a) * .08, .25 + math.sin(a) * .08, .69), .008, .008, 6), brass), "chest"))
    parts.append((paint(turned((0, .25, .72), [(.03, 0), (.03, .02), (.012, .03), (.012, .05)], seg=10, bevel=.004), brass), "chest"))
    parts.append((paint(ball((0, .25, .585), (.062, .062, .078), seg=18, rough=.18, seed=3), lambda p, n: (mix(rgb("#ff5a24"), rgb("#ffd890"), .5 + .7 * noise.noise(p * 26)), 1)), "chest"))
    # umbrella: modelled open; the game folds the ribs and points the shaft
    hx, hy, hz, top = -.275, -.02, .385, 1.12; bones["umb"] = ((hx, hy, hz), (hx, hy, top), "foreR"); apex = Vector((hx, hy, top))
    rib = lambda a, t: apex + Vector((math.cos(a) * .52 * t, math.sin(a) * .52 * t, -.2 * t ** 2.1))
    for k in range(RIBS):
        a = TAU * k / RIBS; bones[f"rib{k}"] = (tuple(apex), tuple(rib(a, 1)), "umb")
        parts.append((paint(limbs({"a": (tuple(rib(a, .03) - Vector((0, 0, .012))), .007), "b": (tuple(rib(a, .5) - Vector((0, 0, .012))), .006), "c": (tuple(rib(a, 1.02)), .005)}, [("a", "b"), ("b", "c")], 0), brass), f"rib{k}"))
        c = rgb("#1d5a5e") if k % 2 else rgb("#123b46"); c = rgb("#d09a3e") if k == 2 else c
        parts.append((paint(sheet(lambda u, v: (lambda w: rib(a, v).lerp(rib(a + TAU / RIBS, v), u) + Vector((0, 0, .02 * w * v)))(math.sin(math.pi * u)), 4, 5), lambda p, n, c=c: (c * (1.15 + .5 * noise.noise(p * 9)), 0)), [f"rib{k}", f"rib{(k + 1) % RIBS}"]))
    parts.append((paint(tube((hx, hy, .2), (hx, hy, 1.13), .012, .01, 8), cloth("#4a3020", "#b98a58", 20)), "umb"))
    parts.append((paint(limbs({"a": ((hx, hy, .21), .017), "b": ((hx, hy, .15), .017), "c": ((hx, hy - .035, .115), .017), "d": ((hx, hy - .075, .14), .016)}, [("a", "b"), ("b", "c"), ("c", "d")], 1), brass), "umb"))
    parts.append((paint(tube((hx, hy, 1.12), (hx, hy, 1.24), .016, .004, 8), brass), "umb"))
    R = Rig("fitch", bones, parts, soft=6)

    def P(lean=0, head=0, armL=(0, 28, 0), armR=(0, -28, 0), foreL=-14, foreR=-14, thL=0, thR=0, shL=0, shR=0, ftL=0, ftR=0, wing=0, flare=0, ear=0, z=0, y=0, twist=0, roll=0, hips=0):      # ft=None: sole flat on the ground
        ftL, ftR = (-(hips + a + b) if f is None else f for f, a, b in ((ftL, thL, shL), (ftR, thR, shR)))
        return {"root": (hips, roll, twist * .4), "root_loc": (0, y, z), "chest": (lean, 0, -twist), "head": (head - lean * .7, 0, twist * .6),
                "armL": armL, "armR": armR, "foreL": (foreL, 0, 0), "foreR": (foreR, 0, 0), "thighL": (thL, 0, 0), "thighR": (thR, 0, 0), "shinL": (shL, 0, 0), "shinR": (shR, 0, 0),
                "footL": (ftL, 0, 0), "footR": (ftR, 0, 0), "capeL": (-wing, -flare, flare * .5), "capeR": (-wing, flare, -flare * .5), "capebL": (-wing * .3, -flare * .35, 0), "capebR": (-wing * .3, flare * .35, 0),
                "scarfL": (ear, 0, 0), "scarfR": (ear, 0, 0), "scarfbL": (ear * 1.3, 0, 0), "scarfbR": (ear * 1.3, 0, 0)}

    G = lambda p, lift=0: settle(p, (.185, .165, .085, .05), lift); N = None
    hold = lambda p, a, f=-86: {**p, "armR": (a, -26, 0), "foreR": (f, 0, 0)}      # the umbrella arm carries, it does not pump
    # contact, down, passing, up; then the same on the other leg
    run = (P(lean=17, head=5, hips=6, twist=13, armL=(48, 22, 0), foreL=-46, thL=-54, shL=22, ftL=-6, thR=30, shR=44, ftR=34, ear=-4), P(lean=21, head=8, hips=7, twist=9, armL=(36, 22, 0), foreL=-62, thL=-42, shL=52, ftL=N, thR=14, shR=94, ftR=30, ear=2),
           P(lean=18, head=5, hips=6, twist=-1, armL=(0, 22, 0), foreL=-78, thL=-12, shL=34, ftL=N, thR=-32, shR=110, ftR=14, ear=5), P(lean=14, head=2, hips=4, twist=-12, armL=(-38, 20, 0), foreL=-86, thL=28, shL=14, ftL=40, thR=-62, shR=76, ftR=0, ear=0))
    R.action("run", .42, lambda t: hold(G(gait(t, *run), hop(t, .075)), -8 + 9 * cyc(t)))
    walk = (P(lean=6, twist=7, armL=(24, 25, 0), foreL=-16, thL=-25, shL=5, ftL=-10, thR=20, shR=10, ftR=24), P(lean=8, twist=5, armL=(17, 25, 0), foreL=-20, thL=-18, shL=20, ftL=N, thR=8, shR=50, ftR=26),
            P(lean=6, twist=0, armL=(0, 25, 0), foreL=-24, thL=-2, shL=5, ftL=N, thR=-16, shR=58, ftR=8), P(lean=5, twist=-6, armL=(-18, 25, 0), foreL=-26, thL=13, shL=3, ftL=14, thR=-29, shR=30, ftR=-6))
    R.action("walk", .78, lambda t: hold(G(gait(t, *walk)), -4 + 5 * cyc(t), -70))
    R.action("idle", 2.6, lambda t: G(P(lean=3 + 1.8 * cyc(t), head=2.5 * cyc(t, -.1), armL=(4 * cyc(t), 26 + 2 * cyc(t), 0), armR=(-6 + 3 * cyc(t), -26, 0), foreR=-60, thL=-7 - cyc(t), thR=4, shL=11 + 2 * cyc(t), shR=5, ftL=N, ftR=N, roll=1.2, ear=5 * cyc(t, -.2))))
    R.action("guard", .9, lambda t: G(P(lean=22 + 2 * cyc(t), head=6, twist=-26, armL=(-52 + 4 * cyc(t), 12, 0), foreL=-70, armR=(-46 - 4 * cyc(t), -8, 0), foreR=-58, thL=-46 - 3 * cyc(t), shL=56 + 5 * cyc(t), ftL=N, thR=16, shR=40 + 4 * cyc(t), ftR=-26, ear=6 * cyc(t))))
    R.action("tired", 1.1, lambda t: G(P(lean=40 + 7 * cyc(t), head=16 - 8 * cyc(t, .1), armL=(-52, 12, 0), armR=(-46, -14, 0), foreL=-24, foreR=-30, thL=-34, shL=46, ftL=N, thR=-20, shR=34, ftR=N, ear=-8 + 4 * cyc(t))))
    # she cannot stand still for long: up on her toes to look about, then a stretch
    look = lambda z, k: P(lean=-6, head=-8, twist=z, armL=(-134, 6, 0), foreL=-104, armR=(-10, -28, 0), foreR=-60, ftL=24 * k, ftR=24 * k)
    R.action("fidget", 3.4, lambda t: G(keys(t, (0, P()), (.12, look(0, 0)), (.24, look(30, 1)), (.38, look(34, 1)), (.52, look(-32, 1)), (.64, look(-32, 1)), (.76, P(lean=-16, head=-20, armL=(-168, 10, 0), armR=(-40, -40, 0), ftL=10, ftR=10)), (1, P()))))
    R.action("turn", .24, lambda t: G(keys(t, (0, P(lean=-4, hips=-16, twist=-24, armL=(-60, -20, 0), armR=(30, -40, 0), thL=-46, shL=12, ftL=16, thR=6, shR=74, ftR=N)), (.5, P(lean=20, hips=-6, twist=20, armL=(20, 0, 0), thL=-54, shL=66, ftL=N, thR=10, shR=62, ftR=10)), (1, run[1]))))
    R.action("jump", .4, lambda t: keys(t, (0, P(lean=26, thL=-60, thR=-50, shL=92, shR=86, ftL=-30, ftR=-30, armL=(46, 24, 0), armR=(40, -24, 0), z=-.1)), (.22, P(lean=-8, hips=4, thL=-10, thR=20, shL=6, shR=6, ftL=48, ftR=50, armL=(-150, 10, 0), armR=(-110, -10, 0), foreL=-10, ear=26)), (.6, P(lean=-4, thL=-72, thR=14, shL=92, shR=34, ftL=26, ftR=36, armL=(-128, 0, 0), armR=(-84, -12, 0), foreL=-24, foreR=-30, ear=18)), (1, P(lean=6, thL=-62, thR=-4, shL=84, shR=48, ftL=24, ftR=30, armL=(-96, -10, 0), armR=(-66, -12, 0), foreL=-30, foreR=-34, ear=10))))
    R.action("fall", .6, lambda t: P(lean=10, head=12, roll=3 * cyc(t), thL=-46 + 8 * cyc(t), thR=-6 - 8 * cyc(t), shL=52, shR=44, ftL=26, ftR=30, armL=(-70 + 12 * cyc(t), -42 + 8 * cyc(t, .25), 0), armR=(-52 - 8 * cyc(t), 26, 0), ear=-24 + 6 * cyc(t)))
    R.action("land", .34, lambda t: G(keys(t, (0, P(lean=10, thL=-34, thR=-20, shL=40, shR=34, ftL=10, ftR=10, armL=(-70, -40, 0), armR=(-50, 30, 0))), (.28, P(lean=46, head=20, thL=-92, thR=-78, shL=124, shR=120, ftL=N, ftR=-26, armL=(-34, -20, 0), armR=(20, -44, 0), foreL=-8)), (.5, P(lean=42, head=14, thL=-86, thR=-72, shL=118, shR=112, ftL=N, ftR=-26, armL=(-30, -8, 0), armR=(14, -40, 0))), (1, P(lean=4, thL=-8, shL=12, ftL=N, thR=4, shR=6, ftR=N)))))
    # hands on the edge, chin over it, a knee up, and stand
    R.action("climb", .44, lambda t: keys(t, (0, P(lean=-8, head=-16, armL=(-174, 4, 0), armR=(-174, -4, 0), foreL=-6, foreR=-6, thL=-16, thR=16, shL=26, shR=40, ftL=30, ftR=34)), (.34, P(lean=12, head=-14, armL=(-120, 14, 0), armR=(-120, -14, 0), foreL=-96, foreR=-96, thL=-70, thR=10, shL=88, shR=30, ftL=20, ftR=36)), (.66, P(lean=58, head=20, armL=(-26, 14, 0), armR=(-26, -14, 0), foreL=-10, foreR=-10, thL=-112, thR=14, shL=112, shR=46, ftL=0, ftR=30, z=-.12)), (1, P(lean=16, thL=-40, thR=-10, shL=52, shR=30, ftL=N, ftR=N, z=-.05))))
    # front crawl: the arms go right round, the body rolls with them, the feet flutter
    R.action("swim", .95, lambda t: P(hips=80, lean=-10, head=-52, roll=0, twist=20 * cyc(t), armL=(-172 + 360 * t, 6, 0), armR=(8 + 360 * t, -6, 0), foreL=-14 - 60 * max(0, math.sin(TAU * t + 2.6)), foreR=-14 - 60 * max(0, math.sin(TAU * t - .55)), thL=4 + 15 * cyc(3 * t), thR=4 - 15 * cyc(3 * t), shL=12 + 10 * cyc(3 * t, -.2), shR=12 - 10 * cyc(3 * t, -.2), ftL=40, ftR=40, z=.0 + .02 * cyc(2 * t), ear=-10))
    R.action("tread", 1.5, lambda t: P(hips=6, lean=8, head=-8, armL=(-58, -30 + 26 * cyc(2 * t), 0), armR=(-58, 30 - 26 * cyc(2 * t), 0), foreL=-24, foreR=-24, thL=-52 + 22 * cyc(t), thR=-52 - 22 * cyc(t), shL=64 - 30 * cyc(t, .2), shR=64 + 30 * cyc(t, .2), ftL=20, ftR=20, z=-.24 + .03 * cyc(2 * t)))
    # hanging from the open umbrella: swinging when slow, stretched out behind it when fast
    R.action("glide", 1.6, lambda t: P(lean=-4 + 4 * cyc(t), head=8, roll=7 * cyc(t), armL=(-24 + 14 * cyc(t), 40, 0), armR=(-170, -4, 0), foreL=-30, foreR=-4, thL=-30 + 16 * cyc(t, -.1), thR=4 - 14 * cyc(t, -.1), shL=50 - 12 * cyc(t), shR=30 + 10 * cyc(t), ftL=30, ftR=34, ear=8 * cyc(t)))
    R.action("soar", 1.2, lambda t: P(lean=-6, hips=38 + 4 * cyc(t), head=-22, roll=5 * cyc(t), armL=(-96 + 8 * cyc(t), -50, 0), armR=(-164, -4, 0), foreL=-8, foreR=-4, thL=10 + 9 * cyc(2 * t), thR=22 - 9 * cyc(2 * t), shL=22, shR=12, ftL=42, ftR=44, ear=6 * cyc(2 * t)))
    R.action("pulse", .6, lambda t: keys(t, (0, P()), (.24, G(P(lean=34, head=22, thL=-70, thR=-60, shL=100, shR=94, ftL=N, ftR=-20, armL=(-80, 34, 0), armR=(-80, -34, 0), foreL=-112, foreR=-112, ear=26))), (.4, P(lean=-22, head=-20, armL=(-70, -92, 0), armR=(-70, 92, 0), foreL=0, foreR=0, thL=-4, thR=12, shR=20, ftL=30, ftR=30, ear=-22, z=.06)), (.7, G(P(lean=-10, head=-8, armL=(-44, -60, 0), armR=(-44, 60, 0), thR=8, shR=6, ftR=N))), (1, P())))
    R.action("carried", 1.4, lambda t: P(lean=16 + 3 * cyc(t), head=2 + 3 * cyc(t, .2), roll=2 * cyc(t), thL=-88 + 6 * cyc(t), thR=-80 - 6 * cyc(t), shL=84 - 10 * cyc(t), shR=78 + 10 * cyc(t), armL=(-44, 16, 0), armR=(-120, -10, 0), foreL=-40, foreR=-30, ear=4 * cyc(t), z=-.02))
    # thrown: she turns herself into an arrow
    R.action("thrown", .4, lambda t: P(lean=0, hips=74, head=-40, roll=0, armL=(-168, 8, 0), armR=(-172, -8, 0), foreL=-4, foreR=-4, thL=6 + 6 * cyc(t), thR=16 - 6 * cyc(t), shL=8, shR=18, ftL=46, ftR=46, ear=12 * cyc(t)))
    down = P(lean=62, head=34, hips=40, thL=-118, thR=-108, shL=128, shR=120, ftL=22, ftR=22, armL=(-58, 22, 0), armR=(-34, -20, 0), foreL=-74, foreR=-50, ear=-30, z=-.33)
    R.action("sleep", 3.2, lambda t: {**down, "chest": (62 + 2.5 * cyc(t), 0, 0), "root_loc": (0, 0, -.33 + .003 * cyc(t))})
    R.action("wake", 2.4, lambda t: keys(t, (0, down), (.3, {**down, "head": (-22, 0, 0), "scarfL": (18, 0, 0), "scarfR": (12, 0, 0)}), (.55, P(lean=36, head=-8, thL=-96, thR=-60, shL=112, shR=100, armL=(-30, 20, 0), armR=(-46, -20, 0), z=-.24, ear=6)), (1, P())))
    R.action("reach", 1.8, lambda t: G(P(lean=-10, head=-20 + 2 * cyc(t), armL=(-152 + 4 * cyc(t), 16, 0), armR=(-132 - 4 * cyc(t), -18, 0), foreL=-10, foreR=-14, thL=6, thR=-6, ftL=26, ftR=26, ear=-10)))
    # three ways to go through something: the lance, the spin, the rising kick
    R.action("dash", .3, lambda t: P(lean=40, head=-14, hips=36, thL=40 + 5 * cyc(t), thR=-34, shL=10, shR=96, ftL=44, ftR=30, armL=(64, -14, 0), armR=(-112, -4, 0), foreL=-14, foreR=-2, twist=-26, ear=10))
    R.action("dash1", .22, lambda t: {**P(lean=22, hips=16, head=0, armL=(-78, -74, 0), armR=(-86, 80, 0), foreL=-4, foreR=-2, thL=-26, thR=26, shL=64, shR=30, ftL=30, ftR=40, ear=10), "root": (16, 0, -360 * t)})
    R.action("dash2", .3, lambda t: keys(t, (0, P(lean=34, hips=0, thL=-60, shL=100, thR=-30, shR=60, armL=(40, 10, 0), armR=(-60, -10, 0), z=-.1)), (.4, P(lean=-26, hips=-24, head=14, thL=-104, shL=6, ftL=40, thR=40, shR=20, ftR=44, armL=(30, -50, 0), armR=(-150, -8, 0), foreR=-2, twist=24)), (1, P(lean=-20, hips=-16, head=10, thL=-90, shL=16, ftL=40, thR=34, shR=34, ftR=40, armL=(20, -50, 0), armR=(-160, -8, 0), foreR=-2, twist=18))))
    R.action("hurt", .4, lambda t: keys(t, (0, P(lean=-34, head=-30, hips=-16, twist=20, thL=-60, thR=-36, shL=46, shR=30, ftL=20, ftR=20, armL=(-84, -46, 0), armR=(-74, 46, 0), foreL=-10, foreR=-10, ear=30, z=.04)), (.6, G(P(lean=34, head=20, thL=-56, thR=-20, shL=80, shR=50, ftL=N, ftR=-14, armL=(-30, 20, 0), armR=(-20, -24, 0), foreL=-70, foreR=-50))), (1, G(P(lean=10, thL=-20, thR=-6, shL=30, shR=20, ftL=N, ftR=N)))))
    R.action("sit", 3, lambda t: P(lean=8 + 1.5 * cyc(t), head=-8 + 2 * cyc(t, .2), hips=-6, thL=-88, thR=-80, shL=40 + 12 * cyc(2 * t), shR=64 - 12 * cyc(2 * t), armL=(-16, 30, 0), armR=(-22, -30, 0), foreL=-20, foreR=-34, z=-.345, ear=4 * cyc(t)))
    return R


# ------------------------------------------------------------------ Asta
def dunn():
    coat, brass, iron = cloth("#222b48", "#7684ad", 5), metal("#94703a", "#ffdf9a", "#3f7a70", .45), metal("#4a4c55", "#c3c8d2", "#8a4a2c", .5)
    S = lambda s: "L" if s > 0 else "R"

    def wear(p, n):
        if p.z < .17: return rgb("#3a2a22") * (.6 + .5 * max(0, n.z)), 0
        if p.z < .6 and abs(p.x) < .4: return rgb("#5a4c40") * (.55 + .4 * max(0, n.z) + .3 * noise.noise(p * 7)), 0
        return coat(p, n)
    pts = {"hip": ((0, .06, .68), (.2, .17)), "belly": ((0, .06, .88), (.23, .2)), "chest": ((0, .02, 1.14), (.31, .25)), "neck": ((0, -.12, 1.36), (.14, .13))}
    edges = [("hip", "belly"), ("belly", "chest"), ("chest", "neck")]
    bones = {"root": ((0, .06, .66), (0, .06, .82), None), "spine": ((0, .06, .84), (0, .04, 1.05), "root"), "chest": ((0, .04, 1.05), (0, -.04, 1.34), "spine"), "head": ((0, -.12, 1.38), (0, -.3, 1.66), "chest")}
    for s in (1, -1):
        n = S(s)
        pts |= {"sh" + n: ((s * .33, .02, 1.25), .13), "el" + n: ((s * .52, .05, .92), .085), "fa" + n: ((s * .6, 0, .7), .115), "wr" + n: ((s * .66, -.05, .52), .1), "ha" + n: ((s * .69, -.08, .4), (.12, .1)),
                "th" + n: ((s * .15, .05, .6), .13), "kn" + n: ((s * .19, .01, .36), .095), "an" + n: ((s * .2, .05, .13), .1), "to" + n: ((s * .21, -.1, .07), (.12, .065))}
        edges += [("chest", "sh" + n), ("sh" + n, "el" + n), ("el" + n, "fa" + n), ("fa" + n, "wr" + n), ("wr" + n, "ha" + n), ("hip", "th" + n), ("th" + n, "kn" + n), ("kn" + n, "an" + n), ("an" + n, "to" + n)]
        bones |= {"arm" + n: ((s * .33, .02, 1.25), (s * .52, .05, .92), "chest"), "fore" + n: ((s * .52, .05, .92), (s * .66, -.05, .52), "arm" + n), "hand" + n: ((s * .66, -.05, .52), (s * .7, -.1, .3), "fore" + n),
                  "thigh" + n: ((s * .15, .05, .62), (s * .19, .01, .36), "root"), "shin" + n: ((s * .19, .01, .36), (s * .2, .05, .12), "thigh" + n), "foot" + n: ((s * .2, .05, .12), (s * .21, -.16, .06), "shin" + n)}
    parts = [(paint(limbs(pts, edges, 2), wear), ["root", "spine", "chest"] + [b + x for x in "LR" for b in ("arm", "fore", "hand", "thigh", "shin", "foot")])]
    # diving helmet: beaten brass, a round window, two lamps for eyes
    parts.append((paint(ball((0, -.2, 1.57), (.25, .255, .26), seg=28), brass), "head"))
    parts.append((paint(turned((0, -.16, 1.3), [(.2, 0), (.3, .02), (.31, .07), (.26, .1), (.25, .14)], seg=28, bevel=.012), brass), "head"))
    for k in range(10): a = TAU * k / 10; parts.append((paint(ball((math.cos(a) * .285, -.16 + math.sin(a) * .285, 1.385), (.022, .022, .02), seg=8), iron), "head"))
    # the round window is open, its glass pushed up like a visor, and there he is
    parts.append((paint(turned((0, -.405, 1.57), [(.19, -.1), (.214, -.08), (.214, .062), (.186, .08), (.174, .05)], (math.pi / 2, 0, 0), seg=28, bevel=.01), brass), "head"))
    sk = rgb("#c98a62")
    parts.append((paint(ball((0, -.36, 1.57), (.212, .15, .212), seg=28), lambda p, n: (mix(sk * (.78 + .32 * n.z), rgb("#d9674c"), max(0, .5 - ((abs(p.x) - .098) ** 2 + (p.z - 1.535) ** 2) * 420)), .07)), "head"))
    parts.append((paint(ball((0, -.518, 1.553), (.037, .036, .032), seg=14), lambda p, n: (mix(sk, rgb("#d9674c"), .45), .07)), "head"))
    features(parts, bones, (0, -.494, 1.6), .066, (.026, .036), (.036, .1, .008), iris="#8a5a2c", brow="#5a2c18", lift=.03)
    for s in (1, -1): parts.append((paint(leaf((s * .01, -.485, 1.735), (s * .12, -.485, 1.68), .03, fold=.3, seg=4, up=(0, -1, 0)), cloth("#4a2214", "#a85a30", 20)), "head"))
    visor = [turned((0, 0, 0), [(.145, 0), (.172, .012), (.172, .045), (.15, .055)], seg=28, bevel=.008), ball((0, 0, .03), (.15, .15, .03), seg=20)] + [plate((-.08 + .08 * k, 0, .066), (.012, .29 if k == 1 else .23, .012), bevel=.004) for k in range(3)]
    for i, g in enumerate(visor):
        g.data.transform(Matrix.Translation((0, -.36, 1.83)) @ Matrix.Rotation(.62, 4, "X")); g.data.update(); parts.append((paint(g, (lambda p, n: (mix(rgb("#10252c"), rgb("#6fb3b8"), .4 + .5 * n.z), .08)) if i == 1 else brass), "head"))
    for s in (1, -1):
        parts.append((paint(turned((s * .235, -.2, 1.57), [(.085, 0), (.09, .02), (.06, .04)], (0, s * math.pi / 2, 0), seg=18, bevel=.008), iron), "head"))
    parts.append((paint(turned((0, -.17, 1.82), [(.07, 0), (.07, .03), (.03, .04), (.03, .08), (.055, .085), (.055, .11)], seg=14, bevel=.006), brass), "head"))
    # neckerchief, coat, buttons, patches
    parts.append((paint(turned((0, -.05, 1.2), [(.24, 0), (.29, .04), (.27, .1), (.2, .12)], seg=22, bevel=.02), cloth("#8a231c", "#ff7a58", 9)), "chest"))
    parts.append((paint(leaf((0, -.3, 1.27), (.03, -.36, .96), .15, fold=.1, seg=6, up=(0, -1, 0)), cloth("#8a231c", "#ff7a58", 9)), "chest"))
    for i in range(11):
        a = TAU * i / 11; x, y = math.cos(a), math.sin(a); parts.append((paint(sheet(lambda u, v: (lambda b, r: Vector((math.cos(b) * r, .06 + math.sin(b) * r * .9, .84 - .42 * v)))(a + (u - .5) * .7, .235 + .1 * v + .012 * math.sin(u * 9)), 4, 4), coat), ["root", "spine", "thighL" if x > .2 else "thighR" if x < -.2 else "root"]))
    for k in range(3): parts.append((paint(ball((.07, -.25 - .012 * k, 1.08 - .13 * k), (.03, .014, .03), seg=10), brass), "chest" if k == 0 else "spine"))
    parts.append((paint(plate((-.17, -.215, .98), (.15, .02, .16), (0, .2, -.45), .008), cloth("#8a6a2c", "#e8bd66", 12)), "spine"))
    parts.append((paint(turned((0, .06, .76), [(.235, 0), (.25, .015), (.25, .06), (.235, .075)], seg=22, bevel=.01), cloth("#3a2618", "#8a5f3a", 12)), "root")); parts.append((paint(plate((0, -.2, .8), (.13, .04, .1), bevel=.012, panel=.02, depth=.01), brass), "root"))
    # gauntlets: iron fists on brass cuffs, the biggest thing about him
    for s in (1, -1):
        n = S(s); parts.append((paint(tube((s * .55, .035, .84), (s * .655, -.045, .52), .125, .155, 18), iron), "fore" + n))
        parts.append((paint(tube((s * .545, .037, .86), (s * .562, .025, .81), .14, .14, 18), brass), "fore" + n)); parts.append((paint(tube((s * .64, -.035, .56), (s * .66, -.05, .5), .172, .165, 18), brass), "fore" + n))
        parts.append((paint(plate((s * .69, -.08, .37), (.25, .27, .27), (.1, 0, s * .1), .06, panel=.05, depth=.02), iron), "hand" + n))
        for k in range(4): parts.append((paint(plate((s * .69, -.18 + .066 * k, .245), (.23, .055, .08), (.1, 0, s * .1), .02), brass if k % 2 else iron), "hand" + n))
        parts.append((paint(plate((s * .58, -.14, .39), (.07, .16, .09), (.1, 0, s * .3), .025), iron), "hand" + n))
        parts.append((paint(plate((s * .36, .02, 1.36), (.3, .34, .09), (0, s * .55, 0), .035, panel=.05, depth=.02, taper=.2), iron), "arm" + n))
    # the loot sack, roped across his back
    sack = cloth("#6b5333", "#d6b57c", 6)
    parts.append((paint(ball((.02, .4, 1.12), (.33, .27, .34), seg=20, rough=.16, seed=7), sack), "chest")); parts.append((paint(limbs({"a": ((.02, .36, 1.4), .13), "b": ((.0, .33, 1.5), .06), "c": ((.02, .36, 1.62), .11)}, [("a", "b"), ("b", "c")], 2), sack), "chest"))
    rope = cloth("#7a6340", "#ead09a", 20)
    parts.append((paint(turned((0, .33, 1.49), [(.075, 0), (.09, .012), (.075, .03)], seg=14, bevel=.006), rope), "chest")); parts.append((paint(limbs({"a": ((.26, .2, 1.36), .024), "b": ((.2, -.18, 1.28), .024), "c": ((-.02, -.265, 1.04), .024), "d": ((-.24, -.14, .86), .024), "e": ((-.28, .16, .86), .024)}, [("a", "b"), ("b", "c"), ("c", "d"), ("d", "e")], 1), rope), ["chest", "spine"]))
    rnd = random.Random(3)
    for k in range(5): parts.append((paint(turned((.02 + rnd.uniform(-.09, .09), .36 + rnd.uniform(-.06, .06), 1.63), [(.04, 0), (.045, .005), (.04, .012)], (rnd.uniform(-.9, .9), rnd.uniform(-.9, .9), 0), seg=12, bevel=.003), lambda p, n: (rgb("#ffc860"), .25)), "chest"))
    R = Rig("dunn", bones, parts, soft=5)

    def P(lean=0, spine=0, head=0, armL=(0, 14, 0), armR=(0, -14, 0), foreL=-16, foreR=-16, handL=0, handR=0, thL=0, thR=0, shL=0, shR=0, ftL=0, ftR=0, z=0, y=0, twist=0, roll=0, hips=0):      # ft=None: sole flat on the ground
        ftL, ftR = (-(hips + a + b) if f is None else f for f, a, b in ((ftL, thL, shL), (ftR, thR, shR)))
        return {"root": (hips, roll, twist * .5), "root_loc": (0, y, z), "spine": (spine, -roll * .5, -twist * .5), "chest": (lean, -roll * .5, -twist), "head": (head - lean * .75 - spine * .6, 0, twist * .9),
                "armL": armL, "armR": armR, "foreL": (foreL, 0, 0), "foreR": (foreR, 0, 0), "handL": (handL, 0, 0), "handR": (handR, 0, 0), "thighL": (thL, 0, 0), "thighR": (thR, 0, 0), "shinL": (shL, 0, 0), "shinR": (shR, 0, 0), "footL": (ftL, 0, 0), "footR": (ftR, 0, 0)}

    G = lambda p, lift=0: settle(p, (.27, .245, .2, .12), lift); N = None
    run = (P(lean=15, spine=11, head=6, hips=5, twist=16, roll=-3, armL=(52, 15, 0), armR=(-46, -13, 0), foreL=-30, foreR=-62, thL=-46, shL=18, ftL=-8, thR=28, shR=34, ftR=30), P(lean=20, spine=14, head=8, hips=6, twist=11, roll=-5, armL=(38, 15, 0), armR=(-34, -13, 0), foreL=-40, foreR=-54, handL=8, handR=8, thL=-40, shL=54, ftL=N, thR=12, shR=74, ftR=28),
           P(lean=16, spine=11, head=5, hips=5, twist=0, roll=-2, armL=(2, 15, 0), armR=(2, -15, 0), foreL=-50, foreR=-44, thL=-12, shL=32, ftL=N, thR=-26, shR=88, ftR=12), P(lean=12, spine=9, head=2, hips=3, twist=-13, roll=2, armL=(-36, 13, 0), armR=(42, -15, 0), foreL=-60, foreR=-30, thL=26, shL=12, ftL=34, thR=-52, shR=62, ftR=0))
    R.action("run", .56, lambda t: G(gait(t, *run), hop(t, .06)))
    walk = (P(lean=9, spine=7, twist=8, roll=-2, armL=(26, 13, 0), armR=(-24, -13, 0), foreL=-18, foreR=-30, thL=-23, shL=5, ftL=-10, thR=19, shR=10, ftR=22), P(lean=12, spine=8, twist=6, roll=-5, armL=(18, 13, 0), armR=(-16, -13, 0), foreL=-20, foreR=-28, thL=-19, shL=24, ftL=N, thR=8, shR=42, ftR=24),
            P(lean=9, spine=7, twist=0, roll=-4, armL=(0, 13, 0), armR=(0, -13, 0), foreL=-22, foreR=-24, thL=-3, shL=7, ftL=N, thR=-14, shR=48, ftR=8), P(lean=8, spine=6, twist=-7, roll=1, armL=(-18, 13, 0), armR=(20, -13, 0), foreL=-26, foreR=-20, thL=12, shL=4, ftL=13, thR=-26, shR=28, ftR=-6))
    R.action("walk", 1.0, lambda t: G(gait(t, *walk)))
    # both hands on it, and the legs do the work: each step drives from the back foot
    heave = (P(lean=26, spine=24, head=-6, hips=12, armL=(-118, 20, 0), armR=(-118, -20, 0), foreL=-20, foreR=-20, handL=-50, handR=-50, thL=-70, shL=64, ftL=N, thR=22, shR=16, ftR=20), P(lean=28, spine=26, head=-2, hips=12, twist=4, armL=(-114, 20, 0), armR=(-114, -20, 0), foreL=-34, foreR=-34, handL=-46, handR=-46, thL=-58, shL=72, ftL=N, thR=8, shR=52, ftR=24),
             P(lean=24, spine=24, head=-8, hips=12, armL=(-120, 20, 0), armR=(-120, -20, 0), foreL=-12, foreR=-12, handL=-54, handR=-54, thL=-30, shL=50, ftL=N, thR=-40, shR=74, ftR=0), P(lean=24, spine=22, head=-8, hips=12, twist=-4, armL=(-122, 20, 0), armR=(-122, -20, 0), foreL=-10, foreR=-10, handL=-54, handR=-54, thL=0, shL=30, ftL=6, thR=-66, shR=72, ftR=-8))
    R.action("push", 1.0, lambda t: G(gait(t, *heave)))
    R.action("idle", 3.2, lambda t: G(P(lean=6 + 2.4 * cyc(t), spine=6 + cyc(t), head=2 * cyc(t, -.12), roll=1, armL=(4 + 3 * cyc(t, -.1), 13 + 2 * cyc(t), 0), armR=(2 + 3 * cyc(t, -.1), -13 - 2 * cyc(t), 0), foreL=-20, foreR=-20, thL=-9 - cyc(t), shL=14 + 2 * cyc(t), ftL=N, thR=4, shR=8, ftR=N)))
    R.action("guard", 1.0, lambda t: G(P(lean=20 + 2 * cyc(t), spine=14, head=0, twist=18, armL=(-62 + 5 * cyc(t), 14, 0), armR=(-46 - 5 * cyc(t), -14, 0), foreL=-88, foreR=-104, thL=-44 - 3 * cyc(t), shL=52 + 5 * cyc(t), ftL=N, thR=16, shR=34 + 4 * cyc(t), ftR=-24)))
    R.action("tired", 1.4, lambda t: G(P(lean=34 + 7 * cyc(t), spine=26, head=12 - 6 * cyc(t, .1), armL=(-44, 10, 0), armR=(-40, -10, 0), foreL=-30, foreR=-30, thL=-36, shL=46, ftL=N, thR=-18, shR=32, ftR=N)))
    # he sets his helmet straight, then shrugs the sack higher
    fix = lambda z: P(lean=0, spine=0, head=6, armL=(-128, 22, 0), armR=(-128, -22, 0), foreL=-84, foreR=-84, twist=z)
    R.action("fidget", 3.8, lambda t: G(keys(t, (0, P(lean=6, spine=6)), (.16, fix(0)), (.26, fix(10)), (.36, fix(-10)), (.46, fix(4)), (.6, P(lean=8, spine=8, armL=(10, 22, 0), armR=(10, -22, 0))), (.7, P(lean=-8, spine=-8, head=-6, armL=(-10, 34, 0), armR=(-10, -34, 0), ftL=10, ftR=10)), (.78, P(lean=14, spine=12, thL=-14, thR=-14, shL=24, shR=24, ftL=N, ftR=N)), (1, P(lean=6, spine=6)))))
    R.action("turn", .3, lambda t: G(keys(t, (0, P(lean=-6, spine=-4, hips=-14, twist=-26, armL=(-60, -10, 0), armR=(40, -26, 0), thL=-42, shL=12, ftL=14, thR=8, shR=64, ftR=N)), (.5, P(lean=24, spine=14, hips=-4, twist=24, armL=(30, 14, 0), armR=(-40, -14, 0), thL=-54, shL=64, ftL=N, thR=10, shR=54, ftR=10)), (1, run[1]))))
    crouch = G(P(lean=26, spine=20, thL=-62, thR=-54, shL=88, shR=82, ftL=N, ftR=N, armL=(48, 16, 0), armR=(48, -16, 0)))
    R.action("jump", .42, lambda t: keys(t, (0, crouch), (.24, P(lean=-6, spine=-4, hips=4, thL=-8, thR=18, shL=6, shR=8, ftL=44, ftR=46, armL=(-150, 18, 0), armR=(-136, -18, 0), foreL=-16, foreR=-16)), (.6, P(lean=0, thL=-60, thR=12, shL=72, shR=30, ftL=22, ftR=30, armL=(-122, 14, 0), armR=(-104, -14, 0), foreL=-28, foreR=-28)), (1, P(lean=8, thL=-52, thR=-6, shL=68, shR=44, ftL=20, ftR=24, armL=(-92, 6, 0), armR=(-74, -6, 0), foreL=-34, foreR=-34))))
    R.action("fall", .8, lambda t: P(lean=10, head=14, roll=2 * cyc(t), thL=-38 + 6 * cyc(t), thR=-10 - 6 * cyc(t), shL=48, shR=42, ftL=18, ftR=20, armL=(-70 + 14 * cyc(t), -34, 0), armR=(-70 - 14 * cyc(t), 34, 0)))
    R.action("land", .42, lambda t: G(keys(t, (0, P(lean=8, thL=-28, thR=-16, shL=34, shR=28, ftL=10, ftR=10, armL=(-60, -30, 0), armR=(-60, 30, 0))), (.26, P(lean=40, spine=34, head=8, thL=-84, thR=-70, shL=108, shR=104, ftL=N, ftR=-24, armL=(-44, -4, 0), armR=(-50, 6, 0), foreL=-6, foreR=-6)), (.5, P(lean=36, spine=30, head=4, thL=-78, thR=-64, shL=102, shR=96, ftL=N, ftR=-24, armL=(-40, 2, 0), armR=(-46, 0, 0))), (1, P(lean=6, spine=6, thL=-9, shL=14, ftL=N, thR=4, shR=8, ftR=N)))))
    R.action("climb", .44, lambda t: keys(t, (0, P(lean=-6, spine=-4, head=-14, armL=(-172, 6, 0), armR=(-172, -6, 0), foreL=-8, foreR=-8, handL=30, handR=30, thL=-10, thR=14, shL=20, shR=30, ftL=24, ftR=28)), (.36, P(lean=14, spine=10, head=-12, armL=(-122, 20, 0), armR=(-122, -20, 0), foreL=-88, foreR=-88, thL=-58, thR=12, shL=72, shR=26, ftL=16, ftR=30)), (.68, P(lean=46, spine=38, head=14, armL=(-30, 16, 0), armR=(-30, -16, 0), foreL=-10, foreR=-10, handL=-40, handR=-40, thL=-100, thR=14, shL=98, shR=40, ftL=0, ftR=26, z=-.14)), (1, crouch)))
    # breaststroke, helmet above the water: he is not built for this
    pull = lambda t: max(0, math.sin(TAU * t)) ; kick = lambda t: max(0, math.sin(TAU * t + 2.4))
    R.action("swim", 1.25, lambda t: P(hips=70, lean=-10, spine=-8, head=-46, armL=(-168 + 84 * pull(t), 2 - 46 * pull(t), 0), armR=(-168 + 84 * pull(t), -2 + 46 * pull(t), 0), foreL=-10 - 50 * pull(t), foreR=-10 - 50 * pull(t), thL=8 - 66 * kick(t), thR=8 - 66 * kick(t), shL=10 + 84 * kick(t), shR=10 + 84 * kick(t), ftL=30, ftR=30, z=-.06 + .06 * pull(t), y=-.05 * kick(t)))
    R.action("tread", 1.3, lambda t: P(hips=8, lean=10, spine=6, head=-10, armL=(-78 + 26 * cyc(t), -16, 0), armR=(-78 - 26 * cyc(t), 16, 0), foreL=-34, foreR=-34, thL=-46 + 28 * cyc(t), thR=-46 - 28 * cyc(t), shL=56 - 26 * cyc(t, .2), shR=56 + 26 * cyc(t, .2), ftL=20, ftR=20, z=-.56 + .05 * cyc(2 * t)))
    up = P(lean=-20, spine=-14, head=-10, armL=(-172, 4, 0), armR=(-172, -4, 0), foreL=-40, foreR=-40, thL=-16, thR=16, shL=18, shR=10, ftL=30, ftR=34, z=.08)
    down_ = G(P(lean=46, spine=38, head=-18, armL=(-74, 6, 0), armR=(-74, -6, 0), foreL=-4, foreR=-4, handL=-30, handR=-30, thL=-84, thR=-30, shL=104, shR=84, ftL=N, ftR=-24))
    R.action("slam", .75, lambda t: keys(t, (0, crouch), (.26, up), (.42, down_), (.5, down_), (.66, G(P(lean=40, spine=32, head=-10, armL=(-70, 6, 0), armR=(-70, -6, 0), thL=-76, thR=-28, shL=96, shR=78, ftL=N, ftR=-24))), (1, P(lean=6, spine=6))))
    # lifting her: down with the knees, and up
    hold = lambda t: G(P(lean=-4 + cyc(t), spine=-2, head=-12, armL=(-150, 4, 0), armR=(-150, -4, 0), foreL=-34, foreR=-34, handL=30, handR=30, thL=-14, shL=20, ftL=N, thR=8, shR=12, ftR=N))
    R.action("lift", .3, lambda t: keys(t, (0, G(P(lean=36, spine=30, head=-10, armL=(-60, 8, 0), armR=(-60, -8, 0), foreL=-20, foreR=-20, thL=-84, thR=-70, shL=108, shR=100, ftL=N, ftR=-20))), (.55, G(P(lean=10, spine=8, head=-6, armL=(-104, 8, 0), armR=(-104, -8, 0), foreL=-84, foreR=-84, handL=20, handR=20, thL=-44, thR=-30, shL=60, shR=50, ftL=N, ftR=N))), (1, hold(0))))
    R.action("hold", 2, hold)
    over = dict(armL=(-150, 4, 0), armR=(-150, -4, 0), handL=30, handR=30)
    R.action("haul", .8, lambda t: (lambda p: {**p, "chest": (p["chest"][0] - 9, 0, 0), "spine": (0, 0, 0), "head": (-10, 0, 0), "armL": over["armL"], "armR": over["armR"], "foreL": (-38 + 5 * cyc(2 * t), 0, 0), "foreR": (-38 + 5 * cyc(2 * t), 0, 0), "handL": (30, 0, 0), "handR": (30, 0, 0)})(G(gait(t, *walk))))
    R.action("throw", .55, lambda t: keys(t, (0, hold(0)), (.26, G(P(lean=20, spine=16, armL=(-118, 4, 0), armR=(-118, -4, 0), foreL=-94, foreR=-94, handL=40, handR=40, thL=-66, thR=-56, shL=92, shR=86, ftL=N, ftR=N))), (.46, P(lean=-18, spine=-12, head=-22, armL=(-178, 2, 0), armR=(-178, -2, 0), foreL=0, foreR=0, handL=-20, handR=-20, thL=4, thR=10, ftL=34, ftR=36, z=.09)), (.64, G(P(lean=-10, spine=-6, head=-20, armL=(-160, 10, 0), armR=(-160, -10, 0), thL=-6, thR=10, shL=8, shR=6, ftL=N, ftR=N))), (1, G(P(lean=2, spine=2, armL=(-60, 10, 0), armR=(-60, -10, 0), ftL=N, ftR=N)))))
    R.action("brace", 1.6, lambda t: G(P(lean=30 + 1.5 * cyc(t), spine=26, head=-10, armL=(-162, 14, 0), armR=(-162, -14, 0), foreL=-40, foreR=-40, handL=40, handR=40, thL=-70, thR=-26, shL=90 + 1.5 * cyc(4 * t), shR=70, ftL=N, ftR=-30)))
    curl = P(lean=40, spine=40, head=26, hips=10, thL=-104, thR=-96, shL=122, shR=112, armL=(-46, 20, 0), armR=(-40, -20, 0), foreL=-62, foreR=-70, z=-.5)
    R.action("sleep", 4, lambda t: {**curl, "chest": (40 + 2.5 * cyc(t), 0, 0)})
    R.action("wake", 2.8, lambda t: keys(t, (0, curl), (.3, {**curl, "head": (-46, 0, 14)}), (.5, {**curl, "head": (-46, 0, -16)}), (.78, crouch), (1, P(lean=6, spine=6))))
    R.action("kneel", 2.6, lambda t: P(lean=30 + 1.5 * cyc(t), spine=22, head=8, thL=-84, thR=-6, shL=92, shR=96, ftL=-8, ftR=30, armL=(-46, 10, 0), armR=(-56, -10, 0), foreL=-30, foreR=-36, z=-.32))
    R.action("cradle", 2.8, lambda t: P(lean=10 + 1.2 * cyc(t), spine=8, head=20, armL=(-34, -4, 0), armR=(-34, 4, 0), foreL=-78, foreR=-78, handL=-12, handR=-12, thL=-6, thR=4, shL=10, shR=8, z=-.02))
    R.action("cradlewalk", 1.1, lambda t: (lambda p: {**p, "chest": (10, 0, 0), "spine": (8, 0, 0), "head": (6, 0, 0), "armL": (-34, -4, 0), "armR": (-34, 4, 0), "foreL": (-78, 0, 0), "foreR": (-78, 0, 0), "handL": (-12, 0, 0), "handR": (-12, 0, 0)})(G(gait(t, *walk))))
    # fists: the hips turn first, the shoulder follows, the arm comes last
    stance = dict(thL=-46, thR=22, shL=54, shR=34, ftL=N, ftR=-22)
    R.action("charge", .5, lambda t: G(P(lean=16 + cyc(2 * t), spine=10, head=-4, twist=46, armL=(-84, 8, 0), armR=(58 + 2 * cyc(3 * t), -26, 0), foreL=-30, foreR=-104 + 3 * cyc(3 * t), handL=-20, thL=-62, thR=26, shL=78, shR=52, ftL=N, ftR=-26)))
    R.action("flex", .8, lambda t: keys(t, (0, crouch), (.3, crouch), (.52, G(P(lean=-22, spine=-14, head=-24, armL=(-70, -64, 0), armR=(-70, 64, 0), foreL=-96, foreR=-96, thL=-26, thR=22, shL=30, shR=14, ftL=N, ftR=N))), (.8, G(P(lean=-18, spine=-12, head=-22, armL=(-66, -60, 0), armR=(-66, 60, 0), foreL=-100, foreR=-100, thL=-26, thR=22, shL=30, shR=14, ftL=N, ftR=N))), (1, G(P(lean=10, spine=6, ftL=N, ftR=N)))))
    jab = lambda s: (G(P(lean=8, spine=6, twist=40 * s, armL=(44 if s < 0 else -50, 20, 0), armR=(44 if s > 0 else -50, -20, 0), foreL=-104, foreR=-104, **stance)),
                     G(P(lean=28, spine=20, head=-8, twist=-52 * s, armL=(-100 if s < 0 else 34, 2, 0), armR=(-100 if s > 0 else 34, -2, 0), foreL=0 if s < 0 else -106, foreR=0 if s > 0 else -106, y=-.16, thL=-62, thR=34, shL=66, shR=18, ftL=N, ftR=10)),
                     G(P(lean=24, spine=16, head=-6, twist=-40 * s, armL=(-94 if s < 0 else 26, 6, 0), armR=(-94 if s > 0 else 26, -6, 0), foreL=-16 if s < 0 else -100, foreR=-16 if s > 0 else -100, y=-.12, **stance)))
    for n, sd in (("punch0", 1), ("punch1", -1)):
        a, b, c = jab(sd); R.action(n, .3, lambda t, a=a, b=b, c=c: keys(t, (0, a), (.3, b), (.42, b), (.66, c), (1, G(P(lean=16, spine=10, armL=(-50, 14, 0), armR=(-50, -14, 0), foreL=-88, foreR=-88, **stance)))))
    low_ = G(P(lean=38, spine=30, twist=48, armL=(-46, 18, 0), armR=(40, -12, 0), foreL=-86, foreR=-50, thL=-84, thR=-40, shL=106, shR=80, ftL=N, ftR=-26))
    high = P(lean=-24, spine=-18, head=-20, twist=-46, armL=(36, 28, 0), armR=(-178, -2, 0), foreL=-76, foreR=-18, thL=-60, thR=20, shL=70, shR=6, ftL=20, ftR=40, z=.16, y=-.16)
    R.action("punch2", .5, lambda t: keys(t, (0, low_), (.18, low_), (.38, high), (.6, high), (.82, G(P(lean=26, spine=18, thL=-60, thR=-40, shL=80, shR=70, ftL=N, ftR=N, armL=(-20, 16, 0), armR=(-60, -14, 0), foreL=-50, foreR=-60))), (1, P(lean=6, spine=6))))
    R.action("hurt", .4, lambda t: keys(t, (0, P(lean=-28, spine=-18, head=-26, hips=-8, twist=18, armL=(-72, -40, 0), armR=(-66, 40, 0), foreL=-20, foreR=-20, thL=-40, thR=16, shL=34, shR=22, ftL=10, ftR=N)), (.6, G(P(lean=30, spine=20, head=10, thL=-44, thR=-8, shL=64, shR=40, ftL=N, ftR=-16, armL=(-36, 14, 0), armR=(-30, -14, 0), foreL=-60, foreR=-60))), (1, G(P(lean=8, spine=6, ftL=N, ftR=N)))))
    R.action("sit", 3.4, lambda t: P(lean=14 + 1.5 * cyc(t), spine=10, head=2 + 2 * cyc(t, .2), hips=-6, thL=-86, thR=-78, shL=60, shR=74, armL=(-26, 18, 0), armR=(-26, -18, 0), foreL=-40, foreR=-40, z=-.56))
    return R
