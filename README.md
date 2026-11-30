# YantraVaani — every machine remembers, every worker is heard

**Voice-first shop-floor app for Indian factories where workers and supervisors don't share a language.**

A migrant operator from Bihar, Odisha, West Bengal or Assam speaks in their own language. YantraVaani turns it into a structured report the Tamil (or English) supervisor reads instantly, speaks the supervisor's reply back in the worker's language, and builds a spoken **memory for every machine** that any worker can ask questions to, by voice.

Theme: **Livelihoods and small business** — Scaler × Flow voice-first hackathon, Round 2.

## Run it (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000** → **Load sample factory** → try it.

No API keys are needed: the app starts and works with the browser's speech engine plus built-in language rules. To turn on full AI mode, copy `.env.example` to `.env` and add a Sarvam AI key (or paste it later in **Admin → AI keys**).

### Sample logins (sample factory)

| Person | Role | Language | PIN |
|---|---|---|---|
| Ramesh Kumar | Worker | Hindi | 1111 |
| Bikash Behera | Worker | Odia | 2222 |
| Rahul Das | Worker | Bengali | 3333 |
| Pranjal Bora | Worker | Assamese | 4444 |
| Selvam R | Senior operator | Tamil | 6666 |
| Murugan S | Supervisor | Tamil | 5555 |
| Factory Admin | Admin | English | 0000 |

**Tip:** open the worker app on a phone (or a narrow browser window) and the supervisor dashboard on a laptop side by side to see reports, alerts and replies move live.

## What it does

### Worker app (mobile, dark, no typing)
- **Log in by tapping your name + 4-digit PIN** — the app speaks to you in your language.
- **Pick a machine or scan its QR sticker**. If the machine has an open safety problem, the app **warns you out loud** before you start.
- **Report** — hold the giant mic and speak: *"Machine 2 ka spindle garam ho gaya, 30 piece reject"*. The app reads it back in your language (*"CNC-2: ज़्यादा गरम, 30 पीस। सही है?"*) and the worker just **says "haan" / "ஆம்" / "হ্যাঁ"** (or taps ✓) — fully hands-free.
- **Ask** — *"Is machine mein kya problem hai?"* → the machine answers by voice from its own memory: open problems, how often it failed this week, senior operators' tips, the last fix.
- **Tip** — senior operators record know-how once (*"run it slowly for 10 minutes after lunch"*); after supervisor approval every worker can hear it in their own language.
- **End shift** — speak a handover; the next worker on that machine hears it first, in *their* language.
- **Safety words** (dhuaan/smoke, aag/fire, gas, spark, haath phasa/hand stuck, current/shock, leak — in Hindi, Tamil, Bengali, Odia, Assamese, English) skip confirmation → full-screen alert for the worker, flashing red + alarm on the dashboard.
- **Supervisor replies** arrive spoken aloud with a vibration.
- **Offline queue** — no network? The recording is saved on the phone and sent automatically when the network returns.
- **Installable PWA** — "Add to Home screen" on Android.

### Supervisor dashboard (desktop, light)
- **Live floor feed** (WebSocket) — every report in the supervisor's chosen language, urgency colour, original words + original audio for checking.
- **One-tap replies** (Coming now / Stop machine / Noted) or **voice reply**, delivered to the worker in their language.
- **Resolve** — the worker is told by voice that the problem is fixed.
- **Repeat offenders** (machines with 3+ reports in 7 days), **auto shift summary**, **tips awaiting approval**, open / critical / resolved / unclear counters.
- **Machine memory page** — full spoken history of each machine.
- **Export log (CSV)** — a real, timestamped maintenance record for audits.
- **QR sticker sheet** — print and stick on machines.

### Admin
Add workers (name, language, PIN), supervisors and machines; paste AI keys; reset to the sample factory.

## How misheard input is handled

| Situation | What YantraVaani does |
|---|---|
| Loud factory noise | Push-to-talk only, browser noise suppression; clips that are too short or empty → *"फिर से बोलिए"* |
| Read-back is wrong | Worker taps **Say again**; after 2 failed tries the raw audio is saved as an **Unclear report** for the supervisor to hear — nothing is lost |
| Machine number missing | *"कौन सी मशीन? नंबर फिर से बोलिए"* — the next answer is joined to the first sentence |
| Machine that doesn't exist | *"मशीन 9 नहीं मिली। कौन सी मशीन?"* |
| Code-mixed speech | English machine words (spindle, coolant, die) are kept; the AI interprets meaning, not exact words |
| Uncertain danger word | Treated as critical — a false alarm is safer than a missed one |
| No network | Saved on the phone, shown as pending, sent automatically later |
| Any translation doubt | Original transcript + original audio are stored with every note |

## Architecture

```
Phone / laptop browser (React PWA)
   │  MediaRecorder audio + browser speech recognition (fallback)
   ▼
Node.js (Express + WebSocket) ── SQLite (node:sqlite, file in Docker volume)
   │
   ├─ Speech-to-text  : Sarvam saaras:v4 (codemix)  ─┐ fallback: browser transcript
   ├─ Understanding   : Sarvam LLM / Gemini (JSON)   ├ fallback: multilingual keyword rules
   ├─ Translation     : Sarvam LLM / Gemini          ├ fallback: per-language templates
   └─ Text-to-speech  : Sarvam bulbul               ─┘ fallback: browser speechSynthesis
```

- `server/src/index.js` — REST API, voice pipeline, WebSocket, QR sheet, CSV export
- `server/src/ai.js` — speech, LLM, rules engine (safety words, issue keywords, spoken numbers in several languages)
- `server/src/lang.js` — spoken phrases and issue labels in 6 languages (used with no AI key)
- `server/src/seed.js` — sample factory
- `client/src/pages/MachineTalk.jsx` — the worker voice screen
- `client/src/pages/Supervisor.jsx` — dashboard

## What it depends on, and what if it gets costly

| Dependency | Used for | If it gets costly or stops |
|---|---|---|
| Sarvam AI | Indian-language STT, TTS, translation, LLM | App falls back automatically to browser speech + rules; Gemini can take over understanding |
| Google Gemini (optional) | Backup understanding/translation | Rules fallback |
| Browser Web Speech API | Free speech in/out | Typed input + sample phrases still work |

## Live link

- **Quick (laptop):** `cloudflared tunnel --url http://localhost:3000` gives an HTTPS link; QR stickers printed from that link work on phones.
- **Permanent:** Render → New → Blueprint → this repo (`render.yaml`). Add `SARVAM_API_KEY` in the Render dashboard. On the free plan the database resets when the service restarts; load the sample factory again from the start page.

## Local development (without Docker)

```bash
cd client && npm install && npm run build && cd ..
cd server && npm install && npm start        # http://localhost:3000
# or, for live client reload: (cd client && npm run dev) → http://localhost:5173
```
Requires Node 22.5+ (uses the built-in `node:sqlite`).

## Notes
- Microphone access needs `localhost` or HTTPS. On a phone, use the live link (HTTPS) or Chrome's "insecure origins treated as secure" flag for your laptop's IP.
- Browser speech recognition is best in Chrome/Android for Hindi, Tamil, Bengali and English. Odia and Assamese work fully with a Sarvam key; without one, the **typed fallback** and sample phrases are available.

Built by **Team Iconic** — *Icons build. Icons impact.*
