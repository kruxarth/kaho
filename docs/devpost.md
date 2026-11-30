# Kaho: Devpost submission text

## Project name
Kaho

## Elevator pitch (max 200 characters)
A free, offline talking picture board for non-speaking children. Two taps make a whole, grammatically correct sentence in Hindi, Marathi or English, in a child's voice.

## About the project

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
- I used an AI coding assistant (Claude Code) throughout development.

### Challenges I ran into
- **Gender agreement everywhere.** In Marathi, "want" changes with the noun (हवा/हवी/हवं), and so does "like" (आवडतो/आवडते/आवडतं). Actions need different verb forms after "want" and after "like". So every card carries its gender and its alternate forms.
- **A voice without a studio.** Many phones have no Marathi voice, so I pre-rendered every phrase. Rendering several words in one call dropped words, so each clip is rendered alone. Whole-sentence clips are preferred because they sound natural.
- **On-device vision without false alarms.** Look-alike objects scored high, and small objects such as balls scored low. Per-class thresholds fixed both.
- **Pictures that mean the right thing.** A pictogram search for "stop" returned a bus stop, and one for "plane" returned a carpenter's plane. I curated overrides.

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

## Built with
javascript, html5, css3, tensorflow.js, coco-ssd, web-audio-api, service-worker, pwa, omnivoice, python, ffmpeg, playwright, arasaac, vercel

## Try it out
- https://kaho-aac.vercel.app
- https://kaho-aac.vercel.app/about/
- https://github.com/kruxarth/kaho

## SDG alignment (Acodemic X KeebsforWater Global SDG Hackathon)
- **SDG 4: Quality Education (target 4.5).** Non-speaking children need a way to answer, ask and take part in class. Kaho gives them one in the language of their home and school, for free.
- **SDG 10: Reduced Inequalities (target 10.2).** Kaho supports the social inclusion of people with disabilities. It replaces a ₹20,000 English-only tool with a free, offline one that runs on a cheap phone.
- **SDG 3: Good Health and Well-being.** A child can say where it hurts (मेरे पेट में दर्द है) to a parent or a doctor.
- **Audience:** non-speaking children (autism, cerebral palsy, Down syndrome, apraxia) in India, and the parents, teachers and therapists who support them.
