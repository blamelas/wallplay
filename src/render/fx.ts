import { clamp, lerp, randRange, TAU, withAlpha, starPath, heartPath } from '../core/util';

export type ParticleKind =
  | 'dot'
  | 'spark'
  | 'star'
  | 'heart'
  | 'ember'
  | 'bubble'
  | 'leaf'
  | 'petal'
  | 'confetti'
  | 'splash'
  | 'ring'
  | 'ink'
  | 'note';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  size2: number;
  rot: number;
  spin: number;
  color: string;
  color2: string;
  kind: ParticleKind;
  wobble: number;
  wobbleSpeed: number;
  glow: number;
  floor?: number;
}

const MAX = 900;

export interface BurstOptions {
  count?: number;
  kind?: ParticleKind | ParticleKind[];
  speed?: number;
  speedY?: number;
  spread?: number;
  angle?: number;
  life?: number;
  size?: number;
  sizeVar?: number;
  color?: string | string[];
  color2?: string;
  gravity?: number;
  drag?: number;
  glow?: number;
  floor?: number;
  wobbleSpeed?: number;
}

export class Fx {
  private pool: Particle[] = [];
  private cursor = 0;
  budget = 1;

  constructor() {
    for (let i = 0; i < MAX; i++) {
      this.pool.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0.1, life: 0, maxLife: 1,
        size: 4, size2: 2, rot: 0, spin: 0, color: '#fff', color2: '#fff',
        kind: 'dot', wobble: 0, wobbleSpeed: 1, glow: 0,
      });
    }
  }

  private next(): Particle {
    // linear scan a little so older particles can rest
    for (let i = 0; i < 40; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % MAX;
      if (!p.active) return p;
    }
    return this.pool[this.cursor++ % MAX];
  }

  clear() {
    for (const p of this.pool) p.active = false;
  }

  spawn(opts: BurstOptions & { x: number; y: number }) {
    const p = this.next();
    const kinds = Array.isArray(opts.kind) ? opts.kind : [opts.kind || 'dot'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const colors = Array.isArray(opts.color) ? opts.color : [opts.color || '#ffd166'];
    const speed = opts.speed ?? 220;
    const spread = opts.spread ?? TAU;
    const angle = opts.angle ?? randRange(0, TAU);
    const sp = randRange(speed * 0.25, speed);
    const life = (opts.life ?? 1) * randRange(0.7, 1.3);
    p.active = true;
    p.kind = kind;
    p.x = opts.x;
    p.y = opts.y;
    p.vx = Math.cos(angle) * sp;
    p.vy = Math.sin(angle) * sp - (opts.speedY ?? 0);
    p.g = opts.gravity ?? 260;
    p.drag = opts.drag ?? 0.8;
    p.life = life;
    p.maxLife = life;
    p.size = (opts.size ?? 8) * randRange(1 - (opts.sizeVar ?? 0.4), 1 + (opts.sizeVar ?? 0.4));
    p.size2 = p.size * randRange(0.16, 0.5);
    p.rot = randRange(0, TAU);
    p.spin = randRange(-5, 5);
    p.color = colors[Math.floor(Math.random() * colors.length)];
    p.color2 = opts.color2 || p.color;
    p.wobble = randRange(0, TAU);
    p.wobbleSpeed = opts.wobbleSpeed ?? randRange(2, 6);
    p.glow = opts.glow ?? 0;
    p.floor = opts.floor;
    return p;
  }

  burst(x: number, y: number, opts: BurstOptions = {}) {
    const n = Math.round((opts.count ?? 16) * this.budget);
    for (let i = 0; i < n; i++) this.spawn({ ...opts, x, y });
  }

  update(dt: number) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.g * dt;
      p.vx *= 1 - Math.min(0.95, p.drag * dt);
      p.vy *= 1 - Math.min(0.95, p.drag * dt * 0.4);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.wobble += p.wobbleSpeed * dt;
      if (p.floor !== undefined) {
        if (p.y > p.floor && p.vy > 0) {
          p.y = p.floor;
          p.vy *= -0.42;
          p.vx *= 0.7;
          if (Math.abs(p.vy) < 20) {
            p.vy = 0;
            p.g = 0;
            p.vx = 0;
          }
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, layer: 'back' | 'front' = 'front') {
    for (const p of this.pool) {
      if (!p.active) continue;
      const isBack = p.kind === 'ring' || p.kind === 'bubble';
      if (layer === 'back' !== isBack) continue;
      const t = clamp(p.life / p.maxLife);
      const a = t > 0.7 ? 1 : t / 0.7;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x + Math.sin(p.wobble) * 6, p.y);
      ctx.rotate(p.rot);
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.glow * (p.size / 8);
      }
      switch (p.kind) {
        case 'star': {
          ctx.fillStyle = p.color;
          starPath(ctx, 0, 0, 5, p.size, p.size * 0.42);
          ctx.fill();
          break;
        }
        case 'heart': {
          ctx.fillStyle = p.color;
          heartPath(ctx, 0, 0, p.size * 2);
          ctx.fill();
          break;
        }
        case 'spark': {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.4, p.size * 0.24);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-p.vx * 0.02, -p.vy * 0.02);
          ctx.lineTo(0, 0);
          ctx.stroke();
          break;
        }
        case 'ring': {
          const r = p.size * (1.35 - t);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size2 * t * 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.stroke();
          break;
        }
        case 'bubble': {
          const r = p.size * (0.8 + 0.2 * Math.sin(p.wobble));
          const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
          g.addColorStop(0, 'rgba(255,255,255,0.85)');
          g.addColorStop(0.25, withAlpha(p.color, 0.34));
          g.addColorStop(0.8, withAlpha(p.color2, 0.2));
          g.addColorStop(1, withAlpha(p.color2, 0.55));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.16, r * 0.1, -0.6, 0, TAU);
          ctx.fill();
          break;
        }
        case 'leaf':
        case 'petal': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.quadraticCurveTo(p.size * 0.8, -p.size * 0.1, 0, p.size);
          ctx.quadraticCurveTo(-p.size * 0.8, -p.size * 0.1, 0, -p.size);
          ctx.fill();
          if (p.kind === 'leaf') {
            ctx.strokeStyle = withAlpha(p.color2, 0.5);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, -p.size);
            ctx.lineTo(0, p.size);
            ctx.stroke();
          }
          break;
        }
        case 'confetti': {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size2 / 2, p.size, p.size2);
          break;
        }
        case 'splash': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size2, 0, 0, TAU);
          ctx.fill();
          break;
        }
        case 'ink': {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
          g.addColorStop(0, withAlpha(p.color, 0.9));
          g.addColorStop(0.6, withAlpha(p.color, 0.32));
          g.addColorStop(1, withAlpha(p.color, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TAU);
          ctx.fill();
          break;
        }
        case 'note': {
          ctx.fillStyle = p.color;
          ctx.font = `${Math.round(p.size * 3)}px 'Baloo 2', sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('♪', 0, 0);
          break;
        }
        case 'ember': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (0.4 + 0.6 * t), 0, TAU);
          ctx.fill();
          break;
        }
        case 'dot':
        default: {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * t + 0.5, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  /** drift particles for atmosphere; cheap continuous source */
  ambient(
    kind: ParticleKind,
    x: number,
    y: number,
    opts: Partial<BurstOptions> & { vx?: number; vy?: number; life?: number } = {},
  ) {
    if (Math.random() > this.budget) return;
    const p = this.next();
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = opts.vx ?? randRange(-12, 12);
    p.vy = opts.vy ?? randRange(-30, -8);
    p.g = opts.gravity ?? 0;
    p.drag = opts.drag ?? 0.02;
    p.life = opts.life ?? randRange(3, 6);
    p.maxLife = p.life;
    p.size = opts.size ?? randRange(2, 5);
    p.size2 = p.size * 0.4;
    p.rot = randRange(0, TAU);
    p.spin = randRange(-1, 1);
    p.color = Array.isArray(opts.color)
      ? opts.color[Math.floor(Math.random() * opts.color.length)]
      : opts.color || '#ffd166';
    p.color2 = opts.color2 || p.color;
    p.wobble = randRange(0, TAU);
    p.wobbleSpeed = opts.wobbleSpeed ?? randRange(0.5, 1.6);
    p.glow = opts.glow ?? 0;
    p.floor = opts.floor;
    return p;
  }
}
