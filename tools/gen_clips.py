"""Generate Kaho's speech clips with the local VoiceStudio (OmniVoice) server.

Reads raw/manifest.json (from build-manifest.mjs), renders each missing clip
with the "Kaho child voice" profile, then trims silence, peak-normalises and
encodes to assets/clips/<lang>/<id>.mp3. Re-runnable: finished clips are skipped.
"""
import json, os, re, subprocess, sys, time, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
API = os.environ.get("VS_API", "http://127.0.0.1:3900/generate")
PROFILE = os.environ.get("VS_PROFILE", "e171dac3")
STEPS = os.environ.get("VS_STEPS", "16")
MAX_TIER = int(os.environ.get("MAX_TIER", "3"))

manifest = json.loads((ROOT / "raw/manifest.json").read_text())
manifest = [m for m in manifest if m["tier"] <= MAX_TIER]
manifest.sort(key=lambda m: m["tier"])
ONLY = set(filter(None, os.environ.get("ONLY", "").split(",")))  # optional: just these clip ids
if ONLY:
    manifest = [m for m in manifest if m["id"] in ONLY]


def sh(args, **kw):
    return subprocess.run(args, capture_output=True, text=True, **kw)


def finish(wav: pathlib.Path, mp3: pathlib.Path):
    trim = ("silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04,"
            "areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse")
    tmp = wav.with_suffix(".trim.wav")
    sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", trim, str(tmp)])
    vd = sh(["ffmpeg", "-hide_banner", "-i", str(tmp), "-af", "volumedetect", "-f", "null", "-"]).stderr
    mx = re.search(r"max_volume: (-?[\d.]+) dB", vd)
    gain = -1.0 - float(mx.group(1)) if mx else 0.0
    af = f"volume={gain:.2f}dB,afade=t=in:d=0.012,areverse,afade=t=in:d=0.03,areverse"
    mp3.parent.mkdir(parents=True, exist_ok=True)
    sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-af", af,
        "-ar", "24000", "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "48k", str(mp3)])
    tmp.unlink(missing_ok=True)


def write_index():
    idx = {}
    for lang in ("en", "hi", "mr"):
        d = ROOT / "assets/clips" / lang
        idx[lang] = sorted(p.stem for p in d.glob("*.mp3")) if d.exists() else []
    (ROOT / "assets/clips/index.json").write_text(json.dumps(idx, separators=(",", ":")))


done = 0
t0 = time.time()
for i, m in enumerate(manifest):
    wav = ROOT / "raw" / m["lang"] / f"{m['id']}.wav"
    mp3 = ROOT / "assets/clips" / m["lang"] / f"{m['id']}.mp3"
    if mp3.exists():
        continue
    if not wav.exists():
        wav.parent.mkdir(parents=True, exist_ok=True)
        for attempt in range(3):
            r = sh(["curl", "-s", "-m", "600", "-X", "POST", API,
                    "--form-string", f"text={m['text']}", "--form-string", f"language={m['lang']}",
                    "--form-string", f"profile_id={PROFILE}", "--form-string", f"num_step={STEPS}",
                    "--form-string", "seed=7", "-o", str(wav), "-w", "%{http_code}"])
            if r.stdout.strip() == "200" and wav.exists() and wav.stat().st_size > 2000:
                break
            print(f"retry {attempt} {m} http={r.stdout.strip()}", flush=True)
            wav.unlink(missing_ok=True)
            time.sleep(3)
        else:
            continue
    finish(wav, mp3)
    done += 1
    el = time.time() - t0
    print(f"[{i+1}/{len(manifest)}] t{m['tier']} {m['lang']} {m['text']!r} ({el/done:.1f}s/clip)", flush=True)
    if done % 10 == 0:
        write_index()
write_index()
print("ALL DONE", flush=True)
