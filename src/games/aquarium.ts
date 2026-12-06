import { TAU, clamp, randRange, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote } from './lazy-shared';

const META = GAME_META.aquarium;

interface Fish {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  phase: number;
  flip: number;
  fed: number;
}

interface Plant {
  x: number;
  h: number;
  phase: number;
  color: string;
}

/** LIVING AQUARIUM — hands become currents, fish gather, plants sway. */
export class AquariumGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyAquarium' as const;
  protected bpm = 66;
  protected hint = 'Sweep your hands to make currents · pinch to feed the fish';
  protected hintIcon = 'arms' as const;
  protected colors: [string, string, string] = ['#041521', '#0A3245', '#0F4A56'];
  protected mirrorAlpha = 0.44;
  protected mirrorTint = '#1F6A73';
  private fish: Fish[] = [];
  private plants: Plant[] = [];
  private bubbles: Array<{ x: number; y: number; r: number; vy: number; phase: number }> = [];
  private sparks: Array<{ x: number; y: number; life: number; max: number; color: string }> = [];

  protected startScene(host: GameHost) {
    this.fish = [];
    this.plants = [];
    this.bubbles = [];
    this.sparks = [];
    const colors = ['#FFD166', '#FF9F6B', '#7BE0C3', '#B79CFF', '#FFB3C7', '#7CC7FF'];
    for (let i = 0; i < 14; i++) {
      this.fish.push({
        x: Math.random(), y: 0.25 + Math.random() * 0.5,
        vx: randRange(-0.025, 0.025), vy: randRange(-0.006, 0.006),
        size: host.H * randRange(0.018, 0.04), color: colors[i % colors.length],
        phase: Math.random() * TAU, flip: 1, fed: 0,
      });
    }
    for (let i = 0; i < 12; i++) {
      this.plants.push({ x: Math.random(), h: randRange(0.18, 0.42), phase: Math.random() * TAU, color: i % 2 ? '#2E9B86' : '#7BE0C3' });
    }
    for (let i = 0; i < 26; i++) {
      this.bubbles.push({ x: Math.random(), y: Math.random(), r: randRange(1.5, 5), vy: randRange(-0.03, -0.008), phase: Math.random() * TAU });
    }
  }

  protected updateScene(dt: number) {
    for (const p of this.pointers) {
      if (p.pinchStarted) {
        for (const f of this.fish) {
          if (Math.hypot(f.x - p.x, f.y - p.y) < 0.18) {
            f.fed = 1;
            this.sparks.push({ x: f.x, y: f.y, life: 1.2, max: 1.2, color: f.color });
          }
        }
      }
    }
    for (const f of this.fish) {
      f.phase += dt;
      f.fed = Math.max(0, f.fed - dt * 0.4);
      for (const p of this.pointers) {
        const dx = f.x - p.x;
        const dy = f.y - p.y;
        const dd = Math.hypot(dx, dy);
        if (dd < 0.24 && dd > 0.0001) {
          // Currents push fish away from a fast hand, while a still hand calms them.
          const push = clamp(p.speed * 2.2) * 0.6 + 0.22;
          f.vx += (dx / dd) * push * dt * 0.12;
          f.vy += (dy / dd) * push * dt * 0.12;
        }
      }
      // soft wandering
      f.vx += Math.sin(f.phase * 0.6) * 0.0008;
      f.vy += Math.cos(f.phase * 0.4) * 0.0005;
      f.vx = clamp(f.vx, -0.09, 0.09);
      f.vy = clamp(f.vy, -0.05, 0.05);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < 0.04) { f.x = 0.04; f.vx = Math.abs(f.vx); }
      if (f.x > 0.96) { f.x = 0.96; f.vx = -Math.abs(f.vx); }
      if (f.y < 0.16) { f.y = 0.16; f.vy = Math.abs(f.vy); }
      if (f.y > 0.78) { f.y = 0.78; f.vy = -Math.abs(f.vy); }
      f.flip = f.vx >= 0 ? 1 : -1;
    }
    for (const b of this.bubbles) {
      b.y += b.vy * dt;
      b.phase += dt;
      if (b.y < -0.02) { b.y = 1.02; b.x = Math.random(); }
    }
    for (const s of this.sparks) s.life -= dt;
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  protected onNote(n: LazyNote) {
    const host = this.host;
    host.fx.spawn({
      x: n.x * host.W, y: n.y * host.H, kind: 'dot',
      color: n.pointer.color, speed: 40, angle: -Math.PI / 2, life: 2.4, gravity: -8, size: 5, glow: 10,
    });
  }

  protected renderScene(ctx: CanvasRenderingContext2D, _host: GameHost, W: number, H: number) {
    // caustic light
    for (let i = 0; i < 3; i++) {
      const x = W * (0.2 + i * 0.3) + Math.sin(this.t * 0.18 + i) * 50;
      const g = ctx.createRadialGradient(x, 0, 10, x, H * 0.5, H * 0.65);
      g.addColorStop(0, withAlpha('#B9F3E4', 0.1));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    this.ambientDots(ctx, W, H, 40, 0.14);
    // sand
    const sand = ctx.createLinearGradient(0, H * 0.78, 0, H);
    sand.addColorStop(0, withAlpha('#FFD166', 0.08));
    sand.addColorStop(1, withAlpha('#FFD166', 0.2));
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.88);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H * 0.86 + Math.sin(x * 0.01) * 10);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // plants
    for (const pl of this.plants) {
      ctx.strokeStyle = withAlpha(pl.color, 0.35);
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const baseX = pl.x * W;
      for (let k = 0; k <= 10; k++) {
        const y = H * 0.9 - (k / 10) * pl.h * H;
        const x = baseX + Math.sin(this.t * 0.7 + pl.phase + k * 0.5) * k * 3.4;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // fish
    for (const f of this.fish) {
      const x = f.x * W;
      const y = f.y * H;
      const s = f.size;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(f.flip, 1);
      ctx.fillStyle = withAlpha(f.color, 0.9);
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 14 + f.fed * 18;
      ctx.beginPath();
      ctx.ellipse(0, 0, s, s * 0.48, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, 0);
      ctx.lineTo(-s * 1.35, -s * 0.38);
      ctx.lineTo(-s * 1.35, s * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#171029';
      ctx.beginPath();
      ctx.arc(s * 0.48, -s * 0.1, s * 0.11, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // bubbles
    for (const b of this.bubbles) {
      ctx.strokeStyle = withAlpha('#FFF4DD', 0.22);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x * W + Math.sin(b.phase) * 4, b.y * H, b.r, 0, TAU);
      ctx.stroke();
    }
    for (const s of this.sparks) {
      const a = clamp(s.life / s.max);
      ctx.fillStyle = withAlpha(s.color, a * 0.8);
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, 3 + a * 5, 0, TAU);
      ctx.fill();
    }
    this.gentleHint(ctx, W, H, 'sweep slowly · pinch near a fish');
  }
}

export function drawAquariumCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#041521', '#0A3245', '#0F4A56'], 4);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = withAlpha(['#FFD166', '#FF9F6B', '#7BE0C3', '#B79CFF'][i], 0.7);
    ctx.beginPath();
    ctx.ellipse(w * (0.22 + i * 0.18) + Math.sin(t * 0.5 + i) * 10, h * (0.4 + (i % 2) * 0.15), w * 0.035, h * 0.022, 0, 0, TAU);
    ctx.fill();
  }
}
