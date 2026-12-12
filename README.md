<p align="center">
  <img src="public/icon-512.png" alt="SuaraAI logo" width="140" />
</p>

<h1 align="center">SuaraAI</h1>

<p align="center">
  A two-way Malaysian Sign Language interpreter in the browser<br />
  <a href="https://devfest-georgetown-suaraai.vercel.app"><strong>Open the live app →</strong></a>
</p>

**SuaraAI** lets a Deaf person sign in **Bahasa Isyarat Malaysia (BIM)** and be heard in
**Bahasa Melayu, English, 中文 or தமிழ்**. The hearing person types back, and a **3D avatar
signs the reply in BIM grammar**. It runs in any modern browser, with no app install.

It is the web edition of our Android apps **iSuara** (BIM) and **kotoSay** (JSL + MSL), rebuilt for
the web and for Malaysia.

## Try it

1. Open **https://devfest-georgetown-suaraai.vercel.app** on a laptop or phone and allow the camera.
2. **Sign → Voice:** sign BIM words in front of the camera (for example *POLIS · ANAK · HILANG*) and
   pause for 2 seconds. No signer to hand? Tap **Balai polis** or **Klinik** to play a scripted scene.
3. **Text → Sign:** open the second tab, type a sentence in BM, English, 中文 or தமிழ், or tap a
   phrase such as *"Kenapa awak datang ke hospital hari ini?"*, and watch the avatar sign it.
4. Change the output language with the **MS / EN / 中 / த** chip.

## Why it matters

Malaysia has about **44,000 Deaf and hard-of-hearing people** but only around **60 certified BIM
interpreters**. An interpreter costs up to **RM150 an hour** and is often booked days ahead, so at
the clinic counter, the police station or the bank, most Deaf Malaysians are left writing notes in
Malay, which is a second language with a different grammar from BIM (figures from our iSuara user
research).

## How it works

| Step | Where it runs | Technology |
|---|---|---|
| Hand + body tracking (75 keypoints) | On the device | **MediaPipe** Tasks Vision (WASM) |
| BIM sign recognition (98 signs, BiLSTM) | On the device | **TensorFlow** model, run with **LiteRT.js** |
| Facial expression (emotion) | On the device | EfficientNet ONNX, onnxruntime-web |
| Glosses → sentence in 4 languages | Vercel function | **Gemini API**: 3 Gemini models interpret, a Gemini judge picks one |
| Emotional voice | Vercel function | **Gemini TTS**, falls back to the browser voice |
| Sentence → BIM sign order | Vercel function | **Gemini API** with BIM grammar rules |
| 3D signing avatar | On the device | three.js, motion-captured BIM clips |

Video, landmarks and the face never leave the device. Only the recognised words (for example
`["Polis","Anak","Hilang"]`) and the detected emotion are sent to Gemini.

## Run locally

```bash
npm install
cp .env.example .env    # add GEMINI_API_KEY (from Google AI Studio)
npm run dev             # http://localhost:5173, serves the api/ functions too
```

Without a key everything still runs: sign recognition, avatar and voice work, translation falls back to
the raw signs, and the avatar uses an offline BIM phrasebook.

## Deploy

Import the repo into Vercel (the `vercel.json` sets everything up), then add `GEMINI_API_KEY`
under **Settings → Environment Variables** and redeploy. Never prefix the key with `VITE_`.

## Credits

Built by team **sudo rm -rf /** from the iSuara and kotoSay projects.
