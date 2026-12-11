# FormFit: AI Gym Coach (IAT 111 final project)

**Status: Day 3 (AI + motivation). All features are built.** Day 4 is for bug fixes, accuracy testing and the demo.

## What's in Day 3

- **Welcome + disclaimer** on first launch, then **onboarding** (name, age range, experience, goal, days/week, minutes, equipment, injuries, coach personality)
- **AI weekly plan** from Claude (`POST /api/plan`). It's checked with Zod plus every rule in the spec, the AI gets one retry with the problems listed, and otherwise the app falls back to a built-in beginner plan, so it **always** returns a valid plan.
- **Weekly plan screen** (today highlighted)
- **AI coach summary** after each workout (`POST /api/summary`), in Hype or Roast style, with a built-in fallback
- **Points** (+10 good rep, +4 rep with issue, +50 for completing today's planned workout, once per day), **streak** (rest days don't break it, missing a planned day resets it), **level** (every 500 points), plus one confetti burst
- **Home dashboard:** today's workout or "Rest day", Start Workout, streak 🔥, points, level bar, last 5 workouts. Saying "start" on Home begins the workout if the mic was already allowed.
- **Settings:** coach mode, voice on/off, **Test Mode** toggle (shows Test Mode, the quick test workout and practice buttons on Home), edit profile (makes a new plan), reset all data

## What's in Day 2

- **Full workout flow:** permission screen → camera setup (diagram + "full body visible" check, auto-starts after 2 s or when you say "start") → sets with rep counter → rest timer → next exercise → summary
- **Voice commands** (Chrome's Web Speech API): start, pause/stop, resume/continue, next, skip rest, how many, how's my form, hype mode / roast mode, end workout. There's a 🎤 **Tap to talk** button as a fallback.
- **Coach voice:** ElevenLabs through `/api/tts`, falling back to the browser's built-in voice when there's no key or the request fails. Numbers 1–20 are pre-downloaded when a workout starts, and every line is cached after the first time.
- **Hype / Roast** phrase banks (`src/voice/phrases.ts`), with 5 variations of every cue
- Cue rules: max 1 cue / 3 s, no repeat within 8 s, rep counts always spoken, "two more" push line, encouragement every 3 clean reps
- Basic summary (reps, form score, most common mistake). Each workout is saved to history.
- Home has two built-in workouts: the normal one, and a **Quick test** (3 reps, 15 s rest) for checking the flow fast.

## What's in Day 1

- A camera screen with the MediaPipe pose skeleton drawn on top. Green joints are fine and red joints have a form problem.
- Rep counting and form checks for **squat, push-up and bicep curl** (side view)
- On-screen text cues (throttled: max 1 every 3 s, no repeat within 8 s)
- **Test Mode** for the accuracy study, with CSV export
- All video is processed on the device. Nothing is uploaded.

## Setup

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install          # also copies MediaPipe's wasm files into public/mediapipe
npm run dev          # http://localhost:5173 on your laptop (webcam works on localhost)
npm test             # unit tests for the angle maths and rep counter
```

### API keys (`.env`)

Copy `.env.example` to a new file called `.env` in the same folder, then fill in:

- `ANTHROPIC_API_KEY`: from console.anthropic.com → **API Keys** (the account needs a little credit; plans and summaries cost a fraction of a cent each)
- `ANTHROPIC_MODEL`: leave as `claude-haiku-5-5`
- `ELEVENLABS_API_KEY`: on elevenlabs.io, go to your profile → **API Keys**
- `ELEVENLABS_VOICE_ID`: on elevenlabs.io, open **Voices**, pick a voice and copy its ID

Restart `npm run dev` after editing `.env`. **Never commit `.env`** (it's already in `.gitignore`).
If you leave out a key, that feature uses its built-in fallback (starter plan, template summary, browser voice), so the app always works.

`/api/*` works locally because `vite.config.ts` includes a small plugin that runs the `api/` files. (`npm run preview` doesn't run them.)

### Testing on a phone (same Wi-Fi)

Phones only allow the camera on **HTTPS**, so use:

```bash
npm run dev:phone
```

Open the `https://192.168.x.x:5173` "Network" address it prints in **Chrome on Android**. Chrome will warn that the certificate isn't trusted (it's self-signed). Tap **Advanced → Proceed**.

If that's a hassle, deploy to Vercel (below) and use the real HTTPS link instead.

### Deploy to Vercel

1. Push this folder to a GitHub repo.
2. On vercel.com: **Add New → Project → import the repo**. Vercel detects Vite automatically (build `npm run build`, output `dist`).
3. Deploy, then open the `https://….vercel.app` link on your phone.

4. Add the same keys under **Project → Settings → Environment Variables**, then **Redeploy**.

If this project is in a subfolder of your repo, set **Root Directory** to that folder (e.g. `formfit`) when importing.

## Folder guide

| Path | What it does |
|---|---|
| `src/exercises/` | **One config file per exercise** (`squat.ts`, `pushup.ts`, `bicepCurl.ts`). All thresholds live here, so tune them during testing. `types.ts` explains each field; `index.ts` registers them. |
| `src/pose/angles.ts` | Angle maths: joint angles, lean from vertical, hip-above/below-line, moving-average smoother |
| `src/pose/PoseAnalyzer.ts` | Picks the more visible body side, skips low-visibility frames (< 0.6), converts to pixels, smooths angles over 5 frames |
| `src/pose/RepCounter.ts` | The rep state machine with hysteresis plus per-rep form scoring (read the comment at the top) |
| `src/pose/CueThrottle.ts` | Stops cues from coming too often or repeating |
| `src/pose/usePoseSession.ts` | React hook that connects the pieces above for a screen |
| `src/pose/detector.ts` | Loads the MediaPipe "lite" model (GPU, falls back to CPU) |
| `src/pose/drawSkeleton.ts` | Draws the green/red skeleton |
| `src/components/CameraView.tsx` | Opens the camera and runs the detection loop. Has a flip-camera button. |
| `src/screens/` | Home (temporary), Workout, Summary, Practice and Test Mode screens |
| `src/components/WorkoutOverlays.tsx` | Camera-setup sheet + diagram, rest timer, paused card, mic button |
| `src/state/workout.ts` | Workout shape (`PlannedExercise`) + the two built-in workouts |
| `src/voice/phrases.ts` | Hype/Roast phrase banks. Edit freely, but keep Roast about effort/form only. |
| `src/voice/coach.ts` | Picks phrases, applies the cue rules, shows + speaks them |
| `src/voice/speaker.ts` | Coach voice: ElevenLabs → browser fallback, caching, "is the coach talking?" |
| `src/voice/commands.ts` | Loose matching of what you said → a command (tested in `commands.test.ts`) |
| `src/voice/useVoiceCommands.ts` | Always-on listening with auto-restart; ignores the coach's own voice |
| `api/tts.ts` | Server function: forwards text to ElevenLabs with the secret key |
| `api/plan.ts` | Server function: asks Claude for the weekly plan, validates, retries once, falls back |
| `api/summary.ts` | Server function: asks Claude for the 2–4 sentence coach summary |
| `server/llm.ts` | **The only file that talks to the AI.** To switch to Gemini, rewrite `askModel` in this file. |
| `server/planSchema.ts` | Zod schemas for the plan and the onboarding profile |
| `shared/plan.ts` | Plan/profile types, the rule checker, the built-in fallback plan (used by browser + server) |
| `src/state/progress.ts` | Points, streak and level maths (all worked out from workout history) |
| `src/state/aiClient.ts` | Browser side of the AI calls, with fallbacks |
| `src/screens/` | Welcome, Onboarding, Home, Plan, Workout, Summary, Settings, Practice, Test Mode |
| `src/state/storage.ts` | localStorage under the key `formfit_v1`. Recovers from corrupted data. |
| `src/state/testStats.ts` | Test Mode accuracy maths and CSV export |

## How to tune thresholds

Open the exercise file, e.g. `src/exercises/squat.ts`:

- `motion.endAbove`: the angle that counts as standing/at rest (squat 160°)
- `motion.startBelow`: below this, a rep has started (squat 140°)
- `motion.peakBelow`: below this, the rep was deep enough (squat 100°)
- each `checks[].isBad`: e.g. `(v) => v > 45` for chest lean

Save the file and the page reloads with the new numbers.

## Two behaviours to know about

1. **Shallow and partial reps are still counted, but labelled as bad** ("Too shallow", "Not low enough", "Partial rep"). Without this, a bad rep would be invisible to Test Mode.
2. **Bicep curl "didn't extend back past 150°"** gets flagged on the *next* rep. The app can only tell you didn't fully straighten your arm once you start curling again. As a result, it never flags the last rep of a set for this.

## Day 2 notes

- **Voice and privacy:** Chrome's speech recognition sends **microphone audio** to Google to turn it into text. Camera video still never leaves the device. Mention this in the report's privacy section.
- **Android Chrome** sometimes stops listening after a while (you may hear a little beep when it restarts). If the mic button turns grey, tap it to start listening again.
- **ElevenLabs credits:** every *new* line costs characters. The free tier is enough for testing; repeated lines are cached for the session.
- **Push-up setup:** the set can auto-start while you're still standing (you're already "visible"). If you bend your arms a lot while getting down, that can count as a rep. Easiest fix: say "pause", get into the plank, then say "resume".

## Day 3 notes

- **Points, streak and level are calculated from your workout history**, not stored as separate numbers. That's why they survive a refresh and can't get out of sync.
- **Streak details:** only the *planned* workout counts, and it has to be completed (every set). Bonus workouts on rest days, the quick test workout and workouts ended early earn rep points but don't affect the streak or the +50 bonus. Today isn't counted as "missed" until the day is over.
- **"Never more than 2 workout days in a row"** is checked within Monday–Sunday. With 5 days a week, Sunday → Monday can't avoid it, so the week doesn't wrap around.
- **Editing your profile in Settings creates a new plan.** The streak only looks at days since the newest plan was made.
- **Tests:** `npm test` runs 154 tests, including `/api/plan` with a fake model (valid reply, invalid then fixed, invalid twice → fallback, no key).
