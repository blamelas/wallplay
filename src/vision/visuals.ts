import { TAU, clamp, dist, makeCanvas, withAlpha } from '../core/util';
import type { Settings } from '../core/storage';
import type { Camera } from './camera';
import type { BodyState, LivePlayer, PosePoints, Vec2 } from './types';
import type { MPMask } from '@mediapipe/tasks-vision';

export interface MirrorOptions {
  alpha?: number;
  tint?: string;
  tintAlpha?: number;
  vignette?: number;
  soft?: number;
}

export interface CutoutOptions {
  color?: string;
  glowColor?: string;
  glow?: number;
  lean?: number;
  alpha?: number;
  slot?: number;
  tint?: string;
  outline?: boolean;
  precise?: boolean;
}

const CW = 320;
const CH = 480;
/** Face crop canvas: taller than wide, matching a real face's proportions. */
const FCW = 256;
const FCH = 280;

/**
 * Shared live-camera compositor.
 *
 * The player cut-out is built from the tracked joints: the live video is
 * masked by a soft, body-shaped silhouette. It is deliberately not described
 * as semantic background removal — occlusion and loose clothing can show
 * through. It is reliable, local and cheap enough to run every frame.
 */
export class CameraVisuals {
  private camera: Camera | null;
  private source: 'camera' | 'demo';
  private settings: Settings;
  private cutoutCanvases: HTMLCanvasElement[] = [];
  private cutCtx: CanvasRenderingContext2D[] = [];
  private maskCanvases: HTMLCanvasElement[] = [];
  private maskCtx: CanvasRenderingContext2D[] = [];
  private preciseMaskCanvases: HTMLCanvasElement[] = [];
  private preciseMaskCtx: CanvasRenderingContext2D[] = [];
  private masks: MPMask[] = [];
  private cutBounds = Array.from({ length: 2 }, () => ({ minX: 0, maxX: 1, minY: 0, maxY: 1, init: false }));
  private cutLast = Array.from({ length: 2 }, () => ({ cx: 0.5, cy: 0.5, span: 0.6, init: false }));
  private faceCanvases: HTMLCanvasElement[] = [];
  private faceCtx: CanvasRenderingContext2D[] = [];
  private faceBounds = Array.from({ length: 2 }, () => ({ cx: 0.5, cy: 0.3, w: 0.14, init: false }));

  constructor(camera: Camera | null, source: 'camera' | 'demo', settings: Settings) {
    this.camera = camera;
    this.source = source;
    this.settings = settings;
    for (let i = 0; i < 2; i++) {
      const c = makeCanvas(CW, CH);
      this.cutoutCanvases.push(c);
      this.cutCtx.push(c.getContext('2d')!);
      const m = makeCanvas(CW, CH);
      this.maskCanvases.push(m);
      this.maskCtx.push(m.getContext('2d')!);
      const pm = makeCanvas(CW, CH);
      this.preciseMaskCanvases.push(pm);
      this.preciseMaskCtx.push(pm.getContext('2d')!);
      const f = makeCanvas(FCW, FCH);
      this.faceCanvases.push(f);
      this.faceCtx.push(f.getContext('2d')!);
    }
  }

  setMasks(masks: MPMask[]) {
    this.masks = masks;
  }

  get active(): boolean {
    return !!(
      this.camera &&
      this.source === 'camera' &&
      this.settings.liveCamera &&
      this.camera.video.readyState >= 2 &&
      this.camera.active
    );
  }

  /** Full-screen mirrored camera, cover-fitted to the stage. */
  drawMirror(ctx: CanvasRenderingContext2D, W: number, H: number, opts: MirrorOptions = {}): boolean {
    if (!this.active) return false;
    const video = this.camera!.video;
    const vw = video.videoWidth || 4;
    const vh = video.videoHeight || 3;
    const s = Math.max(W / vw, H / vh);
    const dw = vw * s;
    const dh = vh * s;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    const alpha = opts.alpha ?? 1;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, dx, dy, dw, dh);
    ctx.restore();
    if (opts.soft) {
      ctx.save();
      ctx.globalAlpha = opts.soft;
      ctx.fillStyle = '#171029';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (opts.tint) {
      ctx.save();
      ctx.globalAlpha = (opts.tintAlpha ?? 0.25) * alpha;
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = opts.tint;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = (opts.tintAlpha ?? 0.08) * 0.55;
      ctx.fillStyle = opts.tint;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (opts.vignette) {
      const g = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(10,5,20,0)');
      g.addColorStop(1, `rgba(10,5,20,${clamp(opts.vignette)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    return true;
  }

  /**
   * Draw a live cut-out of the player at a game position, sized to the game's
   * avatar height. Returns false if there is no reliable live video/body.
   */
  /**
   * Crop the real face for a cartoon head. This is the only webcam imagery
   * that enters a character in the platform games: the cartoon body, clothes,
   * hair and outline all remain original. Returns null when the face is not
   * reliably inside the frame, so the original cartoon face stays visible.
   */
  faceFor(pose: PosePoints, slot = 0): HTMLCanvasElement | null {
    if (!this.active) return null;
    const head = pose.head;
    if (!head || head.x < 0.05 || head.x > 0.95 || head.y < 0.03 || head.y > 0.75) return null;
    const video = this.camera!.video;
    const vw = video.videoWidth || 4;
    const vh = video.videoHeight || 3;
    const shoulderW = Math.hypot(pose.lShoulder.x - pose.rShoulder.x, pose.lShoulder.y - pose.rShoulder.y);
    const headNeck = Math.hypot(head.x - pose.neck.x, head.y - pose.neck.y);
    const eyeMid = { x: (pose.lEye.x + pose.rEye.x) / 2, y: (pose.lEye.y + pose.rEye.y) / 2 };
    const eyeDist = Math.hypot(pose.lEye.x - pose.rEye.x, pose.lEye.y - pose.rEye.y);
    const earDist = Math.hypot(pose.lEar.x - pose.rEar.x, pose.lEar.y - pose.rEar.y);
    const faceMinX = Math.min(pose.lEar.x, pose.rEar.x, pose.nose.x);
    const faceMaxX = Math.max(pose.lEar.x, pose.rEar.x, pose.nose.x);
    const faceSpan = faceMaxX - faceMinX;
    // Degenerate/missing eye-ear geometry means no trustworthy face crop:
    // keep the original cartoon face rather than showing an arbitrary photo.
    if (faceSpan < 0.008 && eyeDist < 0.006) return null;
    const faceGeom = Math.max(faceSpan * 1.35, eyeDist * 2.4, shoulderW * 0.38);
    const base = clamp(faceGeom > 0.03 ? faceGeom : Math.max(shoulderW * 0.45, headNeck * 0.95), 0.055, 0.19);
    const fw = base;
    const fh = base * 1.09;
    const rawCx = faceSpan > 0.008 ? (faceMinX + faceMaxX) / 2 : head.x;
    const rawCy = eyeMid.y + base * 0.1;
    const fb = this.faceBounds[slot % 2];
    if (!fb.init || Math.abs(rawCx - fb.cx) > 0.24 || Math.abs(base - fb.w) > 0.1) {
      fb.cx = rawCx;
      fb.cy = rawCy;
      fb.w = base;
      fb.init = true;
    } else {
      const k = 0.3;
      fb.cx += (rawCx - fb.cx) * k;
      fb.cy += (rawCy - fb.cy) * k;
      fb.w += (base - fb.w) * k;
    }
    const w = fb.w;
    const h = w * 1.09;
    const x0 = clamp(fb.cx - w / 2, 0, 1);
    const x1 = clamp(fb.cx + w / 2, 0, 1);
    const y0 = clamp(fb.cy - h / 2, 0, 1);
    const y1 = clamp(fb.cy + h / 2, 0, 1);
    if (x1 - x0 < 0.035 || y1 - y0 < 0.035) return null;
    const c = this.faceCtx[slot % 2];
    c.clearRect(0, 0, FCW, FCH);
    c.save();
    c.translate(FCW, 0);
    c.scale(-1, 1);
    c.drawImage(video, (1 - x1) * vw, y0 * vh, (x1 - x0) * vw, (y1 - y0) * vh, 0, 0, FCW, FCH);
    c.restore();
    // Soft oval mask: no rectangular photo edge is ever visible.
    c.save();
    c.globalCompositeOperation = 'destination-in';
    c.translate(FCW / 2, FCH / 2);
    c.scale(1, FCH / FCW);
    const g = c.createRadialGradient(0, 0, FCW * 0.2, 0, 0, FCW * 0.5);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.82, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(-FCW, -FCW, FCW * 2, FCW * 2);
    c.restore();
    // Warm illustration grade, very light so the real face stays recognisable.
    c.save();
    c.globalCompositeOperation = 'soft-light';
    c.fillStyle = 'rgba(255, 210, 165, 0.2)';
    c.fillRect(0, 0, FCW, FCH);
    c.restore();
    return this.faceCanvases[slot % 2];
  }

  drawCutout(
    ctx: CanvasRenderingContext2D,
    pose: PosePoints,
    x: number,
    footY: number,
    height: number,
    opts: CutoutOptions = {},
  ): boolean {
    if (!this.active) return false;
    const slot = opts.slot ?? 0;
    const cut = this.cutoutCanvases[slot % 2];
    const c = this.cutCtx[slot % 2];
    const m = this.maskCtx[slot % 2];
    if (!this.paintCutout(c, m, pose, slot, opts.precise !== false)) return false;
    const dw = height * (CW / CH);
    const dh = height;
    ctx.save();
    ctx.translate(x, footY);
    ctx.rotate(opts.lean ?? 0);
    ctx.globalAlpha *= opts.alpha ?? 1;
    if (opts.glow !== 0) {
      ctx.shadowColor = opts.glowColor ?? opts.color ?? '#FFD166';
      ctx.shadowBlur = opts.glow ?? 28;
    }
    ctx.drawImage(cut, -dw / 2, -dh, dw, dh);
    ctx.shadowBlur = 0;
    // second pass keeps the figure crisp while the first provides the glow
    ctx.drawImage(cut, -dw / 2, -dh, dw, dh);
    ctx.restore();
    return true;
  }

  private paintCutout(c: CanvasRenderingContext2D, m: CanvasRenderingContext2D, pose: PosePoints, slot: number, precise: boolean): boolean {
    const video = this.camera!.video;
    const vw = video.videoWidth || 4;
    const vh = video.videoHeight || 3;
    const pts = [
      pose.head, pose.neck, pose.lShoulder, pose.rShoulder, pose.lElbow, pose.rElbow,
      pose.lWrist, pose.rWrist, pose.lHip, pose.rHip, pose.lKnee, pose.rKnee, pose.lAnkle, pose.rAnkle,
    ];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    // Smooth the crop window so faces and bodies do not jump in scale when a
    // wrist or ankle landmark flickers. A large horizontal jump means the slot
    // changed person, so snap once instead of dragging one face onto another.
    const sb = this.cutBounds[slot % 2];
    const last = this.cutLast[slot % 2];
    const rawCx = (minX + maxX) / 2;
    const rawCy = (minY + maxY) / 2;
    const rawSpan = Math.max(0.08, Math.max(maxX - minX, maxY - minY));
    const jumped = last.init && (Math.abs(rawCx - last.cx) > 0.22 || rawSpan / last.span > 1.75 || rawSpan / last.span < 0.57);
    if (!sb.init || jumped) {
      sb.minX = minX; sb.maxX = maxX; sb.minY = minY; sb.maxY = maxY; sb.init = true;
    } else {
      const k = 0.28;
      sb.minX += (minX - sb.minX) * k;
      sb.maxX += (maxX - sb.maxX) * k;
      sb.minY += (minY - sb.minY) * k;
      sb.maxY += (maxY - sb.maxY) * k;
    }
    last.cx = rawCx; last.cy = rawCy; last.span = rawSpan; last.init = true;
    minX = sb.minX; maxX = sb.maxX; minY = sb.minY; maxY = sb.maxY;
    let w = Math.max(0.2, (maxX - minX) * 1.32);
    let h = Math.max(0.3, (maxY - minY) * 1.2);
    const aspect = CW / CH;
    if (w / h < aspect) w = h * aspect;
    else h = w / aspect;
    w = Math.min(1.05, w * 1.06);
    h = Math.min(1.05, h * 1.06);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2 - 0.022;
    const mx0 = clamp(cx - w / 2, 0, 1 - w);
    const my0 = clamp(cy - h / 2, 0, 1 - h);
    const mx1 = mx0 + w;
    const rawX = 1 - mx1;
    c.clearRect(0, 0, CW, CH);
    c.save();
    c.translate(CW, 0);
    c.scale(-1, 1);
    c.drawImage(video, rawX * vw, my0 * vh, w * vw, h * vh, 0, 0, CW, CH);
    c.restore();
    // warm film grade
    c.save();
    c.globalCompositeOperation = 'soft-light';
    c.fillStyle = 'rgba(255,209,102,0.18)';
    c.fillRect(0, 0, CW, CH);
    c.restore();

    // Prefer MediaPipe's segmentation when it is readable on this device.
    let usedPrecise = false;
    if (precise) {
      const seg = this.masks[slot % 2] ?? this.masks[0];
      if (seg) {
        try {
          const data = seg.getAsFloat32Array();
          const sw = seg.width;
          const sh = seg.height;
          if (data && data.length >= sw * sh) {
            const pm = this.preciseMaskCtx[slot % 2];
            const img = pm.createImageData(CW, CH);
            const pixels = img.data;
            let painted = 0;
            for (let y = 0; y < CH; y += 2) {
              const v = y / CH;
              const my = my0 + v * h;
              const sy = Math.min(sh - 1, Math.max(0, Math.floor(my * sh)));
              for (let x = 0; x < CW; x += 2) {
                const u = x / CW;
                const mx = mx0 + u * w;
                const rawX = 1 - mx;
                const sx = Math.min(sw - 1, Math.max(0, Math.floor(rawX * sw)));
                const alpha = data[sy * sw + sx];
                if (alpha > 0.08) {
                  painted++;
                  const a = Math.min(255, Math.round(alpha * 255));
                  const idx = (y * CW + x) * 4;
                  pixels[idx] = 255;
                  pixels[idx + 1] = 255;
                  pixels[idx + 2] = 255;
                  pixels[idx + 3] = a;
                  if (x + 1 < CW) {
                    const idx2 = idx + 4;
                    pixels[idx2] = 255;
                    pixels[idx2 + 1] = 255;
                    pixels[idx2 + 2] = 255;
                    pixels[idx2 + 3] = a;
                  }
                  if (y + 1 < CH) {
                    const idx3 = ((y + 1) * CW + x) * 4;
                    pixels[idx3] = 255;
                    pixels[idx3 + 1] = 255;
                    pixels[idx3 + 2] = 255;
                    pixels[idx3 + 3] = a;
                    if (x + 1 < CW) {
                      const idx4 = idx3 + 4;
                      pixels[idx4] = 255;
                      pixels[idx4 + 1] = 255;
                      pixels[idx4 + 2] = 255;
                      pixels[idx4 + 3] = a;
                    }
                  }
                }
              }
            }
            const totalSampled = Math.ceil(CW / 2) * Math.ceil(CH / 2);
            if (painted > totalSampled * 0.015 && painted < totalSampled * 0.92) {
              pm.putImageData(img, 0, 0);
              c.save();
              c.globalCompositeOperation = 'destination-in';
              c.filter = 'blur(1.5px)';
              c.drawImage(this.preciseMaskCanvases[slot % 2], 0, 0);
              c.filter = 'none';
              c.restore();
              usedPrecise = true;
            }
          }
        } catch {
          /* fall through to the joint silhouette */
        }
      }
    }
    if (!usedPrecise) {
    // body-shaped mask
    const map = (p: Vec2) => ({ x: (p.x - mx0) / w * CW, y: (p.y - my0) / h * CH });
    m.clearRect(0, 0, CW, CH);
    m.save();
    m.fillStyle = '#fff';
    m.strokeStyle = '#fff';
    m.lineCap = 'round';
    m.lineJoin = 'round';
    const head = map(pose.head);
    const neck = map(pose.neck);
    const ls = map(pose.lShoulder);
    const rs = map(pose.rShoulder);
    const lh = map(pose.lHip);
    const rh = map(pose.rHip);
    const shoulderMid = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
    const hipMid = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
    const torsoW = Math.max(25, dist(ls.x, ls.y, rs.x, rs.y) * 1.05);
    const headR = Math.max(20, dist(head.x, head.y, neck.x, neck.y) * 0.72);
    m.beginPath();
    m.arc(head.x, head.y, headR, 0, TAU);
    m.fill();
    // torso capsule
    m.lineWidth = torsoW;
    m.beginPath();
    m.moveTo(neck.x, neck.y + headR * 0.25);
    m.lineTo(hipMid.x, hipMid.y);
    m.stroke();
    m.beginPath();
    m.ellipse(hipMid.x, hipMid.y, torsoW * 0.54, torsoW * 0.4, 0, 0, TAU);
    m.fill();
    const armW = Math.max(12, torsoW * 0.32);
    m.lineWidth = armW;
    for (const [s, e, wst] of [
      [ls, map(pose.lElbow), map(pose.lWrist)],
      [rs, map(pose.rElbow), map(pose.rWrist)],
    ] as const) {
      m.beginPath();
      m.moveTo(s.x, s.y);
      m.lineTo(e.x, e.y);
      m.lineTo(wst.x, wst.y);
      m.stroke();
      m.beginPath();
      m.arc(wst.x, wst.y, armW * 0.62, 0, TAU);
      m.fill();
    }
    const legW = Math.max(14, torsoW * 0.38);
    m.lineWidth = legW;
    for (const [hip, knee, ankle] of [
      [lh, map(pose.lKnee), map(pose.lAnkle)],
      [rh, map(pose.rKnee), map(pose.rAnkle)],
    ] as const) {
      m.beginPath();
      m.moveTo(hip.x, hip.y);
      m.lineTo(knee.x, knee.y);
      m.lineTo(ankle.x, ankle.y);
      m.stroke();
      m.beginPath();
      m.ellipse(ankle.x, ankle.y + legW * 0.18, legW * 0.68, legW * 0.42, 0, 0, TAU);
      m.fill();
    }
    m.restore();
    c.save();
    c.globalCompositeOperation = 'destination-in';
    c.filter = 'blur(2px)';
    c.drawImage(m.canvas, 0, 0);
    c.filter = 'none';
    c.restore();
    }

    // inner color tint to belong to the world
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(255,244,221,0.06)';
    c.fillRect(0, 0, CW, CH);
    c.restore();
    return true;
  }

  /** Glowing tracked outline, for mirror-mode experiences and co-op. */
  drawBodyAura(
    ctx: CanvasRenderingContext2D,
    pose: PosePoints,
    W: number,
    H: number,
    opts: { color?: string; alpha?: number; width?: number; sparks?: boolean; time?: number } = {},
  ) {
    const color = opts.color ?? '#7BE0C3';
    const alpha = opts.alpha ?? 0.5;
    const line = opts.width ?? 7;
    const t = opts.time ?? 0;
    const P = (p: Vec2) => ({ x: p.x * W, y: p.y * H });
    const head = P(pose.head), neck = P(pose.neck);
    const ls = P(pose.lShoulder), rs = P(pose.rShoulder);
    const le = P(pose.lElbow), re = P(pose.rElbow);
    const lw = P(pose.lWrist), rw = P(pose.rWrist);
    const lh = P(pose.lHip), rh = P(pose.rHip);
    const lk = P(pose.lKnee), rk = P(pose.rKnee);
    const la = P(pose.lAnkle), ra = P(pose.rAnkle);
    const sh = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
    const hp = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
    const torso = Math.max(30, Math.hypot(sh.x - hp.x, sh.y - hp.y));
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.lineWidth = line;
    const limb = (a: Vec2, b: Vec2, c: Vec2, bow: number) => {
      // gentle outside bow keeps it feeling hand-drawn rather than robotic
      const mx = (a.x + c.x) / 2 + (b.x - (a.x + c.x) / 2) * bow;
      const my = (a.y + c.y) / 2 + (b.y - (a.y + c.y) / 2) * bow;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, c.x, c.y);
      ctx.stroke();
    };
    limb(ls, le, lw, 1.25);
    limb(rs, re, rw, 1.25);
    limb(lh, lk, la, 1.18);
    limb(rh, rk, ra, 1.18);
    // torso outline, no cross-bars
    const tw = Math.max(18, Math.hypot(ls.x - rs.x, ls.y - rs.y));
    ctx.beginPath();
    ctx.moveTo(ls.x, ls.y);
    ctx.quadraticCurveTo(sh.x - tw * 0.55, (sh.y + hp.y) / 2, lh.x, lh.y);
    ctx.moveTo(rs.x, rs.y);
    ctx.quadraticCurveTo(sh.x + tw * 0.55, (sh.y + hp.y) / 2, rh.x, rh.y);
    ctx.stroke();
    // head halo
    const r = Math.max(18, Math.hypot(head.x - neck.x, head.y - neck.y) * 0.48);
    ctx.lineWidth = Math.max(3, line * 0.7);
    ctx.beginPath();
    ctx.arc(head.x, head.y, r, 0, TAU);
    ctx.stroke();
    // tiny orbit sparkles
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = t * 1.4 + i * 2.1;
      ctx.beginPath();
      ctx.arc(head.x + Math.cos(a) * (r + 10), head.y + Math.sin(a) * (r + 8), 2.2, 0, TAU);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    if (opts.sparks) {
      for (const [i, p] of [lw, rw].entries()) {
        ctx.fillStyle = withAlpha(color, 0.85);
        ctx.beginPath();
        ctx.arc(p.x + Math.sin(t * 3 + i * 2) * 8, p.y + Math.cos(t * 3 + i) * 6, 4.5, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawPlayerAura(ctx: CanvasRenderingContext2D, player: LivePlayer, W: number, H: number, opts: Parameters<CameraVisuals['drawBodyAura']>[4] = {}) {
    if (!player.present) return;
    this.drawBodyAura(ctx, player.pose, W, H, opts);
  }
}
