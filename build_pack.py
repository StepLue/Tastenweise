"""Build a compact piano sound pack for the Tastenweise web app.

Reads the SFZ mapping of the Upright Piano KW (CC0), keeps the regions
inside the wanted key range, bakes the SFZ low-pass filters into the audio,
trims each sample with a fade-out and encodes it as AAC (.m4a), which
Safari/iPad and Chrome both decode. Writes manifest.json for the app.
"""
import json, re, subprocess, sys
from pathlib import Path

SRC = Path(sys.argv[1])          # folder containing the .sfz and samples/
OUT = Path(sys.argv[2])          # output folder
LO_KEY, HI_KEY = 33, 96          # A1 .. C7 (MIDI)
OUT.mkdir(parents=True, exist_ok=True)

sfz = next(SRC.glob("*.sfz")).read_text(encoding="utf-8")
groups, cur_group, cur_region = [], None, None
for raw in sfz.splitlines():
    line = raw.split("//")[0].strip()
    if not line:
        continue
    for tok in re.findall(r"<\w+>|\S+=\S+", line):
        if tok == "<group>":
            cur_group = {"opts": {}, "regions": []}
            groups.append(cur_group)
            cur_region = None
        elif tok == "<region>":
            cur_region = {}
            cur_group["regions"].append(cur_region)
        elif tok == "<global>":
            pass
        elif "=" in tok:
            k, v = tok.split("=", 1)
            target = cur_region if cur_region is not None else (cur_group["opts"] if cur_group else {})
            target[k] = v

layers = {"low": [], "high": []}
done = {}
for g in groups:
    layer = "high" if "lovel" in g["opts"] else "low"
    for r in g["regions"]:
        if "key" in r:
            r.setdefault("lokey", r["key"]); r.setdefault("hikey", r["key"])
            r.setdefault("pitch_keycenter", r["key"])
        lo, hi = int(r["lokey"]), int(r["hikey"])
        if hi < LO_KEY or lo > HI_KEY:
            continue
        src = SRC / r["sample"]
        if not src.exists():
            print("missing", src)
            continue
        cutoff = r.get("cutoff")
        name = Path(r["sample"]).stem.replace("#", "s") + ".mp4"
        if name not in done:
            center = int(r["pitch_keycenter"])
            dur = 7.0 if center < 48 else (5.5 if center < 72 else 4.0)
            fade = 1.2
            af = []
            if cutoff:
                af.append(f"lowpass=f={cutoff}:poles=2")
            af.append(f"afade=t=out:st={dur - fade}:d={fade}")
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-t", str(dur),
                   "-af", ",".join(af), "-ar", "44100", "-c:a", "aac", "-b:a", "112k", str(OUT / name)]
            subprocess.run(cmd, check=True)
            done[name] = True
        layers[layer].append({"lo": lo, "hi": hi, "center": int(r["pitch_keycenter"]), "file": name})

manifest = {
    "name": "Upright Piano KW",
    "license": "CC0 1.0 (FreePats, Kawai upright, recorded 2017)",
    "velocitySplit": 80,
    "release": 0.6,
    "layers": layers,
}
(OUT / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
total = sum(f.stat().st_size for f in OUT.glob("*.mp4"))
print(f"{len(done)} files, {total/1e6:.2f} MB")
