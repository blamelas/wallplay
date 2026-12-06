import { TAU, clamp, randRange, withAlpha, starPath, outlinedText } from '../core/util';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { paintSky } from '../art/scenery';
import { drawKid } from '../art/characters';
import { LiveMusic, drawAmbientStars, drawLiveBodies, drawDuoBadge, livePlayers, type NoteEvent } from './live-utils';

const META = GAME_META.universe;

interface Star {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  phase: number;
}
interface Ripple {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export class UniverseGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private t = 0;
  private stars: Star[] = [];
  private ripples: Ripple[] = [];
  private music = new LiveMusic(68);
  private prevJump = new Map<number, boolean>();
  private prevArms = new Map<number, boolean>();
  private spawnAt = 0;
  private hintStage = 0;
  private currentBody: BodyState | null = null;
  private seedStars: Array<{ x: number; y: number; r: number; c: string }> = [];

  start(host: GameHost) {
    this.host = host;
    host.setSong('universe');
    host.setHint('Move to grow stars', 'arms', 9);
    this.music = new LiveMusic(68);
    for (let i = 0; i < 70; i++) {
      this.seedStars.push({
        x: Math.random(), y: Math.random() * 0.9,
        r: 1 + Math.random() * 2.2,
        c: i % 9 === 0 ? '#B79CFF' : i % 7 === 0 ? '#7CC7FF' : '#FFF4DD',
      });
    }
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    const players = livePlayers(host);
    this.music.update(dt, host, players, (n) => this.onNote(n));
    for (const s of this.stars) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy *= 1 - 0.4 * dt;
      s.vx *= 1 - 0.4 * dt;
      s.phase += dt;
    }
    this.stars = this.stars.filter((s) => s.life > 0);
    for (const r of this.ripples) r.life -= dt;
    this.ripples = this.ripples.filter((r) => r.life > 0);

    this.spawnAt -= dt;
    if (this.spawnAt <= 0) {
      this.spawnAt = host.reducedMotion ? 0.4 : 0.1;
      for (const p of players) {
        if (!p.present) continue;
        for (const [i, h] of [p.hands.left, p.hands.right].entries()) {
          if (Math.random() < 0.7) {
            this.stars.push({
              x: (h.x + randRange(-0.02, 0.02)) * host.W,
              y: (h.y + randRange(-0.02, 0.02)) * host.H,
              vx: randRange(-16, 16), vy: randRange(-26, 4),
              life: randRange(2.5, 6), max: 6, size: randRange(2, 6),
              color: i === 0 ? '#7BE0C3' : '#FFD166', phase: Math.random() * TAU,
            });
          }
        }
      }
    }
    for (const p of players) {
      const wasJump = this.prevJump.get(p.id) ?? false;
      const wasArms = this.prevArms.get(p.id) ?? false;
      if (p.jump && !wasJump) {
        const cx = p.x * host.W;
        const cy = p.y * host.H;
        this.ripples.push({ x: cx, y: cy, life: 1.4, max: 1.4, color: p.id ? '#FFD166' : '#B79CFF', size: 280 });
        host.fx.burst(cx, cy, {
          count: 44, kind: ['star', 'dot', 'spark'],
          color: ['#FFF4DD', '#B79CFF', '#7CC7FF', '#FFD166', '#7BE0C3'],
          speed: 440, life: 1.7, gravity: 20, size: 9, glow: 14,
        });
        host.audio.drum('taiko', 0.55);
        host.audio.playChord([host.audio.scaleNote(1, 1), host.audio.scaleNote(3, 1), host.audio.scaleNote(6, 1)], { voice: 'bell', gain: 0.02, dur: 1.6 });
      }
      if (p.armsWide && !wasArms) {
        this.ripples.push({ x: p.shoulders.x * host.W, y: p.shoulders.y * host.H, life: 1.1, max: 1.1, color: '#7CC7FF', size: 220 });
        host.audio.playChord([host.audio.scaleNote(0, 1), host.audio.scaleNote(2, 1), host.audio.scaleNote(4, 1)], { voice: 'glass', gain: 0.018, dur: 1.8 });
      }
      this.prevJump.set(p.id, p.jump);
      this.prevArms.set(p.id, p.armsWide);
    }
    if (this.hintStage === 0 && this.t > 9) {
      this.hintStage = 1;
      host.setHint('Stretch one arm high to grow a constellation', 'reach', 6);
    }
    if (this.hintStage === 1 && players.length > 1) {
      this.hintStage = 2;
      host.setHint('Two bodies make a shared universe', 'dance', 6);
    }
    host.setPrompt();
  }

  private onNote(n: NoteEvent) {
    const host = this.host;
    const color = n.player.id ? '#FFD166' : '#7BE0C3';
    for (let i = 0; i < 4; i++) {
      this.stars.push({
        x: n.x * host.W + randRange(-16, 16), y: n.y * host.H + randRange(-16, 16),
        vx: randRange(-26, 26), vy: randRange(-38, -6),
        life: randRange(2, 4), max: 4, size: randRange(2, 6), color, phase: Math.random() * TAU,
      });
    }
    host.fx.spawn({ x: n.x * host.W, y: n.y * host.H, kind: 'star', color, speed: 70, angle: -Math.PI / 2 + randRange(-0.6, 0.6), life: 1.3, gravity: 0, size: 5, glow: 14 });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const players = livePlayers(host);
    if (host.camera.active) {
      paintSky(ctx, W, H, [[0, '#03030E'], [1, '#0B0A24']]);
      host.camera.drawMirror(ctx, W, H, { alpha: 0.7, tint: '#241B6E', tintAlpha: 0.45, vignette: 0.5, soft: 0.08 });
    } else {
      paintSky(ctx, W, H, [[0, '#03030E'], [0.4, '#0B0A24'], [0.75, '#15113A'], [1, '#090718']]);
    }
    // star seed field
    for (const s of this.seedStars) {
      const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(this.t * 0.7 + s.x * 20));
      ctx.globalAlpha = tw * 0.55;
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawAmbientStars(ctx, W, H, this.t * 0.5, '#B79CFF');
    // soft nebula clouds
    for (let i = 0; i < 3; i++) {
      const nx = W * (0.22 + i * 0.28) + Math.sin(this.t * 0.03 + i) * 40;
      const ny = H * (0.38 + (i % 2) * 0.18);
      const nr = H * (0.3 + i * 0.08);
      const g = ctx.createRadialGradient(nx, ny, 10, nx, ny, nr);
      g.addColorStop(0, withAlpha(i === 0 ? '#7BE0C3' : i === 1 ? '#B79CFF' : '#FF9F6B', 0.1));
      g.addColorStop(0.6, withAlpha(i === 0 ? '#7BE0C3' : i === 1 ? '#B79CFF' : '#FF9F6B', 0.035));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
    // distant planets
    for (let i = 0; i < 3; i++) {
      const x = W * (0.16 + i * 0.34) + Math.sin(this.t * 0.05 + i) * 20;
      const y = H * (0.23 + (i % 2) * 0.12);
      const r = H * (0.035 + i * 0.008);
      ctx.save();
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, ['#FFD9A6', '#B9F3E4', '#D4C2FF'][i]);
      g.addColorStop(1, ['#7A4A63', '#1F5A4E', '#3A2F72'][i]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha('#FFF4DD', 0.25);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.6, r * 0.4, -0.25, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    drawLiveBodies(ctx, host, players, { color: '#7BE0C3', color2: '#FFD166', alpha: 0.32, sparks: true, groundY: H * 0.84, height: H * 0.27 });
    // dynamic stars
    for (const s of this.stars) {
      const a = clamp(s.life / s.max) * 0.9;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 12;
      starPath(ctx, s.x, s.y, 4, s.size * (0.7 + 0.3 * Math.sin(s.phase * 2)), s.size * 0.34, s.phase);
      ctx.fill();
      ctx.restore();
    }
    // constellation tendrils
    players.forEach((p, i) => {
      const hx = p.head.x * W;
      const hy = p.head.y * H;
      for (const hand of [p.hands.left, p.hands.right]) {
        const x = hand.x * W;
        const y = hand.y * H;
        const near = this.stars
          .map((s) => ({ s, d: Math.hypot(s.x - x, s.y - y) }))
          .filter((o) => o.d < 220)
          .sort((a, b) => a.d - b.d)
          .slice(0, 4);
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.strokeStyle = i === 0 ? '#7BE0C3' : '#FFD166';
        ctx.lineWidth = 1.4;
        for (const n of near) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(n.s.x, n.s.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(n.s.x, n.s.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    });
    // ripples
    drawDuoBadge(ctx, W, H, players, this.t);
    for (const r of this.ripples) {
      const k = 1 - r.life / r.max;
      ctx.save();
      ctx.globalAlpha = (r.life / r.max) * 0.5;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 20 + k * r.size, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // subtle horizon glow
    const hg = ctx.createLinearGradient(0, H * 0.75, 0, H);
    hg.addColorStop(0, 'rgba(90,60,180,0)');
    hg.addColorStop(1, 'rgba(60,30,100,0.25)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, H * 0.75, W, H * 0.25);
    if (!players.length) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,244,221,0.7)';
      ctx.font = "800 32px 'Baloo 2', sans-serif";
      ctx.fillText('Step into the universe', W * 0.5, H * 0.45);
      ctx.restore();
    }
  }

  get debug(): Record<string, number> {
    return { stars: this.stars.length, ripples: this.ripples.length };
  }

  voidRender() {
    void outlinedText;
  }
}

export function drawUniverseCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  paintSky(ctx, W, H, [[0, '#03030E'], [0.4, '#0B0A24'], [0.75, '#15113A'], [1, '#090718']]);
  const planets = [
    [0.18, 0.28, 0.09, '#FFD9A6', '#7A4A63'],
    [0.78, 0.2, 0.06, '#B9F3E4', '#1F5A4E'],
  ] as const;
  for (const [x, y, r, c1, c2] of planets) {
    const g = ctx.createRadialGradient(W * x - 10, H * y - 10, 4, W * x, H * y, H * r);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(W * x, H * y, H * r, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 80; i++) {
    ctx.globalAlpha = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t + i));
    ctx.fillStyle = i % 7 ? '#FFF4DD' : '#B79CFF';
    ctx.beginPath();
    ctx.arc((i * 211) % W, (i * 83) % H, 1 + (i % 3) * 0.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawKid(ctx, { x: W * 0.42, footY: H * 0.85, height: H * 0.27, t, armsWide: true, glow: 0.7 });
  drawKid(ctx, { x: W * 0.64, footY: H * 0.75, height: H * 0.22, t, armsUp: true, glow: 0.5, palette: undefined });
  for (let i = 0; i < 18; i++) {
    const x = W * (0.3 + i * 0.025);
    const y = H * (0.3 + Math.sin(i + t) * 0.2);
    ctx.strokeStyle = withAlpha(i % 2 ? '#7BE0C3' : '#FFD166', 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 30, y - 20);
    ctx.stroke();
  }
}
