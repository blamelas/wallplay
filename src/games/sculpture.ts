import { TAU, clamp, lerp, randRange, withAlpha, starPath } from '../core/util';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { paintSky } from '../art/scenery';
import { drawKid } from '../art/characters';
import { LiveMusic, drawLiveBodies, drawDuoBadge, livePlayers, type NoteEvent } from './live-utils';

const META = GAME_META.sculpture;

export class SculptureGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private t = 0;
  private music = new LiveMusic(76);
  private pulse = 0;
  private prevJump = new Map<number, boolean>();
  private hintStage = 0;
  private currentBody: BodyState | null = null;
  private hue = 0;
  private petals = 11;

  start(host: GameHost) {
    this.host = host;
    host.setSong('sculpture');
    host.setHint('Open your arms and the sculpture blooms', 'arms', 9);
    this.music = new LiveMusic(76);
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    this.hue += dt * 0.04;
    this.pulse = Math.max(0, this.pulse - dt * 1.5);
    const players = livePlayers(host);
    this.music.update(dt, host, players, (n) => this.onNote(n));
    for (const p of players) {
      const wasJump = this.prevJump.get(p.id) ?? false;
      if (p.jump && !wasJump) {
        this.pulse = 1;
        host.audio.drum('taiko', 0.55);
        host.fx.burst(p.hips.x * host.W, p.hips.y * host.H, {
          count: 26, kind: ['petal', 'star', 'dot'],
          color: ['#FFB3C7', '#7BE0C3', '#FFD166', '#B79CFF'],
          speed: 330, life: 1.4, gravity: 60, size: 10, glow: 10,
        });
      }
      this.prevJump.set(p.id, p.jump);
    }
    if (this.hintStage === 0 && this.t > 9) {
      this.hintStage = 1;
      host.setHint('Lean left and right to bend its spine', 'lean', 6);
    }
    if (this.hintStage === 1 && players.length > 1) {
      this.hintStage = 2;
      host.setHint('Two movers make a bigger creature', 'dance', 6);
    }
    host.setPrompt();
  }

  private onNote(n: NoteEvent) {
    const host = this.host;
    this.pulse = Math.max(this.pulse, 0.45);
    for (let i = 0; i < 3; i++) {
      host.fx.spawn({
        x: n.x * host.W, y: n.y * host.H, kind: i === 0 ? 'petal' : 'dot',
        color: n.player.id ? '#FFD166' : '#B79CFF', speed: 80, angle: randRange(0, TAU),
        life: 1.1, gravity: -20, size: 6, glow: 10,
      });
    }
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const players = livePlayers(host);
    if (host.camera.active) {
      paintSky(ctx, W, H, [[0, '#1A0B20'], [1, '#2A1338']]);
      host.camera.drawMirror(ctx, W, H, { alpha: 0.32, tint: '#FFB3C7', tintAlpha: 0.28, vignette: 0.3, soft: 0.1 });
    } else {
      paintSky(ctx, W, H, [[0, '#1A0B20'], [0.45, '#3A1A40'], [0.75, '#6B365B'], [1, '#1D0D25']]);
    }
    // soft dusk stars
    for (let i = 0; i < 34; i++) {
      const x = (i * 233) % W;
      const y = (i * 97) % (H * 0.6);
      ctx.globalAlpha = 0.2 + 0.25 * Math.sin(this.t + i);
      ctx.fillStyle = i % 4 ? '#FFF4DD' : '#FFD166';
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 2), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const avgX = players.length ? players.reduce((a, p) => a + p.x, 0) / players.length : 0.5;
    const energy = players.length ? players.reduce((a, p) => a + p.energy, 0) / players.length : 0.2;
    const arms = players.some((p) => p.armsWide);
    const armsUp = players.some((p) => p.armsUp);
    const lean = players.reduce((a, p) => a + p.lean, 0) / Math.max(1, players.length);
    const crouch = players.some((p) => p.crouch);
    const cx = W * clamp(avgX, 0.2, 0.8);
    const cy = H * (crouch ? 0.4 : 0.34) + Math.sin(this.t * 1.2) * 6;
    const base = H * (0.16 + energy * 0.03 + this.pulse * 0.03);
    const openness = arms ? 1.35 : armsUp ? 1.15 : 0.84;

    // tendrils to the players
    players.forEach((p, i) => {
      const hx = p.hands.left.x * W;
      const hy = p.hands.left.y * H;
      const h2x = p.hands.right.x * W;
      const h2y = p.hands.right.y * H;
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = i === 0 ? '#7BE0C3' : '#FFD166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + (i ? base : -base), cy + base * 0.1);
      ctx.bezierCurveTo(lerp(cx, hx, 0.45), cy - base * 0.6, lerp(cx, hx, 0.7), hy + 20, hx, hy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + (i ? base : -base), cy + base * 0.1);
      ctx.bezierCurveTo(lerp(cx, h2x, 0.45), cy - base * 0.5, lerp(cx, h2x, 0.7), h2y + 20, h2x, h2y);
      ctx.stroke();
      ctx.restore();
    });

    // glowing outer glow
    const glow = ctx.createRadialGradient(cx, cy, base * 0.2, cx, cy, base * 2.4);
    glow.addColorStop(0, withAlpha('#FFB3C7', 0.18 + energy * 0.08));
    glow.addColorStop(1, 'rgba(255,179,199,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - base * 2.6, cy - base * 2.6, base * 5.2, base * 5.2);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(lean * 0.22 + Math.sin(this.t * 0.7) * 0.04);
    // leaf / petal ring
    const palette = ['#FFB3C7', '#B79CFF', '#7BE0C3', '#FFD166', '#FF9F6B'];
    for (let layer = 2; layer >= 0; layer--) {
      const n = this.petals - layer * 2;
      const radius = base * (0.55 + layer * 0.32) * openness;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + this.t * (0.12 + layer * 0.04) + this.hue;
        const col = palette[(i + layer + Math.floor(this.hue * 3)) % palette.length];
        ctx.fillStyle = withAlpha(col, 0.26 + layer * 0.07);
        ctx.strokeStyle = withAlpha('#FFF4DD', 0.2);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius * 0.7;
        const side = base * (0.19 + layer * 0.04);
        const ox = Math.cos(a + 1.25) * side;
        const oy = Math.sin(a + 1.25) * side * 0.8;
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(ox, oy, px + ox * 0.7, py + oy * 0.7, px, py);
        ctx.bezierCurveTo(px - ox * 0.7, py - oy * 0.7, -ox, -oy, 0, 0);
        ctx.fill();
        ctx.stroke();
      }
    }
    // core body
    const core = ctx.createRadialGradient(-base * 0.2, -base * 0.25, base * 0.05, 0, 0, base * 0.8);
    core.addColorStop(0, '#FFF4DD');
    core.addColorStop(0.45, '#FFE1C2');
    core.addColorStop(1, '#FF9F6B');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(0, 0, base * 0.55, base * 0.68, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,21,56,0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // face
    const blink = Math.sin(this.t * 1.3) > 0.985 ? 0.12 : 1;
    ctx.fillStyle = '#3A2140';
    ctx.beginPath();
    ctx.ellipse(-base * 0.16, -base * 0.05, base * 0.045, base * 0.07 * blink, 0, 0, TAU);
    ctx.ellipse(base * 0.16, -base * 0.05, base * 0.045, base * 0.07 * blink, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,21,56,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, base * 0.12, base * 0.12, 0.2, Math.PI - 0.25);
    ctx.stroke();
    // heart
    ctx.fillStyle = withAlpha('#F04F78', 0.55 + energy * 0.3);
    ctx.beginPath();
    const hs = base * 0.055;
    ctx.moveTo(0, base * 0.35 + hs);
    ctx.bezierCurveTo(-hs * 2, base * 0.35 - hs, -hs * 0.8, base * 0.35 - hs * 1.7, 0, base * 0.35 - hs * 0.4);
    ctx.bezierCurveTo(hs * 0.8, base * 0.35 - hs * 1.7, hs * 2, base * 0.35 - hs, 0, base * 0.35 + hs);
    ctx.fill();
    // pulse ring
    if (this.pulse > 0.02) {
      ctx.strokeStyle = withAlpha('#FFD166', this.pulse * 0.5);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, base * (1 + (1 - this.pulse) * 0.6), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    drawLiveBodies(ctx, host, players, { color: '#7BE0C3', color2: '#FFD166', alpha: 0.4, sparks: true, groundY: H * 0.84, height: H * 0.28 });

    // little floating seeds
    drawDuoBadge(ctx, W, H, players, this.t);
    for (let i = 0; i < 14; i++) {
      const a = this.t * 0.25 + i * 1.7;
      const x = cx + Math.cos(a) * base * (1.4 + (i % 4) * 0.2);
      const y = cy + Math.sin(a * 1.2) * base * (0.9 + (i % 3) * 0.2);
      ctx.fillStyle = withAlpha(i % 2 ? '#FFD166' : '#7BE0C3', 0.35 + 0.25 * Math.sin(this.t + i));
      starPath(ctx, x, y, 4, 4 + (i % 3), 1.8, a);
      ctx.fill();
    }
    if (!players.length) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,244,221,0.7)';
      ctx.font = "800 32px 'Baloo 2', sans-serif";
      ctx.fillText('Step in and wake the sculpture', W * 0.5, H * 0.2);
      ctx.restore();
    }
  }

  get debug(): Record<string, number> {
    return { pulse: +this.pulse.toFixed(2), petals: this.petals };
  }

  voidRender() {
    void drawKid;
  }
}

export function drawSculptureCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  paintSky(ctx, W, H, [[0, '#1A0B20'], [0.45, '#3A1A40'], [0.75, '#6B365B'], [1, '#1D0D25']]);
  const cx = W * 0.5;
  const cy = H * 0.58;
  const base = H * 0.16;
  const cols = ['#FFB3C7', '#B79CFF', '#7BE0C3', '#FFD166'];
  for (let layer = 2; layer >= 0; layer--) {
    const n = 9 - layer * 2;
    const rad = base * (0.6 + layer * 0.4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t * 0.1 + layer * 0.2;
      ctx.fillStyle = withAlpha(cols[(i + layer) % cols.length], 0.28);
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.7, base * 0.38, base * 0.18, a, 0, TAU);
      ctx.fill();
    }
  }
  const g = ctx.createRadialGradient(cx - base * 0.2, cy - base * 0.3, 5, cx, cy, base * 0.8);
  g.addColorStop(0, '#FFF4DD');
  g.addColorStop(1, '#FF9F6B');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, base * 0.5, base * 0.65, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3A2140';
  ctx.beginPath();
  ctx.arc(cx - base * 0.16, cy - base * 0.05, base * 0.04, 0, TAU);
  ctx.arc(cx + base * 0.16, cy - base * 0.05, base * 0.04, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42,21,56,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy + base * 0.12, base * 0.12, 0.2, Math.PI - 0.25);
  ctx.stroke();
  drawKid(ctx, { x: W * 0.22, footY: H * 0.85, height: H * 0.26, t, armsWide: true, glow: 0.5 });
  drawKid(ctx, { x: W * 0.78, footY: H * 0.87, height: H * 0.23, t, armsWide: true, glow: 0.5, palette: undefined });
  for (let i = 0; i < 16; i++) {
    const a = t * 0.2 + i * 1.4;
    ctx.fillStyle = withAlpha(i % 2 ? '#FFD166' : '#7BE0C3', 0.5);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * base * 1.9, cy + Math.sin(a * 1.2) * base * 1.1, 2.5, 0, TAU);
    ctx.fill();
  }
}
