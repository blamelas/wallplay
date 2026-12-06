# Test scripts

These Playwright scripts are QA tools, not part of the app. They use the system Chrome channel (`channel: 'chrome'`) and a local dev server on `http://127.0.0.1:5199`.

Start the dev server first:

```bash
npm run dev
```

Then run any script:

```bash
node tests/smoke.mjs
node tests/allgames.mjs
node tests/playthrough1.mjs
...
```

## Camera simulation

The camera tests use a fake webcam feed made from `tests/fixtures/pose.jpg` (MediaPipe's Apache-2.0 pose sample). Generate a Y4M file with ffmpeg:

```bash
ffmpeg -y -loop 1 -i tests/fixtures/pose.jpg -t 20 -r 10 \
  -vf "scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2" \
  -pix_fmt yuv420p -f yuv4mpegpipe /tmp/pose.y4m
```

Then launch Chrome with:

```
--use-fake-ui-for-media-stream
--use-fake-device-for-media-stream
--use-file-for-fake-video-capture=/tmp/pose.y4m
```

`tests/fakecam.mjs`, `tests/vision-check.mjs`, `tests/denial-fallback.mjs` and `tests/loss-break-parents.mjs` use this setup. The blank-middle Y4M for tracking-loss testing can be produced with ffmpeg's `concat` filter (8 s pose, 12 s black, 8 s pose).

**This is simulated camera hardware.** It exercises the real MediaPipe model, wasm loader, movement engine and camera lifecycle, but not physical lighting, lens behaviour, a real child's proportions or a projector. Results are reported as such.

## Debug API

In development/preview the page exposes `window.__wallplay`:

- `state()` — screen, overlay, source, body summary, settings, stars, fps, game debug.
- `startDemo(id)` — start a world with the labelled keyboard/mouse demo source.
- `skipIntro()` — skip the countdown (tests only).
- `endGame()` — end the active session.
- `setSetting(key, value)` — QA-only setting override.
- `stopCamera()` — simulate camera loss (QA path).
- `visionCheck(dataUrl)` — run the bundled model on a still image and return landmarks + movement mapping.
