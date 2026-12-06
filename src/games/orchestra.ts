import { TAU, clamp, lerp, withAlpha, starPath, rr } from '../core/util';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { drawKid } from '../art/characters';
import { paintSky } from '../art/scenery';
import { LiveMusic, NoteVisuals, drawAmbientStars, drawLiveBodies, livePlayers, type NoteEvent } from './live-utils';

const META = GAME_META.orchestra;

export class OrchestraGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private t = 0;
  private music = new LiveMusic(96);
  private notes = new NoteVisuals();
  private pulses: Array<{ x: number; y: number; life: number; color: string }> = [];
  private currentBody: BodyState | null = null;
  private hintAt = 0;
  private hintStage = 0;
  private chords = 0;

  start(host: GameHost) {
    this.host = host;
    host.setSong('orchestra');
    host.setHint('Move to make music — jump for an accent', 'arms', 9);
    this.music = new LiveMusic(96);
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    const players = livePlayers(host);
    this.music.update(dt, host, players, (n) => this.onNote(n));
    this.notes.update(dt);
    for (const p of this.pulses) p.life -= dt;
    this.pulses = this.pulses.filter((p) => p.life > 0);

    if (this.hintStage === 0 && this.t > 8) {
      this.hintStage = 1;
      host.setHint('Both arms wide builds a chord', 'arms', 6);
    }
    if (this.hintStage === 1 && this.chords >= 2) {
      this.hintStage = 2;
      host.setHint(players.length > 1 ? 'Two players — two instruments!' : 'Crouch low for a bass note', players.length > 1 ? 'dance' : 'duck', 6);
    }
    if (players.length > 1 && this.hintStage < 3 && this.t > 18) {
      this.hintStage = 3;
      host.setHint('One leads melody, one leads rhythm', 'dance', 7);
    }
    host.setPrompt();
  }

  private onNote(n: NoteEvent) {
    const host = this.host;
    const color = n.player.id === 0 ? '#7BE0C3' : '#FFD166';
    this.notes.add(n, color, host.W, host.H);
    this.pulses.push({ x: n.x * host.W, y: n.y * host.H, life: 0.8, color });
    if (n.kind === 'arms') this.chords++;
    if (n.kind === 'jump') host.fx.burst(n.x * host.W, n.y * host.H, {
      count: 22, kind: ['star', 'note', 'dot'], color: [color, '#FFF4DD', n.player.id ? '#FF7A5C' : '#B79CFF'],
      speed: 330, life: 1, gravity: 80, size: 9, glow: 12,
    });
    else if (n.kind === 'step' && Math.random() < 0.4) host.fx.spawn({
      x: n.x * host.W + (Math.random() - 0.5) * 90, y: n.y * host.H,
      kind: 'note', color, speed: 60, angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.5,
      life: 1.3, gravity: -20, size: 4, glow: 10,
    });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const players = livePlayers(host);
    const live = host.camera.active;
    if (live) {
      host.camera.drawMirror(ctx, W, H, { alpha: 0.9, tint: '#4A216D', tintAlpha: 0.38, vignette: 0.4 });
    } else {
      paintSky(ctx, W, H, [[0, '#100A20'], [0.4, '#21123A'], [0.7, '#3A1F55'], [1, '#120B20']]);
      drawAmbientStars(ctx, W, H, this.t, '#B79CFF');
    }
    // concert haze and stage light
    ctx.save();
    const beam = ctx.createLinearGradient(0, 0, 0, H);
    beam.addColorStop(0, 'rgba(255,209,102,0.09)');
    beam.addColorStop(0.55, 'rgba(183,156,255,0.03)');
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // stage floor
    const floorY = H * 0.82;
    const fg = ctx.createLinearGradient(0, floorY - 40, 0, H);
    fg.addColorStop(0, 'rgba(255,244,221,0.07)');
    fg.addColorStop(1, 'rgba(10,5,20,0.32)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, floorY - 40, W, H - floorY + 40);
    ctx.strokeStyle = 'rgba(255,209,102,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(W, floorY);
    ctx.stroke();

    drawLiveBodies(ctx, host, players, { color: '#7BE0C3', color2: '#FFD166', alpha: 0.45, sparks: true, groundY: H * 0.8, height: H * 0.32 });

    // a luminous proscenium arch and floating instrument orbs
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.bezierCurveTo(W * 0.12, H * 0.2, W * 0.88, H * 0.2, W, floorY);
    ctx.stroke();
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = '#7BE0C3';
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.bezierCurveTo(W * 0.18, H * 0.26, W * 0.82, H * 0.26, W, floorY);
    ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const x = W * k;
      const y = H * (0.2 + 0.62 * Math.pow(Math.abs(k - 0.5) * 2, 2));
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(this.t * 2 + i);
      ctx.fillStyle = i % 2 ? '#FFD166' : '#7BE0C3';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // floating instruments: harp left, drum ring right
    for (const [sx, col, kind] of [[W * 0.1, '#7BE0C3', 'harp'], [W * 0.9, '#FFD166', 'drum']] as const) {
      ctx.save();
      ctx.translate(sx, H * 0.58 + Math.sin(this.t * 0.8) * 8);
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      if (kind === 'harp') {
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.moveTo(-30 + i * 10, 20);
          ctx.quadraticCurveTo(-20 + i * 10, -40, 4 + i * 10, -58);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    // audience silhouettes at the stage edge
    for (let i = 0; i < 9; i++) {
      const ax = W * (0.04 + i * 0.115);
      const ay = H * 0.9 + (i % 2) * 6;
      ctx.fillStyle = 'rgba(8,4,16,0.55)';
      ctx.beginPath();
      ctx.arc(ax, ay, 18, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ax, ay + 38, 26, 30, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.55)';
      ctx.beginPath();
      ctx.arc(ax - 5, ay - 2, 1.8, 0, TAU);
      ctx.arc(ax + 5, ay - 2, 1.8, 0, TAU);
      ctx.fill();
    }

    // instrument constellations
    players.forEach((p, i) => {
      const px = p.x * W;
      const py = p.y * H;
      const c1 = i === 0 ? '#7BE0C3' : '#FFD166';
      const c2 = i === 0 ? '#B79CFF' : '#FF7A5C';
      ctx.save();
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = c1;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 12]);
      ctx.beginPath();
      ctx.arc(px, py, 96 + Math.sin(this.t * 1.5 + i) * 10, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      for (let k = 0; k < 5; k++) {
        const a = this.t * (0.35 + i * 0.1) + k * (TAU / 5);
        const orb = { x: px + Math.cos(a) * (110 + i * 18), y: py + Math.sin(a) * 64 };
        ctx.save();
        ctx.shadowColor = c2;
        ctx.shadowBlur = 14;
        ctx.fillStyle = c2;
        starPath(ctx, orb.x, orb.y, k % 2 ? 4 : 5, 5 + (k % 3) * 2, 2.4);
        ctx.fill();
        ctx.restore();
      }
      // a floating harp / drum halo
      ctx.save();
      ctx.strokeStyle = withAlpha(c1, 0.45);
      ctx.lineWidth = 2;
      const hx = px + (i === 0 ? -1 : 1) * 120;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(hx + k * 9, py + 40);
        ctx.quadraticCurveTo(hx + 10 + k * 9, py - 20, hx + 3 + k * 9, py - 70 - k * 4);
        ctx.stroke();
      }
      ctx.restore();
    });

    // role labels for a duo
    players.forEach((p, i) => {
      const label = players.length === 1 ? (i === 0 ? 'MELODY + RHYTHM' : '') : i === 0 ? 'MELODY' : 'RHYTHM';
      if (!label) return;
      const lx = p.x * W;
      const ly = host.camera.active ? Math.max(80, p.head.y * H - 62) : Math.max(80, H * 0.37);
      ctx.save();
      ctx.font = "800 15px 'Baloo 2', sans-serif";
      const w = ctx.measureText(label).width + 26;
      ctx.fillStyle = 'rgba(23,16,41,0.6)';
      ctx.strokeStyle = withAlpha(i === 0 ? '#7BE0C3' : '#FFD166', 0.55);
      ctx.lineWidth = 1.5;
      rr(ctx, lx - w / 2, ly - 18, w, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = i === 0 ? '#7BE0C3' : '#FFD166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly - 3);
      ctx.restore();
    });

    // note visuals and expanding rings
    this.notes.draw(ctx, this.t);
    for (const pulse of this.pulses) {
      const k = 1 - pulse.life / 0.8;
      ctx.save();
      ctx.globalAlpha = pulse.life / 0.8 * 0.5;
      ctx.strokeStyle = pulse.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, 22 + k * 90, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // reactive sound waveform at the floor
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 18) {
      const y = floorY + 18 + Math.sin(x * 0.02 + this.t * 4) * 5 * (0.4 + this.music.intensity);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    if (!players.length) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,244,221,0.7)';
      ctx.font = "800 34px 'Baloo 2', sans-serif";
      ctx.fillText('Step into the light to play', W * 0.5, H * 0.45);
      ctx.restore();
    }
    void lerp;
    void drawKid;
  }
}

export function drawOrchestraCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  paintSky(ctx, W, H, [[0, '#100A20'], [0.4, '#21123A'], [0.7, '#3A1F55'], [1, '#120B20']]);
  const cx = W * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(123,224,195,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 10]);
  ctx.beginPath();
  ctx.arc(cx, H * 0.53, W * 0.25, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 9; i++) {
    const a = t * 0.2 + i * 0.7;
    const x = cx + Math.cos(a) * W * 0.25;
    const y = H * 0.53 + Math.sin(a) * W * 0.16;
    ctx.fillStyle = i % 2 ? '#FFD166' : '#7BE0C3';
    starPath(ctx, x, y, 4, 7, 3, a);
    ctx.fill();
  }
  ctx.restore();
  drawKid(ctx, { x: W * 0.34, footY: H * 0.78, height: H * 0.3, t, armsWide: true, glow: 0.7 });
  drawKid(ctx, { x: W * 0.66, footY: H * 0.8, height: H * 0.26, t, armsUp: true, glow: 0.6, palette: undefined });
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#FFD166' : '#B79CFF';
    ctx.font = "800 24px 'Baloo 2', sans-serif";
    ctx.fillText('♪', W * (0.25 + i * 0.08), H * (0.25 + (i % 3) * 0.08) + Math.sin(t + i) * 6);
  }
  ctx.fillStyle = 'rgba(255,209,102,0.2)';
  ctx.fillRect(0, H * 0.8, W, H * 0.2);
}
