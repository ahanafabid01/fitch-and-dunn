"""The Keeper: a wolf as tall as a house. Fur over muscle, armour over fur, and behind an iron grille in its side a furnace for a heart."""
from kit import *
from kit import SEGS

HIP, SHO = (2.9, 6.6), (-2.4, 6.3)      # (y, z) of the joints every leg hangs from
LEGS = {"H": (HIP, (1.65, 4.35), (3.75, 2.25), (3.05, .3)), "F": (SHO, (-1.35, 4.25), (-2.05, 1.35), (-2.5, .3))}      # hip, knee, hock, paw / shoulder, elbow, wrist, paw
ROOT, BODY = (2.6, 7.0), (1.3, 7.4)


def cyc(t, k=0): return math.sin(TAU * (t + k))
def turn(v, a): c, s = math.cos(a), math.sin(a); return v[0] * c - v[1] * s, v[0] * s + v[1] * c
def add2(a, b, k=1): return a[0] + b[0] * k, a[1] + b[1] * k


def rod(a, b, r0, r1, seg=12):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    o = turned((0, 0, 0), [(r0 * .7, 0), (r0, L * .06), (r0, L * .2), (r0 * .74, L * .25), (r1 * .74, L * .77), (r1, L * .82), (r1, L * .95), (r1 * .7, L)], seg=seg, bevel=.015)
    o.data.transform(Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()); o.data.update(); return o


def hinge(p, r, w):
    x = Vector(p); return turned((x.x - w / 2, x.y, x.z), [(r * .55, -.04), (r * .6, 0), (r, .03), (r, w * .38), (r * .8, w * .44), (r * .8, w * .56), (r, w * .62), (r, w - .03), (r * .6, w), (r * .55, w + .04)], (0, math.pi / 2, 0), seg=20, bevel=.02)


def blade(root, tip, w, thick=.07, flat_to=(0, 0, 1)):
    """A forged spike with a ridge: hair, hackles, claws and teeth are all made of these."""
    a, b = Vector(root), Vector(tip); d = b - a; L = d.length; d.normalize()
    side = d.cross(Vector(flat_to)); side = (side if side.length > .05 else d.cross(Vector((1, 0, 0)))).normalized(); up = side.cross(d).normalized()
    ring = lambda c, k: [c + side * w * k, c + up * thick * k * 1.6, c - side * w * k, c - up * thick * k]
    vs = ring(a, .45) + ring(a + d * L * .3, .5) + ring(a + d * L * .72 - up * L * .03, .27) + [b - up * L * .08]; fs = [(3, 2, 1, 0)]
    for j in range(2): fs += [(j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i) for i in range(4)]
    fs += [(8 + i, 8 + (i + 1) % 4, 12) for i in range(4)]
    me = bpy.data.meshes.new("blade"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update(); return obj(me)


def lump(c, r, rot=(0, 0, 0)): return ball(c, r, rot, seg=20)
def run(*q):
    """A muscle: a row of overlapping balls. q = (point, radius), ..."""
    out = []
    for (a, ra), (b, rb) in zip(q, q[1:]):
        a, b = Vector(a), Vector(b); n = max(2, math.ceil((b - a).length / (min(ra, rb) * .45)))
        out += [ball(a.lerp(b, k / n), (ra + (rb - ra) * k / n,) * 3, seg=12) for k in range(n + 1)]
    return out


def grown(shapes, name, voxel=.1, faces=9000):
    """Melts the shapes into one skin."""
    o = join(shapes, name); r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = voxel; s = o.modifiers.new("s", "SMOOTH"); s.factor, s.iterations = .5, 7; bake(o)
    return slim(o, min(1, faces / len(o.data.polygons)))


HEART = Vector((0, -.45, 6.45))


def seat(o):
    """Shortens and thickens the muzzle, then puts a part of the head where the head is."""
    for v in o.data.vertices:
        c = v.co
        if c.y < -1: k = min(1, (-1 - c.y) / 1.2); c.x *= 1 + .16 * k; c.z *= 1 + .14 * k; c.y = -1 + (c.y + 1) * .76
    o.data.transform(SEAT); o.data.update()


def coat(p, n):
    """A grey wolf: dark saddle and mask, tan flanks, pale belly, legs, cheeks and throat. The fourth number is how long the fur is there."""
    w = noise.noise(p * 1.3) * .5 + noise.noise(p * 4.1) * .5; head, tail, low = p.y < -4.7, p.y > 3.6, p.z < 5.0 and p.y > -5
    back, tan, pale, black = rgb("#15161a"), rgb("#4b453e"), rgb("#8e8576"), rgb("#08080a")
    up = max(0, min(1, .5 + n.z * .75 + (p.z - 6.7) * .28 + w * .35)); c = mix(mix(pale, tan, min(1, up * 2.2)), back, max(0, up * 1.9 - .8))
    if low: c = mix(mix(pale, tan, .5 + w * .5), back, max(0, w * .8 + (p.z - 3.2) * .16)); L = .1 + .17 * max(0, min(1, (p.z - 2.2) / 2.8))
    else: L = .3 + .16 * max(0, -n.z) + .1 * max(0, n.z)
    if -5.4 < p.y < -1.6 and p.z > 6.4: L += .42 * min(1, (p.y + 5.4) / .8, (-1.6 - p.y) / .9)      # mane and ruff
    if tail: L = .62 * (1 - .45 * max(0, (p.y - 7) / 1.6)); c = mix(c, back, .25 + .5 * max(0, n.z)); c = mix(c, black, max(0, min(1, (p.y - 7.6))))
    if head:
        q = SEAT.inverted() @ p; snout = max(0, min(1, (-q.y - .95) / .55)); L = L * (1 - snout) + .07 * snout if q.y < -.2 else L; L = min(L, .34 if q.y < -.35 else 9)
        c = mix(pale, back, max(0, min(1, .15 + (q.z + .05) * 1.5 + w * .3))); c = mix(c, rgb("#8a7a64"), .35 * snout)
        if q.y < -2.24: c, L = black, 0
        e = math.hypot(abs(q.x) - .47, (q.y + 1.13) * .8, q.z - .33); c, L = (black, .012) if e < .2 else (mix(pale, c, .15), L * .6) if e < .42 and q.z > .3 else (black, L * .6) if e < .34 else (c, L)
    d = Vector((p.x, p.y, p.z)) - HEART
    if p.z > 5 and math.hypot(d.y / 1.02, d.z / .98) < 1.12 and abs(p.x) > .5: L = 0
    return c * (.8 + .5 * (w + .5)), max(0, L)


SEAT = Matrix.Translation((0, -4.95, 9.25)) @ Matrix.Rotation(.2, 4, "X") @ Matrix.Scale(1.16, 4)


def keeper():
    iron, dark, bronze = metal("#39424f", "#aab8c8", "#2a4f58", .32), metal("#23262e", "#6d7686", "#3a2c28", .4), metal("#7a5a34", "#e6c27a", "#2f6f68", .4)
    steel, ink = metal("#8d9099", "#f2efe6", "#6a5a48", .25), lambda p, n: (rgb("#07080c"), 0)
    ember = lambda p, n: (mix(rgb("#7a1a10"), rgb("#ff6a34"), .3 + .5 * noise.noise(p * 5)), .35)
    parts, rnd = [], random.Random(4)
    add = lambda o, look, who: parts.append((paint(o, look), who))
    bones = {"root": ((0, *ROOT), (0, *BODY), None), "body": ((0, *BODY), (0, -2.4, 7.9), "root"), "neck1": ((0, -2.5, 7.7), (0, -3.8, 8.6), "body"), "neck2": ((0, -3.8, 8.6), (0, -5.0, 9.3), "neck1"),
             "head": ((0, -5.0, 9.3), (0, -7.9, 8.65), "neck2"), "jaw": ((0, -5.55, 8.85), (0, -7.6, 8.2), "head"), "tail": ((0, 3.5, 7.2), (0, 5.1, 6.4), "root"), "tail2": ((0, 5.1, 6.4), (0, 6.8, 5.7), "tail"), "tail3": ((0, 6.8, 5.7), (0, 8.4, 5.6), "tail2")}
    girth = {"root": 1.15, "body": 1.55, "neck1": 1.05, "neck2": .95, "head": .8, "jaw": .4, "tail": .35, "tail2": .35, "tail3": .35}
    # the animal itself: barrel, tucked belly, haunches, shoulders, thick neck
    B_ = [lump((0, -1.5, 6.55), (1.18, 1.75, 1.62)), lump((0, .1, 6.7), (1.1, 1.7, 1.34)), lump((0, 1.6, 7.0), (.9, 1.4, .92)), lump((0, 2.9, 6.95), (1.0, 1.15, 1.0)), lump((0, -2.9, 6.5), (.8, .8, 1.25)), lump((0, -1.9, 7.75), (.62, 1.5, .55))]
    B_ += run(((0, -2.3, 7.35), 1.15), ((0, -3.7, 8.3), .98), ((0, -4.95, 9.25), .74)) + run(((0, 3.5, 7.15), .42), ((0, 5.1, 6.4), .36), ((0, 6.8, 5.7), .34), ((0, 8.2, 5.6), .16))
    H_ = [lump((0, -.42, .3), (.7, .78, .56)), lump((0, -1.0, .33), (.46, .5, .3), (.35, 0, 0)), lump((0, -.6, -.1), (.62, .7, .4))] + run(((0, -1.0, .12), .45), ((0, -1.7, .08), .36), ((0, -2.45, .06), .29), ((0, -2.66, .1), .24))
    for s in (1, -1):
        H_ += [lump((s * .4, -.45, -.1), (.36, .62, .46)), lump((s * .3, -1.0, .52), (.22, .34, .13), (.3, 0, s * .3)), lump((s * .2, -2.2, -.05), (.15, .5, .2)), lump((s * .4, -.02, .72), (.2, .14, .26))]
        B_ += [lump((s * .82, -2.15, 6.55), (.56, .9, 1.4), (-.25, 0, 0)), lump((s * .78, 2.75, 6.25), (.62, 1.1, 1.35), (.3, 0, 0))]
        for end, w, fat in (("H", 1.0, (.8, .46, .27, .25)), ("F", 1.05, (.62, .42, .27, .27))):
            A, B, C, D = (Vector((s * (w + (0, .1, .1, .1)[i]), *p)) for i, p in enumerate(LEGS[end])); n = "L" if s > 0 else "R"; th, sh, ft = (q + n for q in (("thigh", "shin", "foot") if end == "H" else ("arm", "fore", "hand")))
            bones |= {th: (tuple(A), tuple(B), "root" if end == "H" else "body"), sh: (tuple(B), tuple(C), th), ft: (tuple(C), tuple(D), sh)}; girth |= {th: .62, sh: .36, ft: .3}
            B_ += run((A, fat[0]), (B, fat[1]), (C, fat[2]), (D + Vector((0, 0, .2)), fat[3])) + [lump(B.lerp(C, .22) + Vector((0, .12 if end == "H" else .08, 0)), (.36, .42, .8), (math.atan2((C - B).y, -(C - B).z), 0, 0)), lump(D + Vector((0, -.2, .02)), (.4, .62, .3))]
            for x in (-.27, -.09, .09, .27):
                q = D + Vector((x, -.62 - (.16 if abs(x) < .1 else 0), -.02)); B_.append(lump(q, (.14, .3, .22))); add(blade(q + Vector((0, -.12, .08)), q + Vector((x * .15, -.72, -.24)), .14, .07), steel, ft)
            # what the smiths added: a greave, a hinge in each joint, a plate on the thick of the limb
            hind = end == "H"; d = C - B; f = Vector((0, -.3 if hind else -.34, 0)); add(plate(B.lerp(C, .5) + f, (.6, .2, d.length * .72), (math.atan2(d.y, -d.z), 0, 0), .05, panel=.09, depth=.04, taper=-.25), iron, sh); add(plate(B.lerp(C, .5) + f * 1.35, (.1, .1, d.length * .6), (math.atan2(d.y, -d.z), 0, 0), .02), bronze, sh)
            add(hinge(B, .36, .98 if hind else .92), bronze, sh); add(hinge(C, .25, .66), bronze, ft); add(rod(B.lerp(C, .1) + Vector((s * .4, .2, 0)), B.lerp(C, .92) + Vector((s * .28, .16, 0)), .07, .045, 8), steel, sh)
            if hind: add(plate((s * 1.62, 2.55, 6.3), (.18, 1.5, 1.75), (.3, s * -.14, 0), .07, panel=.16, depth=.06, taper=.25), iron, th); add(turned((s * 1.68, 2.6, 6.45), [(.3, 0), (.36, .04), (.36, .1), (.2, .16), (.08, .18)], (0, s * math.pi / 2, 0), seg=20), bronze, th)
            else: add(plate((s * 1.56, -2.5, 7.0), (.18, 1.5, 1.5), (.2, s * -.22, 0), .07, panel=.16, depth=.06, taper=.3), iron, "body"); add(plate((s * 1.68, -2.62, 6.15), (.16, 1.2, 1.0), (.2, s * -.06, 0), .06, panel=.13, depth=.05, taper=-.1), dark, "body"); add(turned((s * 1.66, -2.5, 7.05), [(.3, 0), (.36, .04), (.36, .1), (.2, .16), (.08, .18)], (0, s * math.pi / 2, 0), seg=20), bronze, "body"); [add(blade((s * 1.42, -3.0 + .55 * k, 7.6), (s * (1.85 - .08 * k), -2.0 + .7 * k, 8.75 - .22 * k), .3, .1, (s, 0, 0)), dark, "body") for k in range(3)]
    for o in H_: seat(o)
    pelt = grown(B_ + H_, "pelt", .1, 12000); bm = bmesh.new(); bm.from_mesh(pelt.data)      # one skin, nose to tail, with a window cut in each flank
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs((c := f.calc_center_median()).x) > .55 and c.z > 5 and math.hypot((c.y - HEART.y) / 1.02, (c.z - HEART.z) / .98) < .9], context="FACES"); bm.to_mesh(pelt.data); bm.free(); paint(pelt, coat)
    room = ball(tuple(HEART), (1.02, 1.3, 1.16), seg=20); room.data.flip_normals(); add(room, ink, "body")
    for s in (1, -1):      # the grille: a bronze rim and four bars bent like ribs
        rim = [Vector((s * (1.17 - .13 * abs(math.sin(a)) ** 2 - .05 * math.cos(a)), HEART.y + math.cos(a) * 1.02, HEART.z + math.sin(a) * .98)) for a in (TAU * k / 20 for k in range(21))]
        for a, b in zip(rim, rim[1:]): add(plate((a + b) / 2, (.17, .22, (b - a).length * 1.12), tuple((b - a).to_track_quat("Z", "Y").to_euler()), .03), bronze, "body")
        for i in range(4):
            y = HEART.y - .66 + .44 * i; h = .98 * math.sqrt(1 - ((y - HEART.y) / 1.02) ** 2); q = [Vector((s * (1.03 + .22 * math.sin(math.pi * k / 6)), y + .1 * math.sin(math.pi * k / 6), HEART.z + h * (1 - k / 3))) for k in range(7)]
            for a, b in zip(q, q[1:]): add(plate((a + b) / 2, (.12, .17, (b - a).length * 1.1), tuple((b - a).to_track_quat("Z", "Y").to_euler()), .025), iron, "body")
        for a in range(8): add(ball((s * 1.2, HEART.y + math.cos(a * TAU / 8) * 1.04, HEART.z + math.sin(a * TAU / 8) * 1.0), (.07, .08, .08), seg=8), steel, "body")
    for i in range(7):      # a spine of plates, and hackles that stand between the shoulders
        t = i / 6; y = 3.2 - 5.2 * t; z = 8.05 + .42 * t; who = "root" if y > 1.4 else "body"
        add(plate((0, y, z), (.95 + .3 * t, .82, .2), (-.12, 0, 0), .05, panel=.11, depth=.045, taper=.25), iron if i % 2 else dark, who); add(plate((0, y - .32, z + .11), (.75, .09, .09), (-.12, 0, 0), .02), bronze, who)
        L = .55 + 1.1 * math.sin(math.pi * min(1, .1 + t * .8)); add(blade((0, y, z + .05), (0, y + L * .75, z + L * .8), .32, .1, (1, 0, 0)), dark, who)
    add(turned((0, -3.35, 8.05), [(1.32, -.16), (1.42, -.12), (1.42, .12), (1.32, .16), (1.2, .1), (1.2, -.1)], (.98, 0, 0), seg=28), bronze, "neck1")      # an old collar, sunk in the mane, with a broken ring
    for k in range(9): a = TAU * k / 9; e = Matrix.Rotation(.98, 3, "X") @ Vector((math.cos(a), math.sin(a), 0)); add(blade(Vector((0, -3.35, 8.05)) + e * 1.36, Vector((0, -3.35, 8.05)) + e * 1.95, .26, .13, (0, 1, 0)), steel, "neck1")
    for k in range(10): a = TAU * k / 10; b = a + TAU / 10; c = Vector((0, -4.15, 6.95)); p, q = (c + Vector((0, math.cos(v) * .3, math.sin(v) * .3)) for v in (a, b)); add(rod(p, q, .07, .07, 8), iron, "neck1")
    for i, y in enumerate((4.0, 5.2, 6.3)): z = 6.95 - (y - 4) * .5; add(turned((0, y, z), [(.4 - .03 * i, -.1), (.47 - .03 * i, -.06), (.47 - .03 * i, .06), (.4 - .03 * i, .1)], (-1.1, 0, 0), seg=16), bronze, ("tail", "tail2", "tail2")[i])
    # the head, drawn level at the origin and then tipped onto the neck
    def on(o, look, who="head"): seat(o); add(o, look, who)
    P2 = math.pi / 2; on(ball((0, -2.86, .16), (.2, .13, .14), seg=14), ink)
    # a slim mask: three ridged scales down the forehead and one thin strip to the nose
    for y, z, w, l in ((-.28, .84, .5, .5), (-.68, .76, .4, .46), (-1.08, .6, .28, .42)): on(plate((0, y, z), (w, l, .07), (.26, 0, 0), .03, panel=.07, depth=.025, taper=.45), iron)
    on(blade((0, -1.2, .56), (0, -2.1, .33), .15, .05, (1, 0, 0)), bronze)
    for s in (1, -1):
        on(plate((s * .7, -.62, -.12), (.1, .85, .5), (.05, 0, s * .16), .04, panel=.1, depth=.03, taper=.25), iron); on(hinge((s * .6, -.55, -.38), .2, .26), bronze)
        for k in range(6): y = -1.25 - .24 * k; big = k == 4; on(blade((s * (.36 - .035 * k), y, -.1), (s * (.38 - .035 * k), y - .05, -.72 if big else -.36), .19 if big else .14, .08, (0, 1, 0)), steel)
        for k in range(6): y = -1.2 - .22 * k; big = k == 5; on(blade((s * (.29 - .028 * k), y, -.44), (s * (.31 - .026 * k), y - .04, .1 if big else -.2), .16 if big else .12, .07, (0, 1, 0)), steel, "jaw")
        n = "L" if s > 0 else "R"; r, t = SEAT @ Vector((s * .42, -.05, .7)), SEAT @ Vector((s * .66, .3, 1.85)); bones["ear" + n] = (tuple(r), tuple(t), "head"); girth["ear" + n] = .3; on(plate((s * .56, .22, 1.02), (.5, .07, .16), (.2, s * .3, 0), .02), bronze, "ear" + n)
    on(ball((0, -1.35, -.24), (.2, .85, .07), seg=12), ember, "jaw"); on(ball((0, -.95, -.15), (.3, .4, .18), seg=12), ember); on(plate((0, -1.75, -.72), (.42, .12, 1.3), (P2 + .04, 0, 0), .04, panel=.08, depth=.03, taper=.35), iron, "jaw")
    chin = run(((0, -.55, -.38), .34), ((0, -1.3, -.52), .27), ((0, -2.35, -.5), .17)); ears = []
    for s in (1, -1):
        e = blade((s * .42, -.02, .55), (s * .7, .34, 1.95), .95, .16, (0, 1, .2)); sub = e.modifiers.new("s", "SUBSURF"); sub.levels = sub.render_levels = 2; bake(e); ears.append(e)
    for o in chin + ears: seat(o)
    chin = grown(chin, "chin", .07, 700); paint(chin, lambda p, n: (coat(p, n)[0], .09)); [paint(e, lambda p, n: (mix(rgb("#15151a"), rgb("#6b6358"), max(0, -n.y)), .07)) for e in ears]
    heart = join([paint(ball(tuple(HEART), (.56, .56, .66), seg=24, rough=.2, seed=3), lambda p, n: (mix(rgb("#ff5a24"), rgb("#ffd890"), .5 + .7 * noise.noise(p * 3.4)), 1))] + [paint(turned(HEART + Vector((0, 0, z)), [(r, -.06), (r + .07, 0), (r, .06)], seg=24), bronze) for z, r in ((-.45, .45), (0, .61), (.45, .45))], "keeper_heart")
    eyes = [ball((s * .455, -1.2, .31), (.1, .17, .085), (.3, s * .2, s * .42), seg=12) for s in (1, -1)]
    for o in eyes: seat(o); paint(o, lambda p, n: (rgb("#ffffff"), 1))
    eyes = join(eyes, "keeper_eyes"); hide = [q for q in bones if q != "jaw" and not q.startswith("ear")]
    # chin and ears follow their own bones; the pelt spreads over all the others
    R = Rig("keeper", bones, parts, soft=6, girth=girth, skin=(pelt, hide))
    for o, who in ((chin, "jaw"), (ears[0], "earL"), (ears[1], "earR")): o.vertex_groups.new(name=who).add(range(len(o.data.vertices)), 1, "REPLACE")
    R.skin = join([pelt, chin, *ears], "keeper_fur")

    def leg(p, n, end, paw, pitch, base):
        """Bends one leg so its paw stands at (y, z), however the body is held."""
        A, B, C, D = LEGS[end]; hip = base(A); foot = turn(add2(C, D, -1), pitch); ank = add2(paw, foot); T = add2(ank, hip, -1); la, lb = math.dist(A, B), math.dist(B, C); d = max(abs(la - lb) + .02, min(la + lb - .02, math.hypot(*T)))
        k = math.acos(max(-1, min(1, (la * la + d * d - lb * lb) / (2 * la * d)))) * (1 if end == "F" else -1); at = math.atan2(T[1], T[0]); kn = add2(hip, turn((la, 0), at + k)); an = add2(hip, turn((d, 0), at))
        ang = lambda a, b: math.atan2(b[1] - a[1], b[0] - a[0]); w = lambda x: (x + math.pi) % TAU - math.pi
        th, sh = w(ang(hip, kn) - ang(A, B)), w(ang(kn, an) - ang(B, C)); up = p["root"][0] + (p["body"][0] if end == "F" else 0); a, b, c = ("thigh", "shin", "foot") if end == "H" else ("arm", "fore", "hand"); dg = math.degrees
        p[a + n], p[b + n], p[c + n] = (dg(th) - up, 0, 0), (dg(w(sh - th)), 0, 0), (dg(w(pitch - sh)), 0, 0)

    def P(z=0, y=0, rp=0, bp=0, roll=0, n1=0, n2=0, head=0, yaw=0, tilt=0, jaw=0, ear=0, tail=(0, 0, 0), wag=0, paws=None):
        p = {"root_loc": (0, y, z), "root": (rp, roll, 0), "body": (bp, 0, yaw * .1), "neck1": (n1, 0, yaw * .35), "neck2": (n2, 0, yaw * .35), "head": (head, tilt, yaw * .3), "jaw": (jaw, 0, 0), "earL": (ear, 0, 0), "earR": (ear, 0, 0), "tail": (tail[0], 0, wag), "tail2": (tail[1], 0, wag), "tail3": (tail[2], 0, wag)}
        r, b = math.radians(rp), math.radians(bp); root = add2(ROOT, (y, z)); hb = lambda q: add2(root, turn(add2(q, ROOT, -1), r)); fb = lambda q: add2(hb(BODY), turn(add2(q, BODY, -1), r + b))
        for k in ("HL", "HR", "FL", "FR"): q = (paws or {}).get(k) or (*LEGS[k[0]][3], 0); leg(p, k[1], k[0], q[:2], math.radians(q[2]), hb if k[0] == "H" else fb)
        return p

    # Paws are planted by the game while it stands or walks. In a gallop, and lying down, they follow these poses instead.
    R.action("idle", 5, lambda t: P(z=.05 * cyc(t), bp=1 + 1.2 * cyc(t), n1=16 + 3 * cyc(t, .1), n2=8, head=4 + 4 * cyc(t, .3), yaw=24 * cyc(t, .1), tilt=4 * cyc(t, .3), ear=8 * cyc(2 * t), jaw=-5, tail=(8 + 4 * cyc(t), 6, -4), wag=5 * cyc(t)))
    R.action("walk", 1.9, lambda t: P(z=-.25 + .06 * cyc(2 * t), rp=1.5 * cyc(2 * t), bp=2 + 1.5 * cyc(2 * t, .2), roll=3 * cyc(t), n1=30 + 4 * cyc(2 * t, .1), n2=16, head=-14 + 4 * cyc(2 * t, .3), yaw=9 * cyc(t), jaw=-2, ear=14, tail=(10, 8 + 4 * cyc(2 * t), -6), wag=7 * cyc(t)))

    def gallop(t):
        def paw(end, ph, reach, back, lift):
            u = (t + ph) % 1; y0 = LEGS[end][3][0]
            if u < .3: return y0 - reach + (reach + back) * u / .3, .3, 6 * (u / .3)      # on the ground, sweeping back
            v = (u - .3) / .7; e = v * v * (3 - 2 * v); return y0 + back - (reach + back) * e, .3 + lift * math.sin(math.pi * v) ** 1.2, -75 * math.sin(math.pi * v) * (1 - .5 * v)
        g = cyc(t, .06)      # +1 gathered, -1 stretched
        return P(z=-.55 + .5 * cyc(t, .3), y=.2 * g, rp=-9 * cyc(t, .1), bp=15 * g, n1=26 - 10 * g, n2=18 - 6 * g, head=-24 - 6 * g, jaw=18 + 7 * cyc(t), ear=42, tail=(-24 + 14 * g, 6 * g, 4), paws={"HL": paw("H", 0, 3.2, 2.5, 2.0), "HR": paw("H", .1, 3.2, 2.5, 2.0), "FL": paw("F", .46, 2.9, 2.6, 2.3), "FR": paw("F", .58, 2.9, 2.6, 2.3)})
    R.action("chase", .7, gallop)
    R.action("peer", 2.4, lambda t: P(z=-.5, rp=6, bp=6, n1=38 + 2 * cyc(t), n2=20, head=-20 + 3 * cyc(2 * t), yaw=8 * cyc(t), jaw=12 + 3 * cyc(4 * t), ear=46, tail=(-6, 4, 2), wag=4 * cyc(t)))
    snarl = P(z=-.7, y=.3, rp=8, bp=4, n1=34, n2=16, head=-20, jaw=36, ear=52, tail=(-14, 0, 0))
    R.action("snarl", 1.3, lambda t: keys(t, (0, P()), (.2, P(z=-.6, y=.7, rp=-4, bp=-6, n1=4, n2=2, head=8, jaw=6, ear=40)), (.34, snarl), (.55, {**snarl, "head": (-24, 9, 8)}), (.68, {**snarl, "head": (-18, -9, -8)}), (.8, snarl), (1, P())))
    up = lambda q, j: P(z=-.35, y=.35, rp=-5, bp=-9, n1=-30, n2=-26, head=-26 + q, jaw=j, ear=34, tail=(20, 10, 0))
    R.action("cry", 2.8, lambda t: keys(t, (0, P()), (.16, P(z=-.6, rp=6, bp=6, n1=40, n2=18, head=6, jaw=2, ear=20)), (.36, up(0, 30)), (.5, up(-3, 36)), (.64, up(1, 33)), (.8, up(-2, 30)), (1, P())))
    low = P(z=-1.0, rp=11, bp=9, n1=44, n2=24, head=-26, jaw=3, ear=18, tail=(12, 4, 0))
    R.action("bow", 4, lambda t: keys(t, (0, P()), (.45, {**low, "jaw": (16, 0, 0)}), (1, low)))

    def rest(t):      # asleep: belly down, chin on its paws, hind legs folded under
        b = .08 * cyc(t); h, f = LEGS["H"][3][0], LEGS["F"][3][0]
        return P(z=-4.5 + b, rp=3, bp=1 + .8 * cyc(t), n1=46, n2=8, head=-62 + .8 * cyc(t), yaw=-34, tilt=-14, jaw=-7, ear=12, tail=(-14, 6, 10), wag=24, paws={"HL": (h - 2.6, .3, -70), "HR": (h - 2.3, .3, -70), "FL": (f - 2.7, .3, -62), "FR": (f - 2.3, .3, -62)})
    R.action("rest", 6, rest)
    R.heart, R.eyes = heart, eyes      # exported unparented; the game hangs them on their bones
    return R
