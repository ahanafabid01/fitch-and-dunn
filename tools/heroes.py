"""Fitch, a small hooded thief with an umbrella, and Dunn, who carries everything else."""
from kit import *


def cyc(t, k=0): return math.sin(TAU * (t + k))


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


# ------------------------------------------------------------------ Fitch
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
    # face: mostly goggles, a kerchief over the rest
    parts.append((paint(ball((0, -.03, .855), (.135, .135, .135), seg=20), lambda p, n: (rgb("#c98a63") * (.75 + .3 * n.z), 0)), "head"))
    parts.append((paint(ball((0, -.055, .792), (.122, .125, .078), seg=18), cloth("#20242f", "#5c6478", 12)), "head"))
    for s in (1, -1):
        parts.append((paint(turned((s * .066, -.135, .872), [(.06, 0), (.066, .012), (.066, .036), (.054, .044)], (math.pi / 2, 0, s * .28), seg=20, bevel=.006), brass), "head"))
        parts.append((paint(ball((s * .072, -.17, .872), (.05, .014, .05), (0, 0, s * .28), seg=16), lambda p, n, s=s: (mix(rgb("#0e4a52"), rgb("#9ff4e6"), max(0, min(1, .35 + (p.z - .872) * 9 + (p.x - s * .072) * 5))), .42)), "head"))
    parts.append((paint(turned((0, -.165, .872), [(.014, -.02), (.014, .02)], (0, math.pi / 2, 0), seg=8, bevel=.003), brass), "head"))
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

    def P(lean=0, head=0, armL=(0, 28, 0), armR=(0, -28, 0), foreL=-14, foreR=-14, thL=0, thR=0, shL=0, shR=0, ftL=0, ftR=0, wing=0, flare=0, ear=0, z=0, y=0, twist=0, roll=0, hips=0):
        return {"root": (hips, roll, twist * .4), "root_loc": (0, y, z), "chest": (lean, 0, -twist), "head": (head - lean * .7, 0, twist * .6),
                "armL": armL, "armR": armR, "foreL": (foreL, 0, 0), "foreR": (foreR, 0, 0), "thighL": (thL, 0, 0), "thighR": (thR, 0, 0), "shinL": (shL, 0, 0), "shinR": (shR, 0, 0),
                "footL": (ftL, 0, 0), "footR": (ftR, 0, 0), "capeL": (-wing, -flare, flare * .5), "capeR": (-wing, flare, -flare * .5), "capebL": (-wing * .3, -flare * .35, 0), "capebR": (-wing * .3, flare * .35, 0),
                "scarfL": (ear, 0, 0), "scarfR": (ear, 0, 0), "scarfbL": (ear * 1.3, 0, 0), "scarfbR": (ear * 1.3, 0, 0)}

    def run(t):
        a, b = cyc(t), cyc(t, .5); c = math.cos(TAU * t); bob = abs(math.sin(TAU * t))
        knee = lambda k: 18 + 74 * max(0, math.cos(TAU * (t + k) + .5)) ** 1.2
        return P(lean=16, head=6, armL=(46 * a, 24, 0), armR=(-46 * a, -24, 0), foreL=-62 + 16 * a, foreR=-62 - 16 * a, thL=-14 - 48 * a, thR=-14 + 48 * a, shL=knee(0), shR=knee(.5), ftL=18 * c, ftR=-18 * c,
                 wing=20 + 5 * b, flare=8 + 5 * math.cos(2 * TAU * t), ear=8 * math.cos(2 * TAU * t) - 4, z=-.035 + .055 * bob, twist=11 * a, hips=6)
    R.action("run", .5, run)
    R.action("idle", 2.6, lambda t: P(lean=2 + 1.6 * cyc(t), head=2 * cyc(t, -.1), armL=(3 * cyc(t), 26 + 2 * cyc(t), 0), armR=(3 * cyc(t), -26 - 2 * cyc(t), 0), thL=-3, thR=3, shL=6, shR=3, z=-.004 + .004 * cyc(t), ear=5 * cyc(t, -.2), wing=2 + 2 * cyc(t), flare=2 * cyc(t, .1)))
    R.action("jump", .35, lambda t: keys(t, (0, P(lean=20, thL=-40, thR=-34, shL=70, shR=66, armL=(38, 24, 0), armR=(38, -24, 0), z=-.07, wing=8)), (.35, P(lean=-6, thL=-58, thR=12, shL=78, shR=20, ftL=30, ftR=36, armL=(-120, 10, 0), armR=(-96, -10, 0), foreL=-20, wing=34, flare=20, ear=22)), (1, P(lean=2, thL=-50, thR=4, shL=74, shR=30, ftL=26, ftR=30, armL=(-96, 6, 0), armR=(-70, -12, 0), foreL=-30, foreR=-30, wing=26, flare=26, ear=14))))
    R.action("fall", .7, lambda t: P(lean=8, head=10, thL=-34, thR=-8, shL=48, shR=36, ftL=22, ftR=26, armL=(-46 + 6 * cyc(t), -34, 0), armR=(-46 - 6 * cyc(t), 34, 0), wing=44 + 4 * cyc(t), flare=34 + 6 * cyc(t), ear=-24 + 5 * cyc(t)))
    # hanging from the open umbrella
    R.action("glide", 1.4, lambda t: P(lean=-4 + 3 * cyc(t), head=8, roll=5 * cyc(t), armL=(-24 + 8 * cyc(t), 44, 0), armR=(-168, -4, 0), foreL=-30, foreR=-6, thL=-26 + 9 * cyc(t), thR=6 - 9 * cyc(t), shL=44, shR=30, ftL=30, ftR=34, wing=18 + 4 * cyc(t), flare=22 + 5 * cyc(t), ear=8 * cyc(t)))
    R.action("pulse", .7, lambda t: keys(t, (0, P()), (.28, P(lean=30, head=20, thL=-56, thR=-50, shL=88, shR=84, armL=(-78, 34, 0), armR=(-78, -34, 0), foreL=-104, foreR=-104, z=-.12, wing=-6, ear=26)), (.45, P(lean=-18, head=-14, armL=(-60, -86, 0), armR=(-60, 86, 0), foreL=0, foreR=0, thL=-4, thR=10, shR=16, wing=50, flare=74, ear=-22, z=.03)), (.75, P(lean=-10, head=-8, armL=(-40, -60, 0), armR=(-40, 60, 0), wing=36, flare=50, ear=-8)), (1, P())))
    R.action("carried", 1.4, lambda t: P(lean=14 + 2 * cyc(t), head=4, thL=-86, thR=-80, shL=84, shR=78, armL=(-40, 20, 0), armR=(-40, -20, 0), foreL=-50, foreR=-50, wing=6, flare=4 + 3 * cyc(t), ear=4 * cyc(t), z=-.02))
    down = P(lean=62, head=34, hips=40, thL=-118, thR=-108, shL=128, shR=120, ftL=22, ftR=22, armL=(-58, 22, 0), armR=(-34, -20, 0), foreL=-74, foreR=-50, wing=10, flare=30, ear=-30, z=-.33)
    R.action("sleep", 3.2, lambda t: {**down, "chest": (62 + 2.5 * cyc(t), 0, 0), "root_loc": (0, 0, -.33 + .003 * cyc(t))})
    R.action("wake", 2.4, lambda t: keys(t, (0, down), (.3, {**down, "head": (-22, 0, 0), "scarfL": (18, 0, 0), "scarfR": (12, 0, 0)}), (.55, P(lean=36, head=-8, thL=-96, thR=-60, shL=112, shR=100, armL=(-30, 20, 0), armR=(-46, -20, 0), z=-.24, ear=6)), (1, P())))
    R.action("reach", 1.8, lambda t: P(lean=-10, head=-20 + 2 * cyc(t), armL=(-152 + 4 * cyc(t), 16, 0), armR=(-132 - 4 * cyc(t), -18, 0), foreL=-10, foreR=-14, thL=6, thR=-6, ftL=20, ftR=20, z=.025, wing=20, flare=22 + 5 * cyc(t), ear=-10))
    R.action("dash", .3, lambda t: P(lean=40, head=-14, hips=34, thL=34 + 5 * cyc(t), thR=22 - 5 * cyc(t), shL=10, shR=26, ftL=40, ftR=40, armL=(58, -10, 0), armR=(-104, -4, 0), foreL=-20, foreR=-2, wing=44 + 6 * cyc(t), flare=10, ear=10, twist=-22))
    R.action("hurt", .4, lambda t: keys(t, (0, P(lean=-30, head=-26, hips=-14, thL=-52, thR=-36, shL=40, shR=30, armL=(-70, -40, 0), armR=(-70, 40, 0), wing=40, flare=50, ear=30)), (1, P(lean=10, thL=-20, thR=-10, shL=30, shR=20))))
    R.action("sit", 3, lambda t: P(lean=8 + 1.5 * cyc(t), head=-8 + 2 * cyc(t, .2), hips=-6, thL=-88, thR=-80, shL=40, shR=64, armL=(-16, 30, 0), armR=(-22, -30, 0), foreL=-20, foreR=-34, z=-.345, wing=14, ear=4 * cyc(t)))
    return R


# ------------------------------------------------------------------ Dunn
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
    parts.append((paint(turned((0, -.405, 1.57), [(.15, 0), (.175, .015), (.175, .06), (.14, .075), (.135, .06)], (math.pi / 2, 0, 0), seg=28, bevel=.01), brass), "head"))
    parts.append((paint(ball((0, -.445, 1.57), (.138, .03, .138), seg=20), lambda p, n: (mix(rgb("#0b1016"), rgb("#31505a"), max(0, (p.z - 1.57) * 4 + (p.x) * 2)), 0)), "head"))
    for k in range(3): parts.append((paint(plate((-.09 + .09 * k, -.49, 1.57), (.012, .012, .27 if k == 1 else .2), bevel=.004), brass), "head"))
    for s in (1, -1):
        parts.append((paint(ball((s * .052, -.472, 1.575), (.03, .014, .036), seg=12), lambda p, n: (rgb("#ffc261"), 1)), "head"))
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

    def P(lean=0, spine=0, head=0, armL=(0, 14, 0), armR=(0, -14, 0), foreL=-16, foreR=-16, handL=0, handR=0, thL=0, thR=0, shL=0, shR=0, ftL=0, ftR=0, z=0, y=0, twist=0, roll=0, hips=0):
        return {"root": (hips, roll, twist * .5), "root_loc": (0, y, z), "spine": (spine, -roll * .5, -twist * .5), "chest": (lean, -roll * .5, -twist), "head": (head - lean * .75 - spine * .6, 0, twist * .9),
                "armL": armL, "armR": armR, "foreL": (foreL, 0, 0), "foreR": (foreR, 0, 0), "handL": (handL, 0, 0), "handR": (handR, 0, 0), "thighL": (thL, 0, 0), "thighR": (thR, 0, 0), "shinL": (shL, 0, 0), "shinR": (shR, 0, 0), "footL": (ftL, 0, 0), "footR": (ftR, 0, 0)}

    def run(t):
        a = cyc(t); c = math.cos(TAU * t); bob = abs(a)
        knee = lambda k: 16 + 58 * max(0, math.cos(TAU * (t + k) + .5)) ** 1.2
        return P(lean=14, spine=12, head=6, armL=(44 * a, 14, 0), armR=(-44 * a, -14, 0), foreL=-34 + 14 * a, foreR=-34 - 14 * a, thL=-12 - 42 * a, thR=-12 + 42 * a, shL=knee(0), shR=knee(.5), ftL=16 * c, ftR=-16 * c, z=-.05 + .075 * bob, twist=13 * a, roll=4 * a, hips=4)
    R.action("run", .62, run)

    def push(t):
        a = cyc(t); knee = lambda k: 30 + 34 * max(0, math.cos(TAU * (t + k) + .4))
        return P(lean=22, spine=24, head=-4, hips=8, armL=(-116 + 3 * a, 20, 0), armR=(-116 - 3 * a, -20, 0), foreL=-14, foreR=-14, handL=-52, handR=-52, thL=-24 - 32 * a, thR=-24 + 32 * a, shL=knee(0), shR=knee(.5), z=-.09 + .02 * abs(a), twist=4 * a)
    R.action("push", .95, push)
    R.action("idle", 3.2, lambda t: P(lean=6 + 1.8 * cyc(t), spine=6, head=1.5 * cyc(t, -.12), armL=(4 + 2 * cyc(t, -.1), 13 + 1.5 * cyc(t), 0), armR=(4 + 2 * cyc(t, -.1), -13 - 1.5 * cyc(t), 0), thL=-5, thR=2, shL=8, shR=6, z=-.012 + .006 * cyc(t)))
    crouch = P(lean=26, spine=20, thL=-52, thR=-46, shL=78, shR=74, ftL=-22, ftR=-22, armL=(40, 16, 0), armR=(40, -16, 0), z=-.17)
    R.action("jump", .4, lambda t: keys(t, (0, crouch), (.4, P(lean=-4, thL=-46, thR=14, shL=58, shR=22, ftL=24, ftR=30, armL=(-128, 18, 0), armR=(-112, -18, 0), foreL=-24, foreR=-24)), (1, P(lean=6, thL=-44, thR=-4, shL=60, shR=34, ftL=22, ftR=24, armL=(-92, 12, 0), armR=(-74, -12, 0), foreL=-30, foreR=-30))))
    R.action("fall", .8, lambda t: P(lean=8, head=12, thL=-30, thR=-12, shL=44, shR=38, ftL=16, ftR=18, armL=(-64 + 8 * cyc(t), -30, 0), armR=(-64 - 8 * cyc(t), 30, 0)))
    up = P(lean=-16, spine=-10, head=-10, armL=(-168, 4, 0), armR=(-168, -4, 0), foreL=-30, foreR=-30, thL=-10, thR=14, shL=12, shR=10, z=.02)
    R.action("slam", .75, lambda t: keys(t, (0, P()), (.3, up), (.46, P(lean=44, spine=34, head=-14, armL=(-72, 6, 0), armR=(-72, -6, 0), foreL=-6, foreR=-6, handL=-30, handR=-30, thL=-62, thR=-40, shL=84, shR=70, ftL=-20, ftR=-26, z=-.2)), (.66, P(lean=40, spine=32, head=-10, armL=(-70, 6, 0), armR=(-70, -6, 0), thL=-60, thR=-38, shL=82, shR=68, ftL=-20, ftR=-26, z=-.19)), (1, P(lean=6, spine=6))))
    hold = lambda t: P(lean=-4 + cyc(t), spine=-2, head=-12, armL=(-150, 4, 0), armR=(-150, -4, 0), foreL=-34, foreR=-34, handL=30, handR=30, thL=-12, thR=8, shL=18, shR=12, z=-.03 + .006 * cyc(t))
    R.action("hold", 2, hold)
    R.action("throw", .55, lambda t: keys(t, (0, hold(0)), (.32, P(lean=18, spine=14, armL=(-118, 4, 0), armR=(-118, -4, 0), foreL=-88, foreR=-88, thL=-46, thR=-42, shL=72, shR=68, ftL=-20, ftR=-20, z=-.16)), (.55, P(lean=-14, spine=-10, head=-18, armL=(-176, 2, 0), armR=(-176, -2, 0), foreL=0, foreR=0, thL=2, thR=6, z=.05)), (1, P(lean=2, spine=2, armL=(-70, 10, 0), armR=(-70, -10, 0)))))
    brace = lambda t: P(lean=30 + 1.5 * cyc(t), spine=26, head=-10, armL=(-162, 14, 0), armR=(-162, -14, 0), foreL=-40, foreR=-40, handL=40, handR=40, thL=-64, thR=-30, shL=84, shR=70, ftL=-18, ftR=-34, z=-.17 + .004 * cyc(4 * t))
    R.action("brace", 1.6, brace)
    curl = P(lean=40, spine=40, head=26, hips=10, thL=-104, thR=-96, shL=122, shR=112, armL=(-46, 20, 0), armR=(-40, -20, 0), foreL=-62, foreR=-70, z=-.5)
    R.action("sleep", 4, lambda t: {**curl, "chest": (40 + 2.5 * cyc(t), 0, 0)})
    R.action("wake", 2.8, lambda t: keys(t, (0, curl), (.3, {**curl, "head": (-46, 0, 14)}), (.5, {**curl, "head": (-46, 0, -16)}), (.78, crouch), (1, P(lean=6, spine=6))))
    R.action("kneel", 2.6, lambda t: P(lean=30 + 1.5 * cyc(t), spine=22, head=8, thL=-84, thR=-6, shL=92, shR=96, ftL=-8, ftR=30, armL=(-46, 10, 0), armR=(-56, -10, 0), foreL=-30, foreR=-36, z=-.32))
    R.action("cradle", 2.8, lambda t: P(lean=10 + 1.2 * cyc(t), spine=8, head=20, armL=(-34, -4, 0), armR=(-34, 4, 0), foreL=-78, foreR=-78, handL=-12, handR=-12, thL=-6, thR=4, shL=10, shR=8, z=-.02))
    R.action("cradlewalk", 1.1, lambda t: P(lean=10, spine=8, head=20, armL=(-34, -4, 0), armR=(-34, 4, 0), foreL=-78, foreR=-78, handL=-12, handR=-12, thL=-6 - 26 * cyc(t), thR=-6 + 26 * cyc(t), shL=12 + 32 * max(0, math.cos(TAU * t + .5)), shR=12 + 32 * max(0, math.cos(TAU * (t + .5) + .5)), z=-.03 + .03 * abs(cyc(t)), roll=3 * cyc(t)))
    set_ = dict(thL=-38, thR=18, shL=46, shR=26, ftL=-8, ftR=16, z=-.09)      # feet planted, weight low
    jab = lambda s: (P(lean=8, spine=6, twist=34 * s, armL=(34 if s < 0 else -46, 18, 0), armR=(34 if s > 0 else -46, -18, 0), foreL=-96, foreR=-96, **set_),
                     P(lean=24, spine=16, head=-6, twist=-44 * s, armL=(-98 if s < 0 else 26, 4, 0), armR=(-98 if s > 0 else 26, -4, 0), foreL=-4 if s < 0 else -100, foreR=-4 if s > 0 else -100, y=-.1, **set_))
    for n, sd in (("punch0", 1), ("punch1", -1)):
        a, b = jab(sd); R.action(n, .3, lambda t, a=a, b=b: keys(t, (0, a), (.33, b), (.62, b), (1, P(lean=10, spine=6, foreL=-60, foreR=-60, **set_))))
    low_ = P(lean=34, spine=26, twist=40, armL=(-40, 18, 0), armR=(30, -10, 0), foreL=-80, foreR=-40, thL=-66, thR=-44, shL=88, shR=72, ftL=-22, ftR=-26, z=-.22)
    high = P(lean=-18, spine=-14, head=-14, twist=-36, armL=(30, 26, 0), armR=(-172, -2, 0), foreL=-70, foreR=-34, thL=-8, thR=20, shL=10, shR=12, ftR=24, z=.06, y=-.12)
    R.action("punch2", .5, lambda t: keys(t, (0, low_), (.18, low_), (.4, high), (.68, high), (1, P(lean=6, spine=6))))
    R.action("hurt", .4, lambda t: keys(t, (0, P(lean=-24, spine=-16, head=-22, armL=(-60, -34, 0), armR=(-60, 34, 0), thL=-30, thR=14, shL=30, shR=20)), (1, P(lean=8, spine=6))))
    R.action("sit", 3.4, lambda t: P(lean=14 + 1.5 * cyc(t), spine=10, head=2 + 2 * cyc(t, .2), hips=-6, thL=-86, thR=-78, shL=60, shR=74, armL=(-26, 18, 0), armR=(-26, -18, 0), foreL=-40, foreR=-40, z=-.56))
    return R
