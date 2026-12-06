import { TAU, clamp, randRange, withAlpha, outlinedText, leafPath } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState, PosePoints } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';

import { paintSky } from '../art/scenery';
import { drawBodyGlow } from '../art/characters';

const META = GAME_META.paint;

const PALETTE = ['#FF7A5C', '#22A99B', '#FFB35C', '#B79CFF', '#5FC7E8', '#F05A8C'];
const SOFT = ['#FFB3A0', '#7BE0C3', '#FFD166', '#D4C2FF', '#B9E7F5', '#FFB3C9'];

export class PaintGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private t = 0;
  private duration = 90;
  private art!: HTMLCanvasElement;
  private actx!: CanvasRenderingContext2D;
  private paper!: HTMLCanvasElement;
  private res = 2;
  private prev: Partial<Record<'lh' | 'rh' | 'lf' | 'rf', { x: number; y: number }>> = {};
  private colorShift = 0;
  private painted = 0;
  private scoreBank = 0;
  private blooms = 0;
  private lastNote = 0;
  private lastStamp = 0;
  private currentBody: BodyState | null = null;
  private done = 0;
  private finished = false;
  private hintStage = 0;
  private bridgeAt = 0;
  private ending = false;
  private promptCleared = false;

  start(host: GameHost) {
    this.host = host;
    this.duration = Math.max(50, Math.round(90 * host.lengthScale));
    host.setSong('paint');
    host.setProgress(0, 'paint with big movements');
    host.setHint('Move your hands and feet to paint', 'arms', 8);
    host.setPrompt('Paint the whole wall!', 'jump to grow flowers');
    this.buildPaper();
  }

  private buildPaper() {
    const host = this.host;
    const W = host.W;
    const H = host.H;
    this.res = Math.min(2, 2800 / W);
    const pw = Math.round(W * this.res);
    const ph = Math.round(H * this.res);
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext('2d')!;
    this.paper = c;
    const art = document.createElement('canvas');
    art.width = pw;
    art.height = ph;
    this.art = art;
    this.actx = art.getContext('2d')!;
    const sx = this.res;
    // warm paper
    const g = ctx.createLinearGradient(0, 0, W * sx, H * sx);
    g.addColorStop(0, '#FFF6E3');
    g.addColorStop(0.5, '#FBEDD2');
    g.addColorStop(1, '#F7E4C3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    // paper grain
    const rng = mulberry32(918);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = withAlpha(i % 3 ? '#8A6A4A' : '#FFFFFF', rng() * 0.05);
      const x = rng() * c.width;
      const y = rng() * c.height;
      ctx.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2);
    }
    // botanical border
    ctx.save();
    for (let side = 0; side < 4; side++) {
      ctx.save();
      ctx.translate(side === 0 ? 0 : side === 1 ? c.width : side === 2 ? c.width : 0, side === 0 ? 0 : side === 1 ? 0 : side === 2 ? c.height : c.height);
      ctx.rotate(side === 0 ? 0 : side === 1 ? Math.PI / 2 : side === 2 ? Math.PI : -Math.PI / 2);
      const len = side % 2 === 0 ? c.width : c.height;
      ctx.strokeStyle = 'rgba(34,169,155,0.28)';
      ctx.lineWidth = 2.4 * sx;
      for (let i = 0; i < Math.floor(len / (110 * sx)) + 1; i++) {
        const x = i * 110 * sx + 40 * sx;
        ctx.beginPath();
        ctx.moveTo(x, 18 * sx);
        ctx.bezierCurveTo(x + 30 * sx, 4 * sx, x + 62 * sx, 30 * sx, x + 92 * sx, 16 * sx);
        ctx.stroke();
        for (let j = 0; j < 3; j++) {
          leafPath(ctx, x + 20 * sx + j * 24 * sx, 18 * sx - j * 2 * sx, 18 * sx, 7 * sx, -0.5 + j * 0.4);
          ctx.fillStyle = withAlpha(j % 2 ? '#22A99B' : '#FFB35C', 0.22);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
    // tiny signature
    ctx.save();
    ctx.font = `700 ${9 * sx}px 'Nunito', sans-serif`;
    ctx.fillStyle = 'rgba(90,60,40,0.32)';
    ctx.textAlign = 'right';
    ctx.fillText('made with WALLPLAY', c.width - 24 * sx, c.height - 18 * sx);
    ctx.restore();
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    this.colorShift += dt * 0.06;
    if (!this.promptCleared && this.t > 5) {
      this.promptCleared = true;
      host.setPrompt();
    }
    if (this.done > 0) {
      this.done += dt;
      if (this.done > 2 && !this.finished) {
        this.finished = true;
        host.finish();
      }
      return;
    }

    const W = host.W;
    const H = host.H;
    const pose = body.pose;
    const points: Array<['lh' | 'rh' | 'lf' | 'rf', { x: number; y: number }, number]> = [
      ['lh', pose.lWrist, 0],
      ['rh', pose.rWrist, 2],
      ['lf', pose.lAnkle, 4],
      ['rf', pose.rAnkle, 5],
    ];
    const visible = body.present && body.source === 'camera' ? true : body.source === 'demo';
    if (visible) {
      for (const [key, p, colorIdx] of points) {
        const x = p.x * W;
        const y = p.y * H;
        const prev = this.prev[key];
        if (prev) {
          const d = Math.hypot(x - prev.x, y - prev.y);
          if (d > W * 0.16) {
            this.prev[key] = { x, y };
          } else if (d > 1.6) {
            const isFoot = key === 'lf' || key === 'rf';
            const width = clamp(7 + d * 0.09, 8, 26) * (isFoot ? 1.15 : 1);
            const col = PALETTE[(colorIdx + Math.floor(this.colorShift)) % PALETTE.length];
            this.stroke(prev.x, prev.y, x, y, col, width, isFoot);
            if (d < W * 0.08) {
              this.painted += d;
              this.scoreBank += d * 0.0008;
              if (this.scoreBank > 12) {
                host.addScore(Math.round(this.scoreBank), { quiet: true });
                this.scoreBank = 0;
              }
            }
            if (!host.reducedMotion && Math.random() < 0.18) {
              host.fx.spawn({ x, y, kind: 'dot', color: SOFT[colorIdx % SOFT.length], speed: 30, angle: randRange(0, TAU), life: 0.7, gravity: -20, size: 4 + Math.random() * 4, glow: 10 });
            }
            this.playNote(y, colorIdx);
          }
        }
        this.prev[key] = { x, y };
      }
      // foot stamps
      if (this.t - this.lastStamp > 0.22) {
        this.lastStamp = this.t;
        for (const [key, p, colorIdx] of [['lf', pose.lAnkle, 4], ['rf', pose.rAnkle, 5]] as const) {
          const prev = this.prev[key];
          if (prev && Math.hypot(p.x * W - prev.x, p.y * H - prev.y) > 14) {
            this.stamp(p.x * W, p.y * H, SOFT[colorIdx % SOFT.length]);
          }
        }
      }
      // rainbow bridge between open arms
      const lx = pose.lWrist.x * W;
      const ly = pose.lWrist.y * H;
      const rx = pose.rWrist.x * W;
      const ry = pose.rWrist.y * H;
      const span = Math.hypot(rx - lx, ry - ly);
      if (span > W * 0.24) {
        this.bridge(lx, ly, rx, ry);
        if (this.t - this.bridgeAt > 0.9) {
          this.bridgeAt = this.t;
          host.addScore(3, { quiet: true });
          host.audio.sfx('sparkle', { volume: 0.4 });
        }
      }
      // jump bloom
      if (body.justJumped) {
        const cx = ((pose.lHip.x + pose.rHip.x) / 2) * W;
        const cy = (((pose.lHip.y + pose.rHip.y) / 2) - 0.06) * H;
        this.bloom(cx, cy);
        this.blooms++;
        host.addScore(25, { x: cx, y: cy, color: '#FFD166', label: '+25 bloom' });
        host.audio.sfx('star');
        host.fx.burst(cx, cy, { count: 20, kind: ['petal', 'dot', 'star'], color: ['#FF7A5C', '#FFD166', '#B79CFF', '#7BE0C3'], speed: 280, life: 1.2, gravity: 40, size: 12, glow: 8 });
      }
    }

    host.setProgress(clamp(this.t / this.duration), `${Math.ceil(Math.max(0, this.duration - this.t))}s of painting`);
    host.audio.setEnergy(clamp(body.motion * 0.7 + 0.2));

    if (this.hintStage === 0 && this.painted > W * 1.5) {
      this.hintStage = 1;
      host.setHint('Stretch both arms wide for a rainbow bridge', 'arms', 7);
    }
    if (this.hintStage === 1 && this.blooms >= 2) {
      this.hintStage = 2;
      host.setHint('Crouch low and paint the floor', 'duck', 6);
    }
    if (this.t > this.duration && !this.ending) {
      this.ending = true;
      this.done = 0.001;
      this.host.setPrompt('The gallery is open!', 'look at what you made');
      this.host.audio.sfx('success');
      this.host.fx.burst(W * 0.5, H * 0.45, {
        count: 70, kind: ['confetti', 'petal', 'star'], color: ['#FF7A5C', '#22A99B', '#FFD166', '#B79CFF', '#FFF4DD'],
        speed: 420, life: 1.8, gravity: 180, size: 10, glow: 6,
      });
    }
  }

  private stroke(ax: number, ay: number, bx: number, by: number, color: string, width: number, soft: boolean) {
    const ctx = this.actx;
    const s = this.res;
    ctx.save();
    ctx.scale(s, s);
    // soft brush bloom under the ribbon
    ctx.strokeStyle = color;
    ctx.globalAlpha = soft ? 0.1 : 0.14;
    ctx.lineWidth = width * 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2, bx, by);
    ctx.stroke();
    ctx.globalAlpha = soft ? 0.5 : 0.8;
    ctx.lineWidth = width;
    const mx = (ax + bx) / 2 + Math.sin(this.t * 2 + ax) * 2;
    const my = (ay + by) / 2 + Math.cos(this.t * 2 + ay) * 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.stroke();
    // highlight core
    ctx.strokeStyle = withAlpha('#FFF4DD', soft ? 0.2 : 0.32);
    ctx.lineWidth = Math.max(2, width * 0.25);
    ctx.stroke();
    ctx.restore();
  }

  private stamp(x: number, y: number, color: string) {
    const ctx = this.actx;
    const s = this.res;
    ctx.save();
    ctx.scale(s, s);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(i * 2.1) * 10, y + Math.sin(i * 2.1) * 10, 10, 6, i, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private bridge(lx: number, ly: number, rx: number, ry: number) {
    const ctx = this.actx;
    const s = this.res;
    ctx.save();
    ctx.scale(s, s);
    const mx = (lx + rx) / 2;
    const my = Math.min(ly, ry) - Math.abs(rx - lx) * 0.16;
    const g = ctx.createLinearGradient(lx, ly, rx, ry);
    g.addColorStop(0, '#FF7A5C');
    g.addColorStop(0.3, '#FFD166');
    g.addColorStop(0.6, '#22A99B');
    g.addColorStop(1, '#B79CFF');
    ctx.strokeStyle = g;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(mx, my, rx, ry);
    ctx.stroke();
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 14]);
    ctx.stroke();
    ctx.restore();
  }

  private bloom(x: number, y: number) {
    const ctx = this.actx;
    const s = this.res;
    ctx.save();
    ctx.scale(s, s);
    const petals = 8;
    const r = 34 + Math.random() * 22;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU + this.t * 0.3;
      ctx.fillStyle = withAlpha(PALETTE[i % PALETTE.length], 0.3);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.52, r * 0.26, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = withAlpha('#FFD166', 0.7);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.28, 0, TAU);
    ctx.fill();
    ctx.fillStyle = withAlpha('#FFF4DD', 0.8);
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, r * 0.12, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private playNote(y: number, colorIdx: number) {
    if (this.t - this.lastNote < 0.16) return;
    this.lastNote = this.t;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16];
    const idx = Math.floor(clamp(1 - y / this.host.H) * scale.length);
    this.host.audio.noteNow(60 + scale[clamp(idx, 0, scale.length - 1)] + (colorIdx % 2) * 12, {
      voice: 'glass', gain: 0.025, dur: 0.6,
    });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    paintSky(ctx, W, H, [[0, '#F9EAD0'], [1, '#F3DEBC']]);
    const live = host.camera.active
      ? host.camera.drawMirror(ctx, W, H, { alpha: 0.94, tint: '#FFF0D0', tintAlpha: 0.22, vignette: 0.14, soft: 0.02 })
      : false;
    if (live) {
      // the live image becomes the canvas; paper only whispers over it
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.drawImage(this.paper, 0, 0, W, H);
      ctx.restore();
    } else {
      ctx.drawImage(this.paper, 0, 0, W, H);
    }
    ctx.drawImage(this.art, 0, 0, W, H);
    // a small painting spirit follows the child's head when there is no camera
    const body = this.currentBody;
    if (!live && body && (body.present || body.source === 'demo')) {
      const hx = body.pose.head.x * W;
      const hy = body.pose.head.y * H;
      const r = clamp(body.height * H * 0.1, 22, 62);
      ctx.save();
      ctx.globalAlpha = 0.8;
      const aura = ctx.createRadialGradient(hx, hy, 2, hx, hy, r * 2.6);
      aura.addColorStop(0, 'rgba(255,244,221,0.42)');
      aura.addColorStop(1, 'rgba(255,244,221,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(hx - r * 3, hy - r * 3, r * 6, r * 6);
      // scarf
      ctx.strokeStyle = '#FF7A5C';
      ctx.lineWidth = Math.max(4, r * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - r * 0.5, hy + r * 0.7);
      ctx.bezierCurveTo(hx - r * 1.3, hy + r * 0.8 + Math.sin(this.t * 4) * 6, hx - r * 1.9, hy + r * 1.3, hx - r * 2.5, hy + r * 0.7);
      ctx.stroke();
      ctx.fillStyle = '#FFF4DD';
      ctx.strokeStyle = 'rgba(42,21,56,0.55)';
      ctx.lineWidth = Math.max(2, r * 0.06);
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3A2140';
      ctx.beginPath();
      ctx.moveTo(hx - r * 0.5, hy - r * 0.55);
      ctx.quadraticCurveTo(hx - r * 0.2, hy - r * 1.35, hx + r * 0.25, hy - r * 0.9);
      ctx.quadraticCurveTo(hx + r * 0.02, hy - r * 0.7, hx + r * 0.08, hy - r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(42,21,56,0.9)';
      const blink = Math.sin(this.t * 1.4) > 0.985 ? 0.1 : 1;
      ctx.beginPath();
      ctx.ellipse(hx - r * 0.3, hy + r * 0.05, r * 0.08, r * 0.12 * blink, 0, 0, TAU);
      ctx.ellipse(hx + r * 0.3, hy + r * 0.05, r * 0.08, r * 0.12 * blink, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(42,21,56,0.9)';
      ctx.lineWidth = Math.max(1.6, r * 0.05);
      ctx.beginPath();
      ctx.arc(hx, hy + r * 0.25, r * 0.2, 0.2, Math.PI - 0.25);
      ctx.stroke();
      ctx.fillStyle = 'rgba(240,106,120,0.35)';
      ctx.beginPath();
      ctx.arc(hx - r * 0.55, hy + r * 0.3, r * 0.12, 0, TAU);
      ctx.arc(hx + r * 0.55, hy + r * 0.3, r * 0.12, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    if (body && (body.present || body.source === 'demo')) {
      if (live) {
        host.camera.drawBodyAura(ctx, body.pose, W, H, {
          color: '#FFD166', alpha: 0.22, width: 6, sparks: false, time: this.t,
        });
      }
      // brush tips
      const tips: Array<[number, number, number]> = [
        [body.pose.lWrist.x * W, body.pose.lWrist.y * H, 0],
        [body.pose.rWrist.x * W, body.pose.rWrist.y * H, 2],
        [body.pose.lAnkle.x * W, body.pose.lAnkle.y * H, 4],
        [body.pose.rAnkle.x * W, body.pose.rAnkle.y * H, 5],
      ];
      for (const [x, y, i] of tips) {
        const col = PALETTE[(i + Math.floor(this.colorShift)) % PALETTE.length];
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 24;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, i >= 4 ? 15 : 12, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#FFF8EA';
        ctx.beginPath();
        ctx.arc(x - 3, y - 3, 4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    // frame / gallery
    if (this.done > 0) {
      const k = clamp(this.done / 0.8);
      ctx.save();
      ctx.globalAlpha = 0.35 * k;
      ctx.fillStyle = '#2A1538';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      const inset = 46 * k;
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 18;
      ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
      ctx.strokeStyle = '#2A1538';
      ctx.lineWidth = 2 | 0;
      ctx.strokeRect(inset + 12, inset + 12, W - inset * 2 - 24, H - inset * 2 - 24);
      ctx.restore();
      outlinedText(ctx, 'MASTERPIECE', W * 0.5, H * 0.12, `800 ${Math.round(H * 0.055)}px 'Baloo 2', sans-serif`, '#FFD166', '#2A1538', 10);
    }
    // sparkle dust
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const x = ((i * 197 + this.t * 9) % W);
      const y = ((i * 83 + Math.sin(this.t + i) * 30 + H * 0.2) % H);
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(this.t * 2 + i);
      ctx.fillStyle = i % 3 === 0 ? '#FF7A5C' : i % 3 === 1 ? '#22A99B' : '#FFD166';
      ctx.beginPath();
      ctx.arc(x, y, 2 + (i % 3), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  get debug(): Record<string, number> {
    return { time: Math.round(this.t), blooms: this.blooms, painted: Math.round(this.painted), duration: this.duration };
  }

  /** Parent-approved artwork export. The saved image is the artwork only,
   * never the live camera frames. */
  getArtwork(): string {
    const out = document.createElement('canvas');
    out.width = this.paper.width;
    out.height = this.paper.height;
    const x = out.getContext('2d')!;
    x.drawImage(this.paper, 0, 0);
    x.drawImage(this.art, 0, 0);
    return out.toDataURL('image/png');
  }
}

export function drawPaintCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#FFF6E3');
  g.addColorStop(0.55, '#FBEDD2');
  g.addColorStop(1, '#F7E4C3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // grain
  const rng = mulberry32(19);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = withAlpha('#8A6A4A', rng() * 0.05);
    ctx.fillRect(rng() * W, rng() * H, 1.5, 1.5);
  }
  // brush ribbons
  const colors = ['#FF7A5C', '#22A99B', '#FFB35C', '#B79CFF', '#5FC7E8'];
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = withAlpha(colors[i], 0.55);
    ctx.lineWidth = 16 - i * 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, H * (0.25 + i * 0.12));
    ctx.bezierCurveTo(W * 0.25, H * (0.1 + i * 0.16), W * 0.5, H * (0.5 + Math.sin(t + i) * 0.1), W + 20, H * (0.3 + i * 0.1));
    ctx.stroke();
  }
  // flowers
  for (let i = 0; i < 3; i++) {
    const x = W * (0.28 + i * 0.22);
    const y = H * (0.46 + Math.sin(t + i) * 0.03);
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * TAU + t * 0.05;
      ctx.fillStyle = withAlpha(PALETTE[(p + i) % PALETTE.length], 0.4);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 30, y + Math.sin(a) * 30, 26, 13, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, TAU);
    ctx.fill();
  }
  // kid silhouette
  ctx.save();
  ctx.globalAlpha = 0.4;
  drawBodyGlow(
    ctx,
    {
      head: { x: 0.55, y: 0.2 }, neck: { x: 0.55, y: 0.3 }, lShoulder: { x: 0.51, y: 0.32 }, rShoulder: { x: 0.59, y: 0.3 },
      lElbow: { x: 0.43, y: 0.3 }, rElbow: { x: 0.68, y: 0.26 }, lWrist: { x: 0.35, y: 0.22 }, rWrist: { x: 0.75, y: 0.16 },
      lHip: { x: 0.53, y: 0.56 }, rHip: { x: 0.58, y: 0.56 }, lKnee: { x: 0.52, y: 0.72 }, rKnee: { x: 0.58, y: 0.72 },
      lAnkle: { x: 0.51, y: 0.87 }, rAnkle: { x: 0.6, y: 0.87 },
    },
    W, H, { color: '#5A3A2A', scarf: '#FF7A5C', t, alpha: 0.4, face: false },
  );
  ctx.restore();
  // border vines
  ctx.strokeStyle = 'rgba(34,169,155,0.3)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const x = (i / 8) * W + 40;
    ctx.beginPath();
    ctx.moveTo(x, H - 34);
    ctx.bezierCurveTo(x + 20, H - 54, x + 40, H - 18, x + 62, H - 36);
    ctx.stroke();
  }
}
