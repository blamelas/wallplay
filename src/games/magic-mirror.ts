import { TAU, clamp, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote } from './lazy-shared';

const META = GAME_META.magicMirror;

interface Echo {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  size: number;
  spin: number;
}

/** MAGIC MIRROR — the live image becomes a soft, transforming playground. */
export class MagicMirrorGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyCloud' as const;
  protected bpm = 62;
  protected hint = 'Move to leave light echoes · open a palm to change the colour world';
  protected hintIcon = 'arms' as const;
  protected colors: [string, string, string] = ['#120B22', '#2C1A45', '#412A58'];
  protected mirrorAlpha = 0.8;
  protected mirrorTint = '#7A4FA0';
  private echoes: Echo[] = [];
  private mode = 0;
  private modeAt = 0;
  private modeFade = 0;
  private lastPalm = 0;

  protected startScene(_host: GameHost) {
    this.echoes = [];
    this.mode = 0;
  }

  protected updateScene(dt: number) {
    for (const p of this.pointers) {
      if (p.speed > 0.02 || p.pinching) {
        this.echoes.push({
          x: p.x, y: p.y, life: 1.6, max: 1.6,
          color: p.color, size: 20 + clamp(p.speed) * 34 + (p.pinching ? 16 : 0),
          spin: Math.random() * TAU,
        });
      }
      if (p.palmStarted && this.t - this.lastPalm > 1.8) {
        this.lastPalm = this.t;
        this.mode = (this.mode + 1) % 4;
        this.modeAt = this.t;
        this.host.audio.playChord([
          this.host.audio.scaleNote(0, 1), this.host.audio.scaleNote(2, 1), this.host.audio.scaleNote(4, 1),
        ], { voice: 'glass', gain: 0.02, dur: 2.6 });
      }
    }
    this.modeFade = clamp(this.modeFade + dt * 1.4);
    for (const e of this.echoes) e.life -= dt;
    this.echoes = this.echoes.filter((e) => e.life > 0);
    if (this.echoes.length > 260) this.echoes.splice(0, this.echoes.length - 260);
  }

  protected onNote(n: LazyNote) {
    this.echoes.push({ x: n.x, y: n.y, life: 1.8, max: 1.8, color: n.pointer.color, size: 68, spin: 0 });
  }

  protected renderScene(ctx: CanvasRenderingContext2D, host: GameHost, W: number, H: number) {
    // The mirror is already drawn; add a colour world and soft echoes above it.
    const modes = [
      { tint: '#7A4FA0', light: '#B79CFF', label: 'DUSK' },
      { tint: '#1F6A73', light: '#7BE0C3', label: 'LAGOON' },
      { tint: '#9E5A3A', light: '#FFD166', label: 'SUNSET' },
      { tint: '#3A3F8E', light: '#7CC7FF', label: 'MOON' },
    ];
    const m = modes[this.mode];
    const breathe = 0.5 + 0.5 * Math.sin(this.t * 0.25);
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.22 + breathe * 0.1;
    ctx.fillStyle = m.tint;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // prismatic edge
    const edge = ctx.createLinearGradient(0, 0, W, H);
    edge.addColorStop(0, withAlpha(m.light, 0.16));
    edge.addColorStop(0.5, 'rgba(0,0,0,0)');
    edge.addColorStop(1, withAlpha('#FFB3C7', 0.12));
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);
    for (const e of this.echoes) {
      const a = clamp(e.life / e.max);
      ctx.save();
      ctx.translate(e.x * W, e.y * H);
      ctx.rotate(e.spin + this.t * 0.2);
      ctx.globalAlpha = a * 0.4;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.size * (1.4 - a), e.size * (0.5 + a * 0.2), 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, e.size * 0.6, e.size * (1.1 - a * 0.4), 0.6, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // subtle glass shards
    ctx.save();
    ctx.globalAlpha = 0.1 + breathe * 0.06;
    ctx.strokeStyle = m.light;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      const x = W * (0.08 + i * 0.11);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + W * 0.06, H * 0.5);
      ctx.lineTo(x - W * 0.02, H);
      ctx.stroke();
    }
    ctx.restore();
    // mode label
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.font = "800 15px 'Nunito', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFF4DD';
    ctx.fillText(`${m.label} · open a palm to change`, W / 2, H * 0.94);
    ctx.restore();
    this.gentleHint(ctx, W, H, 'the mirror follows your hands');
    void host;
  }
}

export function drawMagicMirrorCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#120B22', '#2C1A45', '#412A58'], 7);
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = withAlpha(['#B79CFF', '#7BE0C3', '#FFD166', '#FFB3C7'][i], 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * (0.14 + i * 0.05), h * (0.08 + i * 0.03), t * 0.1 + i, 0, TAU);
    ctx.stroke();
  }
}
