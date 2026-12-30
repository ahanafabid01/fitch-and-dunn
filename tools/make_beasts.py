"""The giant's other servants, gone wild without its heart: the Maw dredged the marsh, the Weaver mended the cables, the Reaper cut the hay."""
from kit import *
from make_heroes import export_rigs
from make_creatures import cyc, tube, joint

FRONT = (math.pi / 2, 0, 0)
IRON, DARK, BRASS = metal("#4a4a54", "#c9b49a", "#8a4522", .5), metal("#2b2b33", "#8d8fa0", "#6a3520", .5), metal()
glow = lambda a, b="#ffd890", k=1: (lambda p, n: (mix(rgb(a), rgb(b), .4 + .7 * noise.noise(p * 3.1)), k))


def skin(base, hi, spot, k=1.6):
    b, h, s = rgb(base), rgb(hi), rgb(spot)
    return surf(lambda p, n: (mix(mix(b * .5, h, max(0, min(1, .35 + .45 * n.z + .3 * noise.noise(p * k)))), s, max(0, noise.noise(p * k * 2.6) - .18) * 2.4), 0), 0, .55)


def acts(R, name, secs, *ks): R.action(name, secs, lambda t: keys(t, *[(s / secs, p) for s, p in ks]))


def jitter(a, b, n, p, q): return [(a + (b - a) * i / (n - 1), p if i % 2 else q) for i in range(n)]


def plates_of(R, out): R.plates = [join(v, k) for k, v in out.items()]; return R


# ------------------------------------------------------------------ the Maw: a toad round a drowned dredger
def maw():
    hide, belly, slab, rnd = skin("#26352c", "#6f8a55", "#8f7a3a"), surf(lambda p, n: (mix(rgb("#5a4a3a"), rgb("#c9b083"), .5 + .5 * noise.noise(p * 2)), .02), 0, .6), stone("#55636b", "#4a7a3e", .6), random.Random(7)
    fire, throat = glow("#ff7a1e"), lambda p, n: (mix(rgb("#3a0d12"), rgb("#ff6a2a"), max(0, .5 - (p.y + .4) * .5)), .25)
    parts = []; add = lambda o, look, who: parts.append((paint(o, look), who))
    bones = {"root": ((0, 0, .9), (0, 0, 1.4), None), "body": ((0, .2, 1.2), (0, .2, 2.2), "root"), "lid": ((0, .75, 1.95), (0, -1.5, 2.2), "body"), "sack": ((0, -.9, 1.1), (0, -1.5, .9), "body")}
    lower = ball((0, 0, 1.25), (1.75, 1.75, 1.05), seg=34, rough=.09, seed=3, warp=lambda x, y, z: (x * (1.06 - .1 * y), y, min(z, .42 + .12 * max(0, y))))
    add(lower, lambda p, n: belly(p, n) if p.y < -.5 and p.z < 1.35 and n.y < -.2 else hide(p, n), "body")
    add(ball((0, -.12, 1.62), (1.46, 1.5, .16), seg=30), throat, "body")
    lid = ball((0, -.1, 1.9), (1.72, 1.82, .82), seg=34, rough=.1, seed=5, warp=lambda x, y, z: (x * (1.03 - .1 * y), y, max(z, -.26))); add(lid, hide, "lid")
    add(ball((0, -.18, 1.72), (1.4, 1.5, .1), seg=26), throat, "lid")
    # the teeth: a sluice gate it never spat out
    for i in range(13):
        a = math.radians(-168 + 156 * i / 12); c, s = math.cos(a), math.sin(a)
        add(turned((c * 1.62, s * 1.66 + .02, 1.62), [(.1, 0), (.12, .06), (.09, .2), (.015, .56)], (0, 0, 0), seg=10, bevel=.01), BRASS, "body")
        if i < 12: b = math.radians(-161.5 + 156 * i / 12); add(turned((math.cos(b) * 1.6, math.sin(b) * 1.7 - .06, 1.78), [(.1, 0), (.12, .06), (.08, .2), (.015, .5)], (math.pi, 0, 0), seg=10, bevel=.01), IRON, "lid")
    add(turned((0, -.02, 1.55), [(1.6, 0), (1.76, .04), (1.76, .16), (1.6, .2)], seg=40, bevel=.02), IRON, "body")
    # eyes: two swallowed street lamps, still burning, on turrets
    for s in (1, -1):
        c = Vector((s * .82, -.62, 2.62)); add(ball(tuple(c), (.44, .46, .42), seg=22, rough=.06, seed=2), hide, "lid"); add(turned(tuple(c + Vector((s * .05, -.34, .06))), [(.34, 0), (.38, .04), (.38, .12), (.3, .16)], (math.pi / 2, 0, s * .25), seg=22, bevel=.012), BRASS, "lid")
        add(ball(tuple(c + Vector((s * .08, -.4, .06))), (.29, .16, .29), (0, 0, s * .25), seg=20), fire, "lid"); add(plate(tuple(c + Vector((s * .11, -.56, .06))), (.075, .05, .44), (0, 0, s * .25), .02), DARK, "lid")
    # on its back: the chain of buckets that used to clear the channel, reeds, and what the marsh left
    for i in range(6):
        a = i / 5; y, z = -.35 + 1.9 * a, 2.78 - 1.15 * a ** 2.1; add(plate((0, y, z), (.62, .4, .42), (-.2 - a, 0, 0), .05, panel=.08, depth=.05, taper=-.25), IRON, "lid" if i < 3 else "body"); add(plate((0, y - .2, z + .18), (.66, .06, .12), (-.2 - a, 0, 0), .02, taper=.4), BRASS, "lid" if i < 3 else "body")
        for s in (1, -1): add(ball((s * .4, y, z - .04), (.11, .11, .11), seg=10), BRASS, "lid" if i < 3 else "body")
    for i in range(22):
        s = 1 if i % 2 else -1; x, y = s * rnd.uniform(.55, 1.3), rnd.uniform(-.1, 1.4); z = 1.95 + .75 * math.sqrt(max(0, 1 - (x / 1.75) ** 2 - ((y + .1) / 1.85) ** 2)); who = "lid" if y < .55 else "body"
        if i % 3: add(ball((x, y, z), (rnd.uniform(.1, .2),) * 3, seg=9, rough=.2, seed=i), skin("#33422e", "#8aa05c", "#c2933f"), who)
        else: add(leaf((x, y, z), (x + s * .2, y + .25, z + rnd.uniform(.6, 1.05)), .06, seg=5), skin("#2c4a2a", "#8fae52", "#c2933f"), who)
    # the throat: it swells before it swallows
    add(ball((0, -1.18, 1.0), (.95, .62, .52), seg=26, rough=.05, seed=8), lambda p, n: (mix(rgb("#7a3a22"), rgb("#ff9a4a"), .5 + .6 * noise.noise(p * 2.4)), .32), "sack")
    for s in (1, -1):
        n = "L" if s > 0 else "R"; S, E, W = (s * 1.35, -.75, 1.15), (s * 2.0, -1.0, .72), (s * 1.85, -1.55, .12); bones |= {"arm" + n: (S, E, "root"), "fore" + n: (E, W, "arm" + n)}
        add(limbs({"a": (S, .4), "b": (E, .3), "c": (tuple(Vector(E).lerp(Vector(W), .55)), .24), "d": (W, .27)}, [("a", "b"), ("b", "c"), ("c", "d")], 2), hide, ["arm" + n, "fore" + n])
        for k in (-1, 0, 1): add(ball((s * 1.85 + k * .24, -1.86 + abs(k) * .08, .1), (.11, .3, .1), (0, 0, -k * .4), seg=10), hide, "fore" + n); add(ball((s * 1.85 + k * .33, -2.12 + abs(k) * .1, .1), (.07, .12, .07), seg=8), BRASS, "fore" + n)
        P, K, A = (s * 1.25, .75, 1.05), (s * 2.25, .1, 1.15), (s * 1.75, .95, .3); bones |= {"thigh" + n: (P, K, "root"), "shin" + n: (K, A, "thigh" + n), "foot" + n: (A, (s * 2.15, -.35, .1), "shin" + n)}
        add(limbs({"a": (P, .62), "m": (tuple(Vector(P).lerp(Vector(K), .5)), .58), "b": (K, .38)}, [("a", "m"), ("m", "b")], 2), hide, "thigh" + n); add(limbs({"a": (K, .34), "b": (A, .24)}, [("a", "b")], 2), hide, "shin" + n); add(joint(Vector(K), .3, .46), BRASS, "shin" + n)
        add(limbs({"a": (A, .22), "b": ((s * 2.15, -.35, .13), (.3, .12)), "c": ((s * 2.3, -.8, .08), (.36, .07))}, [("a", "b"), ("b", "c")], 2), hide, "foot" + n)
    R = Rig("maw", bones, parts, soft=6)

    def P(z=0, y=0, lean=0, roll=0, lid=0, sack=0, twist=0, arm=(0, 0, 0), fore=0, th=0, sh=0, ft=None):
        d = {"root": (0, roll, 0), "root_loc": (0, y, z), "body": (lean, 0, twist), "lid": (-lid, 0, 0), "sack": (sack, 0, 0)}
        for n, s in (("L", 1), ("R", -1)): d |= {"arm" + n: (arm[0], arm[1] * s, arm[2] * s), "fore" + n: (fore, 0, 0), "thigh" + n: (th, 0, 0), "shin" + n: (sh, 0, 0), "foot" + n: (-th - sh if ft is None else ft, 0, 0)}
        return d
    base = P(lid=4)
    R.action("idle", 2.4, lambda t: P(z=.03 * cyc(t), lid=5 + 3 * cyc(t, .2), sack=-6 * cyc(t), roll=.8 * cyc(t, .1)))
    R.action("walk", 1.3, lambda t: P(z=.12 * abs(cyc(t)), y=0, roll=5 * cyc(t), twist=7 * cyc(t), lid=8 + 5 * cyc(2 * t), lean=3, arm=(20 * cyc(t), 0, 0), fore=-10 + 10 * cyc(t), th=-8 + 10 * cyc(t, .3), sh=8, sack=6 * cyc(2 * t)))
    gape = P(lean=-22, lid=52, sack=-16, z=.12, arm=(-22, 0, 0), fore=10); wob = lambda k: {**gape, "body": (-22, 4 * k, 9 * k), "lid": (-52 - 5 * k, 0, 0)}
    squat = P(z=-.34, lean=9, lid=1, arm=(16, -10, 0), fore=-30, sack=12, th=8, sh=-6); fly = P(z=.1, lean=-14, lid=20, arm=(-70, 0, 0), fore=26, th=-52, sh=92, ft=-30); flat_ = P(z=-.42, lean=6, lid=14, arm=(10, -24, 0), fore=-24, sack=16)
    acts(R, "roar", 2.2, (0, base), (.35, squat), *jitter(.6, 1.6, 7, wob(1), wob(-1)), (2.2, base))
    acts(R, "enter", 3.4, (0, fly), (1.02, fly), (1.14, flat_), (1.6, flat_), *jitter(2.0, 2.9, 7, wob(1), wob(-1)), (3.4, base))
    acts(R, "leap", 2.3, (0, base), (.36, squat), (.56, squat), (.72, fly), (1.4, fly), (1.52, flat_), (1.85, flat_), (2.3, base))
    aimed = P(lean=-10, lid=16, z=-.1, sack=-20, arm=(-8, 0, 0)); spit = P(lean=8, lid=46, z=-.05, sack=10, arm=(10, 0, 0))
    acts(R, "tongue", 1.9, (0, base), (.45, aimed), (.74, {**aimed, "lid": (-10, 0, 0)}), (.82, spit), (1.2, spit), (1.42, P(lid=2, lean=-4)), (1.9, base))
    suck = lambda k: P(lean=-6 + 2 * k, lid=62 + 3 * k, z=.02, sack=-10 + 8 * k, arm=(-6, -8, 0), fore=6, roll=k)
    acts(R, "gulp", 3.2, (0, base), (.4, squat), (.8, suck(0)), *jitter(.9, 2.4, 11, suck(1), suck(-1)), (2.6, P(lid=0, lean=6, sack=14)), (3.2, base))
    R.action("chew", .8, lambda t: P(lid=5 + 7 * cyc(2 * t), sack=10 * cyc(t), roll=3 * cyc(t), lean=-4 + 3 * cyc(2 * t), z=.05 * cyc(2 * t)))
    hack = lambda k: P(lean=-18 + 26 * k, lid=20 + 36 * k, sack=-14 + 24 * k, z=.05 - .1 * k)
    acts(R, "coals", 2.4, (0, base), (.6, hack(0)), *[(.78 + .125 * i, hack(1 if i % 2 == 0 else .2)) for i in range(9)], (2.4, base))
    acts(R, "flinch", 1.0, (0, base), (.12, P(lean=-24, lid=44, sack=-20, arm=(-30, 0, 0), z=.08, twist=12)), (.5, P(lean=-6, lid=20, twist=-5)), (1, base))
    down = lambda k: P(z=-.44, lean=13 + 2 * k, roll=3 + 2 * k, lid=30 + 9 * k, sack=14 + 6 * k, arm=(14, -32, 0), fore=-20, twist=4)
    R.action("kneel", 1.3, lambda t: down(cyc(t)))
    rack = lambda k: {**gape, "body": (-26, 7 * k, 13 * k), "lid": (-66 - 4 * k, 0, 0), "sack": (-20 + 10 * k, 0, 0)}
    acts(R, "die", 3.2, (0, down(0)), *jitter(.4, 2.1, 12, rack(1), rack(-1)), (2.4, down(0)), (3.2, down(3)))
    acts(R, "fin", 3.6, (0, down(0)), (.9, base), *jitter(1.2, 1.8, 5, wob(1), wob(-1)), (2.3, squat), (2.6, suck(0)), *jitter(2.7, 3.45, 8, suck(1), suck(-1)), (3.6, rack(1)))
    out = {}; put = lambda k, o, look: out.setdefault("maw_" + k, []).append(paint(o, look))
    for s in (1, -1):
        n = "L" if s > 0 else "R"; put("1_thigh" + n, plate((s * 2.02, .3, 1.42), (.62, 1.15, .3), (0, s * .62, s * .5), .09, panel=.16, depth=.06, taper=.24), slab); put("1_thigh" + n, plate((s * 2.1, .3, 1.58), (.14, .8, .24), (0, s * .62, s * .5), .03, taper=.5), BRASS)
        put("2_arm" + n, plate((s * 1.86, -.95, 1.12), (.62, .72, .24), (0, s * .5, 0), .07, panel=.12, depth=.05, taper=.24), slab)
        put("3_lid", plate((s * .82, -.66, 3.06), (.86, .9, .2), (.1, s * .16, 0), .07, panel=.14, depth=.05, taper=.24), slab)
    put("3_lid", plate((0, -1.32, 2.5), (.9, .7, .22), (.6, 0, 0), .06, panel=.12, depth=.05, taper=.2), slab); put("3_lid", turned((0, -1.42, 2.62), [(.2, 0), (.25, .04), (.18, .12), (.06, .16)], (.6, 0, 0), seg=16), BRASS)
    for x in (-.62, 0, .62): put("4_sack", plate((x, -1.82 + abs(x) * .3, 1.02), (.52, .16, .92), (0, 0, x * .55), .05, panel=.1, depth=.05), IRON)
    put("4_sack", plate((0, -1.95, 1.05), (1.7, .1, .13), (0, 0, 0), .03), BRASS)
    return plates_of(R, out)


# ------------------------------------------------------------------ the Weaver: a bobbin on needles
def weaver():
    chitin, slab = metal("#3a3550", "#b9a6d8", "#4a2f55", .35), stone("#5d5a78", "#6a5a9a", .35)
    thread = lambda p, n: (mix(rgb("#5f2a86"), rgb("#ff9af0"), .5 + .5 * math.sin(p.z * 34 + p.x * 5)), .35 + .35 * max(0, math.sin(p.z * 34 + p.x * 5))); eye = glow("#ff3fa8", "#ffd0ff")
    parts = []; add = lambda o, look, who: parts.append((paint(o, look), who))
    bones = {"root": ((0, 0, 1.9), (0, 0, 2.3), None), "body": ((0, 0, 2.1), (0, -.4, 2.5), "root"), "head": ((0, -.75, 2.35), (0, -1.5, 2.3), "body"), "abd": ((0, .5, 2.4), (0, 1.9, 3.1), "body")}
    add(ball((0, -.1, 2.25), (.72, .82, .5), seg=26, rough=.04), chitin, "body"); add(turned((0, -.1, 2.0), [(.55, 0), (.78, .06), (.78, .2), (.6, .26)], seg=28, bevel=.02), BRASS, "body")
    # head: a cracked mask with seven lenses, no two the same
    add(ball((0, -1.12, 2.35), (.52, .5, .46), seg=24), DARK, "head"); add(plate((0, -1.45, 2.5), (.86, .3, .62), (.24, 0, 0), .1, taper=.35), chitin, "head")
    for x, z, r in ((-.2, 2.42, .13), (.2, 2.42, .13), (-.33, 2.62, .08), (.33, 2.62, .08), (0, 2.66, .1), (-.12, 2.22, .06), (.12, 2.22, .06)):
        add(turned((x, -1.5, z), [(r * .9, 0), (r * 1.25, .03), (r * 1.25, .1), (r, .13)], FRONT, seg=16, bevel=.008), BRASS, "head"); add(ball((x, -1.62, z), (r, r * .6, r), seg=14), eye, "head")
    for s in (1, -1): add(limbs({"a": ((s * .2, -1.4, 2.12), .09), "b": ((s * .34, -1.72, 1.92), .07), "c": ((s * .12, -1.9, 1.7), .015)}, [("a", "b"), ("b", "c")], 2), BRASS, "head")
    # abdomen: a great spool, wound with cable that still carries light
    axis = Vector((0, 1.3, .62)).normalized(); rot = axis.to_track_quat("Z", "Y").to_euler(); o = Vector((0, .55, 2.45))
    add(turned(tuple(o), [(.3, 0), (.95, .05), (1.08, .12), (1.0, .2)], tuple(rot), seg=32, bevel=.02), IRON, "abd"); add(turned(tuple(o + axis * .18), [(.7, 0), (.98, .18), (1.12, .5), (1.12, .75), (.95, 1.1), (.7, 1.3)], tuple(rot), seg=34, bevel=.02), thread, "abd")
    for k in range(9): add(turned(tuple(o + axis * (.28 + .135 * k)), [(1.0 + .12 * math.sin(.35 + k * .33), 0), (1.06 + .12 * math.sin(.35 + k * .33), .03), (1.0 + .12 * math.sin(.35 + k * .33), .06)], tuple(rot), seg=30, bevel=.01), thread, "abd")
    add(turned(tuple(o + axis * 1.45), [(.7, 0), (1.0, .05), (1.0, .16), (.4, .24), (.12, .5), (.03, .8)], tuple(rot), seg=30, bevel=.02), IRON, "abd")
    for k in range(10): a = TAU * k / 10; q = Vector((math.cos(a) * .92, math.sin(a) * .92, 1.6)); q.rotate(rot); add(ball(tuple(o + q), (.07,) * 3, seg=8), BRASS, "abd")
    LEGS = ((-.55, 2.1, -1.75), (.0, 2.55, .1), (.5, 2.3, 1.75))
    for s in (1, -1):
        n = "L" if s > 0 else "R"
        for i, (y, w, fy) in enumerate(LEGS):
            H, K, M_, F = Vector((s * .55, y * .8, 2.25)), Vector((s * w * .62, (y + fy) / 2, 3.75 - .12 * i)), Vector((s * w * .98, fy * .9, 1.7)), Vector((s * w * 1.12, fy * 1.12, 0)); a, b, c = f"hip{n}{i}", f"knee{n}{i}", f"tip{n}{i}"
            bones |= {a: (tuple(H), tuple(K), "root"), b: (tuple(K), tuple(M_), a), c: (tuple(M_), tuple(F), b)}
            add(ball(tuple(H), (.24,) * 3, seg=14), DARK, a); add(tube(H, K, .15, .1, 12), chitin, a); add(joint(K, .15, .24), BRASS, b); add(tube(K, M_, .11, .085, 12), chitin, b); add(joint(M_, .11, .18), BRASS, c)
            add(limbs({"a": (tuple(M_), .085), "b": (tuple(M_.lerp(F, .6)), .055), "c": (tuple(F), .012)}, [("a", "b"), ("b", "c")], 1), IRON, c)
            for q in (.3, .55, .8): add(leaf(tuple(H.lerp(K, q)), tuple(H.lerp(K, q) + Vector((s * .05, .05, .34))), .045, seg=3), BRASS, a)
        # two arms that end in needles: they sew, and they stab
        S, E, W, T = Vector((s * .42, -.62, 2.35)), Vector((s * 1.0, -1.35, 3.25)), Vector((s * .8, -1.95, 2.2)), Vector((s * .72, -2.45, .85)); bones |= {"arm" + n: (tuple(S), tuple(E), "body"), "fore" + n: (tuple(E), tuple(W), "arm" + n), "pin" + n: (tuple(W), tuple(T), "fore" + n)}
        add(ball(tuple(S), (.22,) * 3, seg=14), DARK, "arm" + n); add(tube(S, E, .15, .12, 14), chitin, "arm" + n); add(joint(E, .17, .26), BRASS, "fore" + n); add(tube(E, W, .13, .11, 14), chitin, "fore" + n); add(joint(W, .14, .22), BRASS, "pin" + n)
        add(limbs({"a": (tuple(W), .11), "b": (tuple(W.lerp(T, .5)), .08), "c": (tuple(T), .012)}, [("a", "b"), ("b", "c")], 2), surf(metal("#8d8fa0", "#ffffff", "#5a5a70", .1), 1, .95), "pin" + n); d = (T - W).to_track_quat("Z", "Y").to_euler(); add(turned(tuple(W.lerp(T, .12)), [(.1, 0), (.17, .03), (.17, .07), (.1, .1)], tuple(d), seg=16), BRASS, "pin" + n)
    R = Rig("weaver", bones, parts, soft=6)

    def P(z=0, y=0, lean=0, roll=0, twist=0, head=0, turn=0, abd=0, swing=0, L=(0, 0, 0), Lf=0, Lp=0, Rr=(0, 0, 0), Rf=0, Rp=0, legs=0, knee=None, step=None, curl=0):
        d = {"root": (0, roll, 0), "root_loc": (0, y, z), "body": (lean, 0, twist), "head": (head - lean * .5, 0, turn), "abd": (abd, 0, swing), "armL": L, "foreL": (Lf, 0, 0), "pinL": (Lp, 0, 0), "armR": Rr, "foreR": (Rf, 0, 0), "pinR": (Rp, 0, 0)}
        for n, s in (("L", 1), ("R", -1)):
            for i in range(3): k = step(s, i) if step else (0, 0); d |= {f"hip{n}{i}": (k[0], s * (legs + k[1] + curl), 0), f"knee{n}{i}": (0, s * ((-legs * 1.7 if knee is None else knee) + curl * 1.5), 0), f"tip{n}{i}": (0, s * (legs * .7 + curl), 0)}
        return d
    base = P()
    R.action("idle", 2.0, lambda t: P(z=.06 * cyc(t), head=3 * cyc(t, .3), turn=5 * cyc(t, .15), abd=4 * cyc(t, .1), L=(5 * cyc(t), 0, 0), Rr=(5 * cyc(t, .5), 0, 0), Lp=6 * cyc(2 * t), Rp=6 * cyc(2 * t, .5), legs=-2 * cyc(t)))
    R.action("walk", .9, lambda t: P(z=.05 * cyc(2 * t), lean=5, abd=3 * cyc(2 * t), swing=5 * cyc(t), L=(8 * cyc(t), 0, 0), Rr=(-8 * cyc(t), 0, 0), step=lambda s, i: (22 * cyc(t, (i + (s > 0)) % 2 * .5), -14 * max(0, cyc(t, (i + (s > 0)) % 2 * .5 + .25)))))
    rear = lambda k=0: P(lean=-34, z=.35, head=-12, abd=22, twist=7 * k, turn=9 * k, L=(-74, -26 + 6 * k, 0), Lf=30, Lp=-24, Rr=(-74, 26 + 6 * k, 0), Rf=30, Rp=-24, legs=-6)
    low = P(z=-.62, lean=8, head=6, legs=16, L=(12, 0, 0), Rr=(12, 0, 0), abd=-10); air = P(z=.2, lean=6, curl=26, L=(-40, -14, 0), Rr=(-40, 14, 0), abd=16)
    acts(R, "roar", 2.2, (0, base), (.32, low), *jitter(.6, 1.6, 9, rear(1), rear(-1)), (2.2, base))
    acts(R, "enter", 3.4, (0, air), (1.0, air), (1.14, low), (1.55, low), *jitter(2.0, 2.9, 7, rear(1), rear(-1)), (3.4, base))
    lUp, rUp = P(lean=-20, z=.2, twist=-14, L=(-88, -12, 0), Lf=34, Lp=-30, Rr=(10, 8, 0)), P(lean=-20, z=.2, twist=14, Rr=(-88, 12, 0), Rf=34, Rp=-30, L=(10, -8, 0)); lHit, rHit = P(lean=24, z=-.35, twist=16, legs=9, L=(18, 6, 0), Lf=-26, Lp=14, Rr=(-30, 8, 0)), P(lean=24, z=-.35, twist=-16, legs=9, Rr=(18, -6, 0), Rf=-26, Rp=14, L=(-30, -8, 0))
    acts(R, "stab", 2.3, (0, base), (.5, lUp), (.68, lUp), (.76, lHit), (.95, lHit), (1.18, rUp), (1.28, rUp), (1.36, rHit), (1.8, rHit), (2.3, base))
    tuck = lambda k: P(lean=10, z=.1 + .1 * k, head=8, abd=58 + 9 * k, L=(-20, -8, 0), Rr=(-20, 8, 0), legs=-3)
    acts(R, "web", 2.0, (0, base), (.5, tuck(0)), (.76, tuck(-1)), *[(.8 + .075 * i, tuck(1 if i % 2 == 0 else -.6)) for i in range(6)], (1.4, tuck(0)), (2.0, base))
    acts(R, "drop", 3.2, (0, base), (.38, low), (.6, air), (2.2, air), (2.32, low), (2.7, low), (3.2, base))
    acts(R, "brood", 1.8, (0, base), (.5, P(z=-.4, legs=10, abd=-26, lean=-6)), *jitter(.6, 1.2, 6, P(z=-.42, legs=11, abd=-30, swing=9), P(z=-.4, legs=10, abd=-22, swing=-9)), (1.8, base))
    acts(R, "flinch", 1.0, (0, base), (.12, rear(1.4)), (.5, P(lean=-10, twist=-8)), (1, base))
    down = lambda k: P(z=-1.15, lean=15 + 2 * k, head=14 + 5 * k, twist=5, roll=4 + k, abd=-16 + 3 * k, legs=27, L=(24, -10, 0), Rr=(16, 14, 0), Lf=10, Rf=18, Lp=5 * k)
    R.action("kneel", 1.3, lambda t: down(cyc(t)))
    acts(R, "die", 3.2, (0, down(0)), *jitter(.4, 2.1, 14, rear(2.2), rear(-2.2)), (2.5, down(0)), (3.2, P(z=-1.5, lean=20, head=30, curl=44, abd=10, roll=16)))
    acts(R, "fin", 3.6, (0, down(0)), (.9, base), *jitter(1.2, 1.7, 5, rear(1), rear(-1)), (2.35, rear(0)), (2.6, {**lHit, **{k: rHit[k] for k in ("armR", "foreR", "pinR")}, "body": (22, 0, 0)}), *jitter(2.7, 3.45, 8, {**lHit, "armR": rHit["armR"], "body": (25, 0, 2)}, {**lHit, "armR": rHit["armR"], "body": (20, 0, -2)}), (3.6, rear(2)))
    out = {}; put = lambda k, o, look: out.setdefault("weaver_" + k, []).append(paint(o, look))
    for s in (1, -1):
        n = "L" if s > 0 else "R"; put("1_body", plate((s * .56, .05, 2.68), (.62, .95, .2), (0, s * .5, 0), .07, panel=.13, depth=.05, taper=.24), slab)
        put("2_arm" + n, plate((s * .82, -1.1, 3.02), (.42, .9, .26), (-.7, s * .3, 0), .07, panel=.1, depth=.05, taper=.24), slab)
    put("3_head", plate((0, -1.72, 2.5), (.98, .16, .72), (.2, 0, 0), .07, panel=.12, depth=.05, taper=.3), slab); put("3_head", plate((0, -1.84, 2.46), (.62, .05, .08), (.2, 0, 0), .015), eye)
    for k in range(4): a = math.radians(20 + 47 * k); q = Vector((math.cos(a) * 1.2, math.sin(a) * 1.2, .8)); q.rotate(rot); d = Vector((math.cos(a), math.sin(a), 0)); d.rotate(rot); put("4_abd", plate(tuple(o + q), (.78, 1.0, .14), tuple(d.to_track_quat("Z", "Y").to_euler()), .06, panel=.12, depth=.05, taper=.16), slab)
    return plates_of(R, out)


# ------------------------------------------------------------------ the Reaper: a mantis of blades and dry leaves
def reaper():
    shell, bone, slab = metal("#3c3a2e", "#d8c07a", "#5a3a20", .4), surf(lambda p, n: (mix(rgb("#4a4034"), rgb("#e8d9b8"), .5 + .4 * n.z + .3 * noise.noise(p * 3)), 0), 0, .45), stone("#6a5a4a", "#a8642a", .4)
    edge = surf(lambda p, n: (mix(rgb("#8f98a8"), rgb("#ffffff"), .5 + .5 * noise.noise(p * 4)), .03), 1, .97); core, eye = glow("#ff2a1a", "#ffb060"), glow("#ff5a20", "#fff0c0"); leafy = lambda p, n: (mix(rgb("#5a1f14"), rgb("#d8742a"), .5 + .6 * noise.noise(p * 2.3)), .02)
    parts, rnd = [], random.Random(3); add = lambda o, look, who: parts.append((paint(o, look), who))
    bones = {"root": ((0, .5, 1.7), (0, .5, 2.1), None), "body": ((0, .1, 1.9), (0, -.35, 3.5), "root"), "head": ((0, -.42, 3.75), (0, -.95, 3.95), "body"), "abd": ((0, .6, 1.9), (0, 2.2, 1.5), "root")}
    spine = [Vector((0, .2, 1.85)), Vector((0, .02, 2.4)), Vector((0, -.18, 2.95)), Vector((0, -.36, 3.5))]
    add(limbs({str(i): (tuple(p), (r, r * .85)) for i, (p, r) in enumerate(zip(spine, (.34, .27, .4, .24)))}, [("0", "1"), ("1", "2"), ("2", "3")], 2), shell, "body")
    for i in range(5): p = spine[0].lerp(spine[3], .15 + .17 * i); add(turned(tuple(p), [(.3, -.03), (.42 - .03 * abs(i - 3), 0), (.3, .03)], (-.3, 0, 0), seg=20, bevel=.012), BRASS, "body")
    add(ball((0, -.42, 2.86), (.25, .16, .32), seg=20), core, "body"); add(turned((0, -.36, 2.86), [(.24, 0), (.36, .03), (.36, .12), (.26, .15)], FRONT, seg=22, bevel=.012), BRASS, "body")
    # head: a ploughshare with two lamps set wide, and feelers of wire
    add(limbs({"a": ((0, -.4, 3.62), .13), "b": ((0, -.52, 3.84), .12)}, [("a", "b")], 1), DARK, "body"); add(ball((0, -.72, 3.98), (.46, .34, .3), seg=22, warp=lambda x, y, z: (x * (1 + .35 * z), y, z)), shell, "head"); add(plate((0, -.98, 3.76), (.3, .34, .5), (.3, 0, 0), .06, taper=.6), bone, "head")
    for s in (1, -1):
        add(ball((s * .42, -.82, 4.1), (.17, .19, .21), (0, s * .3, 0), seg=18), eye, "head"); add(turned((s * .4, -.76, 4.1), [(.17, 0), (.23, .03), (.23, .09), (.18, .12)], (0, s * math.pi / 2, 0), seg=18), BRASS, "head")
        add(limbs({"a": ((s * .2, -.85, 4.22), .03), "b": ((s * .5, -1.05, 4.75), .02), "c": ((s * 1.0, -.7, 5.15), .006)}, [("a", "b"), ("b", "c")], 2), BRASS, "head"); add(limbs({"a": ((s * .12, -1.05, 3.6), .06), "b": ((s * .2, -1.2, 3.42), .045), "c": ((s * .05, -1.24, 3.24), .01)}, [("a", "b"), ("b", "c")], 1), edge, "head")
    # abdomen, ribbed, and a cloak of dead leaves and hay it never carried in
    for i in range(6): a = i / 5; p = Vector((0, .55 + 1.75 * a, 1.92 - .32 * a + .2 * math.sin(a * 3))); add(ball(tuple(p), (.42 - .3 * a ** 2, .3, .36 - .26 * a ** 2), seg=18), shell if i % 2 else bone, "abd")
    for s in (1, -1):
        n = "L" if s > 0 else "R"; bones["wing" + n] = ((s * .28, .02, 3.3), (s * .75, 1.5, 1.9), "body")
        for i in range(15):
            a = i / 14; r = Vector((s * (.2 + .3 * a), .05 + .1 * a, 3.42 - .5 * a)); q = r + Vector((s * rnd.uniform(.25, .95), rnd.uniform(.9, 1.9), -rnd.uniform(1.1, 2.1))); add(leaf(tuple(r), tuple(q), rnd.uniform(.12, .22), fold=.3, curl=rnd.uniform(-.1, .2), seg=6), leafy, "wing" + n)
        # the arms: shoulder, forearm, and a scythe taller than Asta
        S, E, W, T = Vector((s * .36, -.3, 3.3)), Vector((s * .95, -.75, 2.45)), Vector((s * .95, -1.35, 3.6)), Vector((s * .8, -2.7, 2.2)); bones |= {"arm" + n: (tuple(S), tuple(E), "body"), "fore" + n: (tuple(E), tuple(W), "arm" + n), "blade" + n: (tuple(W), tuple(T), "fore" + n)}
        add(ball(tuple(S), (.23,) * 3, seg=14), DARK, "arm" + n); add(tube(S, E, .16, .13, 14), shell, "arm" + n); add(joint(E, .19, .3), BRASS, "fore" + n); add(tube(E, W, .15, .12, 14), shell, "fore" + n); add(joint(W, .19, .3), BRASS, "blade" + n)
        for k in range(5): q = E.lerp(W, .2 + .15 * k); add(turned(tuple(q), [(.05, 0), (.045, .08), (.008, .26)], (1.9, 0, 0), seg=8), bone, "fore" + n)
        arc = [W + Vector((0, -.15 - 1.35 * u, .22 + .5 * math.sin(u * 2.2) - 1.75 * u ** 2)) for u in (i / 14 for i in range(15))]; vs, fs = [], []
        for i, p in enumerate(arc): w = .34 * (1 - (i / 14) ** 1.6) + .012; vs += [tuple(p + Vector((-.03, 0, 0))), tuple(p + Vector((.03, 0, 0))), tuple(p + Vector((0, .12 * i / 14, -w)))]
        for i in range(14): a, b = 3 * i, 3 * i + 3; fs += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 2, a, b, b + 2)]
        me = bpy.data.meshes.new("blade"); me.from_pydata(vs, [], fs); me.update(); add(obj(me), edge, "blade" + n)
        for i, (hy, w, fy) in enumerate(((.35, 1.55, -.7), (.75, 1.75, 1.9))):
            H, K, F = Vector((s * .25, hy, 1.85)), Vector((s * w * .75, (hy + fy) / 2, 2.35)), Vector((s * w, fy, 0)); a, b = f"hip{n}{i}", f"shin{n}{i}"; bones |= {a: (tuple(H), tuple(K), "root"), b: (tuple(K), tuple(F), a)}
            add(ball(tuple(H), (.2,) * 3, seg=12), DARK, a); add(tube(H, K, .14, .1, 12), shell, a); add(joint(K, .15, .24), BRASS, b); add(limbs({"a": (tuple(K), .1), "b": (tuple(K.lerp(F, .7)), .06), "c": (tuple(F), .02)}, [("a", "b"), ("b", "c")], 1), shell, b); add(leaf(tuple(K), tuple(K + Vector((s * .15, .1, .4))), .06, seg=3), bone, b)
    R = Rig("reaper", bones, parts, soft=6)

    def P(z=0, y=0, lean=0, roll=0, twist=0, head=0, turn=0, abd=0, wing=0, L=(0, 0, 0), Lf=0, Lb=0, Rr=(0, 0, 0), Rf=0, Rb=0, legs=0, step=None):
        d = {"root": (0, roll, 0), "root_loc": (0, y, z), "body": (lean, 0, twist), "head": (head - lean * .6, 0, turn - twist * .5), "abd": (abd, 0, 0), "wingL": (-wing, -wing * .8, 0), "wingR": (-wing, wing * .8, 0), "armL": L, "foreL": (Lf, 0, 0), "bladeL": (Lb, 0, 0), "armR": Rr, "foreR": (Rf, 0, 0), "bladeR": (Rb, 0, 0)}
        for n, s in (("L", 1), ("R", -1)):
            for i in range(2): k = step(s, i) if step else (0, 0); d |= {f"hip{n}{i}": (k[0], s * (legs + k[1]), 0), f"shin{n}{i}": (-k[0] * .5, -s * legs * 1.8, 0)}
        return d
    base = P(L=(6, 0, 0), Rr=(6, 0, 0))
    R.action("idle", 2.6, lambda t: P(z=.04 * cyc(t), lean=3 * cyc(t), twist=4 * cyc(t, .2), head=3 * cyc(t, .4), turn=11 * cyc(t, .1), abd=5 * cyc(t), wing=5 + 4 * cyc(t, .3), L=(6 + 4 * cyc(t), 0, 0), Rr=(6 + 4 * cyc(t, .4), 0, 0), Lb=4 * cyc(t), Rb=4 * cyc(t, .4)))
    R.action("walk", 1.0, lambda t: P(z=.07 * cyc(2 * t), lean=9 + 3 * cyc(2 * t), twist=6 * cyc(t), abd=6 * cyc(2 * t), wing=14 + 5 * cyc(t), L=(4 + 8 * cyc(t), 0, 0), Rr=(4 - 8 * cyc(t), 0, 0), step=lambda s, i: (26 * cyc(t, (i + (s > 0)) % 2 * .5), -12 * max(0, cyc(t, (i + (s > 0)) % 2 * .5 + .25)))))
    wide = lambda k=0: P(z=.3, lean=-24, head=-14, turn=12 * k, twist=6 * k, wing=62 + 6 * k, abd=-22, L=(-40, -78 + 6 * k, 0), Lf=-20, Lb=-40, Rr=(-40, 78 + 6 * k, 0), Rf=-20, Rb=-40)
    low = P(z=-.55, lean=24, legs=16, wing=30, L=(30, -20, 0), Rr=(30, 20, 0), Lb=20, Rb=20, abd=-14); air = P(z=.2, lean=10, wing=80, legs=-20, abd=20, L=(-30, -60, 0), Rr=(-30, 60, 0), Lb=-30, Rb=-30)
    acts(R, "roar", 2.2, (0, base), (.32, low), *jitter(.58, 1.6, 9, wide(1), wide(-1)), (2.2, base))
    acts(R, "enter", 3.4, (0, air), (1.0, air), (1.14, low), (1.6, low), *jitter(2.0, 2.9, 7, wide(1), wide(-1)), (3.4, base))
    back = P(lean=6, twist=-58, z=-.15, turn=30, wing=26, L=(-24, 10, 0), Lb=-26, Rr=(-30, 74, 0), Rf=-26, Rb=-50, legs=5); thru = P(lean=36, twist=62, z=-.6, turn=-24, wing=44, L=(20, -30, 0), Rr=(24, -6, 0), Rf=-34, Rb=16, legs=17)
    acts(R, "sweep", 1.75, (0, base), (.42, back), (.68, back), (.96, thru), (1.25, thru), (1.75, base))
    set_ = P(lean=30, z=-.6, legs=17, wing=52, abd=-18, L=(-20, 30, 0), Lb=-44, Rr=(-20, -30, 0), Rb=-44, head=-10); cut_ = P(lean=44, z=-.5, legs=13, wing=84, abd=10, L=(-6, -72, 0), Lf=-24, Lb=-14, Rr=(-6, 72, 0), Rf=-24, Rb=-14, head=-22)
    acts(R, "cross", 1.9, (0, base), (.5, set_), (.84, {**set_, "root_loc": (0, .15, -.66)}), (.92, cut_), (1.25, cut_), (1.9, base))
    cu = lambda k: P(lean=-10 + 26 * abs(k), twist=34 * k, z=-.1, wing=30, L=(-70 + 62 * max(0, k), -30, 0), Lb=-40 + 50 * max(0, k), Rr=(-70 + 62 * max(0, -k), 30, 0), Rb=-40 + 50 * max(0, -k), legs=5)
    acts(R, "crescent", 2.2, (0, base), (.52, cu(-.2)), (.72, cu(1)), (.98, cu(.1)), (1.12, cu(-1)), (1.38, cu(-.1)), (1.52, cu(1)), (1.75, cu(.9)), (2.2, base))
    fold = P(lean=26, z=-.3, wing=-10, legs=9, head=20, L=(26, 24, 0), Rr=(26, -24, 0), Lb=30, Rb=30, abd=-30); over = P(lean=-26, z=.25, wing=70, L=(-86, -10, 0), Lb=-52, Rr=(-86, 10, 0), Rb=-52, head=-6); chop = P(lean=48, z=-.6, wing=40, legs=17, L=(34, 6, 0), Lf=-30, Lb=20, Rr=(34, -6, 0), Rf=-30, Rb=20, head=-26)
    acts(R, "vanish", 2.4, (0, base), (.5, fold), (1.0, fold), (1.14, over), (1.42, over), (1.52, chop), (1.95, chop), (2.4, base))
    acts(R, "flinch", 1.0, (0, base), (.12, wide(1.5)), (.5, P(lean=-8, twist=-10, wing=20)), (1, base))
    down = lambda k: P(z=-1.0, lean=36 + 3 * k, head=16 + 6 * k, twist=6, legs=30, wing=4 + 5 * k, abd=-12, L=(34, -14, 0), Rr=(22, 22, 0), Lb=24, Rb=30, roll=3)
    R.action("kneel", 1.3, lambda t: down(cyc(t)))
    acts(R, "die", 3.2, (0, down(0)), *jitter(.4, 2.1, 14, wide(2), wide(-2)), (2.5, down(0)), (3.2, P(z=-1.35, lean=70, head=34, legs=38, wing=-16, roll=9, L=(40, -30, 0), Rr=(40, 30, 0))))
    held = lambda k: P(lean=30 + k, z=-.35, wing=54 + 5 * k, legs=11, L=(4 + 2 * k, 10, 0), Lf=-16, Lb=4, Rr=(4 - 2 * k, -10, 0), Rf=-16, Rb=4, head=-16)
    acts(R, "fin", 3.6, (0, down(0)), (.9, base), *jitter(1.2, 1.7, 5, wide(1), wide(-1)), (2.35, over), (2.6, held(0)), *jitter(2.7, 3.45, 8, held(2), held(-2)), (3.6, wide(2)))
    out = {}; put = lambda k, o, look: out.setdefault("reaper_" + k, []).append(paint(o, look))
    for s in (1, -1):
        n = "L" if s > 0 else "R"; put("1_body", plate((s * .4, -.1, 3.6), (.62, .72, .2), (0, s * .5, 0), .07, panel=.13, depth=.05, taper=.26), slab); put("1_body", plate((s * .56, -.1, 3.76), (.12, .6, .22), (0, s * .5, 0), .02, taper=.6), BRASS)
        put("2_fore" + n, plate((s * 1.12, -1.05, 3.0), (.16, .5, .95), (-.45, 0, 0), .06, panel=.1, depth=.05, taper=.16), slab)
    put("3_head", plate((0, -.86, 4.18), (.9, .62, .18), (.35, 0, 0), .06, panel=.12, depth=.05, taper=.3), slab); put("3_head", plate((0, -.7, 4.4), (.12, .6, .36), (.1, 0, 0), .02, taper=.7), BRASS)
    put("4_body", plate((0, -.6, 2.86), (.82, .18, .98), (-.12, 0, 0), .07, panel=.14, depth=.06, taper=.2), slab); put("4_body", turned((0, -.7, 2.88), [(.2, 0), (.26, .03), (.19, .1), (.08, .13)], FRONT, seg=18), BRASS)
    return plates_of(R, out)


def build(path, preview):
    rigs = [maw(), weaver(), reaper()]
    for r, n in zip(rigs, ("maw", "weaver", "reaper")):
        for act, _ in r.actions: act.name = f"{n}_{act.name.split(chr(46))[0]}"
        print("note:", n, len(r.mesh.data.polygons) + sum(len(p.data.polygons) for p in r.plates), "faces")
    if preview:
        every = [o for r in rigs for o in (r.o, r.mesh, *r.plates)]
        for r, n, shots in zip(rigs, ("maw", "weaver", "reaper"), ((("tongue", .85), ("gulp", 1.4), ("leap", 1.0), ("kneel", .3)), (("stab", .6), ("stab", .8), ("web", .8), ("kneel", .3)), (("sweep", .96), ("cross", 1.0), ("vanish", 1.3), ("kneel", .3)))):
            for o in every: o.hide_render = o not in (r.o, r.mesh, *r.plates)
            look = stage(7.0, 2.1, (620, 560)); look(38); snap(os.path.join(preview, f"{n}_big.png")); look = stage(8.4, 2.0, (380, 340))
            for i, (k, s) in enumerate(shots):
                r.o.animation_data.action = next(a for a, _ in r.actions if a.name == f"{n}_{k}"); bpy.context.scene.frame_set(round(s * 24)); look(62)
                for p in r.plates: p.hide_render = True
                snap(os.path.join(preview, f"{n}_{i}.png"))
            r.o.animation_data.action = None
            for pb in r.o.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    export_rigs(path, rigs, [p for r in rigs for p in r.plates])
