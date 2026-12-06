import { TAU, clamp, lerp, randRange, withAlpha, leafPath } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { paintSky } from '../art/scenery';
import { drawKid } from '../art/characters';
import { NoteVisuals, drawLiveBodies, drawDuoBadge, livePlayers, type NoteEvent } from './live-utils';

const META = GAME_META.garden;

interface Flower {
  x: number;
  y: number;
  size: number;
  hue: string;
  glow: number;
  phase: number;
  bloom: number;
  last: number;
  degree: number;
}

export class GardenGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private t = 0;
  private flowers: Flower[] = [];
  private notes = new NoteVisuals();
  private rng = mulberry32(4312);
  private hintStage = 0;
  private blooms = 0;
  private lastBodyNote = 0;
  private currentBody: BodyState | null = null;
  private fireflyAt = 0;
  private prevJump = new Map<number, boolean>();

  start(host: GameHost) {
    this.host = host;
    host.setSong('garden');
    this.rng = mulberry32(4312 + Math.floor(Math.random() * 40));
    this.buildFlowers();
    host.setHint('Move close to a flower to wake its note', 'arms', 9);
  }

  private buildFlowers() {
    const W = this.host.W;
    const H = this.host.H;
    const cols = 5;
    const palette = ['#FFB3C7', '#FFD166', '#B79CFF', '#7BE0C3', '#FF9F6B'];
    for (let i = 0; i < 12; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      this.flowers.push({
        x: W * (0.12 + col * 0.19) + (row % 2 ? 30 : 0),
        y: H * (0.62 + row * 0.13) + randRange(-18, 18),
        size: randRange(22, 42),
        hue: palette[i % palette.length],
        glow: 0,
        phase: this.rng() * TAU,
        bloom: 0,
        last: -10,
        degree: (i * 3 + 2) % 9,
      });
    }
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    const players = livePlayers(host);
    this.notes.update(dt);
    host.audio.setEnergy(clamp(players.reduce((a, p) => a + p.energy, 0) / Math.max(1, players.length) + 0.12, 0, 1));
    for (const f of this.flowers) {
      f.phase += dt * 0.7;
      f.bloom = Math.max(0, f.bloom - dt * 0.55);
      f.glow = Math.max(0, f.glow - dt * 1.4);
    }
    // movement wakes nearby flowers; quantised by per-flower cooldown
    for (const p of players) {
      if (!p.present) continue;
      const px = p.x * host.W;
      const py = p.y * host.H;
      for (const f of this.flowers) {
        const d = Math.hypot(f.x - px, f.y - py);
        if (d < 155 && p.motion > 0.08 && this.t - f.last > 0.48) {
          f.last = this.t;
          f.bloom = 1;
          f.glow = 1;
          this.blooms++;
          const midi = host.audio.scaleNote(f.degree + (p.id ? 2 : 0), 1);
          host.audio.playNote(midi, { voice: 'flute', gain: 0.025 + p.energy * 0.03, dur: 0.8 });
          if (p.id === 1) host.audio.drum('wood', 0.25);
          const n: NoteEvent = { player: p, midi, kind: 'step', x: f.x / host.W, y: f.y / host.H, t: this.t };
          this.notes.add(n, f.hue, host.W, host.H);
          host.fx.burst(f.x, f.y - 20, {
            count: 7, kind: ['petal', 'dot', 'star'], color: [f.hue, '#FFD166', '#FFF4DD'],
            speed: 150, life: 1, gravity: -20, size: 7, glow: 10,
          });
        }
      }
      const wasJump = this.prevJump.get(p.id) ?? false;
      if (p.jump && !wasJump && this.t - this.lastBodyNote > 0.35) {
        this.lastBodyNote = this.t;
        const midi = host.audio.scaleNote(2 + p.id * 2, 1);
        host.audio.playNote(midi, { voice: 'bell', gain: 0.04, dur: 0.7 });
        host.audio.drum('taiko', 0.55);
        this.notes.add({ player: p, midi, kind: 'jump', x: p.head.x, y: p.head.y, t: this.t }, '#FFD166', host.W, host.H);
        host.fx.burst(p.head.x * host.W, p.head.y * host.H, {
          count: 18, kind: ['petal', 'star', 'dot'], color: ['#FFD166', '#FFB3C7', '#7BE0C3'],
          speed: 280, life: 1.2, gravity: 80, size: 10, glow: 10,
        });
        for (const f of this.flowers) {
          if (Math.hypot(f.x - p.x * host.W, f.y - p.head.y * host.H) < 280) {
            f.bloom = Math.min(1, f.bloom + 0.65);
            f.glow = 1;
          }
        }
      }
      if (p.armsWide && this.t - this.lastBodyNote > 1.6) {
        this.lastBodyNote = this.t;
        const root = 2 + p.id * 2;
        host.audio.playChord([host.audio.scaleNote(root, 1), host.audio.scaleNote(root + 2, 1), host.audio.scaleNote(root + 4, 1)], { voice: 'bell', gain: 0.018, dur: 1.6 });
      }
      this.prevJump.set(p.id, p.jump);
    }
    if (this.hintStage === 0 && this.t > 9) {
      this.hintStage = 1;
      host.setHint('Jump to scatter seeds of sound', 'jump', 6);
    }
    if (this.hintStage === 1 && this.blooms > 8) {
      this.hintStage = 2;
      host.setHint('Stretch both arms to grow a chord', 'arms', 6);
    }
    // fireflies
    this.fireflyAt -= dt;
    if (this.fireflyAt <= 0) {
      this.fireflyAt = host.reducedMotion ? 0.6 : 0.16;
      host.fx.ambient('dot', randRange(0, host.W), randRange(host.H * 0.25, host.H * 0.8), {
        vx: randRange(-14, 14), vy: randRange(-18, 4), color: ['#FFD166', '#B9F3E4', '#FFB3C7'],
        size: randRange(2, 4), life: randRange(2, 4), glow: 12,
      });
    }
    host.setPrompt();
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const players = livePlayers(host);
    const live = host.camera.active;
    if (live) {
      host.camera.drawMirror(ctx, W, H, { alpha: 0.72, tint: '#1B5A46', tintAlpha: 0.38, vignette: 0.3 });
    } else {
      paintSky(ctx, W, H, [[0, '#081A1A'], [0.4, '#103C35'], [0.72, '#1D5A45'], [1, '#0A2620']]);
    }
    // garden ground
    const ground = H * 0.78;
    const g = ctx.createLinearGradient(0, ground - 40, 0, H);
    g.addColorStop(0, 'rgba(12,62,45,0.1)');
    g.addColorStop(0.4, '#154D38');
    g.addColorStop(1, '#08271D');
    ctx.fillStyle = g;
    ctx.fillRect(0, ground - 40, W, H - ground + 40);
    // distant foliage
    for (let i = 0; i < 8; i++) {
      const x = W * (0.03 + i * 0.14);
      ctx.fillStyle = i % 2 ? 'rgba(10,40,30,0.55)' : 'rgba(12,50,36,0.65)';
      ctx.beginPath();
      ctx.ellipse(x, ground + 10, 100 + (i % 3) * 30, 44, 0, 0, TAU);
      ctx.fill();
    }
    // moon / stars
    ctx.save();
    ctx.fillStyle = 'rgba(255,244,221,0.75)';
    ctx.shadowColor = '#FFF4DD';
    ctx.shadowBlur = 35;
    ctx.beginPath();
    ctx.arc(W * 0.77, H * 0.18, H * 0.075, 0, TAU);
    ctx.fill();
    ctx.restore();
    drawLiveBodies(ctx, host, players, { color: '#B9F3E4', color2: '#FFD166', alpha: 0.4, sparks: true, groundY: H * 0.81, height: H * 0.26 });

    // flowers
    for (const f of this.flowers) this.drawFlower(ctx, f);
    this.notes.draw(ctx, this.t);
    drawDuoBadge(ctx, W, H, players, this.t);
    // foreground grass
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * W + Math.sin(this.t * 0.5 + i) * 3;
      const sway = Math.sin(this.t * 0.8 + i * 0.7) * 7;
      ctx.strokeStyle = 'rgba(4,30,22,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, H + 2);
      ctx.quadraticCurveTo(x + sway, H - 30, x + sway * 1.5, H - 52 - (i % 4) * 8);
      ctx.stroke();
    }
    if (!players.length) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,244,221,0.7)';
      ctx.font = "800 32px 'Baloo 2', sans-serif";
      ctx.fillText('Step into the garden', W * 0.5, H * 0.45);
      ctx.restore();
    }
    void drawKid;
    void lerp;
    void withAlpha;
  }

  private drawFlower(ctx: CanvasRenderingContext2D, f: Flower) {
    const sway = Math.sin(this.t * 0.7 + f.phase) * 5;
    ctx.save();
    ctx.translate(f.x + sway, f.y);
    const size = f.size * (0.7 + f.bloom * 0.7);
    const open = 0.35 + f.bloom * 0.65;
    if (f.bloom > 0.05) {
      hostGlow(ctx, 0, 0, size * 2.1, f.hue, f.bloom * 0.3);
    }
    // stem
    ctx.strokeStyle = '#2E7A5D';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway, 40, sway, 80);
    ctx.stroke();
    leafPath(ctx, sway + 3, 52, 28, 10, 1.1);
    ctx.fillStyle = 'rgba(46,122,93,0.8)';
    ctx.fill();
    // petals
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + f.phase;
      ctx.fillStyle = withAlpha(f.hue, 0.5 + f.bloom * 0.4);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * size * 0.45 * open, Math.sin(a) * size * 0.3 * open, size * 0.42, size * 0.2, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = f.bloom > 0.3 ? '#FFD166' : '#FFB35C';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.24, 0, TAU);
    ctx.fill();
    if (f.bloom > 0.1) {
      ctx.fillStyle = 'rgba(255,244,221,0.8)';
      ctx.beginPath();
      ctx.arc(-size * 0.04, -size * 0.05, size * 0.08, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function hostGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function drawGardenCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  paintSky(ctx, W, H, [[0, '#081A1A'], [0.4, '#103C35'], [0.72, '#1D5A45'], [1, '#0A2620']]);
  ctx.save();
  ctx.fillStyle = 'rgba(255,244,221,0.8)';
  ctx.shadowColor = '#FFF4DD';
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(W * 0.76, H * 0.2, H * 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
  const ground = H * 0.8;
  ctx.fillStyle = '#154D38';
  ctx.fillRect(0, ground, W, H - ground);
  const colors = ['#FFB3C7', '#FFD166', '#B79CFF', '#7BE0C3'];
  for (let i = 0; i < 6; i++) {
    const x = W * (0.1 + i * 0.16);
    const y = ground - 20 - (i % 3) * 12;
    const s = H * (0.035 + (i % 3) * 0.012);
    ctx.strokeStyle = '#2E7A5D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, ground);
    ctx.quadraticCurveTo(x + 8, y + 20, x, y);
    ctx.stroke();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + t * 0.1;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * s, y + Math.sin(a) * s * 0.7, s * 0.6, s * 0.3, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.3, 0, TAU);
    ctx.fill();
  }
  drawKid(ctx, { x: W * 0.4, footY: ground, height: H * 0.26, t, armsUp: true, glow: 0.6 });
  drawKid(ctx, { x: W * 0.62, footY: ground, height: H * 0.22, t, armsWide: true, glow: 0.5, palette: undefined });
  for (let i = 0; i < 18; i++) {
    const x = ((i * 227 + t * 12) % W);
    const y = H * 0.25 + ((i * 97) % (H * 0.5));
    ctx.fillStyle = i % 3 ? '#FFD166' : '#B9F3E4';
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t + i);
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 2), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
