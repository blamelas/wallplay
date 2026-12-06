import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { clamp, damp } from '../core/util';
import type { HandGesture, TrackedHand, Vec2 } from './types';

const TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
const PIP = { thumb: 3, index: 6, middle: 10, ring: 14, pinky: 18 };
const MCP = { thumb: 2, index: 5, middle: 9, ring: 13, pinky: 17 };

interface HandState {
  id: number;
  x: number;
  y: number;
  present: boolean;
  side: -1 | 0 | 1;
  rawGesture: HandGesture;
  gesture: HandGesture;
  gestureFor: number;
  pinching: boolean;
  pinchAt: number;
  palm: boolean;
  palmAt: number;
  fist: boolean;
  fistFor: number;
  pinchStarted: boolean;
  pinchReleased: boolean;
  palmStarted: boolean;
  confidence: number;
  size: number;
  vx: number;
  vy: number;
  speed: number;
  landmarks: Vec2[];
  xs: Array<{ t: number; x: number }>;
  waveAt: number;
  wave: boolean;
  lastSeen: number;
}

let nextId = 1;

function fresh(id: number): HandState {
  return {
    id, x: 0.5, y: 0.5, present: false, side: 0,
    rawGesture: 'none', gesture: 'none', gestureFor: 0,
    pinching: false, pinchAt: -10, palm: false, palmAt: -10, fist: false, fistFor: 0,
    pinchStarted: false, pinchReleased: false, palmStarted: false,
    confidence: 0, size: 0.08, vx: 0, vy: 0, speed: 0, landmarks: [],
    xs: [], waveAt: -10, wave: false, lastSeen: -10,
  };
}

function d(a: Vec2, b: Vec2) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Hand Landmarker (Apache-2.0 runtime and model), bundled locally. The same
 * webcam video element feeds pose, hands and the visible preview; there is no
 * second camera stream. Gesture classification is intentionally stateful and
 * debounced so a noisy pointing finger does not spam actions.
 */
export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private hands: HandState[] = [];
  private busy = false;
  private lastVideoTime = -1;
  private lastSentTs = 0;
  private clock = 0;
  private lastResult: TrackedHand[] = [];
  ready = false;
  error = '';
  avgMs = 0;
  delegate: 'CPU' | 'GPU' = 'CPU';

  static async loadModel(onProgress?: (stage: string, fraction?: number) => void): Promise<ArrayBuffer> {
    const path = '/models/hand_landmarker.task';
    onProgress?.('Fetching the hand model', 0);
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Hand model download failed (${res.status}).`);
    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body || !total) {
      const buf = await res.arrayBuffer();
      onProgress?.('Fetching the hand model', 1);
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
      onProgress?.('Fetching the hand model', Math.min(1, got / total));
    }
    const out = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.byteLength;
    }
    return out.buffer;
  }

  async init(onProgress?: (stage: string, fraction?: number) => void) {
    try {
      onProgress?.('Waking up hand tracking', 0.2);
      const fileset = await FilesetResolver.forVisionTasks('/wasm');
      const buffer = await HandTracker.loadModel(onProgress);
      const make = async (delegate: 'CPU' | 'GPU') =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetBuffer: new Uint8Array(buffer.slice(0)), delegate },
          runningMode: 'VIDEO',
          numHands: 4,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.4,
        });
      try {
        this.landmarker = await make('GPU');
        this.delegate = 'GPU';
      } catch (err) {
        console.warn('GPU hand tracking unavailable, using CPU', err);
        this.landmarker = await make('CPU');
        this.delegate = 'CPU';
      }
      try {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 192;
        const x = c.getContext('2d')!;
        x.fillStyle = '#222';
        x.fillRect(0, 0, c.width, c.height);
        this.lastSentTs = performance.now();
        this.landmarker.detectForVideo(c, this.lastSentTs);
      } catch {
        /* warmup optional */
      }
      this.ready = true;
      this.error = '';
      onProgress?.('Hands ready', 1);
    } catch (err) {
      this.ready = false;
      this.error = err instanceof Error ? err.message : 'Hand tracking could not start.';
      console.warn('Hand tracking unavailable; falling back to body wrists.', err);
    }
  }

  reset() {
    for (const h of this.hands) h.present = false;
    this.lastResult = [];
  }

  detect(video: HTMLVideoElement, now: number): TrackedHand[] {
    const lm = this.landmarker;
    if (!lm || this.busy || video.readyState < 2) return this.lastResult;
    if (video.currentTime === this.lastVideoTime) return this.lastResult;
    this.lastVideoTime = video.currentTime;
    this.busy = true;
    this.clock += 1 / 60;
    const t0 = performance.now();
    try {
      const ts = Math.max(performance.now(), this.lastSentTs + 1);
      this.lastSentTs = ts;
      const res = lm.detectForVideo(video, ts);
      const raw = (res.landmarks || []) as Vec2[][];
      const handed = res.handedness || [];
      this.update(raw, handed, now / 1000);
      const ms = performance.now() - t0;
      this.avgMs = this.avgMs ? this.avgMs * 0.85 + ms * 0.15 : ms;
      return this.lastResult;
    } catch (err) {
      console.warn('Hand detection error', err);
      return this.lastResult;
    } finally {
      this.busy = false;
    }
  }

  private update(raw: Vec2[][], handed: Array<Array<{ categoryName?: string; score?: number }>>, now: number) {
    const used = new Set<number>();
    for (let di = 0; di < Math.min(4, raw.length); di++) {
      const det = raw[di];
      if (!det || det.length < 21) continue;
      const wrist = { x: 1 - det[0].x, y: det[0].y };
      const mid = { x: 1 - det[9].x, y: det[9].y };
      const tip = { x: 1 - det[8].x, y: det[8].y };
      // Match to an existing hand by proximity, so IDs and gesture holds survive.
      let best = -1;
      let bestD = 0.22;
      for (let i = 0; i < this.hands.length; i++) {
        if (used.has(i) || now - this.hands[i].lastSeen > 0.55) continue;
        const dd = Math.hypot(this.hands[i].x - mid.x, this.hands[i].y - mid.y);
        if (dd < bestD) {
          bestD = dd;
          best = i;
        }
      }
      if (best < 0) {
        best = this.hands.findIndex((h) => now - h.lastSeen > 0.5);
        if (best < 0) {
          this.hands.push(fresh(nextId++));
          best = this.hands.length - 1;
        }
      }
      used.add(best);
      this.accept(this.hands[best], det, handed[di], wrist, mid, tip, now);
    }
    for (let i = 0; i < this.hands.length; i++) {
      if (!used.has(i)) {
        const h = this.hands[i];
        h.present = false;
        h.pinchStarted = false;
        h.palmStarted = false;
        if (now - h.lastSeen > 0.35) {
          h.pinching = false;
          h.palm = false;
          h.fist = false;
          h.gesture = 'none';
          h.wave = false;
          h.confidence = damp(h.confidence, 0, 4, 1 / 60);
        }
      }
    }
    this.lastResult = this.hands.filter((h) => now - h.lastSeen < 0.6).map((h) => this.toPublic(h));
  }

  private accept(
    h: HandState,
    det: Vec2[],
    handed: Array<{ categoryName?: string; score?: number }> | undefined,
    wrist: Vec2,
    mid: Vec2,
    tip: Vec2,
    now: number,
  ) {
    const dt = clamp(now - (h.lastSeen || now), 0.008, 0.1);
    const prevX = h.x;
    const prevY = h.y;
    h.x = mid.x;
    h.y = mid.y;
    h.vx = (h.x - prevX) / dt;
    h.vy = (h.y - prevY) / dt;
    h.speed = damp(h.speed, Math.hypot(h.vx, h.vy), 6, dt);
    h.size = Math.max(0.02, d(wrist, mid));
    h.present = true;
    h.lastSeen = now;
    h.confidence = damp(h.confidence, handed?.[0]?.score ?? 0.8, 8, dt);
    const label = handed?.[0]?.categoryName ?? '';
    // MediaPipe labels from the camera's point of view; mirror them.
    h.side = label === 'Left' ? 1 : label === 'Right' ? -1 : 0;
    h.landmarks = det.map((p) => ({ x: 1 - p.x, y: p.y }));
    h.pinchStarted = false;
    h.pinchReleased = false;
    h.palmStarted = false;

    const ext = (kind: keyof typeof TIP) => {
      const a = { x: 1 - det[PIP[kind]].x, y: det[PIP[kind]].y };
      const b = { x: 1 - det[TIP[kind]].x, y: det[TIP[kind]].y };
      return d(b, wrist) > d(a, wrist) * 1.1;
    };
    const index = ext('index');
    const middle = ext('middle');
    const ring = ext('ring');
    const pinky = ext('pinky');
    const count = [index, middle, ring, pinky].filter(Boolean).length;
    const thumb = d({ x: 1 - det[4].x, y: det[4].y }, tip) < h.size * 0.55;
    const pinchNow = d({ x: 1 - det[4].x, y: det[4].y }, tip) < h.size * 0.42;
    const palmNow = count >= 4;
    const fistNow = count === 0 && !thumb;
    const indexVec = { x: tip.x - wrist.x, y: tip.y - wrist.y };
    const mag = Math.max(0.01, Math.hypot(indexVec.x, indexVec.y));
    const nx = indexVec.x / mag;
    const ny = indexVec.y / mag;
    let raw: HandGesture = 'none';
    if (pinchNow) raw = 'pinch';
    else if (palmNow) raw = 'open-palm';
    else if (fistNow) raw = 'fist';
    else if (index && !middle && !ring && !pinky) {
      if (Math.abs(ny) > Math.abs(nx) * 0.7) raw = ny < 0 ? 'point-up' : 'point-down';
      else raw = nx < 0 ? 'point-left' : 'point-right';
    }

    // Debounce gesture changes so pointing does not flicker.
    if (raw !== h.rawGesture) {
      h.rawGesture = raw;
      h.gestureFor = 0;
    } else {
      h.gestureFor += dt;
    }
    if (raw !== h.gesture && h.gestureFor > 0.12) {
      h.gesture = raw;
    }

    if (pinchNow && !h.pinching && now - h.pinchAt > 0.3) {
      h.pinchStarted = true;
      h.pinchAt = now;
    }
    if (!pinchNow && h.pinching) h.pinchReleased = true;
    h.pinching = pinchNow;
    if (palmNow && !h.palm && now - h.palmAt > 0.45) {
      h.palmStarted = true;
      h.palmAt = now;
    }
    h.palm = palmNow;
    h.fist = fistNow;
    h.fistFor = fistNow ? h.fistFor + dt : 0;

    // Wave: two direction changes with meaningful horizontal travel.
    h.xs.push({ t: now, x: h.x });
    h.xs = h.xs.filter((p) => now - p.t < 1);
    h.wave = false;
    if (palmNow && h.xs.length > 5 && now - h.waveAt > 1.6) {
      let changes = 0;
      let lastDir = 0;
      let travel = 0;
      for (let i = 1; i < h.xs.length; i++) {
        const dx = h.xs[i].x - h.xs[i - 1].x;
        travel += Math.abs(dx);
        const dir = Math.abs(dx) < 0.002 ? lastDir : Math.sign(dx);
        if (lastDir !== 0 && dir !== lastDir) changes++;
        lastDir = dir;
      }
      if (changes >= 2 && travel > 0.06) {
        h.wave = true;
        h.waveAt = now;
      }
    }
  }

  private toPublic(h: HandState): TrackedHand {
    return {
      id: h.id, x: h.x, y: h.y, present: h.present, side: h.side, playerId: null,
      gesture: h.wave ? 'wave' : h.gesture,
      pinching: h.pinching,
      pinchStarted: h.pinchStarted,
      pinchReleased: h.pinchReleased,
      palm: h.palm,
      palmStarted: h.palmStarted,
      fist: h.fist,
      wave: h.wave,
      confidence: h.confidence,
      size: h.size,
      vx: h.vx,
      vy: h.vy,
      speed: h.speed,
      landmarks: h.landmarks,
    };
  }

  close() {
    try {
      this.landmarker?.close();
    } catch {
      /* ignore */
    }
    this.landmarker = null;
    this.ready = false;
  }
}

/** Attach hand observations to the stable player slots using wrist proximity. */
export function associateHands(hands: TrackedHand[], body: import('./types').BodyState): TrackedHand[] {
  const players = body.players?.filter((p) => p.present) ?? [];
  const targets: Array<{ playerId: number; side: -1 | 1; x: number; y: number }> = [];
  for (const p of players) {
    targets.push({ playerId: p.id, side: -1, x: p.pose.lWrist.x, y: p.pose.lWrist.y });
    targets.push({ playerId: p.id, side: 1, x: p.pose.rWrist.x, y: p.pose.rWrist.y });
  }
  if (!targets.length && body.present) {
    targets.push({ playerId: 0, side: -1, x: body.pose.lWrist.x, y: body.pose.lWrist.y });
    targets.push({ playerId: 0, side: 1, x: body.pose.rWrist.x, y: body.pose.rWrist.y });
  }
  const claimed = new Set<number>();
  return hands.map((h) => {
    let best = -1;
    let bestD = 0.2;
    for (let i = 0; i < targets.length; i++) {
      if (claimed.has(i)) continue;
      const dd = Math.hypot(targets[i].x - h.x, targets[i].y - h.y);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
    if (best >= 0) {
      claimed.add(best);
      return { ...h, playerId: targets[best].playerId, side: targets[best].side };
    }
    return { ...h, playerId: null };
  });
}

/**
 * When the hand model is unavailable (or in demo mode), use the pose wrists so
 * every lazy experience still has two gentle pointers.
 */
export function handsFromBody(body: import('./types').BodyState, available = false, error = ''): import('./types').HandsState {
  if (!body.present) {
    return { present: false, count: 0, hands: [], updatedAt: performance.now(), available, error };
  }
  const pose = body.pose;
  const gesture: HandGesture = body.armsWide ? 'open-palm' : body.reach ? 'point-up' : 'none';
  const mk = (side: -1 | 1, x: number, y: number): TrackedHand => ({
    id: side < 0 ? 9001 : 9002,
    x, y, present: true, side, playerId: 0, gesture,
    pinching: false, pinchStarted: false, pinchReleased: false,
    palm: body.armsWide, palmStarted: false, fist: false, wave: false,
    confidence: 0.55, size: 0.06,
    vx: 0, vy: 0, speed: body.motion * 0.4,
    landmarks: [],
  });
  return {
    present: true, count: 2,
    hands: [mk(-1, pose.lWrist.x, pose.lWrist.y), mk(1, pose.rWrist.x, pose.rWrist.y)],
    updatedAt: performance.now(), available, error,
  };
}

