import { TAU, clamp, randRange, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote } from './lazy-shared';

const META = GAME_META.magicBubbles;

interface Bubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: string;
  phase: number;
  alive: boolean;
  pop: number;
  born: number;
}

/** MAGIC BUBBLES — soft bubbles drift, respond to hands, transform when pinched. */
export class MagicBubblesGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyAquarium' as const;
  protected bpm = 64;
  protected hint = 'Move your hands to guide bubbles · pinch to transform one';
  protected hintIcon = 'arms' as const;
  protected colors: [string, string, string] = ['#071A24', '#0D2C3A', '#163F4D'];
  protected mirrorAlpha = 0.48;
  protected mirrorTint = '#1F5A4E';
  private bubbles: Bubble[] = [];
  private spawnAt = 0;
  private pops: Array<{ x: number; y: number; life: number; max: number; color: string; size: number }> = [];

  protected startScene(_host: GameHost) {
    this.bubbles = [];
    this.pops = [];
    for (let i = 0; i < 22; i++) this.spawn(Math.random());
  }

  private spawn(atY = 1.05) {
    const hues = ['#7BE0C3', '#FFD166', '#B79CFF', '#7CC7FF', '#FFB3C7'];
    this.bubbles.push({
      x: randRange(0.06, 0.94), y: atY,
      vx: randRange(-0.012, 0.012), vy: randRange(-0.028, -0.008),
      r: randRange(18, 66), hue: hues[Math.floor(Math.random() * hues.length)],
      phase: Math.random() * TAU, alive: true, pop: 0, born: this.t,
    });
  }

  protected updateScene(dt: number) {
    this.spawnAt -= dt;
    if (this.spawnAt <= 0) {
      this.spawnAt = 0.9;
      if (this.bubbles.length < 38) this.spawn();
    }
    for (const b of this.bubbles) {
      b.phase += dt;
      if (!b.alive) {
        b.pop += dt;
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Hands gently push and attract.
      for (const p of this.pointers) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dd = Math.hypot(dx, dy);
        const reach = 0.12 + p.size;
        if (dd < reach && dd > 0.0001) {
          const force = (1 - dd / reach) * 0.35;
          b.vx += (dx / dd) * force * dt;
          b.vy += (dy / dd) * force * dt;
          if (p.pinching && dd < reach * 0.7) this.popBubble(b);
          if (p.palm && dd < reach * 0.5) b.vy -= 0.08 * dt;
        }
      }
      b.vx *= 1 - 0.4 * dt;
      b.vy *= 1 - 0.25 * dt;
      if (b.y < -0.15 || b.x < -0.15 || b.x > 1.15) b.alive = false;
    }
    this.pops.forEach((p) => (p.life -= dt));
    this.pops = this.pops.filter((p) => p.life > 0);
    this.bubbles = this.bubbles.filter((b) => b.alive || b.pop < 0.5);
  }

  private popBubble(b: Bubble) {
    if (!b.alive) return;
    b.alive = false;
    b.pop = 0.001;
    this.pops.push({ x: b.x, y: b.y, life: 1.1, max: 1.1, color: b.hue, size: b.r });
    const host = this.host;
    host.fx.burst(b.x * host.W, b.y * host.H, {
      count: 12, kind: ['dot', 'spark'], color: [b.hue, '#FFF4DD'],
      speed: 160, life: 0.9, gravity: -20, size: 7, glow: 12,
    });
    host.audio.playNote(host.audio.scaleNote(Math.floor((1 - b.y) * 7), 1), { voice: 'glass', gain: 0.02, dur: 1.1 });
  }

  protected onNote(n: LazyNote) {
    if (n.kind === 'pinch' || n.kind === 'palm') {
      const host = this.host;
      host.fx.burst(n.x * host.W, n.y * host.H, {
        count: n.kind === 'palm' ? 30 : 18, kind: ['dot', 'spark', 'star'],
        color: [n.pointer.color, '#FFF4DD'], speed: 220, life: 1.4, gravity: -30, size: 8, glow: 14,
      });
    }
  }

  protected renderScene(ctx: CanvasRenderingContext2D, _host: GameHost, W: number, H: number) {
    // water light shafts
    for (let i = 0; i < 4; i++) {
      const x = W * (0.15 + i * 0.22) + Math.sin(this.t * 0.12 + i) * 30;
      const g = ctx.createLinearGradient(x, 0, x + W * 0.1, H);
      g.addColorStop(0, withAlpha('#B9F3E4', 0.08));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + W * 0.09, 0);
      ctx.lineTo(x + W * 0.18, H);
      ctx.lineTo(x + W * 0.04, H);
      ctx.closePath();
      ctx.fill();
    }
    this.ambientDots(ctx, W, H, 50, 0.22);
    // seaweed silhouettes
    for (let i = 0; i < 8; i++) {
      const x = W * (0.05 + i * 0.13);
      ctx.strokeStyle = withAlpha(i % 2 ? '#7BE0C3' : '#49A88F', 0.14);
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let y = H; y > H * 0.55; y -= 10) {
        const sway = Math.sin(y * 0.02 + this.t * 0.5 + i) * (H - y) * 0.08;
        if (y === H) ctx.moveTo(x + sway, y);
        else ctx.lineTo(x + sway, y);
      }
      ctx.stroke();
    }
    for (const b of this.bubbles) {
      if (b.alive) {
        const x = b.x * W;
        const y = b.y * H;
        const r = b.r * (1 + 0.03 * Math.sin(b.phase * 2));
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
        g.addColorStop(0, withAlpha('#FFF4DD', 0.5));
        g.addColorStop(0.35, withAlpha(b.hue, 0.22));
        g.addColorStop(1, withAlpha(b.hue, 0.05));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = withAlpha(b.hue, 0.55);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = withAlpha('#FFF4DD', 0.5);
        ctx.beginPath();
        ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.12, 0, TAU);
        ctx.fill();
      } else {
        const a = clamp(1 - b.pop / 0.5);
        ctx.strokeStyle = withAlpha(b.hue, a * 0.5);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x * W, b.y * H, b.r * (1 + b.pop * 2.2), 0, TAU);
        ctx.stroke();
      }
    }
    for (const p of this.pops) {
      const a = clamp(p.life / p.max);
      ctx.strokeStyle = withAlpha(p.color, a * 0.6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x * W, p.y * H, p.size * (1.1 + (1 - a) * 1.2), 0, TAU);
      ctx.stroke();
    }
    this.gentleHint(ctx, W, H, 'guide gently · pinch to pop or transform');
  }
}

export function drawMagicBubblesCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#071A24', '#0D2C3A', '#163F4D'], 3);
  for (let i = 0; i < 7; i++) {
    const x = w * (0.12 + (i % 4) * 0.22);
    const y = h * (0.3 + (i % 3) * 0.17) + Math.sin(t * 0.6 + i) * 6;
    ctx.strokeStyle = withAlpha(['#7BE0C3', '#FFD166', '#B79CFF'][i % 3], 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, h * (0.045 + (i % 3) * 0.02), 0, TAU);
    ctx.stroke();
  }
}
