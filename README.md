<p align="center">
  <img src="public/icon-512.png" alt="SuaraAI logo" width="140" />
</p>

<h1 align="center">SuaraAI</h1>

<p align="center">
  A two-way Malaysian Sign Language interpreter in the browser<br />
  <a href="https://suaraai-604535116312.asia-southeast1.run.app"><strong>Open the live app →</strong></a>
</p>

**SuaraAI** lets a Deaf person sign in **Bahasa Isyarat Malaysia (BIM)** and be heard in
**Bahasa Melayu, English, 中文 or தமிழ்**. The hearing person types back, and a **3D avatar
signs the reply in BIM grammar**. It runs in any modern browser, with no app install.

It builds on the **iSuara** (BIM) and **kotoSay** (JSL + MSL) Android apps, rebuilt for the web and
for Malaysia.

## Try it

1. Open **https://suaraai-604535116312.asia-southeast1.run.app** on a laptop or phone and allow the camera.
2. **Sign → Voice:** sign BIM words in front of the camera (for example *POLIS · ANAK · HILANG*) and
   pause for 2 seconds. No signer to hand? Tap **Balai polis** or **Klinik** to play a scripted scene.
3. **Text → Sign:** open the second tab, type a sentence in BM, English, 中文 or தமிழ், or tap a
   phrase such as *"Kenapa awak datang ke hospital hari ini?"*, and watch the avatar sign it.
4. Change the output language with the **MS / EN / 中 / த** chip.

## Why it matters

Malaysia has about **44,000 Deaf and hard-of-hearing people** but only around **60 certified BIM
interpreters**. An interpreter costs up to **RM150 an hour** and is often booked days ahead, so at
the clinic counter, the police station or the bank, most Deaf Malaysians are left writing notes in
Malay, which is a second language with a different grammar from BIM (figures from the iSuara project's user
research).

## How it works

| Step | Where it runs | Technology |
|---|---|---|
| Hand + body tracking (75 keypoints) | On the device | **MediaPipe** Tasks Vision (WASM) |
| BIM sign recognition (98 signs, BiLSTM) | On the device | **TensorFlow** model, run with **LiteRT.js** |
| Facial expression (emotion) | On the device | EfficientNet ONNX, onnxruntime-web |
| Glosses → sentence in 4 languages | Server (Cloud Run) | **Gemini API**: 3 Gemini models interpret, a Gemini judge picks one |
| Emotional voice | Server (Cloud Run) | **Gemini TTS**, falls back to the browser voice |
| Sentence → BIM sign order | Server (Cloud Run) | **Gemini API** with BIM grammar rules |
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

## Deploy to Google Cloud Run

Open [Google Cloud Shell](https://shell.cloud.google.com) and run:

```bash
git clone https://github.com/Chee613/SuaraAI.git && cd SuaraAI && bash deploy.sh
```

The script asks for your project ID and Gemini API key (hidden), enables Cloud Run and Cloud Build, and
prints the live `run.app` URL. It scales to zero when idle. To run the same container yourself:
`docker build -t suaraai . && docker run -p 8080:8080 -e GEMINI_API_KEY=... suaraai`.

The repo also deploys on Vercel as-is (`vercel.json`). Never prefix the key with `VITE_`.

## Credits

Built solo by [Chee613](https://github.com/Chee613) at the DevFest George Town 2026 Vibe Coding Lounge, on top of
the iSuara and kotoSay apps.
