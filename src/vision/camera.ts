import type { TrackedHand } from './types';

export type CameraErrorCode =
  | 'denied'
  | 'missing'
  | 'busy'
  | 'insecure'
  | 'unsupported'
  | 'unknown';

export class CameraError extends Error {
  code: CameraErrorCode;
  constructor(code: CameraErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export interface FrameStats {
  luma: number;
  contrast: number;
  ok: boolean;
  dark: boolean;
}

/**
 * Local camera access. Frames never leave the device; nothing is recorded.
 */
export class Camera {
  video: HTMLVideoElement;
  stream: MediaStream | null = null;
  private statsCanvas: HTMLCanvasElement;
  private statsCtx: CanvasRenderingContext2D;
  private statsAt = 0;
  stats: FrameStats = { luma: 0.5, contrast: 0.2, ok: false, dark: false };
  onEnded: (() => void) | null = null;
  deviceId: string | null = null;

  constructor() {
    const v = document.createElement('video');
    v.autoplay = true;
    v.muted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.style.position = 'fixed';
    v.style.opacity = '0';
    v.style.pointerEvents = 'none';
    v.style.width = '2px';
    v.style.height = '2px';
    v.style.left = '-10px';
    v.style.top = '-10px';
    document.body.appendChild(v);
    this.video = v;
    this.statsCanvas = document.createElement('canvas');
    this.statsCanvas.width = 32;
    this.statsCanvas.height = 24;
    this.statsCtx = this.statsCanvas.getContext('2d', { willReadFrequently: true })!;
  }

  static isSupported() {
    return !!navigator.mediaDevices?.getUserMedia;
  }

  get active() {
    return !!this.stream && this.video.readyState >= 2;
  }

  async start(deviceId?: string) {
    if (!window.isSecureContext) {
      throw new CameraError('insecure', 'Camera needs a secure (https) page.');
    }
    if (!Camera.isSupported()) {
      throw new CameraError('unsupported', 'This browser cannot use a camera.');
    }
    this.stop();
    const video: MediaTrackConstraints = {
      facingMode: 'user',
      width: { ideal: 960 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 },
    };
    if (deviceId) {
      video.deviceId = { exact: deviceId };
      delete video.facingMode;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    } catch (err) {
      const e = err as DOMException;
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') {
        throw new CameraError('denied', 'Camera permission was not granted.');
      }
      if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') {
        // retry with default camera (overconstrained device id)
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (err2) {
          const e2 = err2 as DOMException;
          if (e2.name === 'NotAllowedError') throw new CameraError('denied', 'Camera permission was not granted.');
          if (e2.name === 'NotFoundError') throw new CameraError('missing', 'No camera was found.');
          throw new CameraError('busy', 'The camera is busy in another app.');
        }
      } else if (e.name === 'NotReadableError' || e.name === 'TrackStartError') {
        throw new CameraError('busy', 'The camera is busy in another app.');
      } else {
        throw new CameraError('unknown', e.message || 'Camera could not start.');
      }
    }
    this.stream = stream;
    this.deviceId = deviceId ?? stream.getVideoTracks()[0]?.getSettings().deviceId ?? null;
    this.video.srcObject = stream;
    const track = stream.getVideoTracks()[0];
    if (track) {
      track.addEventListener('ended', () => {
        this.onEnded?.();
      });
    }
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new CameraError('busy', 'The camera took too long to start.')), 12000);
      const done = () => {
        clearTimeout(t);
        resolve();
      };
      if (this.video.readyState >= 2) done();
      else {
        this.video.addEventListener('loadedmetadata', () => done(), { once: true });
        this.video.addEventListener('error', () => {
          clearTimeout(t);
          reject(new CameraError('unknown', 'The camera video could not be read.'));
        }, { once: true });
      }
    });
    try {
      await this.video.play();
    } catch {
      /* autoplay of a muted, user-started stream is allowed; ignore edge cases */
    }
    // wait for one real frame
    await new Promise<void>((r) => {
      if (this.video.videoWidth > 0) r();
      else this.video.addEventListener('loadeddata', () => r(), { once: true });
    });
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    try {
      this.video.pause();
    } catch {
      /* ignore */
    }
    this.video.srcObject = null;
  }

  async listDevices() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'videoinput');
    } catch {
      return [];
    }
  }

  /** sample the frame at ~2 Hz for lighting feedback; never stored */
  sampleStats(now: number) {
    if (now - this.statsAt < 500 || this.video.videoWidth === 0) return this.stats;
    this.statsAt = now;
    try {
      this.statsCtx.drawImage(this.video, 0, 0, 32, 24);
      const data = this.statsCtx.getImageData(0, 0, 32, 24).data;
      let sum = 0;
      let sum2 = 0;
      const n = 32 * 24;
      for (let i = 0; i < data.length; i += 4) {
        const l = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
        sum += l;
        sum2 += l * l;
      }
      const mean = sum / n;
      const variance = Math.max(0, sum2 / n - mean * mean);
      this.stats = {
        luma: mean,
        contrast: Math.sqrt(variance),
        dark: mean < 0.22,
        ok: mean > 0.22 && mean < 0.96,
      };
    } catch {
      /* ignore sample failures */
    }
    return this.stats;
  }

  /** draw a mirrored preview + tracking skeleton into a canvas */
  drawPreview(canvas: HTMLCanvasElement, joints?: Array<{ x: number; y: number }>, hands?: TrackedHand[], fit: 'cover' | 'contain' = 'cover') {
    if (!this.active) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cw = canvas.width;
    const ch = canvas.height;
    if (!cw || !ch) return;
    const vw = this.video.videoWidth || 4;
    const vh = this.video.videoHeight || 3;
    const s = fit === 'contain' ? Math.min(cw / vw, ch / vh) : Math.max(cw / vw, ch / vh);
    const dw = vw * s;
    const dh = vh * s;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;
    ctx.save();
    ctx.fillStyle = '#140d24';
    ctx.fillRect(0, 0, cw, ch);
    ctx.translate(cw, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(this.video, dx, dy, dw, dh);
    ctx.restore();
    // subtle warm grade + vignette
    const g = ctx.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, 'rgba(23,16,41,0.28)');
    g.addColorStop(0.5, 'rgba(23,16,41,0.05)');
    g.addColorStop(1, 'rgba(23,16,41,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
    if (joints && joints.length) this.drawSkeleton(ctx, joints, cw, ch, dx, dy, dw, dh);
    if (hands && hands.length) this.drawHands(ctx, hands, cw, ch, dx, dy, dw, dh);
  }

  private drawHands(
    ctx: CanvasRenderingContext2D,
    hands: TrackedHand[],
    cw: number,
    ch: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ) {
    const chains = [
      [0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12],
      [0, 13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17],
    ];
    for (const h of hands) {
      if (!h.present || !h.landmarks?.length) continue;
      const color = h.playerId === 1 ? '#FFD166' : h.playerId === 0 ? '#7BE0C3' : '#B79CFF';
      const px = (p: { x: number; y: number }) => ({ x: dx + p.x * dw, y: dy + p.y * dh });
      ctx.save();
      ctx.lineWidth = Math.max(2, cw / 300);
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      for (const chain of chains) {
        ctx.beginPath();
        chain.forEach((idx, i) => {
          const q = h.landmarks[idx];
          if (!q) return;
          const p = px(q);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }
      for (const idx of [0, 4, 8, 12, 16, 20]) {
        const q = h.landmarks[idx];
        if (!q) continue;
        const p = px(q);
        ctx.beginPath();
        ctx.fillStyle = idx === 8 ? '#FFF4DD' : color;
        ctx.arc(p.x, p.y, Math.max(2.5, cw / 260), 0, Math.PI * 2);
        ctx.fill();
      }
      if (h.pinching) {
        const p = px(h.landmarks[8]);
        ctx.beginPath();
        ctx.strokeStyle = '#FFF4DD';
        ctx.lineWidth = 2;
        ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSkeleton(
    ctx: CanvasRenderingContext2D,
    joints: Array<{ x: number; y: number }>,
    cw: number,
    ch: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ) {
    const pairs: Array<[number, number]> = [
      [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24],
      [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [0, 11], [0, 12],
    ];
    const px = (i: number) => {
      const p = joints[i];
      if (!p) return null;
      return { x: cw - (dx + p.x * dw), y: dy + p.y * dh };
    };
    ctx.save();
    ctx.lineWidth = Math.max(3, cw / 220);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(123,224,195,0.9)';
    ctx.shadowColor = 'rgba(123,224,195,0.75)';
    ctx.shadowBlur = 12;
    for (const [a, b] of pairs) {
      const pa = px(a);
      const pb = px(b);
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      const p = px(idx);
      if (!p) continue;
      ctx.beginPath();
      ctx.fillStyle = idx === 0 ? '#FFD166' : '#FFF4DD';
      ctx.arc(p.x, p.y, Math.max(3, cw / 230), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
