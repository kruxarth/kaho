"""Record the Kaho demo: drive the real app inside stage.html and capture the
screen with a CDP screencast. Writes frames/ and timeline.json; build.py turns
them into the final MP4 with the narration and the app's own voice clips.

Usage: python3 record.py [--test]   (serve the repo root on 127.0.0.1:4173 first)
"""
import asyncio, base64, json, os, shutil, subprocess, sys, time, wave

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
FRAMES = os.path.join(HERE, 'frames')
EXE = '/home/krutarth/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'
ARGS = ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist',
        '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--force-color-profile=srgb']
URL = 'http://127.0.0.1:4173/tools/video/stage.html'

NARR = dict(json.load(open(os.path.join(HERE, 'narration.json'))))
NDUR = {}
for k in NARR:
    p = os.path.join(HERE, f'{k}.wav')
    if os.path.exists(p):
        with wave.open(p) as w:
            NDUR[k] = w.getnframes() / w.getframerate()
    else:
        NDUR[k] = max(1.2, len(NARR[k].split()) / 2.7)  # estimate, for test runs
        print(f'warning: {k}.wav missing, estimating {NDUR[k]:.1f}s')

_clipdur = {}
def clip_dur(lang, cid):
    key = f'{lang}/{cid}'
    if key not in _clipdur:
        p = os.path.join(ROOT, 'assets', 'clips', lang, f'{cid}.mp3')
        out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout.strip()
        _clipdur[key] = float(out or 0.8)
    return _clipdur[key]

def speech_len(ev):
    total = 0.0
    for i, seq in enumerate(ev['clips']):
        total += sum(clip_dur(ev['lang'], c) for c in seq) + 0.07 * (len(seq) - 1)
        if i < len(ev['clips']) - 1:
            total += 0.32
    return total

# ---------------------------------------------------------------- panel copy
SAID = '<div class="said" hidden><div class="lbl"><span class="wave"><b></b><b></b><b></b><b></b></span>Kaho says</div><div class="s"></div><div class="g"></div></div>'
P = {
 'one': f'''<div class="kicker"><i>1</i>Two taps, one sentence</div>
  <h2 class="title">Tap a starter, then a picture. <em>Kaho says the whole sentence.</em></h2>{SAID}''',
 'langs': '''<div class="kicker"><i>2</i>Three languages, one board</div>
  <h2 class="title">Every picture <em>stays in its place.</em></h2>
  <p class="lede">Hindi, Marathi and English share one layout, so a child's hands learn the board once.</p>
  <div class="pills"><span>English</span><span lang="hi">हिंदी</span><span lang="mr">मराठी</span></div>''',
 'grammar': f'''<div class="kicker"><i>3</i>Grammar that agrees</div>
  <h2 class="title">Not word salad. <em>Real Marathi.</em></h2>{SAID}
  <div class="notes">
   <div class="note" id="nm"><b class="m" lang="mr">आंबा</b><span>mango, masculine</span><span class="arr">→</span><b class="m" lang="mr">हवा</b></div>
   <div class="note" id="nf"><b class="f" lang="mr">पोळी</b><span>roti, feminine</span><span class="arr">→</span><b class="f" lang="mr">हवी</b></div>
  </div>''',
 'hindi': f'''<div class="kicker"><i>4</i>Hindi too</div>
  <h2 class="title">Say exactly <em>where it hurts.</em></h2>
  <p class="lede">A starter and a body part become one natural Hindi sentence.</p>{SAID}''',
 'snap': f'''<div class="kicker"><i>5</i>Snap</div>
  <h2 class="title">Talk about <em>your own world.</em></h2>
  <p class="lede">Take a photo. Kaho finds the things it knows and makes each one a button that talks.</p>
  <div class="pills"><span><em>On-device</em> object detection</span><span>The photo is never uploaded</span></div>{SAID}''',
 'scan': f'''<div class="kicker"><i>6</i>Switch scanning</div>
  <h2 class="title">For children who <em>can't point.</em></h2>
  <div class="switch"><div class="btn"></div><p><b>One switch is enough.</b><br>A big button, a key, or a tap anywhere on the screen.</p></div>{SAID}''',
 'offline': f'''<div class="kicker"><i>7</i>Free, private, offline</div>
  <h2 class="title">Installs like an app. <em>Works with no internet.</em></h2>
  <div class="pills"><span>Free</span><span>No account</span><span>Works offline</span><span>850+ child-voice clips</span></div>{SAID}''',
}


class Rec:
    def __init__(self, page, cdp):
        self.page, self.cdp = page, cdp
        self.frames = []

    async def ev(self, js, arg=None):
        return await self.page.evaluate(js, arg)

    async def narr(self, key, wait=True, pad=0.0):
        await self.ev('k => stage.mark("narr", {key: k})', key)
        end = time.time() + NDUR[key]
        if wait:
            await self.until(end + pad)
        return end

    async def until(self, t):
        d = t - time.time()
        if d > 0:
            await asyncio.sleep(d)

    async def nspeak(self):
        return await self.ev('stageLog.filter(e => e.type === "speak").length')

    async def tap(self, frame, sel, speak=True, pad=0.25):
        before = await self.nspeak()
        loc = frame.locator(sel).first
        box = await loc.bounding_box()
        if not box:
            raise RuntimeError(f'not visible: {sel}')
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        await self.page.mouse.move(x, y, steps=1)
        await self.ev('([x, y]) => stage.touchDown(x, y)', [x, y])
        await asyncio.sleep(0.14)
        await self.page.mouse.down()
        await asyncio.sleep(0.06)
        await self.page.mouse.up()
        await self.ev('stage.touchUp()')
        if speak:
            await self.speech_done(before, pad)

    async def speech_done(self, before, pad=0.25):
        t0 = time.time()
        while await self.nspeak() <= before:
            if time.time() - t0 > 2.5:
                print('  warning: no clip played (device voice fallback?)')
                await asyncio.sleep(0.8)
                return
            await asyncio.sleep(0.03)
        e = await self.ev('stageLog.filter(e => e.type === "speak").at(-1)')
        end = e['t'] / 1000 + speech_len(e)
        await self.until(end + pad)

    async def press(self, frame):
        await self.ev('stage.press()')
        await self.page.keyboard.press('Space')

    async def wait_class(self, frame, sel, cls, timeout=20):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if await frame.locator(sel).first.evaluate(f'el => el.classList.contains("{cls}")'):
                return
            await asyncio.sleep(0.03)
        raise RuntimeError(f'timeout waiting for {cls} on {sel}')


async def script(r, tab, phone):
    ev = r.ev
    # ------------------------------------------------ 0. title
    await ev('stage.show("title")')
    await ev('stage.mark("start")')
    await asyncio.sleep(0.7)
    t = time.time()
    await r.narr('n1', wait=False)
    txt = NARR['n1']
    for i, phrase in [(1, 'about two million'), (2, 'But the best-known'), (3, 'and most are built')]:
        await r.until(t + max(0.6, txt.index(phrase) / len(txt) * NDUR['n1']))
        await ev(f'stage.stat({i})')
    await r.until(t + NDUR['n1'] + 0.5)

    # ------------------------------------------------ 1. two taps, English
    await ev('stage.show("appLayer")')
    await ev('h => stage.panel(h)', P['one'])
    await asyncio.sleep(1.0)
    await r.narr('n2a', pad=0.15)
    await r.narr('n2b', pad=0.25)
    await r.tap(tab, '[data-frame="want"]', pad=0.3)
    n = await r.nspeak()
    await r.tap(tab, '[data-card="water"]', speak=False)
    await ev('() => stage.said("I want water", "", "en")')
    await r.speech_done(n, pad=0.45)
    await r.narr('n2c', pad=0.5)

    # ------------------------------------------------ 2. Marathi, same board
    await tab.evaluate('kaho.clearAll()')
    await ev('h => stage.panel(h)', P['langs'])
    end = await r.narr('n3a', wait=False)
    await asyncio.sleep(1.1)
    await r.tap(tab, '.langs [data-lang="mr"]', speak=False)
    await asyncio.sleep(0.6)
    await ev('stage.reveal(".pills span")')
    await r.until(end + 0.45)

    # ------------------------------------------------ 3. grammar
    await ev('h => stage.panel(h)', P['grammar'])
    await asyncio.sleep(0.5)
    await r.narr('n3b', pad=0.3)
    await r.tap(tab, '[data-frame="want"]', pad=0.3)
    n = await r.nspeak()
    await r.tap(tab, '[data-card="mango"]', speak=False)
    await ev('() => { stage.said("मला आंबा हवा", "I want mango", "mr"); stage.reveal("#nm"); }')
    await r.speech_done(n, pad=0.55)
    await r.tap(tab, '[data-frame="want"]', pad=0.3)
    n = await r.nspeak()
    await r.tap(tab, '[data-card="roti"]', speak=False)
    await ev('() => { stage.said("मला पोळी हवी", "I want roti", "mr"); stage.reveal("#nf"); }')
    await r.speech_done(n, pad=0.5)
    await r.narr('n3c', pad=0.5)

    # ------------------------------------------------ 4. Hindi
    await tab.evaluate('kaho.clearAll()')
    await ev('h => stage.panel(h)', P['hindi'])
    await asyncio.sleep(0.4)
    await r.tap(tab, '.langs [data-lang="hi"]', speak=False)
    await asyncio.sleep(0.5)
    await r.narr('n4a', pad=0.35)
    await r.tap(tab, '[data-frame="hurts"]', pad=0.3)
    n = await r.nspeak()
    await r.tap(tab, '[data-card="tummy"]', speak=False)
    await ev('() => stage.said("मेरे पेट में दर्द है", "My tummy hurts", "hi")')
    await r.speech_done(n, pad=0.6)

    # ------------------------------------------------ 5. Snap
    await tab.evaluate('kaho.clearAll()')
    await ev('h => stage.panel(h)', P['snap'])
    await asyncio.sleep(0.3)
    await r.tap(tab, '.langs [data-lang="en"]', speak=False)
    end = await r.narr('n5a', wait=False)
    await asyncio.sleep(0.9)
    await r.tap(tab, '[data-page="scene"]', speak=False)
    await r.until(end + 0.2)
    end = await r.narr('n5b', wait=False)
    await asyncio.sleep(0.6)
    await ev('stage.reveal(".pills span")')
    await r.until(end + 0.35)
    await r.tap(tab, '[data-frame="look"]', pad=0.25)
    n = await r.nspeak()
    await r.tap(tab, '.hot[data-card="dog"]', speak=False)
    await ev('() => stage.said("Look at the dog", "", "en")')
    await r.speech_done(n, pad=0.45)
    await r.tap(tab, '[data-frame="give"]', pad=0.25)
    n = await r.nspeak()
    await r.tap(tab, '.hot[data-card="ball"]', speak=False)
    await ev('() => stage.said("Give me the ball", "", "en")')
    await r.speech_done(n, pad=0.6)

    # ------------------------------------------------ 6. switch scanning
    await tab.evaluate('kaho.clearAll()')
    await ev('h => stage.panel(h)', P['scan'])
    await r.tap(tab, '[data-page="talk"]', speak=False)
    await asyncio.sleep(0.5)
    await r.tap(tab, '#btnSettings', speak=False)
    await asyncio.sleep(0.9)
    await r.tap(tab, 'input[name="scan"]', speak=False)
    await asyncio.sleep(0.3)
    await r.narr('n6a', pad=0.2)
    await r.narr('n6b', pad=0.1)
    target = '[data-card="hungry-t"]'
    await r.wait_class(tab, target, 'scan-group')
    await asyncio.sleep(0.25)
    await r.press(tab)
    await r.wait_class(tab, target, 'scan-item')
    await asyncio.sleep(0.3)
    n = await r.nspeak()
    await r.press(tab)
    await ev('() => stage.said("I\'m hungry", "", "en")')
    await r.speech_done(n, pad=0.6)
    await r.tap(tab, '#btnScanOff', speak=False)
    await asyncio.sleep(0.3)

    # ------------------------------------------------ 7. phone, offline
    await ev('stage.device("phone")')
    await ev('h => stage.panel(h)', P['offline'])
    await asyncio.sleep(0.8)
    end = await r.narr('n7a', wait=False)
    for i in range(4):
        await asyncio.sleep(NDUR['n7a'] / 5)
        await ev(f'document.querySelectorAll(".pc.in .pills span")[{i}]?.classList.add("in")')
    await r.until(end + 0.35)
    n = await r.nspeak()
    await r.tap(phone, '[data-card="hungry-t"]', speak=False)
    await ev('() => stage.said("मला भूक लागली आहे", "I\'m hungry", "mr")')
    await r.speech_done(n, pad=0.5)
    await r.narr('n7b', pad=0.6)

    # ------------------------------------------------ 8. end card
    await ev('stage.show("end")')
    await asyncio.sleep(0.9)
    await r.narr('n8', pad=2.2)
    await ev('stage.mark("end")')


async def main():
    test = '--test' in sys.argv
    shutil.rmtree(FRAMES, ignore_errors=True)
    os.makedirs(FRAMES)
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=EXE, args=ARGS)
        ctx = await browser.new_context(viewport={'width': 1920, 'height': 1080}, device_scale_factor=1)
        page = await ctx.new_page()
        page.on('console', lambda m: m.type in ('error', 'warning') and print('  console:', m.text[:200]))
        page.on('response', lambda resp: resp.status >= 400 and print('  http', resp.status, resp.url))
        await page.goto(URL)
        await page.evaluate('stage.ready')
        tab = next(f for f in page.frames if 'lang=en' in f.url)
        phone = next(f for f in page.frames if 'lang=mr' in f.url)
        tabf = tab
        await tab.locator('#grid .card').first.wait_for()
        await phone.locator('#grid .card').first.wait_for()
        # Warm the picture reader so Snap answers at phone speed in the video.
        t0 = time.time()
        await tabf.evaluate("import('./src/scene.js').then(m => m.loadModel()).then(() => true)")
        await tabf.evaluate("fetch('assets/scenes/outside.jpg').then(r => r.blob()).then(() => true)")
        print(f'model warm in {time.time() - t0:.1f}s')
        await page.evaluate('stage.show("title")')
        await asyncio.sleep(0.5)

        cdp = await ctx.new_cdp_session(page)
        r = Rec(page, cdp)

        async def on_frame(prm):
            i = len(r.frames)
            path = os.path.join(FRAMES, f'f{i:05d}.jpg')
            with open(path, 'wb') as fh:
                fh.write(base64.b64decode(prm['data']))
            r.frames.append([prm['metadata'].get('timestamp', time.time()), os.path.basename(path)])
            try:
                await cdp.send('Page.screencastFrameAck', {'sessionId': prm['sessionId']})
            except Exception:
                pass
        cdp.on('Page.screencastFrame', lambda prm: asyncio.ensure_future(on_frame(prm)))
        await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'maxWidth': 1920, 'maxHeight': 1080, 'everyNthFrame': 1})
        await asyncio.sleep(0.5)

        try:
            await script(r, tab, phone)
        finally:
            await asyncio.sleep(0.3)
            await cdp.send('Page.stopScreencast')
            log = await page.evaluate('stageLog')
            json.dump({'frames': r.frames, 'log': log, 'ndur': NDUR}, open(os.path.join(HERE, 'timeline.json'), 'w'), indent=0)
            span = r.frames[-1][0] - r.frames[0][0] if r.frames else 0
            print(f'{len(r.frames)} frames over {span:.1f}s ({len(r.frames) / max(span, 1):.1f} fps)')
            await browser.close()

asyncio.run(main())
