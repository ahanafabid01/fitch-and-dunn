"""The people of the valley. One small skeleton, nine very different bodies; all share the clips idle, walk, talk, cheer, hug, off."""
from kit import *
from heroes import cyc, cloth, tube, sheet
from make_heroes import export_rigs

S = lambda s: "L" if s > 0 else "R"
skin = lambda c: (lambda p, n: (rgb(c) * (.72 + .34 * n.z + .1 * noise.noise(p * 9)), 0))
plain = lambda c, g=0: (lambda p, n: (rgb(c) * (.7 + .4 * n.z), g))


def person(name, h=1.3, w=1.0, coat=("#5a3a2c", "#b98a5c"), trim="#d8b06a", face="#d9a27c", legs="#3a3440", hair=("#cfc6b8", "bun"), hat=None, robe=0, belly=0, stoop=0, extra=None, kid=False):
    """h: height to the crown. Everything else is laid out from it."""
    k = h / 1.3; hd = .15 * (1.25 if kid else 1); H = lambda z: z * k; X = lambda x: x * k * w
    top = 1.3 * k - hd; cz = top - hd * .75      # crown of the chest
    pts = {"hip": ((0, 0, H(.52)), (X(.12) + belly * .4, .09 * k + belly * .5)), "belly": ((0, -belly * .3, H(.66)), (X(.13) + belly, .1 * k + belly)), "chest": ((0, 0, cz - .1 * k), (X(.13), .095 * k)), "neck": ((0, 0, cz), .05 * k)}
    edges = [("hip", "belly"), ("belly", "chest"), ("chest", "neck")]
    bones = {"root": ((0, 0, H(.5)), (0, 0, H(.62)), None), "chest": ((0, 0, H(.64)), (0, 0, cz), "root"), "head": ((0, 0, cz + .01), (0, -.01, top + hd), "chest")}
    for s in (1, -1):
        n = S(s); sh = cz - .07 * k
        pts |= {"sh" + n: ((s * X(.15), 0, sh), .058 * k), "el" + n: ((s * X(.23), .01, sh - .2 * k), .044 * k), "wr" + n: ((s * X(.27), -.03, sh - .38 * k), .042 * k), "ha" + n: ((s * X(.28), -.045, sh - .46 * k), .048 * k),
                "th" + n: ((s * X(.075), 0, H(.46)), .07 * k), "kn" + n: ((s * X(.085), -.01, H(.27)), .052 * k), "an" + n: ((s * X(.088), .01, H(.09)), .05 * k), "to" + n: ((s * X(.095), -.1 * k, .035), (.05 * k, .035 * k))}
        edges += [("chest", "sh" + n), ("sh" + n, "el" + n), ("el" + n, "wr" + n), ("wr" + n, "ha" + n), ("hip", "th" + n), ("th" + n, "kn" + n), ("kn" + n, "an" + n), ("an" + n, "to" + n)]
        bones |= {"arm" + n: ((s * X(.14), 0, sh), (s * X(.23), .01, sh - .2 * k), "chest"), "fore" + n: ((s * X(.23), .01, sh - .2 * k), (s * X(.28), -.045, sh - .46 * k), "arm" + n),
                  "thigh" + n: ((s * X(.075), 0, H(.47)), (s * X(.085), -.01, H(.27)), "root"), "shin" + n: ((s * X(.085), -.01, H(.27)), (s * X(.088), .01, H(.07)), "thigh" + n), "foot" + n: ((s * X(.088), .01, H(.07)), (s * X(.093), -.1 * k, .02), "shin" + n)}
    c = cloth(*coat); hand = cz - .07 * k - .4 * k

    def wear(p, n):
        if abs(p.x) > X(.2) and p.z < hand: return skin(face)(p, n)
        if p.z < H(.12): return rgb("#2c2220") * (.6 + .5 * max(0, n.z)), 0
        if p.z < H(.48) and abs(p.x) < X(.2): return rgb(legs) * (.6 + .4 * n.z + .2 * noise.noise(p * 9)), 0
        if H(.5) < p.z < H(.545) and abs(p.x) < X(.2) + belly: return rgb(trim), 0
        return c(p, n)
    limbs_all = [b + x for x in "LR" for b in ("arm", "fore", "thigh", "shin", "foot")]
    parts = [(paint(limbs(pts, edges, 2), wear), ["root", "chest"] + limbs_all)]
    if robe:      # a skirt or coat tails, scalloped at the hem
        r0, r1 = X(.13) + belly, X(.19) + belly * 1.2 + .04
        parts.append((paint(sheet(lambda u, v: Vector((math.cos(TAU * u) * (r0 + (r1 - r0) * v ** .8 + .014 * math.sin(TAU * u * 7) * v), math.sin(TAU * u) * (r0 * .85 + (r1 - r0) * v + .014 * math.sin(TAU * u * 7) * v), H(.62) - (H(.62) - H(robe)) * v)), 42, 9), lambda p, n: (c(p, n)[0] if p.z > H(robe) + .045 else rgb(trim) * .9, 0)), ["root", "thighL", "thighR"]))
    fy, fz = -hd * .93, top + hd * .02
    parts.append((paint(ball((0, 0, top), (hd * .94, hd * .94, hd), seg=22), skin(face)), "head"))
    parts.append((paint(ball((0, fy - .02, fz - hd * .08), (hd * .2, hd * .24, hd * .2), seg=10), skin(face)), "head"))      # a nose worth having
    features(parts, bones, (0, fy * .95, fz + hd * .16), hd * .4, (hd * (.18 if kid else .14), hd * (.23 if kid else .18)), (hd * .2, hd * .62, hd * .12), iris="#6a4a2c", brow=hair[0], lift=hd * .22)
    for s in (1, -1):
        parts.append((paint(ball((s * hd * .56, fy * .72, fz - hd * .18), (hd * .19, hd * .1, hd * .14), seg=8), plain("#e08a6a")), "head"))
        parts.append((paint(ball((s * hd * .98, 0, fz), (hd * .12, hd * .2, hd * .25), seg=8), skin(face)), "head"))
    hc, style = hair; hr = cloth(hc, "#ffffff" if style in ("bun", "beard", "long") else hc, 14)
    cap = ball((0, .02, top + hd * .1), (hd * 1.07, hd * 1.06, hd * 1.02), seg=22, rough=.12, seed=len(name))
    bm = bmesh.new(); bm.from_mesh(cap.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda q: q.y < hd * .2 and q.z < top + hd * .52 or q.z < top - hd * .4)(f.calc_center_median())], context="FACES"); bm.to_mesh(cap.data); bm.free()
    parts.append((paint(cap, hr), "head"))
    if style == "bun": parts.append((paint(ball((0, hd * .55, top + hd * 1.05), (hd * .5, hd * .5, hd * .45), seg=14, rough=.15, seed=2), hr), "head"))
    if style == "tails":
        for s in (1, -1): parts.append((paint(limbs({"a": ((s * hd * .8, .03, top + hd * .5), .045), "b": ((s * hd * 1.5, .06, top + hd * .35), .055), "c": ((s * hd * 1.6, .07, top - hd * .5), .02)}, [("a", "b"), ("b", "c")], 2), hr), "head"))
    if style == "tuft":
        for i in range(7): a = i * 2.4; parts.append((paint(leaf((math.cos(a) * .03, math.sin(a) * .03, top + hd * .85), (math.cos(a) * .1, math.sin(a) * .1 + .02, top + hd * 1.55), .035, seg=3), hr), "head"))
    if style in ("beard", "long"):
        L = .5 if style == "beard" else 1.0
        for i in range(15): u = (i / 14 - .5) * 2; parts.append((paint(leaf((u * hd * .72, fy * (1 - .45 * u * u), fz - hd * .32), (u * hd * .4, fy * 1.12, fz - hd * (1 + L) + abs(u) * hd * .8 * L), .036, fold=.3, curl=-.05, seg=4), hr), "head"))
        for s in (1, -1): parts.append((paint(leaf((s * .01, fy - .035, fz - hd * .28), (s * hd * .75, fy * .95, fz - hd * .42), .03, seg=3), hr), "head"))
    if hat: hat(parts, top, hd, trim)
    # a scarf, because it is autumn
    parts.append((paint(turned((0, 0, cz - .035 * k), [(.075 * k, 0), (.1 * k, .02), (.1 * k, .05), (.07 * k, .07)], seg=16, bevel=.012), cloth(trim, "#fff0c8", 14)), "chest"))
    if extra: extra(parts, dict(k=k, cz=cz, top=top, hd=hd, X=X, H=H, hx=X(.28), hz=cz - .53 * k, belly=belly))
    return rigged(name, bones, parts, k, stoop, kid)


def rigged(name, bones, parts, k, stoop=0, kid=False):
    R = Rig(name, bones, parts, soft=6)

    def P(lean=0, head=0, tilt=0, armL=(0, 12, 0), armR=(0, -12, 0), foreL=-18, foreR=-18, thL=0, thR=0, shL=0, shR=0, ftL=0, ftR=0, z=0, twist=0, roll=0, hips=0):
        return {"root": (hips, roll, twist * .4), "root_loc": (0, 0, z * k), "chest": (lean + stoop, 0, -twist), "head": (head - (lean + stoop) * .7, tilt, twist * .7), "armL": armL, "armR": armR, "foreL": (foreL, 0, 0), "foreR": (foreR, 0, 0),
                "thighL": (thL, 0, 0), "thighR": (thR, 0, 0), "shinL": (shL, 0, 0), "shinR": (shR, 0, 0), "footL": (ftL, 0, 0), "footR": (ftR, 0, 0)}
    R.action("idle", 3.2, lambda t: P(lean=1.5 * cyc(t), head=2 * cyc(t, -.15), tilt=2 * cyc(t, .3), armL=(3 * cyc(t), 12 + 2 * cyc(t), 0), armR=(-3 * cyc(t), -12 - 2 * cyc(t), 0), z=-.004 + .004 * cyc(t), roll=1 * cyc(t, .1)))

    def walk(t):
        a = cyc(t); knee = lambda q: 10 + 50 * max(0, math.cos(TAU * (t + q) + .5)); g = 1.25 if kid else 1
        return P(lean=5, armL=(30 * a * g, 10, 0), armR=(-30 * a * g, -10, 0), foreL=-24, foreR=-24, thL=-6 - 30 * a * g, thR=-6 + 30 * a * g, shL=knee(0), shR=knee(.5), z=-.02 + .03 * abs(a), twist=7 * a, roll=2.5 * cyc(t, .25))
    R.action("walk", .62 if kid else .95, walk)
    R.action("talk", 1.8, lambda t: P(lean=3 + 3 * cyc(2 * t), head=-3 + 5 * cyc(2 * t, .1), tilt=5 * cyc(t), armL=(-26 - 14 * cyc(t), 16 + 8 * cyc(2 * t), 0), armR=(-38 + 18 * cyc(2 * t, .2), -18, 0), foreL=-62 + 12 * cyc(2 * t), foreR=-74 - 16 * cyc(t), twist=5 * cyc(t), z=-.004))
    R.action("cheer", .7, lambda t: P(lean=-6, head=-12, armL=(-160 + 14 * cyc(t), 18, 0), armR=(-160 - 14 * cyc(t), -18, 0), foreL=-12, foreR=-12, thL=-14 * max(0, cyc(t)), thR=-14 * max(0, cyc(t)), shL=30 * max(0, -cyc(t)), shR=30 * max(0, -cyc(t)), z=(.1 if kid else .05) * max(0, cyc(t))))
    R.action("hug", 2.6, lambda t: P(lean=16 + 2 * cyc(t), head=8, tilt=10, armL=(-84, -26, 0), armR=(-78, 26, 0), foreL=-44, foreR=-50, z=-.02))
    R.action("off", 2, lambda t: P(lean=26, head=34, tilt=12, armL=(-22, 6, 0), armR=(-22, -6, 0), foreL=-4, foreR=-4, thL=-34, thR=10, shL=20, shR=16, z=-.03))
    return R


# ---- hats and what they carry
def bonnet(parts, top, hd, trim):
    parts.append((paint(sheet(lambda u, v: (lambda a: Vector((math.cos(a) * hd * (1.1 + .3 * v), .02 - .06 * v + math.sin(a) * 0 - hd * .35 * v, top + hd * .1 + math.sin(a) * hd * (1.15 + .22 * v))))(math.pi * (u * 1.24 - .12)), 20, 4), cloth("#e9dcc0", "#ffffff", 9)), "head"))


def topper(parts, top, hd, trim):
    parts.append((paint(turned((0, .01, top + hd * .62), [(hd * 1.55, 0), (hd * 1.6, .015), (hd * .98, .035), (hd * .9, .12), (hd * 1.02, .3), (hd * .9, .32)], (-.1, .1, 0), seg=26, bevel=.01), cloth("#1f2a35", "#5b7488", 8)), "head")); parts.append((paint(turned((0, .01, top + hd * .62 + .045), [(hd * .99, 0), (hd * .97, .05)], (-.1, .1, 0), seg=26, bevel=.004), plain(trim)), "head"))


def straw(parts, top, hd, trim): parts.append((paint(turned((0, .02, top + hd * .55), [(hd * 2.1, -.03), (hd * 2.05, 0), (hd * 1.0, .035), (hd * .85, .13), (hd * .4, .16)], seg=26, bevel=.008), lambda p, n: (mix(rgb("#a87a34"), rgb("#f2d384"), .4 + .4 * n.z + .4 * noise.noise(p * 30)), 0)), "head"))


def flat_cap(parts, top, hd, trim): parts.append((paint(ball((0, -.03, top + hd * .72), (hd * 1.18, hd * 1.35, hd * .42), (-.12, 0, 0), seg=20), cloth("#4a5a4c", "#9ab08e", 10)), "head"))


def toque(parts, top, hd, trim): parts.append((paint(ball((0, .02, top + hd * 1.2), (hd * 1.15, hd * 1.1, hd * .75), seg=22, rough=.2, seed=5), cloth("#d9cfbd", "#ffffff", 7)), "head")); parts.append((paint(turned((0, .01, top + hd * .5), [(hd * 1.05, 0), (hd * 1.04, hd * .6)], seg=24, bevel=.004), plain("#efe8da")), "head"))


def hood(parts, top, hd, trim):
    o = ball((0, .015, top + .01), (hd * 1.3, hd * 1.3, hd * 1.28), seg=26, warp=lambda x, y, z: (x, y + .16 * max(0, z) ** 2, z * 1.05)); bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda q: q.y < -hd * .35 and (q.x / (hd * .98)) ** 2 + ((q.z - top) / (hd * 1.05)) ** 2 < 1)(f.calc_center_median())], context="FACES"); bm.to_mesh(o.data); bm.free(); parts.append((paint(o, cloth("#4b3f78", "#a897dd", 8)), "head"))


def glass(parts, d, s=1):      # half-moon spectacles
    for q in (1, -1): parts.append((paint(sheet(lambda u, v: Vector((q * d["hd"] * .4 + math.cos(TAU * u) * d["hd"] * (.27 + .06 * v), -d["hd"] * 1.05, d["top"] + d["hd"] * .1 + math.sin(TAU * u) * d["hd"] * (.27 + .06 * v))), 18, 1), lambda p, n: (rgb("#ffd992"), .1)), "head"))


def apron(parts, d): parts.append((paint(sheet(lambda u, v: Vector(((u - .5) * d["X"](.3) * (1 + .3 * v), -(d["belly"] * 1.35 + .1 * d["k"] + .055 + .06 * v) * math.cos((u - .5) * 1.7), d["H"](.8) - d["H"](.5) * v)), 10, 8), cloth("#e6d8bc", "#fffaf0", 8)), ["root", "chest"]))


def nan_x(parts, d):
    glass(parts, d); apron(parts, d)
    for i in range(3): parts.append((paint(turned((-.07 + .055 * i, -.155 - d["belly"], d["H"](.52)), [(.017, 0), (.016, .1 - .02 * i), (.003, .12 - .02 * i)], seg=8, bevel=.003), lambda p, n: (rgb("#fff1cf"), .12)), "root"))


def bram_x(parts, d):      # the long pole with a flame at the end
    x, z = -d["hx"], d["hz"]; parts.append((paint(tube((x, -.06, z - .35), (x, -.06, z + 1.45), .014, .011, 8), cloth("#4a3020", "#b98a58", 20)), "foreR")); parts.append((paint(turned((x, -.06, z + 1.43), [(.03, 0), (.045, .03), (.045, .09), (.012, .14)], seg=10, bevel=.004), metal()), "foreR")); parts.append((paint(ball((x, -.06, z + 1.53), (.036, .036, .055), seg=10), lambda p, n: (rgb("#ffc261"), 1)), "foreR"))


def olla_x(parts, d):
    apron(parts, d); x, z = d["hx"], d["hz"] - .02; parts.append((paint(turned((x + .02, -.07, z - .1), [(.09, 0), (.12, .1), (.125, .11), (.1, .1)], seg=14, bevel=.006), cloth("#6e4a24", "#c99a56", 30)), "foreL"))
    for i in range(5): a = i * 2.4; parts.append((paint(ball((x + .02 + math.cos(a) * .055, -.07 + math.sin(a) * .055, z + .02), (.04, .04, .038), seg=10), plain("#d8402c")), "foreL"))


def perrin_x(parts, d):      # an oar, taller than they are
    x, z = -d["hx"], d["hz"]; parts.append((paint(tube((x, -.05, z - .55), (x, -.05, z + 1.1), .018, .018, 8), cloth("#5a3c26", "#c2935c", 20)), "foreR")); parts.append((paint(plate((x, -.05, z + 1.28), (.15, .025, .42), taper=.2, bevel=.012), cloth("#5a3c26", "#c2935c", 20)), "foreR"))
    parts.append((paint(turned((0, .06, d["H"](.98)), [(.12, 0), (.13, .02), (.12, .04)], (.5, .3, 0), seg=18, bevel=.01), cloth("#a88a56", "#f1dba6", 40)), "chest"))


def ennor_x(parts, d):      # a brush, and paint on everything
    x, z = -d["hx"], d["hz"]; parts.append((paint(tube((x, -.05, z - .1), (x, -.09, z + .34), .009, .012, 8), cloth("#3a2a20", "#9a7a58", 20)), "foreR")); parts.append((paint(ball((x, -.095, z + .38), (.024, .024, .055), seg=10), lambda p, n: (rgb("#ff9a4c"), .5)), "foreR"))
    for i, c in enumerate(("#ff9a4c", "#7fe8ff", "#ffe2a0", "#ff8fb0", "#9adf86")): parts.append((paint(ball((-.09 + .045 * i, -.2 - .02 * math.sin(i * 1.6), d["H"](.36 + .09 * (i % 3))), (.022, .012, .03), seg=8), lambda p, n, c=c: (rgb(c), .25)), "root"))


def tock():
    """A tinker the size of a kettle: brass, one round eye, a key in its back."""
    br, dk, k = metal("#a87232", "#ffe19c", "#3f8a78", .3), metal("#3d3f49", "#a5adbd", "#7a4a2c", .5), .62
    bones = {"root": ((0, 0, .3), (0, 0, .4), None), "chest": ((0, 0, .4), (0, 0, .56), "root"), "head": ((0, 0, .57), (0, 0, .84), "chest"), "key": ((0, .19, .44), (0, .4, .44), "chest")}; parts = []
    for s in (1, -1):
        n = S(s); bones |= {"arm" + n: ((s * .17, 0, .5), (s * .27, 0, .36), "chest"), "fore" + n: ((s * .27, 0, .36), (s * .29, -.04, .2), "arm" + n), "thigh" + n: ((s * .08, 0, .28), (s * .09, -.01, .16), "root"), "shin" + n: ((s * .09, -.01, .16), (s * .09, .01, .05), "thigh" + n), "foot" + n: ((s * .09, .01, .05), (s * .09, -.09, .02), "shin" + n)}
        parts += [(paint(tube((s * .17, 0, .5), (s * .27, 0, .36), .026, .022, 10), dk), "arm" + n), (paint(ball((s * .17, 0, .5), (.045, .045, .045), seg=12), br), "arm" + n), (paint(tube((s * .27, 0, .36), (s * .29, -.03, .22), .03, .036, 10), br), "fore" + n), (paint(ball((s * .29, -.04, .18), (.04, .04, .045), seg=12), dk), "fore" + n),
                  (paint(tube((s * .08, 0, .29), (s * .09, -.01, .16), .026, .026, 10), dk), "thigh" + n), (paint(tube((s * .09, -.01, .17), (s * .09, .01, .06), .034, .04, 10), br), "shin" + n), (paint(ball((s * .09, -.03, .03), (.055, .085, .035), seg=12, warp=lambda x, y, z: (x, y, max(z, -.6))), dk), "foot" + n)]
    parts += [(paint(ball((0, 0, .43), (.19, .18, .18), seg=26), br), ["root", "chest"]), (paint(turned((0, 0, .41), [(.195, 0), (.2, .008), (.2, .032), (.195, .04)], seg=26, bevel=.004), dk), "chest"), (paint(turned((0, -.165, .47), [(.05, 0), (.055, .01), (.05, .02)], (math.pi / 2, 0, 0), seg=16, bevel=.004), dk), "chest"), (paint(ball((0, -.185, .47), (.032, .012, .032), seg=12), lambda p, n: (rgb("#ff9a4c"), .8)), "chest")]
    parts += [(paint(turned((0, 0, .585), [(.09, 0), (.13, .02), (.15, .1), (.14, .19), (.09, .25), (.03, .27)], seg=26, bevel=.01), br), "head"), (paint(turned((0, -.12, .7), [(.075, 0), (.09, .01), (.09, .04), (.07, .05)], (math.pi / 2, 0, 0), seg=22, bevel=.005), dk), "head"), (paint(ball((0, -.158, .7), (.068, .022, .068), seg=18), lambda p, n: (mix(rgb("#ff9a3c"), rgb("#fff0b8"), .5 + (p.z - .7) * 6), 1)), "head"),
              (paint(tube((0, 0, .85), (.03, .01, .97), .008, .006, 8), dk), "head"), (paint(ball((.032, .01, .985), (.02, .02, .02), seg=10), lambda p, n: (rgb("#ffd27a"), 1)), "head"), (paint(tube((0, .17, .44), (0, .27, .44), .014, .014, 8), dk), "key")]
    for s in (1, -1): parts.append((paint(turned((s * .055, .275, .44), [(.04, -.008), (.055, -.006), (.055, .006), (.04, .008)], (math.pi / 2, 0, 0), seg=16, bevel=.003), br), "key")); parts.append((paint(turned((s * .15, 0, .69), [(.05, 0), (.045, .02), (.02, .03)], (0, s * math.pi / 2, 0), seg=14, bevel=.004), dk), "head"))
    return rigged("tock", bones, parts, k, 0, True)


# ---- Pip: a spark that grew a body to be loved in
def pip():
    fur, hi, cream, glowc = rgb("#1d1a26"), rgb("#6d5566"), rgb("#c9a08a"), rgb("#ffa63c")
    heart = Vector((0, -.075, -.045))

    def coat(p, n):
        g = max(0, 1 - (p - heart).length / .105); vein = max(0, 1 - abs(noise.noise(p * 17)) * 9) * max(0, 1 - (p - heart).length / .17)      # fire behind the ribs, and in the cracks round it
        c = mix(fur, hi, .3 + .45 * n.z + .35 * noise.noise(p * 26)); k = max(g ** .8, vein * .9); return mix(c, mix(rgb("#ff5a1c"), rgb("#ffd98a"), g * 1.3), k), .04 + .95 * k
    tuft = lambda p, n: (mix(fur, hi, .5 + .5 * noise.noise(p * 40)), .05)
    ember = lambda lo, z0, z1: (lambda p, n: (mix(rgb("#ff5a1c"), rgb("#ffe6a0"), (p.z - z0) / (z1 - z0) if lo else .5), .85))
    bones = {"root": ((0, .02, -.1), (0, .01, .02), None), "head": ((0, -.005, .045), (0, -.02, .19), "root")}
    parts = [(paint(ball((0, .012, -.05), (.082, .078, .1), seg=24, rough=.1, seed=2, warp=lambda x, y, z: (x * (1 - .16 * z), y, z)), coat), "root")]
    parts.append((paint(ball((0, -.03, .098), (.118, .102, .098), seg=26, warp=lambda x, y, z: (x * (1 - .1 * z), y, z)), lambda p, n: (mix(mix(fur, hi, .45 + .45 * n.z + .3 * noise.noise(p * 26)), cream, max(0, min(1, 1.5 - ((p.x / .062) ** 2 + ((p.z - .066) / .04) ** 2))) if p.y < -.06 else 0), .06)), "head"))
    parts.append((paint(ball((0, -.125, .066), (.037, .034, .027), seg=16), lambda p, n: (cream * (.85 + .2 * n.z), .1)), "head")); parts.append((paint(ball((0, -.159, .078), (.013, .009, .01), seg=10), plain("#1c0f0c")), "head"))
    features(parts, bones, (0, -.112, .108), .056, (.028, .036), None, iris="#ff9a2c", brow="#6d5566", lift=.02, dark="#120806")
    bones["mouth"] = ((0, -.142, .05), (0, -.142, .1), "head"); parts.append((paint(ball((0, -.142, .05), (.014, .012, .012), seg=10), plain("#7a2418", .1)), "mouth"))
    for s in (1, -1):
        n = S(s); e0, e1 = Vector((s * .078, .005, .15)), Vector((s * .2, .03, .235)); bones["ear" + n] = (tuple(e0), tuple(e1), "head"); d = (e1 - e0).normalized()
        cup = lambda r, y: sheet(lambda u, v: e0 + d * (.068 * (1 - math.cos(TAU * u) * v)) * 1.0 + Vector((-d.z, 0, d.x)) * (r * math.sin(TAU * u) * v) + Vector((0, y + .03 * v * v - .012, 0)), 20, 5)
        parts.append((paint(cup(.062, .012), lambda p, n: (mix(fur, hi, .4 + .5 * n.z), .05)), "ear" + n)); parts.append((paint(cup(.044, .002), lambda p, n: (mix(rgb("#ff7a30"), rgb("#ffc98a"), .5 + (p.z - .19) * 5), .4)), "ear" + n))      # round ears, warm inside
        # feelers like a moth's, with a coal at each tip
        a0, a1, a2 = Vector((s * .03, -.045, .19)), Vector((s * .06, -.09, .29)), Vector((s * .12, -.13, .33)); bones["feel" + n] = (tuple(a0), tuple(a2), "head")
        parts.append((paint(limbs({"a": (tuple(a0), .007), "b": (tuple(a1), .005), "c": (tuple(a2), .004)}, [("a", "b"), ("b", "c")], 2), lambda p, n: (mix(fur, glowc, (p.z - .2) * 7), max(0, min(.8, (p.z - .22) * 6)))), "feel" + n)); parts.append((paint(ball(tuple(a2), (.016, .016, .016), seg=10), lambda p, n: (rgb("#ffd98a"), 1)), "feel" + n))
        for i in range(5):
            for w in (1, -1): q = a1.lerp(a2, i / 4); parts.append((paint(leaf(q, q + Vector((w * s * .008 + s * .012, w * .02, .024 * w + .004)), .005, seg=2), lambda p, n: (glowc, .6)), "feel" + n))
        for i in range(4): a = -.5 + .34 * i; parts.append((paint(leaf((s * .095, -.045, .085 + .01 * i), (s * (.165 - .012 * i), -.03, .085 + .16 * a), .02, fold=.4, seg=4, up=(0, -1, 0)), tuft), "head"))      # cheeks
        # wings like a lamp moth's: two on a side, on one shoulder
        w0, w1 = Vector((s * .03, .075, .01)), Vector((s * .27, .12, .15)); bones["wing" + n] = (tuple(w0), tuple(w1), "root")
        def wing(o, tip, wd, q=s): return sheet(lambda u, v: o + (tip - o) * v + Vector((-q * .35, .1, 1)) * ((u - .5) * wd * math.sin(math.pi * min(1, v * .86 + .1)) ** .7), 18, 26)
        def scales(o, tip): return lambda p, n: (lambda r, k: (mix(mix(rgb("#ffb050"), rgb("#c8402a"), r), rgb("#2a1420"), 1 if .78 < r < .88 or k else 0), .1 if .78 < r < .88 or k else .55))(min(1, (p - o).length / (tip - o).length), abs(((p - o).length / (tip - o).length) - .56) < .045)
        for o, tip, wd in ((w0, w1, .2), (w0 + Vector((0, .004, -.02)), Vector((s * .2, .12, -.07)), .13)): parts.append((paint(wing(o, tip, wd), scales(o, tip)), "wing" + n))
        parts.append((paint(limbs({"a": ((s * .055, -.045, .0), .022), "b": ((s * .07, -.085, -.03), .018), "c": ((s * .062, -.115, -.035), .021)}, [("a", "b"), ("b", "c")], 2), lambda p, n: (mix(rgb("#120d14"), hi, max(0, min(1, (p.y + .11) * 14))), .03)), "paw" + n)); bones["paw" + n] = ((s * .055, -.045, .0), (s * .062, -.115, -.035), "root")
        parts.append((paint(limbs({"a": ((s * .045, .0, -.125), .032), "b": ((s * .052, -.012, -.165), .022), "c": ((s * .054, -.045, -.178), .023)}, [("a", "b"), ("b", "c")], 2), lambda p, n: (mix(rgb("#120d14"), hi, max(0, min(1, (p.z + .17) * 18))), .03)), "leg" + n)); bones["leg" + n] = ((s * .045, .0, -.115), (s * .054, -.03, -.178), "root")
    for i in range(5): a = (i - 2) * .5; parts.append((paint(leaf((math.sin(a) * .03, -.05, .185), (math.sin(a) * .07, -.075 + .02 * abs(i - 2), .245 - .014 * abs(i - 2)), .017, fold=.4, seg=4, up=(0, -1, 0)), tuft), "head"))
    # the one thing it brought from home: a brass ring with teeth, too small for anybody but the Keeper to have lost
    parts.append((paint(turned((0, .002, .02), [(.062, 0), (.073, .006), (.073, .016), (.062, .022)], (.12, 0, 0), seg=24, bevel=.002, teeth=12, tooth=.012), metal("#94703a", "#ffdf9a", "#5a4a3a", .2)), "root"))
    bones |= {"tail": ((0, .08, -.11), (0, .19, -.12), "root"), "tailb": ((0, .19, -.12), (0, .27, -.02), "tail")}
    parts.append((paint(limbs({"a": ((0, .07, -.105), .028), "b": ((0, .14, -.13), .026), "c": ((0, .2, -.115), .026), "d": ((0, .245, -.06), .02)}, [("a", "b"), ("b", "c"), ("c", "d")], 2), lambda p, n: (mix(tuft(p, n)[0], glowc, max(0, (p.y - .16) * 9)), max(.04, min(.6, (p.y - .16) * 7)))), ["tail", "tailb"]))
    for i in range(9): a = i * 2.4; r = .018 + .022 * (i % 3); parts.append((paint(leaf((math.cos(a) * r * .4, .25 + math.sin(a) * r * .4, -.075), (math.cos(a) * r, .262 + math.sin(a) * r, .06 - r * 1.4), .026, fold=.4, curl=.1, seg=5), ember(1, -.07, .05)), "tailb"))
    R = Rig("pip", bones, parts, soft=6)

    def P(lean=0, head=0, tilt=0, turn=0, ear=0, earo=0, wing=0, back=0, paw=0, pawo=0, leg=0, tail=0, tailb=0, sway=0, z=0, roll=0):
        return {"root": (lean, roll, 0), "root_loc": (0, 0, z), "head": (head - lean * .8, tilt, turn), "earL": (ear, earo * .6, 0), "earR": (ear, -earo * .6, 0), "feelL": (ear * 1.4, earo * .3, 0), "feelR": (ear * 1.4, -earo * .3, 0), "wingL": (0, -wing, back), "wingR": (0, wing, -back),
                "pawL": (paw, pawo, 0), "pawR": (paw, -pawo, 0), "legL": (leg, 0, 0), "legR": (leg, 0, 0), "tail": (tail, 0, sway), "tailb": (tailb, 0, sway)}
    # wing: + lifts them, back: + sweeps them behind
    R.action("fly", 1, lambda t: P(lean=10, head=3 * cyc(t), tilt=3 * cyc(t, .2), ear=6 * cyc(t, .1), earo=4 * cyc(t), wing=8 + 42 * cyc(5 * t), back=12, paw=18 + 6 * cyc(t), leg=26 + 8 * cyc(t, .2), tail=-8 + 8 * cyc(t), sway=14 * cyc(t), z=.012 * cyc(5 * t, .3)))
    R.action("glad", .8, lambda t: P(lean=-8, head=-10 + 6 * cyc(2 * t), tilt=12 * cyc(t), ear=-14 + 10 * cyc(2 * t), earo=-8, wing=14 + 50 * cyc(5 * t), paw=-46 + 26 * cyc(2 * t), pawo=22, leg=20 + 26 * cyc(2 * t, .3), tail=-24, tailb=-16, sway=34 * cyc(2 * t), roll=10 * cyc(t), z=.03 * cyc(2 * t)))
    R.action("tired", 1.6, lambda t: P(lean=26, head=20 + 3 * cyc(t), ear=30, earo=38 + 4 * cyc(t), wing=-6 + 32 * cyc(5 * t), back=20, paw=34, leg=36, tail=26 + 4 * cyc(t), tailb=20, sway=6 * cyc(t), z=.02 * cyc(t)))
    R.action("low", 3.4, lambda t: P(lean=12 + 2 * cyc(t), head=24 + 3 * cyc(t), tilt=7, ear=24, earo=58 + 3 * cyc(t), wing=-52 + 2 * cyc(t), back=34, paw=24, pawo=-10, leg=-40, tail=18, tailb=10, sway=26, z=-.01 + .004 * cyc(t)))
    R.action("fear", .5, lambda t: P(lean=-16, head=-6 + 3 * cyc(4 * t), ear=44, earo=48, wing=-10 + 30 * cyc(3 * t), back=26, paw=-36, pawo=-16, leg=-34, tail=40, tailb=44, z=.006 * cyc(4 * t)))
    return R


CAST = {
    "nan": lambda: person("nan", 1.24, 1.12, ("#6b2f3a", "#d98a7c"), "#e9c27a", "#e2ab88", hair=("#cfc6bd", "bun"), robe=.09, belly=.045, stoop=8, extra=nan_x),
    "bram": lambda: person("bram", 1.52, .92, ("#24384a", "#7fa3b8"), "#e0a94a", "#c98a63", hair=("#8a8078", "beard"), hat=topper, robe=.3, extra=bram_x),
    "wick": lambda: person("wick", .84, 1.05, ("#3f5a34", "#a9c878"), "#d9603c", "#e8b48c", hair=("#c8602a", "tuft"), kid=True),
    "dot": lambda: person("dot", .78, 1.05, ("#8a4a1c", "#ffb85c"), "#4f8f96", "#b97a54", hair=("#2c1c18", "tails"), kid=True, robe=.22),
    "olla": lambda: person("olla", 1.3, 1.2, ("#2f5a4a", "#8fc79a"), "#e8d9a0", "#8a5638", hair=("#241a18", "bun"), hat=straw, robe=.1, belly=.05, extra=olla_x),
    "gil": lambda: person("gil", 1.36, 1.3, ("#a89a86", "#fff6e4"), "#c8462e", "#e9b893", hair=("#5a3a24", "beard"), hat=toque, belly=.11, extra=apron),
    "perrin": lambda: person("perrin", 1.42, .95, ("#1f4048", "#6fa8a8"), "#d8c08a", "#b8805c", legs="#4a4438", hair=("#9a948c", "short"), hat=flat_cap, robe=.34, stoop=5, extra=perrin_x),
    "ennor": lambda: person("ennor", 1.3, .9, ("#453a70", "#a494d8"), "#ff9a4c", "#7a4c34", hair=("#e6e0d8", "long"), hat=hood, robe=.05, stoop=14, extra=ennor_x),
    "tock": tock, "pip": pip,
}


def build(path, preview):
    rigs = []
    for n, make in CAST.items():
        r = make(); rigs.append(r); print("note:", n, len(r.mesh.data.polygons), "faces")
        for act, _ in r.actions: act.name = f"{n}_{act.name.split(chr(46))[0]}"
    if preview:
        look = stage(9.6, .75, (1500, 330)); look(24)
        for clip in ("idle", "talk", "cheer"):
            for i, r in enumerate(rigs):
                r.o.location = ((i - 4) * 1.0, (i - 4) * .44, 0); r.o.animation_data.action = next((a for a, _ in r.actions if a.name.endswith("_" + clip)), r.actions[0][0])
            bpy.context.scene.frame_set(8); look(24); snap(os.path.join(preview, f"folk_{clip}.png"))
        for r in rigs[:-1]: r.mesh.hide_render = True
        p = rigs[-1]; p.o.location = (0, 0, 0); look = stage(.75, .05, (420, 420))
        for act, n in p.actions:
            p.o.animation_data.action = act
            for v, yaw in enumerate((10, 55)): bpy.context.scene.frame_set(3); look(yaw); snap(os.path.join(preview, f"{act.name}_{v}.png"))
        for r in rigs: r.mesh.hide_render = False; r.o.location = (0, 0, 0)
    export_rigs(path, rigs)
