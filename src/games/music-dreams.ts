import { TAU, clamp, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote, type LazyPointer } from './lazy-shared';

const META = GAME_META.musicDreams;

interface StringLine {
  y: number;
  phase: number;
  color: string;
  plucked: number;
}

/** MUSIC DREAMS — vertical pitch, horizontal timbre, pinch to play a chord. */
export class MusicDreamsGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyDream' as const;
  protected bpm = 58;
  protected hint = 'Raise a hand for high notes · move sideways for layers · pinch for a chord';
  protected hintIcon = 'arms' as const;
  protected colors: [string, string, string] = ['#0B0A1E', '#231C43', '#3C2C5C'];
  protected mirrorAlpha = 0.34;
  protected mirrorTint = '#6B4A9E';
  private lines: StringLine[] = [];
  private rings: Array<{ x: number; y: number; life: number; max: number; color: string; size: number; note: number }> = [];
  private chordAt = 0;
  private scaleSteps = 8;

  protected startScene(_host: GameHost) {
    this.lines = [];
    this.rings = [];
    for (let i = 0; i < 7; i++) {
      this.lines.push({ y: 0.2 + i * 0.08, phase: Math.random() * TAU, color: ['#7BE0C3', '#FFD166', '#B79CFF', '#7CC7FF'][i % 4], plucked: 0 });
    }
  }

  protected updateScene(dt: number) {
    for (const l of this.lines) {
      l.phase += dt;
      l.plucked = Math.max(0, l.plucked - dt * 1.4);
    }
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const p of this.pointers) {
      // A hand crossing a string plucks it; the closest line lights up.
      const lineY = this.lines.reduce((best, l) => Math.abs(l.y - p.y) < Math.abs(best.y - p.y) ? l : best, this.lines[0]);
      if (lineY && Math.abs(lineY.y - p.y) < 0.035) {
        lineY.plucked = Math.min(1, lineY.plucked + 0.12);
      }
      if (p.pinching && this.t - this.chordAt > 0.55) {
        this.chordAt = this.t;
        const degree = Math.floor((1 - p.y) * this.scaleSteps);
        const host = this.host;
        const midi = host.audio.scaleNote(degree, 1);
        host.audio.playChord([midi, midi + 4, midi + 7], { voice: 'bell', gain: 0.02, dur: 2.4 });
        this.rings.push({ x: p.x, y: p.y, life: 2.2, max: 2.2, color: p.color, size: 90, note: midi });
      }
    }
  }

  protected onNote(n: LazyNote) {
    this.rings.push({ x: n.x, y: n.y, life: 1.6, max: 1.6, color: n.pointer.color, size: 54, note: n.midi });
    const host = this.host;
    host.fx.spawn({
      x: n.x * host.W, y: n.y * host.H, kind: 'note', color: n.pointer.color,
      speed: 30, angle: -Math.PI / 2, life: 2.4, gravity: -12, size: 6, glow: 14,
    });
  }

  protected renderScene(ctx: CanvasRenderingContext2D, _host: GameHost, W: number, H: number) {
    this.ambientDots(ctx, W, H, 70, 0.28);
    // aurora
    for (let i = 0; i < 4; i++) {
      const g = ctx.createLinearGradient(0, H * (0.12 + i * 0.08), W, H * (0.22 + i * 0.08));
      g.addColorStop(0, withAlpha(['#7BE0C3', '#B79CFF', '#7CC7FF', '#FFB3C7'][i], 0.07));
      g.addColorStop(0.5, withAlpha(['#7BE0C3', '#B79CFF', '#7CC7FF', '#FFB3C7'][i], 0.02));
      g.addColorStop(1, withAlpha(['#7BE0C3', '#B79CFF', '#7CC7FF', '#FFB3C7'][i], 0.07));
      ctx.fillStyle = g;
      ctx.fillRect(0, H * (0.1 + i * 0.08), W, H * 0.12);
    }
    // harp strings
    this.lines.forEach((l, i) => {
      const y = l.y * H;
      ctx.save();
      ctx.globalAlpha = 0.35 + l.plucked * 0.5;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = 1.4 + l.plucked * 3;
      ctx.shadowColor = l.color;
      ctx.shadowBlur = l.plucked * 22;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const yy = y + Math.sin(x * 0.012 + l.phase * 2) * (2 + l.plucked * 8) + Math.sin(this.t * 0.4 + i) * 2;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
      ctx.restore();
    });
    // note rings
    for (const r of this.rings) {
      const a = clamp(r.life / r.max);
      ctx.save();
      ctx.globalAlpha = a * 0.65;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(r.x * W, r.y * H, r.size * (0.4 + (1 - a) * 1.2) + i * 18, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#FFF4DD';
      ctx.font = "800 26px 'Baloo 2', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(this.noteName(r.note), r.x * W, r.y * H + 8);
      ctx.restore();
    }
    // player pitch ladders
    for (const p of this.pointers) {
      const x = p.x * W;
      const y = p.y * H;
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, H * 0.92);
      ctx.stroke();
      ctx.fillStyle = withAlpha(p.color, 0.5);
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(x, H * (0.92 - i * 0.1), 4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    this.gentleHint(ctx, W, H, 'height = pitch · side = colour · pinch = chord');
    void this.playerColors;
  }

  private noteName(midi: number) {
    const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
    return names[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  }

  protected playerColors(pointer: LazyPointer) {
    return pointer.color;
  }
}

export function drawMusicDreamsCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#0B0A1E', '#231C43', '#3C2C5C'], 6);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = withAlpha(['#7BE0C3', '#FFD166', '#B79CFF', '#7CC7FF'][i % 4], 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w; x += 10) {
      const y = h * (0.35 + i * 0.08) + Math.sin(x * 0.02 + t + i) * 4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
