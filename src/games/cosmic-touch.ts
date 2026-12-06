import { TAU, clamp, randRange, starPath, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote } from './lazy-shared';

const META = GAME_META.cosmicTouch;

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  color: string;
  vx: number;
  vy: number;
  lit: number;
}

interface Orb {
  x: number;
  y: number;
  r: number;
  color: string;
  angle: number;
  orbit: number;
  speed: number;
  lit: number;
}

/** COSMIC TOUCH — point at stars, pinch to ignite, open a palm for a galaxy. */
export class CosmicTouchGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyCosmic' as const;
  protected bpm = 56;
  protected hint = 'Point near stars · pinch to ignite · open palm for a galaxy';
  protected hintIcon = 'reach' as const;
  protected colors: [string, string, string] = ['#05040F', '#0B0A24', '#1B1440'];
  protected mirrorAlpha = 0.42;
  protected mirrorTint = '#3A2F72';
  private stars: Star[] = [];
  private orbs: Orb[] = [];
  private ripples: Array<{ x: number; y: number; life: number; max: number; color: string; size: number }> = [];
  private lastPalm = 0;

  protected startScene(host: GameHost) {
    this.stars = [];
    this.orbs = [];
    this.ripples = [];
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: Math.random(), y: Math.random() * 0.95,
        r: 0.8 + Math.random() * 2.2,
        phase: Math.random() * TAU,
        color: i % 9 === 0 ? '#FFD166' : i % 7 === 0 ? '#7CC7FF' : i % 5 === 0 ? '#B79CFF' : '#FFF4DD',
        vx: 0, vy: 0, lit: 0,
      });
    }
    const palette = ['#FFD166', '#7BE0C3', '#B79CFF', '#7CC7FF', '#FF9F6B'];
    for (let i = 0; i < 5; i++) {
      this.orbs.push({
        x: 0.2 + i * 0.15, y: 0.32 + (i % 2) * 0.2,
        r: host.H * (0.035 + (i % 3) * 0.012),
        color: palette[i], angle: Math.random() * TAU,
        orbit: 0.06 + i * 0.018, speed: 0.0024 + i * 0.0004, lit: 0,
      });
    }
  }

  protected updateScene(dt: number) {
    for (const s of this.stars) {
      s.phase += dt;
      s.lit = Math.max(0, s.lit - dt * 0.5);
      s.x = clamp(s.x + s.vx * dt, 0, 1);
      s.y = clamp(s.y + s.vy * dt, 0, 1);
      s.vx *= 1 - 1.2 * dt;
      s.vy *= 1 - 1.2 * dt;
    }
    for (const o of this.orbs) {
      o.angle += o.speed * dt * 60;
      o.lit = Math.max(0, o.lit - dt * 0.4);
    }
    for (const p of this.pointers) {
      // Gentle attraction
      for (const s of this.stars) {
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const dd = Math.hypot(dx, dy);
        if (dd < 0.22 && dd > 0.0001) {
          s.vx += (dx / dd) * 0.05 * dt;
          s.vy += (dy / dd) * 0.05 * dt;
          s.lit = Math.min(1, s.lit + dt * 1.6);
        }
      }
      if (p.pinching) {
        for (const o of this.orbs) {
          const dd = Math.hypot(o.x - p.x, o.y - p.y);
          if (dd < 0.2) {
            o.lit = 1;
            if (Math.random() < 0.25) this.ripples.push({ x: o.x, y: o.y, life: 1.6, max: 1.6, color: o.color, size: o.r * 2.4 });
          }
        }
      }
      if (p.palmStarted && this.t - this.lastPalm > 2.2) {
        this.lastPalm = this.t;
        this.ripples.push({ x: p.x, y: p.y, life: 2.4, max: 2.4, color: p.color, size: this.host.H * 0.42 });
        this.host.fx.burst(p.x * this.host.W, p.y * this.host.H, {
          count: 46, kind: ['star', 'dot', 'spark'], color: ['#FFF4DD', '#B79CFF', '#7CC7FF', '#FFD166'],
          speed: 360, life: 2.2, gravity: 0, size: 7, glow: 18,
        });
        this.host.audio.drum('taiko', 0.4);
      }
    }
    for (const r of this.ripples) r.life -= dt;
    this.ripples = this.ripples.filter((r) => r.life > 0);
  }

  protected onNote(n: LazyNote) {
    const host = this.host;
    host.fx.spawn({
      x: n.x * host.W, y: n.y * host.H, kind: 'star',
      color: n.pointer.color, speed: 60, angle: -Math.PI / 2 + randRange(-0.8, 0.8),
      life: 1.6, gravity: 0, size: 6, glow: 16,
    });
  }

  protected renderScene(ctx: CanvasRenderingContext2D, _host: GameHost, W: number, H: number) {
    this.ambientDots(ctx, W, H, 90, 0.5);
    // nebula wash
    for (let i = 0; i < 3; i++) {
      const x = W * (0.2 + i * 0.3) + Math.sin(this.t * 0.03 + i) * 40;
      const y = H * (0.36 + (i % 2) * 0.2);
      const r = H * (0.34 + i * 0.05);
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, withAlpha(['#7BE0C3', '#B79CFF', '#FF9F6B'][i], 0.09));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // orbiting planets
    for (const o of this.orbs) {
      const x = (o.x + Math.cos(o.angle) * o.orbit) * W;
      const y = (o.y + Math.sin(o.angle) * o.orbit * 0.6) * H;
      const r = o.r * (1 + o.lit * 0.2);
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, withAlpha('#FFF4DD', 0.9));
      g.addColorStop(0.5, o.color);
      g.addColorStop(1, withAlpha(o.color, 0.18));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      if (o.lit > 0) {
        ctx.strokeStyle = withAlpha(o.color, o.lit * 0.6);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.7, r * 0.45, -0.3 + o.angle * 0.1, 0, TAU);
        ctx.stroke();
      }
    }
    // stars
    for (const s of this.stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase * 1.4));
      ctx.save();
      ctx.globalAlpha = clamp(tw * 0.6 + s.lit * 0.5);
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 10 + s.lit * 12;
      starPath(ctx, s.x * W, s.y * H, 4, s.r * (1 + s.lit * 0.6), s.r * 0.35, s.phase * 0.4);
      ctx.fill();
      ctx.restore();
    }
    // constellation lines between near lit stars
    const lit = this.stars.filter((s) => s.lit > 0.2).slice(0, 28);
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#B79CFF';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < lit.length; i++) {
      for (let j = i + 1; j < lit.length; j++) {
        const dd = Math.hypot(lit[i].x - lit[j].x, lit[i].y - lit[j].y);
        if (dd < 0.18) {
          ctx.beginPath();
          ctx.moveTo(lit[i].x * W, lit[i].y * H);
          ctx.lineTo(lit[j].x * W, lit[j].y * H);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    for (const r of this.ripples) {
      const a = clamp(r.life / r.max);
      ctx.save();
      ctx.globalAlpha = a * 0.6;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x * W, r.y * H, r.size * (1.4 - a), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    this.gentleHint(ctx, W, H, 'point · pinch · open palm');
  }
}

export function drawCosmicTouchCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#05040F', '#0B0A24', '#1B1440'], 2);
  for (let i = 0; i < 5; i++) {
    const x = w * (0.18 + i * 0.15);
    const y = h * (0.35 + (i % 2) * 0.2);
    ctx.fillStyle = withAlpha(['#FFD166', '#7BE0C3', '#B79CFF', '#7CC7FF', '#FF9F6B'][i], 0.7);
    ctx.beginPath();
    ctx.arc(x + Math.sin(t * 0.3 + i) * 8, y, h * 0.045, 0, TAU);
    ctx.fill();
  }
}
