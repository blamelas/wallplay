import { cp, mkdir, rm } from 'node:fs/promises';
const src = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const dst = new URL('../public/wasm/', import.meta.url);
await mkdir(dst, { recursive: true });
await cp(src, dst, { recursive: true });
// The non-module loader is the one FilesetResolver.forVisionTasks uses.
await rm(new URL('vision_wasm_module_internal.js', dst), { force: true });
await rm(new URL('vision_wasm_module_internal.wasm', dst), { force: true });
console.log('Copied MediaPipe wasm runtime to public/wasm');
