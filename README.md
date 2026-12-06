# WALLPLAY

**The room is the game.**

WALLPLAY turns a webcam and a projected wall into a physical, musical and visual playground for children aged 3–10. Jump over lava, run from a cuddly monster, fly with your arms, pop a lagoon of bubbles, copy a dancing star, paint with your hands, train with a ninja owl — or step into the open studios and let movement become music, light and living worlds. Every input is physical. Every frame is local. Nothing is uploaded.

- **Free and open source** (MIT), no accounts, ads, analytics, chat, leaderboards or paid APIs.
- **Local computer vision** using MediaPipe Tasks Vision + Pose Landmarker (Apache-2.0), bundled with the app.
- **Original art and audio** generated procedurally with Canvas 2D and Web Audio. No stock art, emoji graphics or sample packs.
- **Offline-first PWA** — the app, fonts, models, wasm, hashed bundles and pages cache after one successful visit.
- **Projection-first** — a 900-unit logical stage scales from 720p to 4K and unusual aspect ratios.
- **Four kinds of experience** — PLAY (8 games), CREATE (3 open studios), EXPLORE (2 generative worlds) and LAZY (8 sofa-friendly hand worlds).
- **ACTIVE / RELAXED / LAZY energy modes** — automatic posture suggestions for standing, sitting and reclining, with a parent override. Physical games stay physical; lazy worlds never require standing.
- **The live camera is part of the world** — the real face integrated into the original cartoon character head in platform games, and full-screen mirror playgrounds elsewhere, with a parent switch to hide them.
- **A persistent camera preview** — a real live thumbnail with camera status, people/hand counts and hand landmarks, repositionable and resizable for grown-ups. Hand Landmarker gestures can also drive a soft cursor, pinch, palm and pause/back, never mandatory.
- **Movement becomes music** — quantised, scale-safe notes, chords and percussion driven by the body, in the studios and as a subtle layer in every PLAY world.
- **Local two-player collaboration** — stable player slots, duet roles, joint visual compositions, no accounts or servers.
- **A local recording studio** — a grown-up can capture a 20-second audiovisual moment, preview it and download it; nothing is uploaded or stored automatically.
- **Long-play friendly** — Quick (~1 min challenge), Standard, Long (~4 min, default) or Endless rounds that keep the score and restart the world until you stop.
- **8 complete games** plus 8 sofa-friendly LAZY worlds, shared movement detector, game engine, particles, audio and HUD.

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

**CREATE & EXPLORE**

<table>
<tr>
<td><img src="docs/screenshots/home-create.png" alt="Create studios" /></td>
<td><img src="docs/screenshots/garden.png" alt="Music Garden" /></td>
</tr>
<tr>
<td><img src="docs/screenshots/orchestra.png" alt="Body Orchestra" /></td>
<td><img src="docs/screenshots/universe.png" alt="Generative Universe" /></td>
</tr>
<tr>
<td><img src="docs/screenshots/light.png" alt="Light Studio" /></td>
<td><img src="docs/screenshots/sculpture.png" alt="Living Sculpture" /></td>
</tr>
</table>

**LAZY**

<table>
<tr>
<td><img src="docs/screenshots/lazy-home.png" alt="Lazy worlds" /></td>
<td><img src="docs/screenshots/lazy-dream-painter.png" alt="Dream Painter" /></td>
</tr>
<tr>
<td><img src="docs/screenshots/lazy-aquarium.png" alt="Living Aquarium" /></td>
<td><img src="docs/screenshots/lazy-music-dreams.png" alt="Music Dreams" /></td>
</tr>
</table>

_More stills: [PLAY home](docs/screenshots/home.png), [EXPLORE home](docs/screenshots/home-explore.png), [sky](docs/screenshots/sky.png), [Magic Paint](docs/screenshots/paint.png), [results](docs/screenshots/results.png), [Parents' corner](docs/screenshots/parents.png)._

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

## Experience categories

| Category | What it is | Experiences |
|---|---|---|
| **PLAY** | movement challenges with a beginning, objective and celebration | Lava Leaper, Grumble Chase, Sky Hero, Jungle Trek, Bubble Storm, Dance Lab, Magic Paint, Ninja Night |
| **CREATE** | open instruments and studios; no score, no fail | Body Orchestra, Music Garden, Light Studio |
| **EXPLORE** | immersive generative environments with no objective | Generative Universe, Living Sculpture |
| **LAZY** | sofa-friendly hand and upper-body play; no standing, jumping or big movement needed | Dream Painter, Cosmic Touch, Magic Bubbles, Living Aquarium, Cloud Garden, Music Dreams, Magic Mirror, Story Worlds |

## PLAY games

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

## CREATE studios

| World | What happens |
|---|---|
| **Body Orchestra** | Height picks pitch, arm activity drives melody and rhythm, jumps become accents, a wide pose opens a chord. One child can conduct the whole band; a second child becomes the rhythm section. |
| **Music Garden** | Walk up to musical flowers to wake their notes; jump to scatter seeds of sound; stretch to grow chords. Two people can grow the garden together. |
| **Light Studio** | The live mirror becomes luminous canvas. Hands and feet paint neon ribbons; jumping blooms flowers; open arms make a rainbow bridge. Save the artwork locally with adult consent. |

## EXPLORE worlds

- **Generative Universe** — movement grows stars, jumps make supernovas, arms leave constellation trails; two bodies share one sky.
- **Living Sculpture** — a soft symmetrical creature grows above the players; open arms bloom its petals, leans bend it, jumps send a pulse through it, and two players become a duet.

## LAZY worlds

A complete, quiet category for a body that is sitting or reclining. It uses the same camera, player slots, audio engine and renderer — not a separate app.

| World | Gentle interaction |
|---|---|
| **Dream Painter** | A fingertip leaves ribbons of light; a pinch grows a flower. |
| **Cosmic Touch** | Point near stars to wake them, pinch a planet, open a palm for a galaxy ripple. |
| **Magic Bubbles** | Slow hands guide drifting bubbles; pinch one to pop or transform it. |
| **Living Aquarium** | Hands make currents, still hands gather fish, a pinch feeds a spark. |
| **Cloud Garden** | Gather clouds, open palms for rain and flowers, two open hands for a rainbow. |
| **Music Dreams** | Height picks pitch, sideways movement changes the harmonic colour, pinch plays a chord. |
| **Magic Mirror** | The live image becomes glassy echoes and four colour worlds; a palm changes world. |
| **Story Worlds** | A quiet four-chapter story; small gestures wake fireflies, two palms turn the page. |

**Energy modes:** ACTIVE, RELAXED and LAZY. Automatic posture detection suggests LAZY after a person has been seated or reclining for a while, but never changes the mode or interrupts a game on its own. Parents can override the posture in the Parents' corner. Sitting also suppresses accidental jump/run triggers from hip shifts while leaving arms and hands fully usable.

## Live camera modes

Every experience chooses the presentation that suits it:

- **Cartoon body + real face (MODE A+)** — the original illustrated character, clothes, hair, accessories, proportions and animation are preserved; only a live, oval-masked crop of the player’s face is drawn inside the original head. Used in Lava, Grumble, Sky, Jungle, Dance and Ninja. No full-body segmentation and no full-body photographic avatar. If the face is not reliably in frame, the original cartoon face remains.
- **Live player playground (MODE B)** — the full mirrored camera becomes the stage, with game graphics and light layers over it. Used in Bubble Storm, Magic Paint, the CREATE studios and EXPLORE worlds.
- **Illustrated world** — when the camera is hidden or absent, a drawn character takes over. A parent can switch **Live player** off in the Parents' corner at any time.

The live compositor is shared by all experiences (`src/vision/visuals.ts`), so camera capture, mirroring, face cropping and glowing tracked outlines behave consistently. Each player keeps a stable slot; the face crop is smoothed, oval-masked, never stretched and snaps safely on a slot change.

A **persistent live camera thumbnail** sits in the corner of every experience. It is the real video (letterboxed to preserve proportions), with a camera-active dot, detected people and hands, posture/tracking status and optional hand landmarks. Parents can hide it, move it between corners and resize it. It is not a second camera stream.

## Hand gestures

One local MediaPipe Hand Landmarker instance reads up to four hands from the same video element. Gestures are debounced and stateful:

- index point up/down/left/right → move a soft cursor
- open palm → confirm after a short dwell (or grow/rainbow in lazy worlds)
- closed fist → hold to pause
- pinch → select, grab, feed, ignite or play a chord
- release pinch → drop/release
- hand wave → back/cancel
- two open palms → special collaborative gesture

Gestures are optional; keyboard, mouse and the body cursor still work. When hand tracking is unavailable the experiences fall back to pose wrists and larger body movement.

## Movement becomes music

The CREATE studios use a shared body-to-music engine:

- eighth-note quantisation, current key/scale, gentle event cooldowns
- melody from body height, rhythm from the second player, chords from open arms
- jumps as taiko accents, crouches as bass, reaches as bell notes
- motion stored as energy for layers and visuals
- no random noise: every note belongs to the current song

Even the PLAY worlds receive a quiet body-music layer: jumps, crouches, arm-open chords and motion notes that use the world's current scale. It is mixed below the soundtrack.

## Multiplayer

- MediaPipe returns two poses; a `MultiPlayerTracker` keeps stable identities by proximity, handles lost players for a short grace period, and derives per-player height, motion, jump, crouch, reach and lean.
- Stable roles in Body Orchestra (melody / rhythm), Music Garden, Generative Universe, Living Sculpture and Light Studio.
- Bubble Storm shares its colliders between both players; Dance Lab puts a second live dancer on stage.
- No external services — all local and offline.

## Recording & keepsakes

- Pause → **Record a 20s moment**. The clip captures the composited stage (including the camera) and the live sound mix with `canvas.captureStream` + `MediaRecorder`.
- Preview it in a local panel, download it as `.webm`, or discard it. Nothing is uploaded and nothing is stored automatically.
- Magic Paint and Light Studio also export a still artwork PNG. Artwork download is off until an adult enables it.

## How it works

### Input & camera

- `src/vision/camera.ts` — local `getUserMedia`, lighting sampling, mirrored preview, skeleton overlay, disconnect handling.
- `src/vision/pose.ts` — MediaPipe Pose Landmarker in `VIDEO` mode, two poses, CPU inference with masks (GPU fallback). Strictly monotonic timestamps.
- `src/vision/hands.ts` — MediaPipe Hand Landmarker (Apache-2.0), four hands, gesture state machines (point, palm, fist, pinch, wave), debounced player association. Same video element as pose; no second camera stream.
- `src/vision/posture.ts` — standing / seated / reclining estimate with confidence, hysteresis, upper-body-only fallback and a parent override.
- `src/vision/movement.ts` — calibration + temporal smoothing + jump/land, crouch, lean, arms-up/wide, reach, running cadence, motion energy.
- `src/vision/multiplayer.ts` — stable two-player slots, identity matching, per-player movement summaries.
- `src/vision/visuals.ts` — the shared live compositor: full-screen mirror, graded video, face-only crop for cartoon characters, glowing body outlines and a smoothed, unstretched face crop.
- `src/vision/sim.ts` — explicitly labelled keyboard/mouse demo source. Never presented as tracking.

Movement is measured relative to a two-second standing calibration, with forgiving thresholds and hysteresis. Duplicate camera frames are ignored; when tracking is lost the session pauses and auto-resumes when the child returns.

### Game engine

`src/game/session.ts` owns countdown, HUD, pause, tracking-loss, results, score, combos, floating popups, particles and screen shake. Each game implements `start/update/render` and receives a stable `GameHost`. Shared systems: `Fx` particle pools, **procedural AudioEngine**, renderer/stage, persistent settings and progress.

### Rendering

A single canvas with a 900-unit logical height; width expands with any viewport aspect. Device-pixel-ratio-aware backing store capped at 2160p with adaptive quality. All backgrounds, characters, platforms, particles and HUD glyphs are hand-drawn vectors. No sprite sheets, no image-generation APIs.

### Audio

A WebAudio score engine with per-world songs (tempo, scale, chords, bass, pads, arpeggios, drums, ambience), a look-ahead scheduler, synthesised instruments, a shared convolution room and soft echo, and dozens of original sound effects. Movement-to-music uses the current song's scale, quantised eighth notes and cooldowns. Master/music/effects buses run through a compressor; volume changes are ramped. Bubbles play a pentatonic melody as they pop.

### Difficulty and accessibility

- Difficulty Auto/Gentle/Normal/Brave, plus in-game adaptation.
- **World length** Quick (~1 min), Standard (~2 min), Long (~4 min, default) or **Endless** (loops the world and keeps your score until a grown-up stops). Change it from the home-screen pill or Parents' corner.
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
- MediaPipe Pose Landmarker + Hand Landmarker models (Apache-2.0)

Pose tracking prefers GPU with CPU/WASM fallback; full-body segmentation masks are no longer requested. After the first visit the build injects the hashed JS/CSS into the service-worker precache and the model/wasm are cached, so camera play works offline.

### Tests

- Unit tests (17): movement calibration, jump/crouch/arms/lean/reach/running, stable two-player identity through a crossing, posture standing/seated/upper-body/override, hand fallback, math, scoring, RNG.
- Browser smoke: startup, four categories, all 21 cards, safety, camera setup, calibration, demo flow, all PLAY games to completion, open-ended CREATE/EXPLORE sessions, all 8 LAZY worlds, results, save artwork, pause, parent sheet, live-camera toggle, camera preview controls, break, fullscreen, camera denial, tracking loss/recovery, mid-game demo fallback, local recording/preview/download, offline reload, resolutions 720p→4K.
- Vision: the MediaPipe pose test image (`tests/fixtures/pose.jpg`, Apache-2.0) is sent through the real model; both Lite and Full models return 33 landmarks and movement mapping. A CC0 hand photograph is looped through the fake webcam to verify the real Hand Landmarker detects a hand and classifies an open palm. A composite two-person feed verifies two stable player slots and two face crops.
- Camera video is simulated with a fake webcam Y4M built from that test image for the tracking-loss, face-crop, two-player and calibration runs. Physical webcam/projector hardware was not available in the build environment; that limitation is stated in the final report.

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
│  ├─ audio/audio.ts          procedural music, SFX, room/echo, music atoms
│  ├─ vision/                 camera, MediaPipe, movement, multiplayer, live compositor, demo input
│  ├─ render/                 stage, particle pool
│  ├─ art/                    icons, characters, scenery, card art
│  ├─ ui/                     screen templates, attract scene
│  ├─ game/                   engine, types, categories, registry
│  └─ games/                  eight PLAY games + five CREATE/EXPLORE experiences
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

Runtime: original WALLPLAY code (MIT), MediaPipe Tasks Vision, pose and hand models (Apache-2.0), Baloo 2 and Nunito (SIL OFL 1.1). Tooling only: Vite, TypeScript, Vitest, Playwright. No paid services, no telemetry, no CDN at runtime, no API keys. Full audit in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`public/licenses.html`](public/licenses.html).

## Known limitations

- Real physical webcam + projector testing was not possible in this environment. The full pipeline was exercised with a synthetic webcam feed built from MediaPipe's Apache-2.0 pose test image, including calibration, arms-wide detection, tracking loss and recovery.
- Extreme poses, very low light and distant full-body setups can reduce tracking. The games are tuned to stay playable; the setup screen guides positioning.
- Platform games keep the original cartoon body and integrate only an oval-masked face crop. A turned head, extreme occlusion or missing eye/ear landmarks leaves the original cartoon face in place. This is intentionally not described as perfect face tracking.
- Two-player tracking is stable for normal play but can swap roles in extreme crossing/occlusion; the OPEN studios keep a short grace period and re-acquire by proximity.
- All PLAY games remain single-player-first; co-op is strongest in Bubble Storm, Dance's second dancer and the CREATE/EXPLORE studios.
- Portrait phones are supported (scrollable home, stacked setup) but the experience is designed for a 16:9 wall.
- Full-screen behavior and camera permissions are browser-controlled; Safari may require a direct tap before camera start.

## License

MIT — see [`LICENSE`](LICENSE). Original art and audio are part of the source and released under the same licence.
