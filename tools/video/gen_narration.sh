#!/bin/bash
# Narration for the demo video, in Krutarth's cloned voice (VoiceStudio profile f6f18cfb).
cd "$(dirname "$0")"
python3 - <<'PY'
import json, os, subprocess
for key, text in json.load(open('narration.json')):
    out = f'{key}.wav'
    if os.path.exists(out) and os.path.getsize(out) > 10000:
        continue
    r = subprocess.run(['curl', '-s', '-m', '900', '-X', 'POST', 'http://127.0.0.1:3900/generate',
        '--form-string', f'text={text}', '--form-string', 'language=en',
        '--form-string', 'profile_id=f6f18cfb', '--form-string', 'num_step=24',
        '--form-string', 'speed=0.9', '--form-string', 'seed=11',
        '-o', out, '-w', '%{http_code}'], capture_output=True, text=True)
    print(key, r.stdout, flush=True)
PY
echo NARRATION DONE
