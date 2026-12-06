# WALLPLAY — testing notes

All testing was performed locally in Chrome (Playwright, headless) and in production after deployment. The physical webcam/projector hardware was not available in this environment; the camera pipeline was tested with a synthetic webcam feed made from MediaPipe's Apache-2.0 pose test image. That distinction is stated explicitly below.

## Unit tests

`npm test` runs Vitest against pure modules:

- math/easing/clamp helpers
- deterministic RNG
- movement engine calibration
- jump take-off and landing
- crouch
- arms wide
- timing/score helpers

Run: `npm test`.

## Browser automation

Playwright scripts live in `tests/`. They launch the system Chrome channel; no browser download is required.

| Script | What it verifies |
|---|---|
| `smoke.mjs` | boot, welcome, enter, home, 8 cards, no console errors |
| `camera-smoke.mjs` | safety → setup → camera permission → model load → live preview; timestamp fix |
| `fakecam.mjs` | real pose inference from a fake webcam video, calibration, arms-wide check, start gate, Bubble Storm using detected joints |
| `allgames.mjs` | every world starts in demo, renders, accepts input, no runtime errors |
| `playthrough1.mjs` | Lava, Grumble, Bubble Storm (partial), Ninja and Dance played with automation; results and stars |
| `playthrough2.mjs` | Sky Hero and Jungle Trek played to completion; results |
| `playthrough3.mjs` | Bubble Storm to 55 pops, Magic Paint to 90 s, artwork download |
| `loss-break-parents.mjs` | camera tracking loss, auto-recovery, break screen, parent controls |
| `denial-fallback.mjs` | camera permission denial, demo fallback, mid-game demo fallback, Full model |
| `vision-check.mjs` | still-image pose inference and movement mapping |
| `resolutions.mjs` | 720p, 1080p, 1440p, 4K, 4:3, ultrawide, portrait layout and canvas backing size |

### Synthetic camera feed

`tests/fixtures/pose.jpg` is the MediaPipe pose sample (Apache-2.0). A Y4M file was generated from it with ffmpeg and supplied to Chrome via `--use-file-for-fake-video-capture`. This exercises the same local vision code path as a webcam:

- 1 pose, 33 landmarks detected
- 25–31 ms steady-state inference (Lite model) in this environment, 28–35 ms (Full model)
- calibration completed
- arms-wide movement recognised
- body joints correctly mirror the person in Bubble Storm
- a video with a blank middle section produced the "Where'd you go?" pause and automatic recovery when the pose returned

Experimental hardware note: **this is simulated camera hardware, not a physical webcam or projector.** Lighting, lens distortion, children's proportions, projector latency and room acoustics could not be physically measured.

## Results observed

- Lava Leaper: 14 stones, 3-star completion, 1,069 embers (15/15 progress after the fix).
- Grumble Chase: 600 m finish, 503 berries, 2 stars, hug/lead mechanics stable.
- Sky Hero: 720 m finish, 1,918 stars, 3 stars, 53 fps headless.
- Jungle Trek: 760 m finish, 583 fruit, 1 star with a no-fruit automation run; 48 fps.
- Bubble Storm: 55 bubbles, 1,828 points, 3 stars, save-button absent as expected; only 450/850/1400 par.
- Dance Lab: 12/12 moves, 2,552 beats, 3 stars; all three rounds and finale reached.
- Magic Paint: 90 s session, 809 points, 2 stars, 29 blooms, PNG download named `wallplay-artwork-YYYY-MM-DD.png`.
- Ninja Night: 20/20 waves, 895 honour, 2 stars despite combo resets; cue and reaction windows work.
- Results, play again, another world, parents, break, fullscreen, save artwork all verified.
- Grumble's catch state verified by idling: hug animation, lead reset and no failure state.
- Camera setup can be opened from the parent sheet; tracking loss and mid-game demo fallback were verified.
- Raised-hand body cursor verified with a 30° rotated pose feed (wrist cursor, dwell outline, card activation).
- Large-screen layout verified at 4K: cards 651 px wide, type scaled, 4K HUD, parent sheet and results scaled.

## Visual QA

Screenshots were reviewed at:

- 1280×720 (primary test viewport)
- 1920×1080, 2560×1440, 3840×2160
- 1024×768 (4:3)
- 2560×1080 (ultrawide)
- 820×1180 (portrait)

Large-screen media rules scale cards, type, HUD, sheets and modals at ≥2000 px CSS width. 4K cards render at 1280×768 backing art for crispness. No overflow was found at 16:9/4:3/ultrawide after fixes; portrait remains scrollable by design.

## Production checks (wallplay-ruddy.vercel.app)

- `npm run build` (TypeScript strict + Vite) succeeds.
- Service worker installs; a fresh visit followed immediately by offline reload works **without a second online visit**. The build injects the hashed JS/CSS names into the service-worker precache, and the model/wasm/fonts are in the same cache. Offline camera setup was verified against the synthetic webcam feed.
- No external runtime requests: fonts, models, wasm, JS, CSS and icons are same-origin.
- Vercel production URL returns HTTPS and static assets with correct MIME types; camera permission works on HTTPS.
- Security headers (CSP, Permissions-Policy, Referrer-Policy, nosniff) applied and verified.
- Offline navigation to `/docs` and `/licenses` clean URLs returns 200 from the service-worker cache.
- No external runtime requests and no console/page errors in the production smoke test.
- Chrome installability only reported `in-incognito` (the automation context is incognito); manifest, icons and service worker are present in a normal profile.

## Known gaps

- No physical webcam/projector/room test.
- Tracking accuracy for children, unusual clothing, low light and two players was not physically measured; thresholds are deliberately forgiving.
- Safari/Firefox were not exercised in this run (Chrome only), though the code uses standard APIs with WebGL/WASM fallbacks.
- The home body cursor was exercised with a rotated pose feed: one hand is detected as a point, the cursor appears at the wrist, the Sky Hero card gains its dwell outline, and after 1.15 s the card activates the safety/play flow.
- Audio was verified running (AudioContext state, no errors) but not auditioned on room speakers/projector.

---

# Expansion testing (version 2)

## New automated passes

- **Cartoon body + real face**: Lava, Grumble, Sky, Jungle, Ninja and Dance were exercised with the fake webcam. The original cartoon body, scarf, cape and animation remained; only an oval-masked face crop was drawn inside the original head. Two dance bodies received separate faces for two detected players. Turning the camera off restored the original cartoon faces.
- **Live mirror**: Bubble Storm, Magic Paint, Body Orchestra, Music Garden, Light Studio, Generative Universe and Living Sculpture were exercised against the fake webcam in full-screen mirror mode, including colour grades and body outlines.
- **Two players**: a composite two-person webcam feed produced two detected poses, two stable `body.players` slots, role labels in Body Orchestra and shared visuals in Garden, Universe, Sculpture and Light.
- **Live player toggle**: Parents' corner hides/restores live projection mid-session; games fall back to illustrated characters and back without errors.
- **Movement to music**: LiveMusic note events, chords, drums and the PLAY body-accent layer ran without errors or runaway audio scheduling; CPU inference with masks held ~45–51 fps at 720p in this environment.
- **Recording**: pause → Record a 20s moment → clip preview → WebM download. The clip includes canvas video and the sound mix; closing without download revokes the local URL.
- **Open-ended results**: score-free “What a session!” panel with duration, play again and another world.
- **World length modes**: Quick/Standard/Long rescaled Lava stones, Monster/Sky/Jungle distance, Bubble goal and cap, Dance rounds, Paint duration and Ninja waves (e.g. Lava 8/14/25 stones, Ninja 11/20/36 waves). Endless was exercised through three consecutive runs: no results overlay, score and lap counter carried over, and the world restarted cleanly.
- **Categories**: PLAY 8, CREATE 3, EXPLORE 2, LAZY 8 at 720p, 1080p, 1440p, 4K, 4:3 and ultrawide; large screen rules reviewed.
- **Offline**: rebuilt service worker precaches hashed JS/CSS + pose/hand models + wasm; after one online visit, an offline reload opened the app, entered LAZY → Cosmic Touch, started the fake camera, loaded the hand model from cache and entered the game with the live preview. No failed requests.
- **Production face integration**: the deployed Lava Leaper was run with the fake webcam; the character kept its original cartoon body and only the face crop changed. The persistent thumbnail remained visible and a single camera stream was used. Frame rate was ~41 fps at 720p in headless Chrome.
- **Production LAZY**: the deployed site showed 4 category tabs, switched to LAZY with 8 cards, allowed a sofa setup without calibration, started Magic Bubbles with only a hand in frame, kept the hand pointer and preview, and opened the Parents' camera-preview controls. No external requests, no failed requests, no page/console errors.
- **LAZY category and energy modes**: home energy pill cycled Active → Relaxed → Lazy, switched to the matching tab and showed 8 lazy cards. All eight LAZY worlds started in demo, produced pointers and trails, and ran without page/console errors.
- **Real hand model input**: a CC0 hand photograph (Wikimedia Commons, "Right hand palm against wall") was looped through the fake webcam. MediaPipe Hand Landmarker detected one hand and classified `open-palm` at 0.97–0.99 confidence; the preview drew the 21-point hand skeleton.
- **Gesture navigation**: with the hand feed, the home screen showed the hand cursor and `PALM` label; holding it over a card dwelled and activated the card. Pinch threshold is shorter than palm, with per-gesture cooldowns.
- **Hand-only lazy play**: Magic Mirror started with only a hand in frame, stayed in `playing` (the camera-loss pause now requires no body *and* no hands), consumed the hand pointer and kept the live preview showing "1 hand · no body".
- **Posture**: the full-body pose fixture calibrated and reported standing with 0.98 confidence; a lunge-like fixture was occasionally classified seated during calibration and standing later, which is why a manual parent override exists.
- **Camera preview**: the real video thumbnail appeared in-game, showed live/people/hand counts and posture status, rendered hand landmarks, stayed above the UI without blocking the setup panel (hidden there), and respected the parent corner/size/hide settings. It uses contain fitting, not stretched video. Its canvas sampled real frame variance (not a blank/frozen image), and its rectangle stayed inside the viewport without overlapping the pause control at 1280×720.
- **Single camera stream**: a `getUserMedia` counter injected before app start reported exactly **1** call after opening the camera, entering a cartoon-body game and then a full-screen mirror game. The thumbnail reuses the same `<video>` element.
- **Face framing**: the face crop uses eye/ear/nose geometry, a per-slot smoother and a reset on a large jump. It is oval-masked so no rectangular photo edge appears, and the crop is drawn 1:1 inside the original head. Hair, outline and accessories are drawn over it.
- **Stable primary pose**: PoseTracker now keeps the primary/secondary pose attached to the nearest previous person rather than always taking the largest pose, reducing face/body association changes during games.
- **Face-to-character integration**: Lava, Grumble, Sky, Jungle, Ninja and Dance were run with the real pose fixture in the fake webcam. Each kept its original cartoon body, costume, scarf/cape and animations; only an oval face crop appeared in the original head. Two simultaneous dance characters each received a separate face crop. With the camera off, the original cartoon face returned.
- **Face fallback**: faceFor returns null when the camera is inactive, the head is outside the safe frame, or eye/ear geometry is too degenerate. No frozen or rectangular photo is shown in those cases.
- **Face crop**: Lava, Grumble, Sky, Jungle, Ninja and Dance kept their original cartoon bodies with only the real face inside the head. Hair, scarf, cape and head outline stayed illustrated. No full-body segmentation or artificial face was used.
- **Performance**: with pose + hand models active at 720p in headless Chrome, the cartoon-body game held ~39–42 fps with GPU pose / GPU hand (CPU fallbacks available); hand detection is throttled to ~90 ms in lazy/home and ≥160 ms elsewhere. Removing full-body mask output improved the platform-game frame budget.
- **Production**: CSP, wasm, camera permission and service worker verified after deployment; no external runtime requests or console errors.

## Deliberate limitations after the audit

- The two-person feed was a composite of the same adult pose test image; child-to-child identity, height difference, occlusion and crossing were code-exercised with unit tests (stable slots through a gradual crossing) but not physically filmed.
- Face cropping uses pose landmarks rather than a dedicated face-landmark model. A turned head or heavy occlusion can make the crop less centred, in which case the fallback is the original cartoon face. The visible result is intentionally a real face inside a cartoon head, not full-body segmentation.
- Recording was tested headless; room-speaker audio quality was not auditioned.
- Physical projector overscan, lighting and acoustics still need a real room check.
- Physical sofa/sitting and reclining were not filmed; posture geometry was exercised with the pose fixture and the manual override was verified. The two-hand, pinch, fist and wave classifiers were built with debouncing but only open-palm was verified against a real hand photograph.
- Hand Landmarker adds ~7.5 MB to the first load and measurable CPU/GPU work; it is cached for offline use and throttled, but low-end devices may see a lower frame rate.
- The preview defaults to the bottom-right. On very small screens it may sit near footer copy; parents can move or hide it.
