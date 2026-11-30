"""Spot-check Kaho's voice clips by round-tripping them through Whisper.

For a random sample of clips per language, transcribe the MP3 and compare it
with the text it should say (character error rate after removing punctuation).
Clips above the threshold are listed so they can be re-rendered.

Usage: python3 tools/check_clips.py [--per-lang 25] [--model deepdml/faster-whisper-large-v3-turbo-ct2]
Needs: pip install faster-whisper
"""
import argparse, json, pathlib, random, re, unicodedata

from faster_whisper import WhisperModel

ROOT = pathlib.Path(__file__).resolve().parent.parent


def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s.lower())
    s = re.sub(r"[^\w\s]", " ", s)          # drop punctuation (keeps Devanagari letters and marks)
    return re.sub(r"\s+", " ", s).strip()


def cer(ref: str, hyp: str) -> float:
    r, h = norm(ref).replace(" ", ""), norm(hyp).replace(" ", "")
    if not r:
        return 0.0
    d = list(range(len(h) + 1))
    for i, rc in enumerate(r, 1):
        prev, d[0] = d[0], i
        for j, hc in enumerate(h, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (rc != hc))
    return d[len(h)] / len(r)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--per-lang", type=int, default=25)
    ap.add_argument("--model", default="deepdml/faster-whisper-large-v3-turbo-ct2")
    ap.add_argument("--max-cer", type=float, default=0.35)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()

    manifest = json.loads((ROOT / "raw/manifest.json").read_text())
    index = json.loads((ROOT / "assets/clips/index.json").read_text())
    model = WhisperModel(a.model, device="cpu", compute_type="int8")
    random.seed(a.seed)
    report = {}
    for lang in ("en", "hi", "mr"):
        have = set(index.get(lang, []))
        items = [m for m in manifest if m["lang"] == lang and m["id"] in have]
        sample = random.sample(items, min(a.per_lang, len(items)))
        scores, bad = [], []
        for m in sample:
            path = ROOT / "assets/clips" / lang / f"{m['id']}.mp3"
            segs, _ = model.transcribe(str(path), language=lang, beam_size=5)
            hyp = "".join(s.text for s in segs).strip()
            c = cer(m["text"], hyp)
            scores.append(c)
            if c > a.max_cer:
                bad.append({"id": m["id"], "text": m["text"], "heard": hyp, "cer": round(c, 2)})
        mean = sum(scores) / max(1, len(scores))
        report[lang] = {"checked": len(sample), "mean_cer": round(mean, 3), "flagged": bad}
        print(f"{lang}: {len(sample)} clips, mean CER {mean:.2f}, flagged {len(bad)}")
        for b in bad:
            print(f"   {b['id']}  expected {b['text']!r}  heard {b['heard']!r}  CER {b['cer']}")
    (ROOT / "raw/clip-check.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
