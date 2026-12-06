import { TAU, clamp, randRange, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote } from './lazy-shared';

const META = GAME_META.cloudGarden;

interface Cloud {
  x: number;
  y: number;
  r: number;
  phase: number;
  color: string;
  vx: number;
}

interface Flower {
  x: number;
  y: number;
  grow: number;
  color: string;
  phase: number;
}

/** CLOUD GARDEN — hands gather clouds, palms make rain, two hands make a rainbow. */
export class CloudGardenGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyCloud' as const;
  protected bpm = 70;
  protected hint = 'Gather clouds with your hands · open a palm to grow flowers';
  protected hintIcon = 'arms' as const;
  protected colors: [string, string, string] = ['#14203B', '#33355F', '#6B4A6E'];
  protected mirrorAlpha = 0.4;
  protected mirrorTint = '#5670B0';
  private clouds: Cloud[] = [];
  private flowers: Flower[] = [];
  private rain: Array<{ x: number; y: number; vy: number; life: number }> = [];
  private rainbow = 0;
  private lastGrow = 0;

  protected startScene(host: GameHost) {
    this.clouds = [];
    this.flowers = [];
    this.rain = [];
    for (let i = 0; i < 8; i++) {
      this.clouds.push({
        x: Math.random(), y: 0.18 + Math.random() * 0.22,
        r: host.H * randRange(0.06, 0.12), phase: Math.random() * TAU,
        color: i % 3 === 0 ? '#FFD9E8' : '#E7E4FF', vx: randRange(-0.004, 0.004),
      });
    }
  }

  protected updateScene(dt: number) {
    for (const c of this.clouds) {
      c.phase += dt;
      c.x += c.vx * dt;
      if (c.x < 0.05) c.vx = Math.abs(c.vx);
      if (c.x > 0.95) c.vx = -Math.abs(c.vx);
      for (const p of this.pointers) {
        const dd = Math.hypot(c.x - p.x, c.y - p.y);
        if (dd < 0.2) {
          c.x += (p.x - c.x) * dt * 0.12;
          c.y += (p.y - c.y) * dt * 0.08;
          c.r += dt * 18;
          c.r = Math.min(c.r, this.host.H * 0.18);
        }
      }
    }
    const palms = this.pointers.filter((p) => p.palmStarted);
    for (const p of palms) {
      if (this.t - this.lastGrow < 0.35) continue;
      this.lastGrow = this.t;
      this.flowers.push({
        x: randRange(p.x - 0.08, p.x + 0.08), y: randRange(0.76, 0.9),
        grow: 0, color: ['#FFB3C7', '#FFD166', '#B79CFF', '#7BE0C3'][Math.floor(Math.random() * 4)],
        phase: Math.random() * TAU,
      });
      for (let i = 0; i < 12; i++) {
        this.rain.push({ x: p.x + randRange(-0.1, 0.1), y: p.y, vy: randRange(0.12, 0.3), life: 1.4 });
      }
    }
    for (const f of this.flowers) {
      f.grow = Math.min(1, f.grow + dt * 0.4);
      f.phase += dt;
    }
    this.flowers = this.flowers.slice(-40);
    for (const r of this.rain) {
      r.y += r.vy * dt;
      r.life -= dt;
    }
    this.rain = this.rain.filter((r) => r.life > 0);
    // Two open hands or two players create a rainbow.
    const openCount = this.pointers.filter((p) => p.palm).length;
    this.rainbow = clamp(this.rainbow + (openCount >= 2 ? dt * 0.7 : -dt * 0.25), 0, 1);
  }

  protected onNote(n: LazyNote) {
    if (n.kind === 'palm' || n.kind === 'pinch') {
      for (let i = 0; i < 8; i++) {
        this.rain.push({ x: n.x + randRange(-0.1, 0.1), y: n.y, vy: randRange(0.15, 0.3), life: 1.6 });
      }
    }
  }

  protected renderScene(ctx: CanvasRenderingContext2D, _host: GameHost, W: number, H: number) {
    this.ambientDots(ctx, W, H, 55, 0.3);
    // warm horizon
    const horizon = ctx.createLinearGradient(0, H * 0.55, 0, H);
    horizon.addColorStop(0, withAlpha('#FFB3C7', 0));
    horizon.addColorStop(1, withAlpha('#FFB3C7', 0.14));
    ctx.fillStyle = horizon;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    // rainbow
    if (this.rainbow > 0.02) {
      ctx.save();
      ctx.globalAlpha = this.rainbow * 0.45;
      ctx.lineWidth = 12;
      const cx = W * 0.5;
      const cy = H * 0.82;
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = ['#FF9F6B', '#FFD166', '#7BE0C3', '#7CC7FF', '#B79CFF'][i];
        ctx.beginPath();
        ctx.arc(cx, cy, H * (0.28 + i * 0.028), Math.PI, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const c of this.clouds) {
      const x = c.x * W;
      const y = c.y * H;
      const r = c.r;
      ctx.save();
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 4; i++) {
        const ox = Math.cos(c.phase + i * 1.6) * r * 0.45;
        const oy = Math.sin(c.phase * 0.7 + i) * r * 0.16;
        const g = ctx.createRadialGradient(x + ox, y + oy, r * 0.1, x + ox, y + oy, r * 0.7);
        g.addColorStop(0, withAlpha(c.color, 0.55));
        g.addColorStop(1, withAlpha(c.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r * 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    // rain
    ctx.strokeStyle = withAlpha('#B9E7F5', 0.35);
    ctx.lineWidth = 1.4;
    for (const r of this.rain) {
      ctx.beginPath();
      ctx.moveTo(r.x * W, r.y * H);
      ctx.lineTo(r.x * W - 3, r.y * H + 12);
      ctx.stroke();
    }
    // ground
    const grass = ctx.createLinearGradient(0, H * 0.82, 0, H);
    grass.addColorStop(0, withAlpha('#6FE0B8', 0.2));
    grass.addColorStop(1, withAlpha('#2E9B86', 0.4));
    ctx.fillStyle = grass;
    ctx.fillRect(0, H * 0.82, W, H * 0.18);
    for (const f of this.flowers) {
      const x = f.x * W;
      const y = f.y * H;
      const s = f.grow * H * 0.05;
      ctx.strokeStyle = withAlpha('#7BE0C3', 0.6);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, H * 0.92);
      ctx.quadraticCurveTo(x + Math.sin(f.phase) * 8, y, x, y);
      ctx.stroke();
      if (s > 1) {
        ctx.fillStyle = withAlpha(f.color, 0.8);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + f.phase * 0.2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.42, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = '#FFF4DD';
        ctx.beginPath();
        ctx.arc(x, y, s * 0.25, 0, TAU);
        ctx.fill();
      }
    }
    this.gentleHint(ctx, W, H, 'gather clouds · open palms to grow');
  }
}

export function drawCloudGardenCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#14203B', '#33355F', '#6B4A6E'], 5);
  for (let i = 0; i < 3; i++) {
    const x = w * (0.25 + i * 0.22);
    const y = h * (0.32 + (i % 2) * 0.12) + Math.sin(t * 0.6 + i) * 6;
    const g = ctx.createRadialGradient(x, y, 2, x, y, h * 0.09);
    g.addColorStop(0, 'rgba(255,244,221,0.55)');
    g.addColorStop(1, 'rgba(255,244,221,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, h * 0.09, 0, TAU);
    ctx.fill();
  }
}
