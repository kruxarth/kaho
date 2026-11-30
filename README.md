# Kaho: a voice for every child, in the language they hear at home

**Kaho** (कहो, Hindi for *say it*) is a free, offline picture-to-speech board (AAC, short for augmentative and alternative communication) for children who cannot speak. A child taps pictures and Kaho says whole, grammatically correct sentences in **Hindi, Marathi or English** in a natural child's voice. Kaho can also turn a photo of the child's own world into a board they can talk with.

**Live app:** https://kaho-aac.vercel.app · **2-minute demo video:** https://www.youtube.com/watch?v=hqX9NTryCZM · **About:** https://kaho-aac.vercel.app/about/

![Kaho in Marathi: "I want" + mango becomes मला आंबा हवा](docs/screen-board.png)

## Why

- India's 2011 Census counted **about 2 million people with a speech disability** (1,998,692 of 26.8 million people with disabilities). Many more children are non-speaking because of autism, cerebral palsy or Down syndrome.
- Good AAC apps cost **$250 (about ₹21,000)** or more, need a tablet, and are built for English. A child in Pune or Patna learns to talk at home in Marathi or Hindi.
- Indian languages are **verb-final and gendered**. Most picture boards just stick words together in English order, so "I + want + water" comes out as broken Hindi. Children deserve to sound like themselves.

## What Kaho does

| | |
|---|---|
| **Sentences, not word salad** | Sentence starters (*I want …*, *Where is …?*, *My … hurts*) plus a picture give a full sentence. Kaho reorders words and agrees gender: मला **आंबा हवा** (mango, masculine) · मला **पोळी हवी** (roti, feminine) · मला **पाणी हवं** (water, neuter) · **बाबा कुठे आहेत?** (respectful plural). |
| **A real child's voice, offline** | 850+ clips in Hindi, Marathi and English, generated with the open-source **OmniVoice** speech model and played on the device. They work with no internet and on phones that have no Marathi text-to-speech. |
| **Snap: talk about your own world** | Take a photo of the breakfast table, the dog or the toy box. **TensorFlow.js (COCO-SSD)** finds the cup, the bowl and the ball *on the device*, and each one becomes a tappable, talking hotspot. The photo never leaves the phone. |
| **Switch scanning** | For children who cannot point: Kaho highlights a row, then each picture, and one press of a key, a Bluetooth switch or a tap anywhere picks it. Speed is adjustable. |
| **Motor planning stays put** | Every picture keeps its place when you switch language, so the hands learn the board. Cards use the Fitzgerald Key colours that speech therapists know. |
| **Installable and private** | A PWA that installs to the home screen and caches the board, pictures and voice. No account, no tracking; settings stay in the browser. |

## How it works

```
 tap "मला … हवं" ─┐
                 ├─► grammar.js ──► ["मला", "पाणी", "हवं"] ──► speech.js ──► Web Audio (child-voice clips)
 tap "पाणी" ─────┘      gender, word order,                      whole-sentence clip if recorded,      └─ fallback: speechSynthesis
                        respectful plural                        else the pieces back to back
 photo ─► scene.js ─► TF.js COCO-SSD on device ─► objects mapped to Kaho cards ─► talking hotspots
```

- `src/vocab.js`: 111 words and phrases and 7 sentence starters, each in English, Hindi and Marathi with grammatical gender.
- `src/grammar.js`: composes sentences per language (SOV order, Marathi gender agreement for हवा/हवी/हवं and आवडतो/आवडते/आवडतं, Hindi मेरे/मेरी, respectful plurals) and names each clip with a stable hash.
- `src/speech.js`: schedules clips with Web Audio. It prefers a whole-sentence recording and falls back to sentence pieces, then to the device voice.
- `src/scene.js`: lazy-loads TensorFlow.js and a self-hosted SSDLite MobileNet v2 model, with per-class thresholds to cut false positives.
- `src/scan.js`: row–column switch scanning.
- `sw.js`: offline cache, built by `tools/build-sw.mjs`.

No build step: plain HTML, CSS and ES modules.

## Run it

```bash
python3 -m http.server 4173   # then open http://localhost:4173
```

### Regenerate the voice

The clips were made locally with [OmniVoice](https://huggingface.co/k2-fsa/OmniVoice) through VoiceStudio's local API, using a designed child voice:

```bash
node tools/build-manifest.mjs > raw/manifest.json   # every sentence piece the grammar can produce
python3 tools/gen_clips.py                          # renders, trims, normalises and encodes to MP3
node tools/build-sw.mjs                             # refresh the offline file list
```

Clips are spot-checked by round-tripping a random sample through Whisper speech recognition and comparing what it hears with the intended text (`tools/check_clips.py`, needs `faster-whisper`).

### Rebuild the demo video

The demo is the real app, driven by a script. `tools/video/stage.html` frames the app on a tablet and a phone; `record.py` taps through it with Playwright and records the screen; `build.py` mixes the narration with the exact clips the app played and writes the MP4 and captions.

```bash
python3 -m http.server 4173 &        # from the repo root
cd tools/video
./gen_narration.sh                  # narration lines in narration.json, rendered with VoiceStudio
python3 record.py                   # frames/ and timeline.json
python3 build.py                    # kaho-demo.mp4, .srt and .vtt (needs numpy and ffmpeg)
./finalize.sh                       # web copy and poster for the about page, chapters for YouTube
```

## Credits and licences

- Code: MIT (see `LICENSE`).
- Pictograms: Sergio Palao for [ARASAAC](https://arasaac.org), Government of Aragón, CC BY-NC-SA 4.0.
- Object detection: [TensorFlow.js](https://www.tensorflow.org/js) and the COCO-SSD model, Apache 2.0.
- Fonts: Baloo 2 (Ek Type) and Mukta (Ek Type), SIL Open Font License.
- Sample photos: CC0 from StockSnap (Andrew Pons, Direct Media, Mario Anthony Silvestri, Dan Gold).
- Voice: generated with OmniVoice (k2-fsa), a designed voice that is not a real child's.

Built by Krutarth Fulare for the Code for Change hackathon, November 2026.
