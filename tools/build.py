"""Builds Hollowbright's models and animation in Blender.

    python tools/build.py [heroes creatures world boss river row folk beasts climbs] [--live] [--preview folder]

--live opens a visible Blender window so the work can be watched. Each group becomes
assets/<group>.js: a GLB wrapped in base64, because file:// pages may not fetch files.
"""
import base64, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "assets")
BLENDER = r"F:\SteamLibrary\steamapps\common\Blender\blender.exe"
GROUPS = ["heroes", "creatures", "world", "boss", "river", "row", "folk", "beasts", "climbs"]


def outside():
    args = sys.argv[1:]
    preview = args.pop(args.index("--preview") + 1) if "--preview" in args else ""
    groups = [a for a in args if a in GROUPS] or GROUPS
    live = "--live" in args
    os.makedirs(ASSETS, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for g in groups:
            cmd = [BLENDER] + ([] if live else ["--background"]) + ["--factory-startup", "--python-exit-code", "1", "--python", os.path.abspath(__file__), "--", g, tmp, preview, "live" if live else ""]
            jobs.append((g, subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")))
        for g, j in jobs:
            log = j.communicate()[0]
            glb = os.path.join(tmp, g + ".glb")
            if not os.path.exists(glb):
                sys.exit(f"--- {g} failed ---\n{log[-3500:]}")
            data = open(glb, "rb").read()
            with open(os.path.join(ASSETS, g + ".js"), "w") as f:
                f.write(f'(globalThis.MODELS ||= {{}}).{g} = "{base64.b64encode(data).decode()}";\n')
            print(g, len(data) // 1024, "KB", *[l for l in log.splitlines() if l.startswith("note:")], sep="\n  ")


def inside():
    import bpy
    sys.path.insert(0, HERE)
    sys.dont_write_bytecode = True
    group, tmp, preview, live = sys.argv[sys.argv.index("--") + 1:][:4]

    def work():
        import kit
        kit.LIVE = bool(live)
        kit.reset()
        __import__("make_" + group).build(os.path.join(tmp, group + ".glb"), preview)

    if live:
        def later():
            win = bpy.context.window_manager.windows[0]
            area = next(a for a in win.screen.areas if a.type == "VIEW_3D")
            area.spaces.active.shading.type = "MATERIAL"
            with bpy.context.temp_override(window=win, area=area, region=next(r for r in area.regions if r.type == "WINDOW")):
                work()
        bpy.app.timers.register(later, first_interval=2)
    else:
        work()


if __name__ == "__main__":
    inside() if "--" in sys.argv else outside()
