#!/bin/bash
# After record.py + build.py: put the demo on the about page and refresh chapters.
set -e
cd "$(dirname "$0")"
ABOUT=../../about
# Web copy for the about page: smaller, still sharp.
ffmpeg -v error -y -i kaho-demo.mp4 -c:v libx264 -preset slow -crf 23 -tune stillimage -c:a aac -b:a 128k -movflags +faststart $ABOUT/kaho-demo.mp4
cp kaho-demo.vtt $ABOUT/kaho-demo.vtt
ffmpeg -v error -y -ss 15 -i kaho-demo.mp4 -frames:v 1 -vf scale=1280:-1 -q:v 3 $ABOUT/img/video-poster.jpg
ls -la $ABOUT/kaho-demo.mp4 $ABOUT/kaho-demo.vtt $ABOUT/img/video-poster.jpg
python3 - <<'PY'
import json
c = json.load(open('chapters.json'))
# YouTube needs every chapter to be at least 10 s long, so Marathi + grammar share one and the end card has none.
names = {'n1': 'Why Kaho', 'n2a': 'Two taps, one sentence', 'n3a': 'Marathi: same board, real grammar', 'n4a': 'Hindi: say where it hurts',
         'n5a': 'Snap: on-device object detection', 'n6a': 'Switch scanning', 'n7a': 'Free, private, offline'}
rows = []
for t, k in c['narr']:
    if k in names:
        t = 0 if k == 'n1' else max(0, t - 1.0)
        rows.append(f"{int(t // 60)}:{int(t % 60):02d} {names[k]}")
txt = open('youtube.md').read().replace('{CHAPTERS}', '\n'.join(rows))
open('youtube-final.md', 'w').write(txt)
print('\n'.join(rows))
PY
