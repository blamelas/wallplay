import { FilesetResolver, PoseLandmarker, type MPMask } from '@mediapipe/tasks-vision';
import type { Landmarks } from './types';

export type PoseProgress = (stage: string, fraction?: number) => void;

export interface DetectedPoses {
  poses: Landmarks[];
  primary: Landmarks | null;
  second: Landmarks | null;
  masks: MPMask[];
  ms: number;
}

/**
 * MediaPipe Pose Landmarker, bundled locally (Apache-2.0 model + runtime).
 * Vision runs on-device in WebAssembly/WebGL. No frames are ever uploaded.
 */
export class PoseTracker {
  private landmarker: PoseLandmarker | null = null;
  private busy = false;
  private lastVideoTime = -1;
  private lastResult: DetectedPoses = { poses: [], primary: null, second: null, masks: [], ms: 0 };
  private lastSentTs = 0;
  delegate: 'GPU' | 'CPU' = 'GPU';
  avgMs = 0;
  model: 'lite' | 'full';
  ready = false;
  /** Keeps the primary/secondary pose attached to the same person between frames. */
  private lastCenters: Array<{ x: number; y: number } | null> = [null, null];

  constructor(model: 'lite' | 'full' = 'lite') {
    this.model = model;
  }

  static async loadModel(model: 'lite' | 'full', onProgress?: PoseProgress): Promise<ArrayBuffer> {
    const path = `/models/pose_landmarker_${model}.task`;
    onProgress?.('Fetching the tracking model', 0);
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Model download failed (${res.status}).`);
    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body || !total) {
      const buf = await res.arrayBuffer();
      onProgress?.('Fetching the tracking model', 1);
      return buf;
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.byteLength;
      onProgress?.('Fetching the tracking model', Math.min(1, got / total));
    }
    const out = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.byteLength;
    }
    return out.buffer;
  }

  async init(onProgress?: PoseProgress) {
    this.lastCenters = [null, null];
    onProgress?.('Waking up the vision engine', 0.15);
    const fileset = await FilesetResolver.forVisionTasks('/wasm');
    const buffer = await PoseTracker.loadModel(this.model, onProgress);
    onProgress?.('Loading pose tracking', 0.85);
    const make = async (delegate: 'GPU' | 'CPU') =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetBuffer: new Uint8Array(buffer.slice(0)),
          delegate,
        },
        runningMode: 'VIDEO',
        numPoses: 2,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.4,
        // No full-body segmentation is needed now: platform characters keep
        // their cartoon body and only the face is cropped from the video.
        outputSegmentationMasks: false,
      });
    try {
      this.landmarker = await make('GPU');
      this.delegate = 'GPU';
    } catch (err) {
      console.warn('GPU vision unavailable, falling back to CPU', err);
      this.landmarker = await make('CPU');
      this.delegate = 'CPU';
    }
    // Warm up with a blank frame so the first real detection is quick.
    try {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 192;
      const x = c.getContext('2d')!;
      x.fillStyle = '#222';
      x.fillRect(0, 0, c.width, c.height);
      const warm = performance.now();
      this.lastSentTs = warm;
      this.landmarker.detectForVideo(c, warm);
    } catch {
      /* warmup is optional */
    }
    this.ready = true;
    onProgress?.('Ready', 1);
  }

  detect(video: HTMLVideoElement, now: number): DetectedPoses {
    const lm = this.landmarker;
    if (!lm || this.busy || video.readyState < 2) return this.lastResult;
    if (video.currentTime === this.lastVideoTime) return this.lastResult;
    this.lastVideoTime = video.currentTime;
    this.busy = true;
    const t0 = performance.now();
    try {
      // MediaPipe requires strictly increasing timestamps. Use the current
      // wall clock, never a frame timestamp that may pre-date model warm-up.
      const ts = Math.max(performance.now(), this.lastSentTs + 1);
      this.lastSentTs = ts;
      const res = lm.detectForVideo(video, ts);
      void now;
      const rawPoses = (res.landmarks || []) as Landmarks[];
      const rawMasks = (res.segmentationMasks || []) as MPMask[];
      const entries = rawPoses.map((pose, i) => ({ pose, mask: rawMasks[i] })).sort((a, b) => span(b.pose) - span(a.pose));
      const ordered = this.stableOrder(entries);
      const poses = ordered.map((e) => e.pose);
      const masks = ordered.map((e) => e.mask).filter(Boolean) as MPMask[];
      const primary = poses[0] ?? null;
      const second = poses[1] ?? null;
      const ms = performance.now() - t0;
      this.avgMs = this.avgMs ? this.avgMs * 0.85 + ms * 0.15 : ms;
      this.lastResult = { poses, primary, second, masks, ms };
      return this.lastResult;
    } catch (err) {
      console.warn('Pose detection error', err);
      return this.lastResult;
    } finally {
      this.busy = false;
    }
  }

  /** QA only: run on a still image/canvas (no camera required). */
  detectSource(source: HTMLCanvasElement, now = performance.now()): DetectedPoses {
    const lm = this.landmarker;
    if (!lm) return this.lastResult;
    const t0 = performance.now();
    try {
      const ts = Math.max(performance.now(), this.lastSentTs + 1);
      this.lastSentTs = ts;
      const res = lm.detectForVideo(source, ts);
      const rawPoses = (res.landmarks || []) as Landmarks[];
      const rawMasks = (res.segmentationMasks || []) as MPMask[];
      const entries = rawPoses.map((pose, i) => ({ pose, mask: rawMasks[i] })).sort((a, b) => span(b.pose) - span(a.pose));
      const ordered = this.stableOrder(entries);
      const poses = ordered.map((e) => e.pose);
      const masks = ordered.map((e) => e.mask).filter(Boolean) as MPMask[];
      const primary = poses[0] ?? null;
      const second = poses[1] ?? null;
      const ms = performance.now() - t0;
      this.avgMs = ms;
      this.lastResult = { poses, primary, second, masks, ms };
      return this.lastResult;
    } catch (err) {
      console.warn('Still-image pose detection error', err);
      return this.lastResult;
    } finally {
      void now;
    }
  }

  private stableOrder<T extends { pose: Landmarks }>(entries: T[]): T[] {
    if (!entries.length) {
      this.lastCenters = [null, null];
      return entries;
    }
    const centers = entries.map((e) => poseCenter(e.pose));
    const used = new Set<number>();
    const take = (slot: number) => {
      const prev = this.lastCenters[slot];
      let best = -1;
      let bestD = prev ? 0.34 : Infinity;
      for (let i = 0; i < entries.length; i++) {
        if (used.has(i)) continue;
        const dd = prev ? Math.hypot(centers[i].x - prev.x, centers[i].y - prev.y) : entries[i].pose === entries[0].pose ? -1 : Infinity;
        if (dd < bestD) { bestD = dd; best = i; }
      }
      if (best < 0) {
        // First frame, or a new person: take the largest remaining pose.
        best = entries.findIndex((_, i) => !used.has(i));
      }
      if (best < 0) return null;
      used.add(best);
      return best;
    };
    const first = take(0);
    const second = take(1);
    const ordered: T[] = [];
    if (first !== null) ordered.push(entries[first]);
    if (second !== null) ordered.push(entries[second]);
    for (let i = 0; i < entries.length; i++) if (!used.has(i)) ordered.push(entries[i]);
    this.lastCenters = [
      ordered[0] ? poseCenter(ordered[0].pose) : null,
      ordered[1] ? poseCenter(ordered[1].pose) : null,
    ];
    return ordered;
  }

  close() {
    try {
      this.landmarker?.close();
    } catch {
      /* ignore */
    }
    this.landmarker = null;
    this.ready = false;
    this.lastCenters = [null, null];
  }
}

function poseCenter(pose: Landmarks): { x: number; y: number } {
  const L = (i: number) => pose[i] ?? { x: 0.5, y: 0.5 };
  const shoulders = { x: (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 };
  const hips = { x: (L(23).x + L(24).x) / 2, y: (L(23).y + L(24).y) / 2 };
  return { x: (shoulders.x + hips.x) / 2, y: (shoulders.y + hips.y) / 2 };
}

function span(pose: Landmarks): number {
  if (!pose || pose.length < 29) return 0;
  const ys = [pose[0], pose[11], pose[12], pose[23], pose[24], pose[27], pose[28]];
  const vis = ys.reduce((a, p) => a + (p.visibility ?? 0.8), 0) / ys.length;
  const minY = Math.min(...ys.map((p) => p.y));
  const maxY = Math.max(...ys.map((p) => p.y));
  return (maxY - minY) * vis;
}
