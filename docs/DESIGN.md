# WALLPLAY — creative & technical design

## 1. The idea

A living-room wall becomes a storybook world. The child is not controlling an avatar with a mouse; their body *is* the main character. The design brief was to make a physical playground that a three-year-old can start without reading and a ten-year-old still finds challenging.

The experience is built on three commitments:

1. **Movement first.** Every game is designed around real body verbs — jump, crouch, lean, reach, run in place, spread arms, dance. Hand gestures alone would not create the playground feeling.
2. **No failure states.** A missed jump, a bump or a lost camera becomes a giggle, a soft sound and a way back in. Difficulty adapts. There are no lives, timers that shame, or game-over screens.
3. **A wall, not a phone.** Huge silhouettes, high contrast, a 900-unit logical stage, 720p → 4K, safe edges for projector overscan, and a UI that reads from across a room.

## 2. Art direction

**“Hand-printed storybook arcade.”** Deep plum night, warm paper cream, apricot sunlight, coral, mint and gold. Shapes are thick, rounded and organic; outlines are dark plum; silhouettes are designed to be recognised from several metres away. The world is lit like a picture book at bedtime, not like a corporate dashboard.

- **Mascots:** Pip (a moon-faced cloud with a star antenna) hosts menus and pauses; the Lantern Kid (cream head, coral scarf, teal explorer suit) is the player; Grumble is a fuzzy purple hug-monster; Momo is a five-pointed dance star; Sensei Owl trains ninjas.
- **Texture:** subtle paper grain, layered vignettes, glowing embers, stars and fireflies instead of flat gradients.
- **Typography:** Baloo 2 (SIL OFL) for chunky display; Nunito (SIL OFL) for labels and parent copy. Self-hosted, no CDN.
- **Originality rules:** no emoji as game graphics, no stock illustrations, no AI image APIs, no generic SaaS gradients, no placeholder art. Every character and prop is drawn in code.

### World identities

| World | Palette / atmosphere | Signature visual |
|---|---|---|
| Lava Leaper | obsidian plum, molten coral/gold, ember ash | floating cracked stones over a breathing lava tide, fire geysers |
| Grumble Chase | peach sunset, candy pink, mint meadow | lollipop trees, gumdrop rocks, a hugging monster |
| Sky Hero | apricot → lavender → indigo sunset, star sea | flowing cape, floating islands, golden rings, storm clouds with faces |
| Jungle Trek | emerald canopy, gold light shafts, cyan fireflies | layered trunks, waterfall, temple at the end, animal audience |
| Bubble Storm | deep teal lagoon, iridescent pearls, coral silhouettes | body-lit bubble physics, musical pops, caustic light |
| Dance Lab | midnight prism, magenta curtains, gold spotlights | star-headed Momo, checker stage, silhouette forest crowd |
| Magic Paint | warm paper, coral/teal/gold ribbons | botanical border, ink blooms, rainbow bridge between hands |
| Ninja Night | indigo, paper-lantern gold, plum torii | bamboo, moon, Sensei Owl's fan, rolling stars |

### Motion language

- Squash and stretch, never linear: `easeOutBack` for arrivals, `easeOutElastic` for celebrations, damped springs for camera/lean.
- Every jump has dust; every landing has a burst and a small screen shake; every collectible has a trail; every transition has a soft shape wipe or a scale/fade.
- The world keeps breathing while idle: lava pulses, fireflies drift, curtains sway, stars twinkle, light beams rotate.
- Calm mode and `prefers-reduced-motion` cut particles, flashes, shake and fast animation.

## 3. Sound identity

Everything is synthesized at runtime with Web Audio — no samples, no licences to clear.

- **Palette:** warm marimba, glass bells, rubbery pizzicato, airy pads, wooden percussion, sub bass, breathy noise, playful chirps. A DynamicsCompressor keeps peaks tame; volume changes are ramped.
- **Per-world songs:** tempo, scale, chord progression, bass timbre, pad, arpeggio, drum pattern and ambience all change per world. The scheduler looks ahead 180 ms so the music never stutters.
- **Reactive:** body motion feeds the music energy, adding percussion layers and melodic answers. Bubble pops choose the next note of a pentatonic melody; combos build chords.
- **Interaction sounds:** jump, land, pop, coin, star, whoosh, splash, giggle, bonk, shuriken, paint, roar, fanfare, drum. Sounds are short, soft-edged and never sudden or harsh.
- **Ambience:** night air, fire crackle, wind, jungle birds, water drops, sparkle.
- **Mixers:** master, music and effects buses; mute; parent-friendly sliders.

## 4. Game design

### Lava Leaper
A sequence of floating stones with branching high paths. The child jumps to the next stone; arms-up plus jump chooses a higher reward path; crouch dodges fire jets; leaning and waiting is gently discouraged by a rising lava tide. There is an auto-rescue hop, never a death. Score from landings, combos, sky-path bonuses and embers.

### Grumble Chase
An auto-runner where running in place (or motion energy) is the throttle. Gumdrops are jumped, candy vines are ducked, berries are collected. If Grumble catches up, he hugs — a comic reset, not a failure. Distance and dodges score. A picnic flag marks the finish.

### Sky Hero
Posture-driven flight: arms wide provides lift, arms up climbs, crouch dives, lean steers. Collect stars, thread rings, avoid grumpy storm clouds. Three sky stages change the palette. The cape and islands are the visual signature.

### Jungle Trek
An exploratory auto-runner: jump logs, duck vines, reach golden fruit above the head, choose a river or canopy fork by leaning. Fireflies and layered canopy create wonder; the hidden temple is the finish.

### Bubble Storm
A full-body contact game. Head, hands, hips and feet are circle colliders; bubbles use buoyant, wobbling physics. Golden, rainbow and giant bubbles add surprise; giant bubbles split. Each pop sends a note into a pentatonic melody, with combo chords. Two detected bodies can glow together.

### Dance Lab
Momo demonstrates a pose for two beats, then the child copies it for four. Match detection is tolerant and time-integrated; holding the shape fills a ring. Three rounds increase tempo and pose variety. The crowd of forest animals claps on the beat.

### Magic Paint
A giant paper canvas. Hands draw ribbons, feet stamp pigment, jumping grows a flower, open arms build a rainbow bridge. Colour drifts through a curated palette. The finished piece can be downloaded with explicit parent consent.

### Ninja Night
Sensei Owl throws waves at three heights and a wind swipe. Jump the rolling stars, duck the bamboo, reach the lanterns, lean away from the wind. Large cue badges and a spoken-style prompt make it readable before reading. A gong and fireworks end the training.

### Shared systems
- Score, combos, floating popups, progress, hints and prompts.
- Difficulty scaling by setting + in-game performance.
- Countdown with movement pictograms, pause hold, tracking-loss auto-pause, results and stars.
- Session length with a gentle stretch break.
- **World length** Quick (~1 min), Standard (~2 min), Long (~4 min, default) and Endless (the finished world restarts with the score kept, lap after lap). Goals, durations, rounds and wave counts scale together; star thresholds scale with them.

## 5. Movement detection

The engine is conservative about what it claims to know.

- **Calibration:** two seconds of calm standing gives median hip/head/ankle/torso/shoulder-width/centre values.
- **Normalisation:** vertical movement is divided by current body height so moving closer/farther does not create fake jumps. Smoothing is frame-rate independent (exponential damp, ~16/s for joints).
- **Jump:** lift of hips/feet + upward velocity, hysteresis and a 320 ms cooldown; landing requires the lift to settle for 70 ms. Forgiving thresholds (≈4.5% of body height).
- **Crouch:** head drop plus torso compression, with a hold to avoid flicker.
- **Lean:** shoulder displacement from calibrated centre plus shoulder-over-hip tilt, with a dead zone near neutral.
- **Arms up / wide / reach:** wrist-to-shoulder and wrist-to-head geometry relative to body height.
- **Running:** alternating ankle lifts produce step events; cadence plus motion energy drives the runner.
- **Motion:** aggregate joint velocity, used for music energy and pacing.
- **Two bodies:** MediaPipe outputs up to two poses; the larger is primary, the second is available for co-op visuals.
- **Stability:** duplicate video frames are skipped; timestamps are forced monotonic; tracking loss decays state instead of snapping.

The demo source is intentionally separate and labelled. It never claims to be camera tracking.

## 6. Performance & projection

- Logic/render separation: all games use a 900-unit-high world; width expands with aspect ratio. The canvas backing store is capped at 2160p and DPR-aware.
- Adaptive quality drops rendering resolution and particle budget when FPS < ~44; raises it when > ~56. Vision runs at ~15–30 Hz depending on measured inference time, leaving main-thread time for 60 fps animation.
- Particle pools, precomputed gradients where sensible, cached backgrounds, no external images.
- Projection affordances: fullscreen, safe edges/overscan slider, huge type, high contrast, no thin lines, minimal labels, calm mode.
- Tested at 1280×720, 1920×1080, 2560×1440, 3840×2160, 1024×768, 2560×1080 and 820×1180.

## 7. UX journey

1. **Wake the world** (tap; unlocks audio).
2. **Home garden** — eight illustrated worlds, stars from local play, parent/sound/fullscreen controls, Pip prompt.
3. **Safety pause** (first time / always / never) — clear floor, two steps back, adult nearby, water & breaks.
4. **Setup** — camera or demo; privacy copy; camera tips; live preview with skeleton, lighting/distance/centring chips, safe zone.
5. **Calibration** — stand tall ring, then try four moves; can skip. Start is gated on a usable calibration.
6. **Countdown** — game title, movement pictograms, 3-2-1.
7. **Play** — minimal HUD; hints and prompts; hold-to-pause; camera loss auto-pause.
8. **Results** — positive title, stars, score, best, play again / another world / save artwork / parents.
9. **Break** — stretch suggestions and a parent override after the session limit.

## 8. Safety & privacy

- No ads, chat, public leaderboards, registration, personal data, analytics, social media or tracking cookies.
- Camera frames local only; no recordings; no upload endpoints; no server component.
- Safety checklist and breaks; no strobe/flashing; calm mode; no pressure mechanics.
- Parent corner is reachable from home and pause; pause can stop the game instantly.
- Artwork download opt-in.
- Local data can be reset.

## 9. Engineering decisions

- **Vanilla TypeScript + Vite** rather than a heavy UI framework: the app is a canvas experience with a few screens; this keeps the bundle small and the render loop predictable.
- **Canvas 2D** rather than a WebGL engine: vector art, particles and procedural drawing cover the needs without a runtime renderer dependency; crisp at 4K due to the logical stage.
- **MediaPipe Tasks Vision** because it is Apache-2.0, runs locally, handles video, offers lite/full models and has a small API. Models and wasm are self-hosted.
- **No Matter.js**: the game physics is scripted and forgiving rather than rigid-body; it keeps gameplay readable and avoids dependencies.
- **Web Audio only**: procedural music and SFX, no sample licensing, no Tone.js dependency.
- **Static architecture**: no backend, no database, no auth, no secrets. Deployable to any static host.

See `docs/TESTING.md` for what was actually verified.

---

# Expansion — physical, musical, visual playground

## 10. Four kinds of experience

The home has four large tabs, plus an energy mode pill:

- **PLAY** — the eight movement games, objective-driven and scored.
- **CREATE** — Body Orchestra, Music Garden and Light Studio. No score, no fail, no timer.
- **EXPLORE** — Generative Universe and Living Sculpture. Shared environments that respond and evolve rather than test.
- **LAZY** — eight sofa-friendly hand/upper-body worlds. No standing, jumping or lateral movement required.

The energy pill cycles **ACTIVE / RELAXED / LAZY**. Choosing a mode also opens the matching tab (PLAY, CREATE or LAZY) without forcing a change during a running game. The Parents' corner exposes the same setting.

The card language changes: OPEN PLAY replaces star ratings for the open experiences, and the PLAY tab keeps local stars.

## 11. Live camera as a first-class material

`CameraVisuals` is the shared compositor used by every experience.

- **MIRROR**: full-screen, mirrored, cover-fitted video with colour washes, vignette, live instrumentation and a soft mix into the world.
- **FACE**: the original cartoon body, clothes, hair, proportions and animation are kept. Only one oval-masked live crop of the player's real face is drawn inside the original cartoon head. No full-body segmentation, no photographic avatar, no artificial face. If the face is not reliably in frame, the original cartoon face stays. The crop is smoothed and resets on a player-slot change.
- **HIDDEN**: a drawn character takes over; the parent can hide live projection without disabling tracking.

Every game chooses a mode:
Lava, Grumble, Sky, Jungle, Dance and Ninja use FACE; Bubble Storm and Magic Paint use MIRROR; Body Orchestra, Music Garden, Light Studio, Generative Universe and Living Sculpture use MIRROR; a second dancer in Dance gets a second cartoon body with its own face crop.

The compositor deliberately avoids pretending to understand more than it does. A face is only shown when the head geometry is inside the frame; otherwise the original cartoon face is used.

## 12. Movement becomes music

`LiveMusic` (shared) turns tracked movement into musical events:

- eighth-note quantisation at the experience's tempo
- the current song's scale and root (`AudioEngine.scaleNote`)
- melody from height, rhythm from the second player, chords from open arms
- jump → taiko accent; crouch → low marimba/bass; reach → bell
- event cooldowns, polyphony limits and motion gates
- the soundtrack bed stays beneath the live notes

The PLAY worlds also receive a restrained body-music layer from `GameSession`: jumps/crouches/open arms/motion become quiet scale-safe notes. The goal is a soundtrack that feels caused by the body, not a pile of disconnected effects.

## 13. Multiplayer identity

`MultiPlayerTracker` receives the two poses MediaPipe returns and matches them to stable slots by proximity. It keeps a short grace period for occlusion, derives per-player height, ambient motion, jump, crouch, lean, arms and reach, and exposes them as `body.players`.

- Body Orchestra: melody and rhythm roles, with visible role labels.
- Music Garden: both players wake flowers; the garden is shared.
- Light Studio: simultaneous trails from both bodies.
- Generative Universe: one shared sky, both players create stars and ripples.
- Living Sculpture: the creature sits above the players; both influence its petals and tendrils.
- Bubble Storm: stable player slots drive both bodies' colliders.
- Dance Lab: a second dancer appears on stage.

Identity is deliberately not claimed to be perfect. A long occlusion or identical crossing can reassign roles; the experience treats both children as contributors to one shared result rather than a competitive scoreboard.

## 14. Local recording

A parent can pause and choose **Record a 20s moment**. The recorder captures the composited canvas plus the WebAudio master with the open standards `canvas.captureStream` and `MediaRecorder`. The result is previewed in a local modal, downloadable as WebM, and discarded when the modal closes unless downloaded. No upload, no automatic storage, no background recording.

## 15. Audio architecture additions

- Convolution reverb (procedural impulse) and a soft feedback echo on the music bus.
- Public musical atoms: `playNote`, `playChord`, `drum`, `scaleNote`, `bodyAccent`.
- Five new song beds for the studios and explore worlds.
- Recording master stream via `MediaStreamAudioDestinationNode`.

## 16. Lazy mode, posture and hands

- `PostureTracker` combines hip/knee/ankle geometry, body-height ratios and landmark visibility. A posture must persist before it is committed; low leg visibility is reported as upper-body-only rather than guessed. Parents can override Auto with Standing, Sitting or Reclining.
- Seated/reclining postures suppress jump/run triggers caused by hip shifts, while arms and hands keep working. The mode never changes by itself; after six seconds of a seated/reclining posture a single gentle suggestion toast appears.
- `HandTracker` runs MediaPipe Hand Landmarker (GPU preferred, CPU fallback) over the same video element as pose. Up to four hands are matched to stable hand IDs, then associated with player slots by wrist proximity.
- Gesture state is debounced: point directions, open palm, fist, pinch start/hold/release and wave. Pinch/palm/wave have cooldowns so pointing does not machine-gun selections.
- `LazyExperience` is a shared base for the eight LAZY worlds: live mirror backdrop, soft hand trails, gesture pointers, continuous ambient song bed, gentle movement notes and no score/fail.
- The LAZY song beds (`lazyDream`, `lazyCosmic`, `lazyAquarium`, `lazyCloud`, 52–68 BPM) are separate from the physical songs and keep composing when the room is still.

## 17. Camera transparency and face/body crop

- A separate `#wall-preview` canvas in every game shows the real video from the one shared `Camera` element. It uses `contain` fitting so the original proportions are never stretched or over-cropped.
- The preview reports camera-live, people, hands (or pose wrists if the hand model is unavailable), posture and tracking state. It never shows a frozen frame: losing the stream switches it to an explicit "camera off" explanation.
- Parents can hide, resize (11–30% of the short viewport edge) and move it between four corners. It is hidden while the Parents' sheet is open and on the setup screen, where the large camera check already shows the stream.
- The immersive mains are unchanged: platform games keep their original cartoon bodies and only the face is live; mirror games keep the full-frame live image.
- `CameraVisuals` smooths the per-player face window (30% convergence per frame) and snaps on a large slot change. The crop remains 1:1, oval-masked and unstretched; hair and head outline are drawn over it.

## 18. UX additions

- Category tabs with large icons and open-play language.
- Pause now offers recording and remains immediately reachable during the countdown.
- Parents' corner adds **Live player** and keeps camera privacy copy visible.
- Body cursor can dwell on category tabs as well as world cards.
- Open-ended results are celebratory and score-free, with duration and a “What a session!” tone.
- A home-screen length pill cycles Quick / Standard / Long / Endless without entering a technical menu; Parents' corner mirrors the setting.
