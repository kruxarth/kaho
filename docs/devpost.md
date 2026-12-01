# Kaho: Devpost submission text

## Project name
Kaho

## Elevator pitch (max 200 characters)
A free, offline talking picture board for non-speaking children. Two taps make a whole, grammatically correct sentence in Hindi, Marathi or English, in a child's voice.

## About the project

**Try it:** https://kaho-aac.vercel.app · **Demo video (2 min, captioned):** https://youtu.be/hqX9NTryCZM · **About:** https://kaho-aac.vercel.app/about/ · **Code:** https://github.com/kruxarth/kaho

![Kaho in Marathi: two taps make मला आंबा हवा, मला पोळी हवी, मला पाणी हवं](https://kaho-aac.vercel.app/about/img/gallery/2-board-mr.jpg)

### Inspiration
India's 2011 Census counted about **2 million people with a speech disability**, and many more children cannot speak because of autism, cerebral palsy or Down syndrome. For them, an AAC app (augmentative and alternative communication: a picture board that talks) can be their voice.

The best-known AAC apps cost about **$250 (over ₹20,000)** and are built for English. But a child in Pune or Patna hears Marathi or Hindi at home. Indian languages also don't work like English: the verb comes last and changes with gender. Glue "I + want + water" together the English way and you get broken Hindi. I wanted a board that sounds like the child's own family.

### What it does
- **Two taps, one sentence.** Tap a sentence starter (*I want …*, *Where is …?*, *My … hurts*), then a picture. Kaho builds the whole sentence with the right word order and agreement:
  - मला **आंबा हवा** (I want mango: masculine)
  - मला **पोळी हवी** (I want roti: feminine)
  - मला **पाणी हवं** (I want water: neuter)
  - **बाबा कुठे आहेत?** (Where is Dad?: respectful plural)
  - **मेरे पेट में दर्द है** (My tummy hurts)
- **A child's voice that works offline.** Over 850 clips in Hindi, Marathi and English, made with the open OmniVoice speech model. Kaho speaks Marathi even on phones that have no Marathi text-to-speech, and keeps talking in airplane mode.
- **Snap: talk about your own world.** Take a photo of the breakfast table or the toy box. TensorFlow.js finds the things Kaho knows, on the device, and each one becomes a talking button: "Look at the dog", "Give me the ball". The photo is never uploaded.
- **Switch scanning** for children who can't point. Kaho highlights one row, then one picture at a time; one press of a switch, a key or a tap anywhere chooses it.
- **Motor planning.** Every picture keeps its place in all three languages, so a child's hands learn the board once. Cards use the Fitzgerald Key colours speech therapists know.
- **Free and private.** Installs to the home screen as a PWA. No account, no ads, no tracking.


### Before and after
*An illustrative example, not a real child.*
- **Before:** Riya is seven. She has cerebral palsy, can't speak and can't point precisely, and her class in Nagpur is taught in Marathi. When her teacher asks what she wants, Riya looks at a printed English chart while an adult guesses. An AAC tablet app would cost over ₹20,000 and would speak English.
- **After:** Her teacher turns on switch scanning. Riya presses one big button when *मला … हवं* (I want …) lights up, then again on पोळी (roti). Kaho says **मला पोळी हवी** in a child's voice, with the feminine agreement right, and with no internet needed. She has answered for herself, in her classroom's language.

### Learning and inclusion
- **The barrier:** in most classrooms, taking part means speaking or pointing. Existing AAC adds three more barriers: cost, English-only grammar and voices, and the need for a good device and connection.
- **The learning task:** answering and asking in class. Requests (*I want …*), questions (*Where is …?*), feelings and the body (*My … hurts*), and core words such as *more*, *help*, *stop*, *all done* and *don't know*. A teacher can model a sentence by tapping it while saying it, and *Show English under Hindi and Marathi* helps teachers and families who share a class across languages.
- **Inclusive choices:** one-switch scanning with an adjustable speed (0.8 to 3 seconds per step); control by keyboard or a Bluetooth switch (Space or Enter); a *Large pictures* mode with fewer, bigger targets; *Speak when a picture is tapped* can be turned off to build a message first; labels in Devanagari with optional English; Fitzgerald Key colours; reduced motion when the device asks for it; and a recorded voice that works offline on old phones.

### Try it in two minutes
1. Open https://kaho-aac.vercel.app on a phone, tablet or computer. There is no sign-up.
2. Pick **हिंदी**, **मराठी** or **EN** at the top. Tap a sentence starter, then a picture, and Kaho says the sentence.
3. Open **Settings** (the sliders button, top right) and turn on **Scan the board for me**. Then press Space or Enter, or tap anywhere, to choose.
4. Open **Snap** (the camera tab) and choose a sample photo or take your own.
5. To use it offline, open it once while online, add it to the home screen, and then switch on airplane mode.

### SDG alignment
- **SDG 4: Quality Education (target 4.5).** Non-speaking children need a way to answer, ask and take part in class. Kaho gives them one in the language of their home and school, for free.
- **SDG 10: Reduced Inequalities (target 10.2).** Kaho supports the social inclusion of people with disabilities. It replaces a ₹20,000 English-only tool with a free, offline one that runs on a cheap phone.
- **SDG 3: Good Health and Well-being.** A child can say where it hurts (मेरे पेट में दर्द है) to a parent or a doctor.
- **Who it's for:** non-speaking children in India (autism, cerebral palsy, Down syndrome, apraxia), and the parents, teachers and therapists who support them.

### How I built it
- **Front end:** plain HTML, CSS and ES modules, with no build step. It is a PWA with a service worker, deployed as a static site on Vercel.
- **`vocab.js`:** 111 words and phrases plus 7 sentence starters. Each has English, Hindi and Marathi labels and grammatical gender. Actions carry two Marathi forms: खेळायचं for *want to play* and खेळायला for *like to play*.
- **`grammar.js`:** builds each sentence for its language:
  - verb-final word order;
  - Marathi gender agreement (हवा/हवी/हवं/हवेत, आवडतो/आवडते/आवडतं);
  - Hindi possessives (मेरे/मेरी) with oblique forms;
  - respectful plurals.

  Every sentence gets a stable hashed clip id.
- **The voice:** I listed every sentence piece the grammar can produce (852 clips) and rendered each one locally with OmniVoice (k2-fsa) in a designed child voice. ffmpeg trims and normalises them, and Whisper speech recognition spot-checks a sample.
- **`speech.js`:** a Web Audio scheduler. It plays a whole-sentence recording if one exists. Otherwise it stitches the sentence pieces together, and if those are missing it falls back to the device voice.
- **`scene.js`:** TensorFlow.js with a self-hosted SSDLite MobileNet v2 (COCO-SSD) model. It loads only when Snap opens, and per-class score thresholds were tuned on sample photos.
- **`scan.js`:** row–column switch scanning, controlled with a keyboard, a Bluetooth switch or a tap anywhere.
- **Pictograms:** ARASAAC (CC BY-NC-SA), converted to WebP. I chose replacements by hand where the search returned the wrong picture.
- **Demo video:** recorded by driving the real app with Playwright. The narration was made with VoiceStudio.

### Challenges I ran into
- **Gender agreement everywhere.** In Marathi, "want" changes with the noun (हवा/हवी/हवं), and so does "like" (आवडतो/आवडते/आवडतं). Actions need different verb forms after "want" and after "like". So every card carries its gender and its alternate forms.
- **A voice without a studio.** Many phones have no Marathi voice, so I pre-rendered every phrase the grammar can produce. Whole-sentence clips are preferred because they sound natural.
- **Pictures that mean the right thing.** A pictogram search for "stop" returned a bus stop, and one for "plane" returned a carpenter's plane. I curated overrides.

### How I tested it, and what changed
- **Offline:** with Playwright, I opened the live site once in Marathi, switched the browser to offline mode, reloaded, and built मला पाणी हवं. The board, the starter clip and the sentence clip all came from the cache, with no failed requests.
- **Voice:** a random sample of clips in each language is transcribed with Whisper and compared with the intended text (`tools/check_clips.py`). Early tests showed that rendering several words in one call dropped words, so every clip is now rendered on its own. In the demo narration, Whisper caught two lines where "Kaho" came out wrong, and I re-rendered them.
- **Snap:** on sample photos, look-alike objects scored too high and small balls too low, so each kind of object now has its own threshold.
- **Screens:** phone (390 px wide), tablet and desktop layouts in Chrome. The demo video is a screen recording of the real app, driven by a script, not a mock-up.
- **Not yet tested with children, teachers or therapists.** That is the next step (see below).

### Limitations
- Kaho has not yet been tried by non-speaking children or their teachers and therapists.
- The vocabulary is small: 111 words and phrases and 7 sentence starters. Mature AAC apps have thousands of words.
- Snap only finds objects that both COCO-SSD and Kaho's vocabulary know (a dog, a ball, a cup, a banana), not local things like a ladoo, a tiffin box or a rangoli.
- The child voice is synthetic, and a few clips may sound slightly off. Settings can switch to the device's own voice.
- The first visit needs internet to save the app and the chosen language's voice. After that it works offline.

### Accomplishments that I'm proud of
- The same two taps give a grammatically correct sentence in three languages.
- Everything runs on the device and works offline, including the child voice and the photo reader.
- It's free and open source, so any school, therapist or parent can use it today.

### What I learned
- How AAC really works: core vocabulary, motor planning, the Fitzgerald Key and switch access.
- For Indian languages, getting the grammar right matters more than having a large vocabulary.

### What's next for Kaho
- Test it with special educators and speech therapists in Maharashtra.
- Add Tamil, Telugu, Bengali, Kannada and Gujarati.
- Let parents record their own voice and add their own photos as cards.
- Add a printable low-tech board for children without a device.

### Built for this event, and credits
- Kaho was built from scratch during the submission period, starting on November 30, 2026: the code, the grammar rules, the 852 voice clips, the about page and the demo video. There is no pre-existing codebase.
- **Third-party work:** ARASAAC pictograms by Sergio Palao (CC BY-NC-SA); the OmniVoice speech model (k2-fsa), run locally through VoiceStudio; TensorFlow.js and the COCO-SSD model; faster-whisper for the clip checks; Playwright and ffmpeg for the video; Baloo 2 and Mukta fonts by Ek Type (SIL Open Font License).
- **AI assistance:** I built Kaho with Claude Code, an AI coding assistant, which wrote much of the code under my direction. The demo narration is a synthetic clone of my own voice.

### Screenshots
![Hindi: मेरे पेट में दर्द है (my tummy hurts) and पापा कहाँ हैं? (where is Dad?)](https://kaho-aac.vercel.app/about/img/gallery/3-body-hi.jpg)

![Snap: a photo becomes a talking board. Kaho finds the dog and the ball on the device.](https://kaho-aac.vercel.app/about/img/gallery/4-snap-en.jpg)

![Switch scanning: Kaho highlights one picture at a time for children who can't point.](https://kaho-aac.vercel.app/about/img/gallery/5-scan-en.jpg)

![Kaho on phones in Hindi and Marathi.](https://kaho-aac.vercel.app/about/img/gallery/6-poster-phones.jpg)

## Built with
javascript, html5, css3, tensorflow.js, coco-ssd, web-audio-api, service-worker, pwa, omnivoice, python, ffmpeg, playwright, arasaac, vercel

## Try it out
- https://kaho-aac.vercel.app
- https://kaho-aac.vercel.app/about/
- https://github.com/kruxarth/kaho

## Video demo
https://www.youtube.com/watch?v=hqX9NTryCZM (2 minutes, English captions)

## Submitted to
- Code for Change
- Acodemic X KeebsforWater Global SDG Hackathon
- AccessED Hacks
- LaunchPad Hacks
- Silicon Valley Buildathon
