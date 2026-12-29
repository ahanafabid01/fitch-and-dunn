from kit import *
import heroes


def build(path, preview):
    a = heroes.fitch(); b = heroes.dunn()
    for r in (a, b):
        # one NLA track per action, named so the game can find them: "fitch_run", "dunn_push"...
        for act, n in r.actions: act.name = f"{r.o.name}_{act.name.split(chr(46))[0]}"
    print("note: fitch", len(a.mesh.data.polygons), "dunn", len(b.mesh.data.polygons), "faces")
    if preview:
        for r, size, mid in ((a, 1.7, .6), (b, 2.9, 1.15)):
            look = stage(size, mid, (300, 300))
            other = b if r is a else a
            other.o.hide_render = other.mesh.hide_render = True; r.mesh.hide_render = False
            for act, n in r.actions:
                if act.name.split('_')[1] not in ('idle', 'run', 'glide', 'dash', 'pulse', 'carried', 'punch0', 'punch2', 'hold', 'cradle', 'sit', 'jump'): continue
                r.o.animation_data.action = act
                for k, f in enumerate((0, .3, .55, .8)):
                    bpy.context.scene.frame_set(round(n * f)); look(62)
                    snap(os.path.join(preview, f"{act.name}_{k}.png"))
            other.mesh.hide_render = False
    for r in (a, b): r.o.animation_data.action = r.actions[0][0]
    export_rigs(path, (a, b))


def export_rigs(path, rigs, extra=()):
    """ACTIONS mode offers every action to every rig, so give each rig only its own, on NLA tracks."""
    for r in rigs:
        ad = r.o.animation_data; ad.action = None
        for act, n in r.actions:
            t = ad.nla_tracks.new(); t.name = act.name
            t.strips.new(act.name, 0, act)
    for o in bpy.context.scene.objects: o.select_set(False)
    for r in rigs:
        r.o.select_set(True); r.mesh.select_set(True)
    for o in extra: o.select_set(True)
    bpy.context.view_layer.objects.active = rigs[0].o
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_animation_mode="NLA_TRACKS", export_vertex_color="ACTIVE",
                              export_all_vertex_colors=False, export_texcoords=False, export_force_sampling=True, export_optimize_animation_size=True)
