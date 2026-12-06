import { TAU, clamp, makeCanvas, randRange, withAlpha, starPath, outlinedText } from '../core/util';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { paintSky } from '../art/scenery';
import { drawBodyGlow } from '../art/characters';
import { LiveMusic, NoteVisuals, drawAmbientStars, drawLiveBodies, drawDuoBadge, livePlayers, type NoteEvent } from './live-utils';

const META = GAME_META.light;
const NEON = ['#7BE0C3', '#FFD166', '#FF9F6B', '#B79CFF', '#7CC7FF', '#FF8FC7'];
const res = 2;

export class LightGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private t = 0;
  private art: HTMLCanvasElement;
  private actx: CanvasRenderingContext2D;
  private prev = new Map<string, { x: number; y: number }>();
  private notes = new NoteVisuals();
  private music = new LiveMusic(84);
  private colorShift = 0;
  private lastNote = 0;
  private blooms = 0;
  private strokes = 0;
  private hintStage = 0;
  private currentBody: BodyState | null = null;
  private prevJump = new Map<number, boolean>();

  constructor() {
    this.art = makeCanvas(1600, 900);
    this.actx = this.art.getContext('2d')!;
  }

  start(host: GameHost) {
    this.host = host;
    host.setSong('light');
    host.setHint('Move to draw with light', 'arms', 9);
    this.music = new LiveMusic(84);
    this.resizeArt();
  }

  private resizeArt() {
    const W = this.host.W;
    const H = this.host.H;
    if (this.art.width === Math.round(W * res) && this.art.height === Math.round(H * res)) return;
    const next = makeCanvas(W * res, H * res);
    const ctx = next.getContext('2d')!;
    ctx.drawImage(this.art, 0, 0, next.width, next.height);
    this.art = next;
    this.actx = ctx;
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    this.colorShift += dt * 0.12;
    this.resizeArt();
    const players = livePlayers(host);
    this.music.update(dt, host, players, (n) => {
      this.notes.add(n, n.player.id ? '#FFD166' : '#7BE0C3', host.W, host.H);
      host.fx.spawn({
        x: n.x * host.W, y: n.y * host.H, kind: 'note', color: n.player.id ? '#FFD166' : '#7BE0C3',
        speed: 50, angle: -Math.PI / 2 + randRange(-0.4, 0.4), life: 1.2, gravity: -15, size: 5, glow: 10,
      });
    });
    this.notes.update(dt);

    for (const p of players) {
      if (!p.present) continue;
      const joints: Array<['lh' | 'rh' | 'lf' | 'rf', { x: number; y: number }, number]> = [
        ['lh', p.hands.left, 0], ['rh', p.hands.right, 2],
        ['lf', p.feet.left, 4], ['rf', p.feet.right, 5],
      ];
      for (const [joint, pos, colorIdx] of joints) {
        const key = `${p.id}:${joint}`;
        const x = pos.x * host.W;
        const y = pos.y * host.H;
        const prev = this.prev.get(key);
        if (prev) {
          const d = Math.hypot(x - prev.x, y - prev.y);
          if (d > host.W * 0.18) {
            this.prev.set(key, { x, y });
          } else if (d > 2) {
            const color = NEON[(colorIdx + Math.floor(this.colorShift) + p.id) % NEON.length];
            const width = clamp(5 + d * 0.075, 6, 24) * (joint.startsWith('l') && joint.endsWith('f') ? 1.2 : 1);
            this.stroke(prev.x, prev.y, x, y, color, width, p.id);
            this.strokes++;
            if (this.t - this.lastNote > 0.18) {
              this.lastNote = this.t;
              const degree = Math.floor(clamp(1 - pos.y) * 7) + p.id * 2;
              const midi = host.audio.scaleNote(degree, 1);
              host.audio.playNote(midi, { voice: 'glass', gain: 0.014 + p.energy * 0.025, dur: 0.6 });
              if (Math.random() < 0.25) this.notes.add({ player: p, midi, kind: 'step', x: pos.x, y: pos.y, t: this.t }, color, host.W, host.H);
            }
            if (!host.reducedMotion && Math.random() < 0.22) {
              host.fx.spawn({
                x, y, kind: Math.random() < 0.4 ? 'star' : 'dot', color, speed: 40, angle: randRange(0, TAU),
                life: 0.8, gravity: -15, size: randRange(3, 7), glow: 12,
              });
            }
          }
        }
        this.prev.set(key, { x, y });
      }
      const wasJump = this.prevJump.get(p.id) ?? false;
      if (p.jump && !wasJump) {
        const cx = p.hips.x * host.W;
        const cy = (p.hips.y - 0.05) * host.H;
        this.bloom(cx, cy, p.id);
        this.blooms++;
        host.audio.drum('taiko', 0.5);
        host.audio.playChord([host.audio.scaleNote(2, 1), host.audio.scaleNote(4, 1), host.audio.scaleNote(7, 1)], { voice: 'bell', gain: 0.02, dur: 1.2 });
        host.fx.burst(cx, cy, { count: 20, kind: ['star', 'petal', 'dot'], color: NEON, speed: 240, life: 1.2, gravity: 30, size: 9, glow: 12 });
      }
      if (p.armsWide) {
        const lx = p.hands.left.x * host.W;
        const ly = p.hands.left.y * host.H;
        const rx = p.hands.right.x * host.W;
        const ry = p.hands.right.y * host.H;
        if (Math.hypot(rx - lx, ry - ly) > host.W * 0.2) this.bridge(lx, ly, rx, ry);
      }
      this.prevJump.set(p.id, p.jump);
    }
    if (this.hintStage === 0 && this.strokes > 45) {
      this.hintStage = 1;
      host.setHint('Jump to bloom, stretch wide for a rainbow', 'jump', 7);
    }
    host.setPrompt();
  }

  private stroke(ax: number, ay: number, bx: number, by: number, color: string, width: number, pid: number) {
    const c = this.actx;
    c.save();
    c.scale(res, res);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // echo halo
    c.strokeStyle = withAlpha(color, 0.15);
    c.lineWidth = width * 2.3;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
    c.strokeStyle = withAlpha(color, 0.9);
    c.lineWidth = width;
    c.shadowColor = color;
    c.shadowBlur = 14;
    c.beginPath();
    c.moveTo(ax, ay);
    c.quadraticCurveTo((ax + bx) / 2 + Math.sin(this.t * 2 + pid) * 4, (ay + by) / 2, bx, by);
    c.stroke();
    c.strokeStyle = withAlpha('#FFF4DD', 0.25);
    c.lineWidth = Math.max(1.5, width * 0.18);
    c.stroke();
    c.restore();
  }

  private bridge(lx: number, ly: number, rx: number, ry: number) {
    const c = this.actx;
    c.save();
    c.scale(res, res);
    const mx = (lx + rx) / 2;
    const my = Math.min(ly, ry) - Math.abs(rx - lx) * 0.15;
    const g = c.createLinearGradient(lx, ly, rx, ry);
    g.addColorStop(0, '#FF9F6B');
    g.addColorStop(0.25, '#FFD166');
    g.addColorStop(0.5, '#7BE0C3');
    g.addColorStop(0.75, '#7CC7FF');
    g.addColorStop(1, '#B79CFF');
    c.strokeStyle = g;
    c.globalAlpha = 0.18;
    c.lineWidth = 22;
    c.beginPath();
    c.moveTo(lx, ly);
    c.quadraticCurveTo(mx, my, rx, ry);
    c.stroke();
    c.globalAlpha = 0.65;
    c.lineWidth = 3;
    c.setLineDash([5, 10]);
    c.stroke();
    c.restore();
  }

  private bloom(x: number, y: number, pid: number) {
    const c = this.actx;
    c.save();
    c.scale(res, res);
    c.translate(x, y);
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + this.t * 0.2;
      c.fillStyle = withAlpha(NEON[(i + pid) % NEON.length], 0.5);
      c.beginPath();
      c.ellipse(Math.cos(a) * 36, Math.sin(a) * 36, 30, 12, a, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#FFF4DD';
    c.beginPath();
    c.arc(0, 0, 11, 0, TAU);
    c.fill();
    c.restore();
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const players = livePlayers(host);
    if (host.camera.active) {
      paintSky(ctx, W, H, [[0, '#05030D'], [1, '#0C0720']]);
      host.camera.drawMirror(ctx, W, H, { alpha: 0.86, tint: '#1A0F3A', tintAlpha: 0.38, vignette: 0.55, soft: 0.08 });
    } else {
      paintSky(ctx, W, H, [[0, '#05030D'], [0.5, '#0D0820'], [1, '#160C2A']]);
      drawAmbientStars(ctx, W, H, this.t, '#B79CFF');
    }
    // luminous artwork
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.art, 0, 0, W, H);
    ctx.restore();
    drawLiveBodies(ctx, host, players, { color: '#7BE0C3', color2: '#FFD166', alpha: 0.28, sparks: true, groundY: H * 0.83, height: H * 0.3 });
    // brush tips
    for (const p of players) {
      if (!p.present) continue;
      const tips: Array<[number, number, number]> = [
        [p.hands.left.x * W, p.hands.left.y * H, 0],
        [p.hands.right.x * W, p.hands.right.y * H, 2],
        [p.feet.left.x * W, p.feet.left.y * H, 4],
        [p.feet.right.x * W, p.feet.right.y * H, 5],
      ];
      for (const [x, y, i] of tips) {
        const col = NEON[(i + Math.floor(this.colorShift) + p.id) % NEON.length];
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 26;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, i >= 4 ? 12 : 9, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#FFF8EA';
        ctx.beginPath();
        ctx.arc(x - 2, y - 2, 3, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    this.notes.draw(ctx, this.t);
    drawDuoBadge(ctx, W, H, players, this.t);
    // soft frame / gallery signature
    ctx.save();
    ctx.strokeStyle = 'rgba(255,244,221,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W * 0.03, H * 0.03, W * 0.94, H * 0.94);
    outlinedText(ctx, 'made with WALLPLAY · light studio', W * 0.968, H * 0.955, `700 ${Math.round(H * 0.018)}px 'Nunito', sans-serif`, 'rgba(255,244,221,0.35)', 'rgba(0,0,0,0)', 0, 'right');
    ctx.restore();
    if (!players.length) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,244,221,0.7)';
      ctx.font = "800 32px 'Baloo 2', sans-serif";
      ctx.fillText('Step into the light to paint', W * 0.5, H * 0.45);
      ctx.restore();
    }
    void drawBodyGlow;
    void starPath;
    void this.blooms;
  }

  get debug(): Record<string, number> {
    return { time: Math.round(this.t), blooms: this.blooms, strokes: this.strokes };
  }

  getArtwork(): string {
    const W = this.art.width;
    const H = this.art.height;
    const out = makeCanvas(W, H);
    const c = out.getContext('2d')!;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#05030D');
    g.addColorStop(0.6, '#0D0820');
    g.addColorStop(1, '#160C2A');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    c.drawImage(this.art, 0, 0);
    return out.toDataURL('image/png');
  }
}

export function drawLightCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  paintSky(ctx, W, H, [[0, '#05030D'], [0.55, '#0D0820'], [1, '#160C2A']]);
  for (let i = 0; i < 50; i++) {
    const x = (i * 211 + t * 4) % W;
    const y = (i * 83) % (H * 0.8);
    ctx.globalAlpha = 0.3 + 0.4 * Math.sin(t + i);
    ctx.fillStyle = i % 5 ? '#FFF4DD' : '#B79CFF';
    ctx.beginPath();
    ctx.arc(x, y, 1 + i % 2, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const cols = ['#7BE0C3', '#FFD166', '#FF9F6B', '#B79CFF', '#7CC7FF'];
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = withAlpha(cols[i], 0.7);
    ctx.lineWidth = 12 - i;
    ctx.shadowColor = cols[i];
    ctx.shadowBlur = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, H * (0.35 + i * 0.1));
    ctx.bezierCurveTo(W * 0.3, H * (0.15 + i * 0.13), W * 0.55, H * (0.65 - i * 0.08), W + 20, H * (0.3 + i * 0.12));
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  drawBodyGlow(ctx, {
    head: { x: 0.47, y: 0.3 }, neck: { x: 0.47, y: 0.4 }, lShoulder: { x: 0.43, y: 0.42 }, rShoulder: { x: 0.51, y: 0.42 },
    lElbow: { x: 0.33, y: 0.42 }, rElbow: { x: 0.62, y: 0.32 }, lWrist: { x: 0.24, y: 0.35 }, rWrist: { x: 0.7, y: 0.22 },
    lHip: { x: 0.45, y: 0.6 }, rHip: { x: 0.5, y: 0.6 }, lKnee: { x: 0.44, y: 0.75 }, rKnee: { x: 0.51, y: 0.75 },
    lAnkle: { x: 0.43, y: 0.9 }, rAnkle: { x: 0.52, y: 0.9 },
  }, W, H, { color: '#FFF4DD', scarf: '#FF7A5C', t, alpha: 0.35 });
  for (let i = 0; i < 4; i++) {
    const x = W * (0.2 + i * 0.18);
    const y = H * (0.45 + Math.sin(t + i) * 0.05);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + t * 0.1;
      ctx.fillStyle = withAlpha(cols[(i + k) % cols.length], 0.35);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 28, y + Math.sin(a) * 28, 24, 10, a, 0, TAU);
      ctx.fill();
    }
  }
}
