"""Turn record.py's frames + timeline into kaho-demo.mp4 (and captions).

Video: the screencast frames, held for their real durations, resampled to 30 fps.
Audio: each narration take placed where record.py started it, and every clip the
app actually played (from its 'kaho:speak' events) placed at the moment the app
scheduled it, with the app's own gaps between pieces.
"""
import json, os, re, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SR = 48000
OUT = os.path.join(HERE, 'kaho-demo.mp4')

os.chdir(HERE)
tl = json.load(open('timeline.json'))
NARR = dict(json.load(open('narration.json')))
log = tl['log']
t0 = next(e['t'] for e in log if e['type'] == 'start') / 1000
t1 = next(e['t'] for e in log if e['type'] == 'end') / 1000
dur = t1 - t0
print(f'length {dur:.1f}s')

# ------------------------------------------------------------------ video
frames = sorted((ts, n) for ts, n in tl['frames'])
sel, before = [], None
for ts, n in frames:
    if ts < t0:
        before = n
        continue
    if ts > t1:
        break
    if not sel and before:
        sel.append((t0, before))
    sel.append((ts, n))
lines = []
for i, (ts, n) in enumerate(sel):
    nxt = sel[i + 1][0] if i + 1 < len(sel) else t1
    lines.append(f"file 'frames/{n}'\nduration {max(0.001, nxt - ts):.4f}")
lines.append(f"file 'frames/{sel[-1][1]}'")
open('frames.txt', 'w').write('\n'.join(lines) + '\n')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', 'frames.txt',
                '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
                '-tune', 'stillimage', '-movflags', '+faststart', 'video.mp4'], check=True)

# ------------------------------------------------------------------ audio
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()

def active_rms(x):
    a = np.abs(x)
    m = a > (a.max() * 0.03)
    return float(np.sqrt(np.mean(x[m] ** 2))) if m.any() else 1e-6

TARGET = 0.11            # speech RMS while talking
CHILD = TARGET * 0.92    # the child's voice sits just under the narrator
mix = np.zeros(int((dur + 2) * SR), dtype=np.float32)

def place(sig, at):
    i = int(round(at * SR))
    if i < 0:
        sig, i = sig[-i:], 0
    end = min(len(mix), i + len(sig))
    mix[i:end] += sig[:end - i]

cues = []
for e in log:
    t = e['t'] / 1000 - t0
    if e['type'] == 'narr':
        if not os.path.exists(f"{e['key']}.wav"):
            print('  missing narration', e['key'])
            continue
        s = load(f"{e['key']}.wav")
        s *= TARGET / active_rms(s)
        place(s, t)
        cues.append((t, t + len(s) / SR, NARR[e['key']]))
    elif e['type'] == 'speak':
        pos = t
        for ui, seq in enumerate(e['clips']):
            for ci, cid in enumerate(seq):
                s = load(os.path.join(ROOT, 'assets', 'clips', e['lang'], f'{cid}.mp3'))
                s *= CHILD / active_rms(s)
                place(s, pos)
                pos += len(s) / SR + (0.07 if ci < len(seq) - 1 else 0)
            if ui < len(e['clips']) - 1:
                pos += 0.32
mix = mix[:int(dur * SR)]
peak = float(np.abs(mix).max())
if peak > 0.89:          # soft safety: scale down rather than clip
    mix *= 0.89 / peak
pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2')
import wave
with wave.open('mix.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', 'video.mp4', '-i', 'mix.wav',
                '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-ac', '2',
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT], check=True)

# ------------------------------------------------------------------ captions (narration only)
def stamp(s):
    h, s = divmod(s, 3600); m, s = divmod(s, 60)
    return f'{int(h):02d}:{int(m):02d}:{s:06.3f}'.replace('.', ',')
def caption(t):
    # The narration spells acronyms out for the voice ("A A C"); captions show them as written.
    return re.sub(r'\b[A-Z](?: [A-Z]\b)+', lambda m: m.group(0).replace(' ', ''), t)
srt, n = [], 1
for a, b, text in cues:
    parts = [p.strip() for p in re.split(r'(?<=[.?!])\s+', text) if p.strip()]
    total = sum(len(p) for p in parts)
    x = a
    for p in parts:
        y = x + (b - a) * len(p) / total
        srt.append(f'{n}\n{stamp(x)} --> {stamp(y)}\n{caption(p)}\n')
        n += 1
        x = y
open(OUT.replace('.mp4', '.srt'), 'w').write('\n'.join(srt))
vtt = 'WEBVTT\n\n' + '\n'.join(re.sub(r'(\d\d:\d\d:\d\d),(\d\d\d)', r'\1.\2', c) for c in srt)
open(OUT.replace('.mp4', '.vtt'), 'w').write(vtt)
# chapters for the YouTube description, from when each panel appeared
marks = [(e['t'] / 1000 - t0, e.get('id')) for e in log if e['type'] == 'show']
json.dump({'duration': dur, 'shows': marks, 'narr': [(e['t'] / 1000 - t0, e['key']) for e in log if e['type'] == 'narr']}, open('chapters.json', 'w'), indent=1)
print('wrote', OUT)
