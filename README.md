# WALLPLAY

**The room is the game.**

WALLPLAY turns a webcam and a projected wall into a whole-body playground for children aged 3–10. Jump over lava, run from a cuddly monster, fly with your arms, pop a lagoon of bubbles, copy a dancing star, paint with your hands and train with a ninja owl. Every input is physical. Every frame is local. Nothing is uploaded.

- **Free and open source** (MIT), no accounts, ads, analytics, chat, leaderboards or paid APIs.
- **Local computer vision** using MediaPipe Tasks Vision + Pose Landmarker (Apache-2.0), bundled with the app.
- **Original art and audio** generated procedurally with Canvas 2D and Web Audio. No stock art, emoji graphics or sample packs.
- **Offline-first PWA** — the app, fonts, model and wasm runtime cache after the first visit.
- **Projection-first** — a 900-unit logical stage scales from 720p to 4K and unusual aspect ratios.
- **8 complete games**, shared movement detector, shared game engine, shared particles, audio and HUD.

![WALLPLAY home](docs/screenshots/home.png)

<table>
<tr>
<td><img src="docs/screenshots/bubbles.png" alt="Bubble Storm" /></td>
<td><img src="docs/screenshots/dance.png" alt="Dance Lab" /></td>
</tr>
<tr>
<td><img src="docs/screenshots/lava.png" alt="Lava Leaper" /></td>
<td><img src="docs/screenshots/ninja.png" alt="Ninja Night" /></td>
</tr>
</table>

_More stills: [sky](docs/screenshots/sky.png), [Magic Paint](docs/screenshots/paint.png), [results](docs/screenshots/results.png), [Parents' corner](docs/screenshots/parents.png)._

## Play

> **Live:** [wallplay-ruddy.vercel.app](https://wallplay-ruddy.vercel.app)
> **Source:** [github.com/blamelas/wallplay](https://github.com/blamelas/wallplay)

Open the page, tap once for sound, pick a world, allow the camera, stand tall for two seconds and try a jump. Or choose **Demo controls** — a keyboard and mouse stand-in, clearly labelled as not camera tracking.

### Requirements

A recent Chrome, Edge, Firefox or Safari with WebGL/WebAssembly, a webcam and a screen or projector. A laptop from the last few years is enough. No account, install or payment.

### Room setup

1. Clear the floor two big steps from the wall.
2. Put the camera at roughly chest height so head and feet are both visible.
3. Project or mirror the browser; press the fullscreen icon (or `F`).
4. Stand tall for two seconds, then try a jump, crouch, lean and arms-up.
5. A grown-up can hold the pause button (top-right) or press `Esc` at any time.

## Games

| # | World | Physical verbs |
|---|-------|----------------|
| 01 | **Lava Leaper** | jump, stretch up for the sky path, crouch under fire jets |
| 02 | **Grumble Chase** | run in place, jump gumdrops, duck candy vines |
| 03 | **Sky Hero** | arms wide to soar, stretch up to climb, crouch to dive, lean |
| 04 | **Jungle Trek** | jump logs, duck vines, reach fruit, lean at forks |
| 05 | **Bubble Storm** | pop with hands, head and feet; combos play a melody |
| 06 | **Dance Lab** | arms up/wide, crouch, lean, reach, groove |
| 07 | **Magic Paint** | paint ribbons with hands/feet, rainbow bridge, jump blooms |
| 08 | **Ninja Night** | jump, duck, reach, lean on Sensei Owl's cues |

Each game has its own illustrated environment, palette, music, ambience, sound palette, HUD and end celebration. There are no lives or game-over states: misses produce a giggle, a soft sound and a way back in.

## How it works

### Input

- `src/vision/camera.ts` — local `getUserMedia`, lighting sampling, mirrored preview, skeleton overlay, disconnect handling.
- `src/vision/pose.ts` — MediaPipe Pose Landmarker in `VIDEO` mode, two poses, GPU with CPU fallback. Strictly monotonic timestamps.
- `src/vision/movement.ts` — calibration + temporal smoothing + jump/land, crouch, lean, arms-up/wide, reach, running cadence, motion energy, secondary player.
- `src/vision/sim.ts` — explicitly labelled keyboard/mouse demo source. Never presented as tracking.

Movement is measured relative to a two-second standing calibration, with forgiving thresholds and hysteresis. Duplicate camera frames are ignored; when tracking is lost the session pauses and auto-resumes when the child returns.

### Game engine

`src/game/session.ts` owns countdown, HUD, pause, tracking-loss, results, score, combos, floating popups, particles and screen shake. Each game implements `start/update/render` and receives a stable `GameHost`. Shared systems: `Fx` particle pools, **procedural AudioEngine**, renderer/stage, persistent settings and progress.

### Rendering

A single canvas with a 900-unit logical height; width expands with any viewport aspect. Device-pixel-ratio-aware backing store capped at 2160p with adaptive quality. All backgrounds, characters, platforms, particles and HUD glyphs are hand-drawn vectors. No sprite sheets, no image-generation APIs.

### Audio

A small WebAudio score engine with per-world songs (tempo, scale, chords, bass, pads, arpeggios, drums, ambience), a look-ahead scheduler, synthesised instruments and dozens of original sound effects. Master/music/effects buses run through a compressor; volume changes are ramped. Bubbles play a pentatonic melody as they pop.

### Difficulty and accessibility

- Difficulty Auto/Gentle/Normal/Brave, plus in-game adaptation.
- Session length with a gentle stretch break.
- Calm mode reduces flashes, particles and fast motion; system reduced-motion is respected.
- Big targets, high contrast, no reading required in gameplay, keyboard and body-cursor navigation on the world picker, ARIA labels, focus-visible outlines.
- Parent corner for sound, difficulty, display, camera and local data.

### Privacy & safety

- Camera frames are processed in the tab and never uploaded, recorded or stored.
- No accounts, analytics, tracking cookies, ads, chat, public leaderboards, social integrations or payments.
- No third-party runtime requests: fonts, models, wasm and code are same-origin.
- Progress and settings live in `localStorage` only. Artwork download is off until a grown-up enables it.
- Safety checklist before first play, projector-safe UI edges, overscan setting, no harsh flashing, gentle breaks.

## Development

```bash
npm install
npm run dev        # http://127.0.0.1:5199
npm test           # unit tests (Vitest)
npm run build      # TypeScript + Vite production build
npm run preview    # production preview on :5200
npm run assets:wasm # copy MediaPipe wasm runtime from node_modules
```

The app is static. `dist/` can be hosted anywhere; `vercel.json` adds security headers, MIME types and cache policy for Vercel.

### Vision model & wasm

Bundled locally in `public/models` and `public/wasm`:

- `pose_landmarker_lite.task` (default; faster)
- `pose_landmarker_full.task` (sharper; parent setting)
- MediaPipe wasm loader + binary (Apache-2.0)

After the first visit the model/wasm are warmed and cached by the service worker; camera play works offline.

### Tests

- Unit tests: movement calibration, jump/crouch/arms/lean, math, scoring, RNG.
- Browser smoke: startup, eight cards, safety, camera setup, calibration, demo flow, all eight games to completion, results, save artwork, pause, parent sheet, break, fullscreen, camera denial, tracking loss/recovery, mid-game demo fallback, offline reload, resolutions 720p→4K.
- Vision: the MediaPipe pose test image (`tests/fixtures/pose.jpg`, Apache-2.0) is sent through the real model in the browser; both Lite and Full models return 33 landmarks and movement maps to `armsWide`.
- Camera video is simulated with a fake webcam Y4M built from that test image for the tracking-loss and calibration runs. Physical webcam/projector hardware was not available in the build environment; that limitation is stated in the final report.

See [`docs/DESIGN.md`](docs/DESIGN.md), [`docs/TESTING.md`](docs/TESTING.md) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## Repository structure

```
.
├─ index.html                 app shell
├─ src/
│  ├─ main.ts                 boot + debug API
│  ├─ app.ts                  screens, camera lifecycle, settings, sessions
│  ├─ style.css               design system + responsive/large-screen rules
│  ├─ core/                   math, rng, storage
│  ├─ audio/audio.ts          procedural music + SFX
│  ├─ vision/                 camera, MediaPipe, movement, demo input
│  ├─ render/                 stage, particle pool
│  ├─ art/                    icons, characters, scenery, card art
│  ├─ ui/                     screen templates, attract scene
│  ├─ game/                   engine, types, metadata, registry
│  └─ games/                  eight games
├─ public/
│  ├─ models/                 local pose models
│  ├─ wasm/                   local MediaPipe runtime
│  ├─ fonts/                  Baloo 2 + Nunito (OFL)
│  ├─ icons/                  original PWA icons
│  ├─ sw.js                   offline cache
│  ├─ licenses.html/docs.html licence + how-it-works pages
│  └─ manifest.webmanifest
├─ tests/                     unit + browser QA scripts, pose fixture
├─ docs/                      design + testing notes + screenshots
├─ scripts/copy-wasm.mjs
├─ vercel.json
└─ LICENSE / THIRD_PARTY_NOTICES.md
```

## FOSS

Runtime: original WALLPLAY code (MIT), MediaPipe Tasks Vision and pose models (Apache-2.0), Baloo 2 and Nunito (SIL OFL 1.1). Tooling only: Vite, TypeScript, Vitest, Playwright. No paid services, no telemetry, no CDN at runtime, no API keys. Full audit in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`public/licenses.html`](public/licenses.html).

## Known limitations

- Real physical webcam + projector testing was not possible in this environment. The full pipeline was exercised with a synthetic webcam feed built from MediaPipe's Apache-2.0 pose test image, including calibration, arms-wide detection, tracking loss and recovery.
- Extreme poses, very low light and distant full-body setups can reduce tracking. The games are tuned to stay playable; the setup screen guides positioning.
- Co-op pose detection is available in the input layer (two poses) and used by Bubble Storm's glow body; all games remain single-player-first.
- Portrait phones are supported (scrollable home, stacked setup) but the experience is designed for a 16:9 wall.
- Full-screen behavior and camera permissions are browser-controlled; Safari may require a direct tap before camera start.

## License

MIT — see [`LICENSE`](LICENSE). Original art and audio are part of the source and released under the same licence.
