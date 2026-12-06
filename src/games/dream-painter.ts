import { TAU, clamp, randRange, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote, type LazyPointer } from './lazy-shared';

const META = GAME_META.dreamPainter;

interface Bloom {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  petals: number;
  spin: number;
}

/** DREAM PAINTER — a finger becomes a soft brush of light. */
export class DreamPainterGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyDream' as const;
  protected bpm = 60;
  protected hint = 'Move a finger to paint light · pinch to bloom';
  protected hintIcon = 'arms' as const;
  protected colors: [string, string, string] = ['#100B24', '#241A46', '#3B2452'];
  protected mirrorAlpha = 0.5;
  protected mirrorTint = '#5B3A86';
  private blooms: Bloom[] = [];
  private ribbons: Array<{ pts: Array<{ x: number; y: number }>; life: number; max: number; color: string; width: number }> = [];
  private strokes = new Map<string, Array<{ x: number; y: number }>>();
  private lastBloom = 0;

  protected startScene(_host: GameHost) {
    this.blooms = [];
    this.ribbons = [];
    this.strokes.clear();
  }

  protected updateScene(dt: number) {
    this.t += 0;
    for (const p of this.pointers) {
      const arr = this.strokes.get(p.id) ?? [];
      arr.push({ x: p.x, y: p.y });
      if (arr.length > 26) arr.shift();
      this.strokes.set(p.id, arr);
      if (p.pinching && this.t - this.lastBloom > 0.35) {
        this.lastBloom = this.t;
        this.blooms.push({ x: p.x, y: p.y, life: 3.2, max: 3.2, color: p.color, petals: 5 + Math.floor(Math.random() * 4), spin: Math.random() * TAU });
      }
    }
    for (const b of this.blooms) b.life -= dt;
    this.blooms = this.blooms.filter((b) => b.life > 0);
    void this.trails;
    // Convert moving hands into flowing ribbons.
    for (const p of this.pointers) {
      if (p.speed > 0.03) {
        const arr = this.strokes.get(p.id) ?? [];
        if (arr.length > 3) {
          const pts = arr.map((q) => ({ ...q }));
          this.ribbons.push({ pts, life: 1.8, max: 1.8, color: p.color, width: 3 + clamp(p.speed) * 12 });
        }
      }
    }
    for (const r of this.ribbons) r.life -= dt;
    this.ribbons = this.ribbons.filter((r) => r.life > 0);
    if (this.ribbons.length > 80) this.ribbons.splice(0, this.ribbons.length - 80);
  }

  protected onNote(n: LazyNote) {
    if (n.pointer) {
      this.blooms.push({ x: n.x, y: n.y, life: 2, max: 2, color: n.pointer.color, petals: 6, spin: Math.random() * TAU });
    }
  }

  protected renderScene(ctx: CanvasRenderingContext2D, _host: GameHost, W: number, H: number) {
    this.ambientDots(ctx, W, H, 70, 0.28);
    // Soft colour fields that breathe behind the painting.
    for (let i = 0; i < 3; i++) {
      const cx = W * (0.26 + i * 0.24) + Math.sin(this.t * 0.05 + i) * W * 0.03;
      const cy = H * (0.38 + (i % 2) * 0.16);
      const r = H * (0.26 + i * 0.05);
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, withAlpha(['#FF9F6B', '#7BE0C3', '#B79CFF'][i], 0.1));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // Ribbons
    for (const r of this.ribbons) {
      const a = clamp(r.life / r.max);
      ctx.save();
      ctx.globalAlpha = a * 0.55;
      ctx.strokeStyle = r.color;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = r.width * a;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      r.pts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x * W, p.y * H);
        else ctx.lineTo(p.x * W, p.y * H);
      });
      ctx.stroke();
      ctx.restore();
    }
    // Hand flowers
    for (const b of this.blooms) {
      const a = clamp(b.life / b.max);
      const x = b.x * W;
      const y = b.y * H;
      const size = (1.2 - a * 0.7) * 48;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(b.spin + this.t * 0.2);
      ctx.globalAlpha = a;
      for (let i = 0; i < b.petals; i++) {
        const ang = (i / b.petals) * TAU;
        ctx.fillStyle = withAlpha(b.color, 0.5);
        ctx.beginPath();
        ctx.ellipse(Math.cos(ang) * size * 0.5, Math.sin(ang) * size * 0.5, size * 0.34, size * 0.18, ang, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = withAlpha('#FFF4DD', 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.16, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    this.gentleHint(ctx, W, H, 'move a finger · pinch for flowers');
  }

  protected drawPointers(ctx: CanvasRenderingContext2D, W: number, H: number) {
    super.drawPointers(ctx, W, H);
    for (const p of this.pointers) {
      if (!p.pinching) continue;
      const x = p.x * W;
      const y = p.y * H;
      ctx.save();
      ctx.strokeStyle = withAlpha(p.color, 0.6);
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const r = 26 + i * 14 + Math.sin(this.t * 3 + i) * 3;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    void (randRange(0, 1));
  }
}

export function drawDreamPainterCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#100B24', '#2A1B4C', '#46295F'], 1);
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = withAlpha(['#FF9F6B', '#7BE0C3', '#B79CFF', '#FFD166'][i], 0.55);
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x < w; x += 12) {
      const y = h * (0.35 + i * 0.1) + Math.sin(x * 0.012 + t * 0.8 + i) * h * 0.07;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
