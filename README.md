# 🗣️ English Tutor — AI Conversation App

A mobile English learning app for Android built with React + Capacitor. Take short voice lessons with an animated AI teacher who listens to you, explains your mistakes, and follows an A2 → B1 course, or just chat about anything.

---

## Screenshots

<p align="center">
  <img src="media/menu.jpg" width="22%" alt="Home screen with the teacher"/>
  <img src="media/conversation.jpg" width="22%" alt="Lesson: steps, talking teacher and chat"/>
  <img src="media/reminds.jpg" width="22%" alt="Settings: teacher and reminders"/>
</p>

---

## Features

- **Lessons with a teacher** — 60 lessons (A2 → B1), each in 5 short steps: 👋 warm-up → 📖 5 new words → 🧩 one grammar point → 🎭 role-play scene → 💬 free talk. Tap **Next** to skip a step, ask "why?" anytime
- **Mistakes explained** — the teacher corrects real mistakes (✏️) and explains the rule in Russian (💬), one at a time; small slips are ignored
- **Mistake review** — the warm-up brings back a mistake from earlier lessons so you can say it correctly
- **Just talk** — free conversation about anything or from a topic (food, travel, movies…, or 🎲 Surprise me), with the same explanations
- **Easy English** — simple words and short sentences, B1 maximum
- **Animated teacher** — Live2D anime avatar (Natori or Haru) that greets you on the home screen and talks in lessons, with lip sync driven by the system voice's word events, emotions (smiles at praise), looks at you while you speak and "thinks" while waiting. Works offline; can be turned off in Settings or with the 🧑‍🏫 button
- **Voice chat** — hold the mic button to speak, release to send; the teacher answers by voice (Russian explanations are shown, not read aloud)
- **Feedback** — tap Finish for corrections with explanations, useful words and a tip for next time
- **Notification reminders** — configurable daily/weekly reminders to keep your streak going
- **Progress tracking** — history, streak counter, corrections to review

---

## Tech stack

| Layer | Technology |
|---|---|
| UI | React 18 + Vite |
| Mobile | Capacitor 7 (Android) |
| AI chat | Groq API — GPT-OSS 120B, automatic fallback to Qwen 3.8 27B |
| Speech-to-text | Groq Whisper via MediaRecorder Web API |
| Text-to-speech | `@capacitor-community/text-to-speech` |
| Avatar | Live2D Cubism (pixi-live2d-display + PixiJS 6) |
| Storage | localStorage |

---

## Prerequisites

Before you start, install:

1. **Node.js 18+** — [nodejs.org](https://nodejs.org)
2. **Android Studio** — [developer.android.com/studio](https://developer.android.com/studio)
   - During setup, install **Android SDK** (API 33+) and an emulator if needed
3. **Java** — comes bundled with Android Studio (no separate install needed)
4. **Groq API key** — free at [console.groq.com](https://console.groq.com)

---

## Setup

### 1. Clone and install dependencies

```bash
git clone https://github.com/nebula387/english-tutor.git
cd english-tutor
npm install
```

The repo's `.npmrc` sets `legacy-peer-deps=true`: `@capacitor/local-notifications` 8 declares a peer dependency on Capacitor 8, while the app uses Capacitor 7.

### 2. Create `.env` file

Copy `.env.example` to `.env` in the project root and add your key:

```
VITE_GROQ_API_KEY=your_groq_api_key_here
```

The free Groq tier is enough: each model has its own limit (about 1000 requests/day and 8000 tokens/minute). The app tries the models in `src/services/groqService.js` in order and moves to the next one if a model is rate-limited, failing, or retired by Groq. You can put another model first with `VITE_GROQ_MODEL=...`. Current models: `curl https://api.groq.com/openai/v1/models -H "Authorization: Bearer $KEY"`.

### 3. Set JAVA_HOME (Windows)

Open PowerShell and run once:

```powershell
[System.Environment]::SetEnvironmentVariable(
  "JAVA_HOME",
  "C:\Program Files\Android\Android Studio\jbr",
  "User"
)
```

Restart your terminal after this.

---

## Build & install on Android phone

### Option A — automated script (recommended)

Connect your phone via USB with **USB Debugging enabled**, then run:

```powershell
.\build-and-install.ps1
```

This downloads the Live2D assets (first run only), builds the web app, syncs to Android, compiles the APK and copies it to **`EnglishTutor.apk`** in the project root. If a phone is connected over USB, it is also installed. Otherwise the script says so, and you can copy `EnglishTutor.apk` to the phone and install it by hand.

### Option B — manual steps

```powershell
# 1. Build web assets (also downloads the Live2D assets)
npm run build

# 2. Sync to Android
npx cap sync android

# 3. Build APK
cd android
.\gradlew assembleDebug
cd ..

# 4. Install on connected phone
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

Gradle writes the APK to `android/app/build/outputs/apk/debug/app-debug.apk`. The script copies it to `EnglishTutor.apk`, and with the manual steps you need to copy it yourself.

---

## Enable USB Debugging on your phone

1. Go to **Settings → About phone**
2. Tap **Build number** 7 times until developer mode activates
3. Go to **Settings → Developer options**
4. Enable **USB Debugging**
5. Connect phone via USB and tap **Allow** when prompted on the phone

---

## Development (browser)

```bash
npm run dev
```

Opens at `http://localhost:5173`. Voice recording and speech work in Chrome/Edge (hold the mic button); the avatar's lip sync uses the browser's word events there.

---

## Testing on an emulator

- Give the emulator **at least 4 GB RAM**: with 2 GB, Android 15+ images kill the app right after start (`lowmemorykiller` in logcat). Set it in Device Manager, or launch with `emulator -avd <name> -memory 4096`.
- The avatar needs WebGL, which works in the standard emulator.
- Debug the WebView from desktop Chrome at `chrome://inspect`. Note that DevTools screenshots don't show the WebGL avatar, so use `adb exec-out screencap -p > screen.png`.

---

## Project structure

```
src/
  screens/
    TopicSelect.jsx   # Home: teacher, next lesson, free chat topics
    PlanSelect.jsx    # All 60 lessons (all open)
    Lesson.jsx        # Lesson / chat screen: steps, avatar, voice
    Summary.jsx       # Feedback after a lesson
    Progress.jsx      # Stats, history, corrections to review
    Settings.jsx      # Teacher avatar + reminders
  services/
    groqService.js          # Groq API: teacher prompt, model fallback, Whisper
    lessonFlow.js           # The 5 lesson steps and when to move on
    curriculumService.js    # 60 lessons × 5 words + lesson progress
    grammar.js              # One grammar point per lesson
    topics.js               # Starting topics for "Just talk"
    speechService.js        # Recording, TTS, speech events for lip sync
    lipSync.js              # Text + word events → mouth shapes
    avatarSettings.js       # Live2D models, framing, saved choice
    progressService.js      # Session history (localStorage)
    notificationService.js  # Local notification scheduling
  components/
    TeacherAvatar.jsx # Avatar component (loads Live2D on demand)
    live2dStage.js    # PixiJS + Live2D rendering
    VoiceButton.jsx   # Hold-to-speak mic button
    ChatMessage.jsx   # Chat bubble with ✏️ corrections and 💬 explanations
scripts/
  fetch-live2d.mjs    # Downloads Cubism Core + models into public/live2d/
```

---

## Live2D assets

The Cubism Core runtime and the two sample models are **not stored in git**. `npm run build` / `npm run dev` download them into `public/live2d/` automatically (or run `npm run live2d`). `build-and-install.ps1` uses `npm run build`, so it does this too.

- Cubism Core — [Live2D Proprietary Software License](https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html)
- Natori and Haru models — [Live2D Free Material License](https://www.live2d.com/eula/live2d-free-material-license-agreement_en.html)

Fine for personal use. Publishing the app commercially may require a Cubism SDK Release License — check Live2D's terms first.
