# Third-party notices

WALLPLAY ships with the following third-party components. All are free and open source. No paid services, subscriptions, commercial SDKs or usage-based APIs are used at runtime.

## Runtime (bundled)

| Component | Version / source | Licence | Shipped as |
|---|---|---|---|
| MediaPipe Tasks Vision | `@mediapipe/tasks-vision` 1.3.0, Google LLC | Apache-2.0 | JS bundle + `/public/wasm/vision_wasm_internal.{js,wasm}` |
| MediaPipe Pose Landmarker Lite model | `pose_landmarker_lite/float16/1` | Apache-2.0 | `/public/models/pose_landmarker_lite.task` |
| MediaPipe Pose Landmarker Full model | `pose_landmarker_full/float16/1` | Apache-2.0 | `/public/models/pose_landmarker_full.task` |
| MediaPipe Hand Landmarker model | `hand_landmarker/float16/1` | Apache-2.0 | `/public/models/hand_landmarker.task` |
| Baloo 2 | Google Fonts, Ek Type | SIL Open Font License 1.1 | `/public/fonts/baloo2-latin.woff2` |
| Nunito | Google Fonts, Nunito Project Authors | SIL Open Font License 1.1 | `/public/fonts/nunito-latin.woff2` |

Licence texts are included in `public/licenses/`:

- `mediapipe-LICENSE.txt` (Apache 2.0)
- `mediapipe-NOTICE.txt`
- `baloo2-OFL.txt`
- `nunito-OFL.txt`
- `wallplay-MIT.txt`

Model source URLs:

- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task
- https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task

The MediaPipe runtime and models are downloaded once at build time and served from this origin; there are no runtime requests to Google or any CDN.

## Development and test tooling (not shipped)

| Component | Licence | Use |
|---|---|---|
| Vite 8 | MIT | dev server and production bundling |
| TypeScript 7 | Apache-2.0 | types and compile check |
| Vitest 5 | MIT | unit tests |
| Playwright 1.57 | Apache-2.0 | browser QA scripts |

These are devDependencies and are not part of the deployed runtime bundle.

## Test fixture

`tests/fixtures/pose.jpg` is the MediaPipe pose test asset from `https://storage.googleapis.com/mediapipe-assets/pose.jpg`, © Google LLC, distributed with MediaPipe under Apache-2.0. It is used only for automated computer-vision verification, not in the game itself.

The hand-tracking QA feed is built in the test environment from “Right hand palm against wall.jpg” by OpalYosutebito, Wikimedia Commons, dedicated to the public domain (CC0 1.0). It is not shipped with WALLPLAY; it is only used to verify that the real Hand Landmarker detects a hand and classifies a gesture.

## Original work

All game artwork, characters, environments, particles, icons, logo, wordmark, music and sound effects were created for WALLPLAY using original procedural Canvas 2D drawing and Web Audio synthesis. No stock illustration, emoji-as-graphics, commercial asset pack, sample library or AI image/audio generation service is included. The original WALLPLAY code and art are released under the MIT licence.

## No hidden services

There are no analytics, advertising networks, tracking cookies, accounts, chat, leaderboards, payment processors, AI APIs, telemetry endpoints or remote asset fetches. The only network requests after a successful load are same-origin static files, and they are cached for offline play.
