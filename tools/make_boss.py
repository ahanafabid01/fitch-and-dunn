"""The Stoker: it shovelled coal into the giant's heart. The heart is gone, and its own furnace has gone wild."""
from kit import *
from make_heroes import export_rigs
from make_creatures import cyc, tube, joint


def stoker():
    iron, dark, bronze, slab = metal("#4a4a54", "#c9b49a", "#8a4522", .5), metal("#2b2b33", "#8d8fa0", "#6a3520", .5), metal(), stone("#66717f", "#8a4a2a", .3)
    fire = lambda p, n: (mix(rgb("#ff4a14"), rgb("#ffd890"), .5 + .7 * noise.noise(p * 3.1)), 1)
    hot = lambda p, n: (rgb("#ff7a30"), 1)
    coal = lambda p, n: (mix(rgb("#17141a"), rgb("#ff5a1c"), max(0, noise.noise(p * 5.3)) * 2.2), max(0, noise.noise(p * 5.3)) * 1.6)
    parts, rnd, front = [], random.Random(4), (math.pi / 2, 0, 0)
    add = lambda o, look, who: parts.append((paint(o, look), who))
    bones = {"root": ((0, 0, 1.6), (0, 0, 2.1), None), "body": ((0, 0, 2.1), (0, 0, 3.7), "root"), "head": ((0, -.85, 4.0), (0, -1.3, 4.5), "body"), "jaw": ((0, -.85, 3.95), (0, -1.6, 3.85), "head"), "door": ((0, -1.62, 1.64), (0, -1.62, 2.9), "body")}
    # a boiler on legs: belted, riveted, and never swept
    add(turned((0, 0, 0), [(.7, 1.4), (1.1, 1.52), (1.42, 1.95), (1.54, 2.5), (1.5, 3.1), (1.3, 3.62), (.92, 4.0), (.45, 4.14)], seg=34, bevel=.03), iron, "body")
    for z, r in ((1.95, 1.43), (2.98, 1.53), (3.6, 1.32)):
        add(turned((0, 0, z), [(r - .04, -.09), (r + .07, -.07), (r + .07, .07), (r - .04, .09)], seg=34, bevel=.015), bronze, "body")
        for k in range(18): a = TAU * k / 18; add(ball((math.cos(a) * (r + .08), math.sin(a) * (r + .08), z), (.05, .05, .05), seg=6), dark, "body")
    # the furnace in its belly, and the door that is meant to keep it in
    add(turned((0, -1.22, 2.36), [(.8, 0), (.98, .05), (.98, .34), (.82, .4), (.74, .34), (.74, .2)], front, seg=30, bevel=.02), bronze, "body")
    add(ball((0, -1.44, 2.36), (.7, .16, .7), seg=22, rough=.18, seed=5), fire, "body")
    add(turned((0, -1.6, 2.36), [(.7, 0), (.8, .03), (.8, .12), (.6, .17), (.3, .19)], front, seg=28, bevel=.015), dark, "door")
    for k in (-1, 0, 1): add(plate((0, -1.77, 2.36 + k * .3), (1.05 - .3 * abs(k), .06, .1), (0, 0, 0), .015), hot, "door")
    for x in (-.3, .3): add(plate((x, -1.8, 2.36), (.1, .08, 1.3), (0, 0, 0), .02), bronze, "door")
    # head: a welder's mask with an iron underbite, sunk between the shoulders
    add(ball((0, -.9, 4.1), (.5, .5, .42), seg=18), dark, "head"); add(plate((0, -1.12, 4.3), (.98, .82, .62), (.1, 0, 0), .1, taper=.28), iron, "head")
    add(plate((0, -1.56, 4.42), (.95, .16, .16), (.2, 0, 0), .04), bronze, "head")
    for s in (1, -1): add(ball((s * .23, -1.52, 4.24), (.13, .06, .055), (0, -s * .35, 0), seg=12), hot, "head"); add(tube((s * .44, -.95, 4.4), (s * .86, -.8, 5.05), .12, .16, 12), bronze, "head"); add(ball((s * .87, -.795, 5.08), (.11, .11, .04), seg=10), hot, "head")
    add(plate((0, -1.2, 3.86), (.98, .86, .24), (.08, 0, 0), .06, taper=-.1), dark, "jaw")
    for k in range(-2, 3): add(plate((k * .19, -1.58, 4.03), (.13, .12, .26 if k % 2 else .36), (0, 0, 0), .015, taper=.65), bronze, "jaw")
    # on its back: a hopper heaped with coal between two chimneys
    add(plate((0, 1.25, 3.55), (1.5, .95, 1.15), (-.16, 0, 0), .08, panel=.14, depth=.07, taper=-.18), slab, "body")
    for i in range(20): q = rnd.uniform(.14, .27); add(ball((rnd.uniform(-.62, .62), 1.3 + rnd.uniform(-.34, .36), 4.14 + rnd.uniform(-.02, .3)), (q, q, q * .85), seg=8, rough=.5, seed=i), coal, "body")
    for s in (1, -1):
        n = "L" if s > 0 else "R"; a, b = Vector((s * .82, .72, 3.5)), Vector((s * 1.08, 1.2, 5.45)); bones["stack" + n] = (tuple(a), tuple(b), "body"); d = (b - a).to_track_quat("Z", "Y").to_euler()
        add(tube(a, b, .3, .27, 20), dark, "stack" + n)
        for f in (.3, .66, 1.0): add(turned(a.lerp(b, f), [(.27, -.09), (.37, -.05), (.37, .07), (.27, .11)], tuple(d), seg=20), bronze, "stack" + n)
        add(ball(b + Vector((0, .02, .08)), (.23, .23, .07), seg=14), fire, "stack" + n)
        # arms like a gorilla's: they reach the ground without bending
        S, E, W, H = (s * 1.52, 0, 3.5), (s * 2.0, .02, 2.42), (s * 2.08, -.38, 1.3), (s * 2.08, -.5, .3)
        bones |= {"arm" + n: (S, E, "body"), "fore" + n: (E, W, "arm" + n), "hand" + n: (W, H, "fore" + n)}
        add(ball(S, (.5, .5, .5), seg=18), dark, "arm" + n); add(tube(S, E, .36, .28, 18), iron, "arm" + n); add(joint(E, .34, .5), bronze, "fore" + n); add(tube(E, W, .32, .4, 18), dark, "fore" + n)
        for q in (-.3, .3): add(tube((s * 2.0 + q * .9, .1, 2.2), (s * 2.08 + q, -.3, 1.4), .07, .05, 8), bronze, "fore" + n)      # pistons
        P, K, A = (s * .62, .08, 1.7), (s * .8, -.22, 1.02), (s * .82, .1, .4); bones |= {"thigh" + n: (P, K, "root"), "shin" + n: (K, A, "thigh" + n), "foot" + n: (A, (s * .82, -.5, .1), "shin" + n)}
        add(ball(P, (.42, .42, .42), seg=14), dark, "thigh" + n); add(tube(P, K, .36, .3, 16), iron, "thigh" + n); add(joint(K, .3, .5), bronze, "shin" + n); add(tube(K, A, .27, .3, 16), dark, "shin" + n)
        add(plate((s * .82, -.18, .17), (.82, 1.2, .34), (0, 0, 0), .07, panel=.12, depth=.04, taper=.22), slab, "foot" + n)
        for x in (-.26, 0, .26): add(plate((s * .82 + x, -.82, .12), (.2, .34, .22), (.2, 0, 0), .03, taper=.4), bronze, "foot" + n)
    # left: a pile hammer. Right: the hand that shovelled
    add(plate((2.08, -.5, .72), (1.25, 1.35, 1.05), (0, 0, 0), .13, panel=.2, depth=.08), iron, "handL"); add(turned((2.08, -.44, 1.2), [(.42, 0), (.52, .05), (.52, .16), (.4, .2)], seg=22), bronze, "handL")
    for z in (.36, 1.08): add(plate((2.08, -.5, z), (1.34, 1.44, .15), (0, 0, 0), .04), bronze, "handL")
    for x in (-.35, .35): add(plate((2.08 + x, -1.19, .72), (.12, .05, .5), (0, 0, 0), .015), hot, "handL")
    add(turned((-2.08, -.42, 1.12), [(.36, 0), (.46, .05), (.46, .18), (.34, .22)], seg=20), bronze, "handR"); add(plate((-2.08, -.45, .92), (.95, .72, .42), (0, 0, 0), .08, panel=.1, depth=.04), iron, "handR")
    for x, y in ((-.34, -.62), (0, -.72), (.34, -.62)):
        a = Vector((-2.08 + x, y + .05, .8)); m = a + Vector((x * .35, -.24 if y < 0 else .26, -.3)); e = m + Vector((-x * .2, .1 if y < 0 else -.16, -.42)); add(tube(a, m, .13, .11, 10), dark, "handR"); add(ball(m, (.14, .14, .14), seg=8), bronze, "handR"); add(limbs({"a": (tuple(m), .12), "b": (tuple(m.lerp(e, .5)), .1), "c": (tuple(e), .015)}, [("a", "b"), ("b", "c")], 1), bronze, "handR")
    R = Rig("stoker", bones, parts, soft=6)

    def P(lean=0, tw=0, z=0, y=0, roll=0, head=0, turn=0, jaw=0, door=0, L=(0, 0, 0), Lf=0, Lh=0, Rr=(0, 0, 0), Rf=0, Rh=0, tL=0, sL=0, tR=0, sR=0, fL=None, fR=None, stack=0):
        return {"root": (0, roll, 0), "root_loc": (0, y, z), "body": (lean, 0, tw), "head": (head - lean * .55, 0, turn - tw * .5), "jaw": (jaw, 0, 0), "door": (door, 0, 0), "armL": L, "foreL": (Lf, 0, 0), "handL": (Lh, 0, 0), "armR": Rr, "foreR": (Rf, 0, 0), "handR": (Rh, 0, 0),
                "thighL": (tL, 0, 0), "shinL": (sL, 0, 0), "footL": (-tL - sL if fL is None else fL, 0, 0), "thighR": (tR, 0, 0), "shinR": (sR, 0, 0), "footR": (-tR - sR if fR is None else fR, 0, 0), "stackL": (stack, 0, 0), "stackR": (stack, 0, 0)}
    base = dict(lean=8, L=(-8, -6, 0), Rr=(-8, 6, 0), Lf=-14, Rf=-14, tL=-12, sL=20, tR=-12, sR=20, z=-.03)
    B = lambda **k: P(**{**base, **k})
    crouch = dict(z=-.42, tL=-52, sL=84, tR=-52, sR=84)

    def act(name, secs, *ks):      # poses at real seconds, so the rules and the picture agree
        R.action(name, secs, lambda t: keys(t, *[(s / secs, p) for s, p in ks]))
    R.action("idle", 2.2, lambda t: B(lean=9 + 3 * cyc(t), z=-.04 + .04 * cyc(t), L=(-8 + 4 * cyc(t, .1), -8, 0), Rr=(-8 + 4 * cyc(t, .1), 8, 0), head=3 * cyc(t, .3), jaw=5 + 5 * cyc(t), stack=2.5 * cyc(t)))
    R.action("walk", 1.25, lambda t: B(lean=15, z=-.09 + .1 * abs(cyc(t)), roll=6 * cyc(t), tw=10 * cyc(t), L=(28 * cyc(t) - 12, -8, 0), Rr=(-28 * cyc(t) - 12, 8, 0), Lf=-24, Rf=-24, tL=-28 * cyc(t) - 12, tR=28 * cyc(t) - 12, sL=20 + 34 * max(0, math.cos(TAU * t + .5)), sR=20 + 34 * max(0, math.cos(TAU * (t + .5) + .5)), jaw=8, stack=3 * cyc(2 * t)))
    roar = B(lean=-20, z=.06, head=-26, jaw=34, L=(-34, -58, 0), Rr=(-34, 58, 0), Lf=-52, Rf=-52, tL=-6, sL=8, tR=-6, sR=8, door=22, stack=-8)
    shake = lambda k: {**roar, "head": (roar["head"][0], 9 * k, 14 * k), "body": (roar["body"][0] + 2 * k, 3 * k, 5 * k)}
    act("roar", 2.2, (0, B()), (.32, B(lean=34, head=8, L=(18, -10, 0), Rr=(18, 10, 0), **crouch)), (.62, shake(1)), (.8, shake(-1)), (.98, shake(1)), (1.16, shake(-1)), (1.34, shake(1)), (1.55, shake(-.5)), (2.2, B()))
    air = B(lean=22, z=.1, L=(-128, -26, 0), Rr=(-128, 26, 0), Lf=-20, Rf=-20, tL=-62, sL=88, tR=-40, sR=70, fL=20, fR=20, head=-12, jaw=22, stack=-14)
    land = B(lean=42, head=-22, jaw=10, L=(-52, -10, 0), Rr=(-52, 10, 0), Lf=-6, Rf=-6, stack=16, **{**crouch, "z": -.62, "tL": -70, "sL": 112, "tR": -70, "sR": 112})
    act("enter", 3.4, (0, air), (1.06, air), (1.14, land), (1.55, land), (1.9, B(lean=30, L=(10, -10, 0), Rr=(10, 10, 0))), (2.1, shake(1)), (2.26, shake(-1)), (2.42, shake(1)), (2.58, shake(-1)), (2.74, shake(1)), (2.9, shake(-.5)), (3.4, B()))
    up = B(lean=-24, tw=-16, z=.05, head=-6, jaw=20, L=(-186, -10, 0), Lf=-28, Lh=-14, Rr=(24, 24, 0), Rf=-40, tL=8, sL=10, tR=-22, sR=24, stack=-8)
    hit = B(lean=50, tw=22, head=-26, jaw=26, L=(-86, 6, 0), Lf=-4, Lh=-28, Rr=(38, 26, 0), Rf=-20, stack=14, **{**crouch, "z": -.5, "tL": -74, "sL": 86, "tR": -22, "sR": 72})
    act("pound", 2.1, (0, B()), (.5, up), (.84, {**up, "body": (-29, 0, -18)}), (.95, hit), (1.05, {**hit, "body": (54, 0, 22)}), (1.6, hit), (2.1, B()))
    back = B(lean=18, tw=-62, z=-.2, head=4, turn=26, jaw=14, L=(-20, -20, 0), Rr=(-46, 74, 0), Rf=-20, Rh=10, tL=-40, sL=50, tR=-10, sR=40)
    thru = B(lean=34, tw=66, z=-.36, head=-6, turn=-20, jaw=24, L=(26, -34, 0), Rr=(-76, 12, 0), Rf=-6, Rh=-10, tL=-22, sL=66, tR=-60, sR=70)
    act("sweep", 1.75, (0, B()), (.42, back), (.68, {**back, "body": (22, 0, -70)}), (.98, thru), (1.22, {**thru, "body": (32, 0, 74)}), (1.75, B()))
    inhale = B(lean=-22, z=.04, head=-22, jaw=30, door=128, L=(26, -40, 0), Rr=(26, 40, 0), Lf=-34, Rf=-34, stack=-10)
    blow = lambda k: B(lean=24 + k, tw=4 * k, z=-.3, head=-14, jaw=30, door=134, L=(-30, -34, 0), Rr=(-30, 34, 0), Lf=-22, Rf=-22, tL=-44, sL=66, tR=-20, sR=58, stack=8 + 3 * k)
    act("breath", 3.4, (0, B()), (.35, B(door=120, lean=4)), (1.0, inhale), (1.15, blow(0)), *[(1.15 + .12 * i, blow(1.4 if i % 2 else -1.4)) for i in range(1, 13)], (3.0, B(door=40, lean=16)), (3.4, B()))
    fling = lambda k: B(lean=30 + 12 * k, z=-.3 - .1 * k, head=-20, jaw=12, L=(-28, -12, 0), Rr=(-28, 12, 0), Lf=-20, Rf=-20, tL=-44, sL=70, tR=-44, sR=70, stack=34 * k - 8)
    act("coals", 2.4, (0, B()), (.4, B(lean=-12, stack=-14, head=-10)), (.72, fling(-.4)), *[(.8 + .125 * i, fling(1 if i % 2 == 0 else -.3)) for i in range(9)], (2.4, B()))
    act("leap", 2.3, (0, B()), (.34, B(lean=36, L=(34, -14, 0), Rr=(34, 14, 0), stack=8, **{**crouch, "z": -.6, "tL": -66, "sL": 108, "tR": -66, "sR": 108})), (.56, B(lean=38, L=(38, -14, 0), Rr=(38, 14, 0), **{**crouch, "z": -.64, "tL": -70, "sL": 112, "tR": -70, "sR": 112})), (.72, air), (1.4, air), (1.5, land), (1.85, land), (2.3, B()))
    act("flinch", 1.0, (0, B()), (.12, B(lean=-26, tw=18, head=-24, jaw=30, L=(-30, -50, 0), Rr=(-50, 40, 0), door=60, stack=-16)), (.5, B(lean=-10, tw=-8, door=20)), (1, B()))
    knees = lambda k, d=126: B(lean=20 + 3 * k, z=-.86, y=.1, head=22 + 6 * k, jaw=16 + 8 * k, door=d + 4 * k, L=(-26 + 3 * k, -16, 0), Rr=(-20 - 3 * k, 18, 0), Lf=-26, Rf=-34, Lh=30, Rh=20, tL=-6, sL=88, tR=-14, sR=94, fL=-30, fR=-30, roll=2.5 * k, stack=4 * k)
    R.action("kneel", 1.3, lambda t: knees(cyc(t)))
    act("die", 3.2, (0, knees(0)), (.3, B(lean=-26, head=-34, jaw=38, door=130, L=(-60, -70, 0), Rr=(-60, 70, 0), Lf=-50, Rf=-50)), *[(.5 + .16 * i, B(lean=-22 + (6 if i % 2 else -6), tw=(12 if i % 2 else -12), head=-34, jaw=40, door=134, L=(-64, -80 + (12 if i % 2 else -12), 0), Rr=(-64, 80 + (12 if i % 2 else -12), 0), Lf=-60, Rf=-60, stack=(10 if i % 2 else -10))) for i in range(9)], (2.3, knees(0)), (2.75, knees(2)), (3.2, {**knees(3), "body": (46, 0, 0), "head": (30, 0, 0)}))
    # its last stand: up off its knees, one hammer blow that Asta catches, and there it stays
    act("fin", 3.6, (0, knees(0)), (.9, B(lean=10, head=10, L=(20, -14, 0), Rr=(20, 14, 0))), (1.3, shake(1)), (1.5, shake(-1)), (1.7, shake(1)), (2.35, up), (2.6, {**hit, "body": (30, 0, 12)}), *[(2.72 + .12 * i, {**hit, "body": (32 + (2 if i % 2 else -2), 0, 12), "armL": (-82 + (3 if i % 2 else -3), 6, 0)}) for i in range(6)], (3.5, hit), (3.6, B(lean=-26, head=-34, jaw=38, door=130, L=(-60, -70, 0), Rr=(-60, 70, 0), Lf=-50, Rf=-50)))
    # plates, in the order they break
    out, put = {}, lambda k, o, look: out.setdefault(k, []).append(paint(o, look))
    for s in (1, -1):
        n = "L" if s > 0 else "R"; k = "stoker_1_arm" + n
        put(k, plate((s * 1.74, 0, 3.98), (1.25, 1.42, .4), (0, s * .42, 0), .1, panel=.18, depth=.08, taper=.26), slab); put(k, plate((s * 1.86, 0, 4.2), (.18, 1.05, .3), (0, s * .42, 0), .04, taper=.55), bronze)
        for y in (-.42, 0, .42): put(k, plate((s * 2.02, y, 4.3), (.16, .16, .42), (0, s * .6, 0), .02, taper=.85), bronze)
        k = "stoker_2_fore" + n; put(k, plate((s * 2.32, -.15, 1.86), (.26, .86, 1.0), (.3, 0, 0), .07, panel=.14, depth=.06, taper=-.12), slab); put(k, plate((s * 2.04, -.72, 1.72), (.7, .2, .8), (.3, 0, 0), .06, panel=.12, depth=.05), slab)
    put("stoker_3_head", plate((0, -1.6, 4.34), (1.06, .2, .72), (.12, 0, 0), .08, panel=.12, depth=.05, taper=.2), slab); put("stoker_3_head", plate((0, -1.72, 4.26), (.72, .05, .09), (.12, 0, 0), .015), hot); put("stoker_3_head", plate((0, -1.55, 4.82), (.16, .5, .4), (-.3, 0, 0), .03, taper=.6), bronze)
    for x in (-.45, .45): put("stoker_4_body", plate((x * 1.12, -1.92, 2.36), (.86, .2, 1.72), (0, 0, x * .5), .08, panel=.16, depth=.07, taper=.12), slab)
    put("stoker_4_body", plate((0, -2.06, 2.36), (.22, .16, 1.9), (0, 0, 0), .04), bronze); put("stoker_4_body", turned((0, -2.1, 2.36), [(.26, 0), (.32, .04), (.24, .12), (.1, .14)], front, seg=20), bronze)
    R.plates = [join(v, k) for k, v in out.items()]
    return R


def build(path, preview):
    r = stoker()
    for act, n in r.actions: act.name = f"stoker_{act.name.split(chr(46))[0]}"
    print("note: stoker", len(r.mesh.data.polygons) + sum(len(p.data.polygons) for p in r.plates), "faces")
    if preview:
        look = stage(7.4, 2.4, (360, 330)); shots = (("idle", 0), ("walk", .3), ("enter", 1.3), ("enter", 2.1), ("pound", .7), ("pound", 1.0), ("sweep", .66), ("sweep", .98), ("breath", .95), ("breath", 1.8), ("coals", .8), ("leap", .5), ("leap", 1.0), ("kneel", .3), ("flinch", .12), ("die", 1.1))
        for i, (k, s) in enumerate(shots):
            r.o.animation_data.action = next(a for a, n in r.actions if a.name == "stoker_" + k); bpy.context.scene.frame_set(round(s * 24)); look(58)
            for p in r.plates: p.hide_render = True
            snap(os.path.join(preview, f"boss_{i:02d}.png"))
        r.o.animation_data.action = None
        for pb in r.o.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        for p in r.plates: p.hide_render = False
        look = stage(6.6, 2.4, (720, 660)); look(35); snap(os.path.join(preview, "bossbig_a.png")); look(90); snap(os.path.join(preview, "bossbig_b.png"))
    export_rigs(path, (r,), r.plates)
