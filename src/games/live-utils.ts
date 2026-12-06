import { TAU, clamp, randRange } from '../core/util';
import { drawKid } from '../art/characters';
import type { GameHost } from '../game/types';
import type { LivePlayer } from '../vision/types';
import { KID_PALETTES } from '../art/characters';
import { livePlayerFromBody } from '../vision/multiplayer';

const KID_B_PALETTE = KID_PALETTES.jungle;

export function livePlayers(host: GameHost): LivePlayer[] {
  const players = host.body.players?.filter((p) => p.present) ?? [];
  if (players.length) return players;
  if (host.body.present) return [livePlayerFromBody(host.body)];
  return [];
}

export interface NoteEvent {
  player: LivePlayer;
  midi: number;
  kind: 'step' | 'jump' | 'crouch' | 'arms' | 'reach';
  x: number;
  y: number;
  t: number;
}

/**
 * Quantised body-to-music. Notes land on eighth notes, stay inside the current
 * song's scale, and are gated by motion so a still room is quiet.
 */
export class LiveMusic {
  bpm: number;
  clock = 0;
  private step = 0;
  private nextStep = 0;
  private prevJump = new Map<number, boolean>();
  private prevCrouch = new Map<number, boolean>();
  private prevReach = new Map<number, boolean>();
  private lastChord = new Map<number, number>();
  private lastAccent = new Map<number, number>();
  intensity = 0.4;

  constructor(bpm = 96) {
    this.bpm = bpm;
  }

  update(dt: number, host: GameHost, players: LivePlayer[], onNote?: (n: NoteEvent) => void) {
    const d = Math.min(dt, 0.05);
    this.clock += d;
    this.intensity = clamp(players.reduce((a, p) => a + p.energy, 0) / Math.max(1, players.length) + 0.18, 0, 1);
    host.audio.setEnergy(this.intensity);
    const stepDur = 60 / this.bpm / 2;
    if (this.clock >= this.nextStep) {
      while (this.clock >= this.nextStep) {
        this.emitStep(host, players, onNote);
        this.nextStep += stepDur;
      }
      if (this.nextStep < this.clock - 0.5) this.nextStep = this.clock + stepDur;
    }
    // expressive accents
    for (const p of players) {
      if (!p.present) continue;
      const jump = this.prevJump.get(p.id) ?? false;
      const crouch = this.prevCrouch.get(p.id) ?? false;
      const reach = this.prevReach.get(p.id) ?? false;
      if (p.jump && !jump) {
        host.audio.drum('taiko', 0.9);
        const midi = host.audio.scaleNote(this.degree(p) + 2, 1);
        host.audio.playNote(midi, { voice: 'bell', gain: 0.03, dur: 0.5 });
        onNote?.({ player: p, midi, kind: 'jump', x: p.hands.left.x, y: p.hands.left.y, t: this.clock });
      }
      if (p.crouch && !crouch) {
        const midi = host.audio.scaleNote(0, -1);
        host.audio.playNote(midi, { voice: 'marimba', gain: 0.05, dur: 0.9 });
        host.audio.drum('kick', 0.7);
        onNote?.({ player: p, midi, kind: 'crouch', x: p.hips.x, y: p.hips.y, t: this.clock });
      }
      if (p.reach && !reach) {
        const midi = host.audio.scaleNote(this.degree(p) + 4, 1);
        host.audio.playNote(midi, { voice: 'glass', gain: 0.03, dur: 0.7 });
        onNote?.({ player: p, midi, kind: 'reach', x: p.hands.left.x, y: p.hands.left.y, t: this.clock });
      }
      if (p.armsWide) {
        const last = this.lastChord.get(p.id) ?? -10;
        if (this.clock - last > 1.7) {
          this.lastChord.set(p.id, this.clock);
          const root = this.degree(p);
          host.audio.playChord([host.audio.scaleNote(root, 1), host.audio.scaleNote(root + 2, 1), host.audio.scaleNote(root + 4, 1)], { voice: 'bell', gain: 0.018, dur: 1.4 });
          onNote?.({ player: p, midi: host.audio.scaleNote(root, 1), kind: 'arms', x: p.shoulders.x, y: p.shoulders.y, t: this.clock });
        }
      }
      this.prevJump.set(p.id, p.jump);
      this.prevCrouch.set(p.id, p.crouch);
      this.prevReach.set(p.id, p.reach);
    }
  }

  private degree(p: LivePlayer): number {
    return Math.floor(clamp(1 - p.head.y) * 7) + (p.id === 1 ? 2 : 0);
  }

  private emitStep(host: GameHost, players: LivePlayer[], onNote?: (n: NoteEvent) => void) {
    this.step++;
    for (const p of players) {
      if (!p.present) continue;
      const active = p.motion > 0.08 || p.armsUp || p.armsWide || p.reach || p.jump;
      if (!active) continue;
      const solo = players.length === 1;
      const rhythm = players.length > 1 && p.id === 1;
      const degree = this.degree(p);
      if (rhythm) {
        if (this.step % 2 === 0) host.audio.drum(this.step % 8 === 0 ? 'taiko' : 'wood', 0.5 + p.energy * 0.6);
        const midi = host.audio.scaleNote(degree - 4, -1);
        host.audio.playNote(midi, { voice: 'marimba', gain: 0.018 + p.energy * 0.025, dur: 0.5 });
        onNote?.({ player: p, midi, kind: 'step', x: p.hands.right.x, y: p.hands.right.y, t: this.clock });
      } else {
        const midi = host.audio.scaleNote(degree, 1);
        const voice = this.step % 4 === 0 ? 'glass' : 'marimba';
        host.audio.playNote(midi, { voice, gain: 0.014 + p.energy * 0.035, dur: 0.45 });
        if (solo && this.step % 8 === 4) host.audio.drum('wood', 0.35);
        onNote?.({ player: p, midi, kind: 'step', x: p.hands.left.x, y: p.hands.left.y, t: this.clock });
      }
      this.lastAccent.set(p.id, this.clock);
    }
  }
}

export interface LiveNoteVisual {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  midi: number;
  kind: string;
}

export class NoteVisuals {
  notes: LiveNoteVisual[] = [];

  add(n: NoteEvent, color: string, W: number, H: number) {
    this.notes.push({
      x: n.x * W + randRange(-8, 8), y: n.y * H,
      vx: randRange(-18, 18), vy: randRange(-90, -45),
      life: 1.5, max: 1.5, color, midi: n.midi, kind: n.kind,
    });
  }

  update(dt: number) {
    for (const n of this.notes) {
      n.life -= dt;
      n.y += n.vy * dt;
      n.x += n.vx * dt;
      n.vy *= 1 - 0.8 * dt;
      n.vx *= 1 - 0.8 * dt;
    }
    this.notes = this.notes.filter((n) => n.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D, t: number) {
    for (const n of this.notes) {
      const a = clamp(n.life / n.max);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = n.color;
      ctx.shadowColor = n.color;
      ctx.shadowBlur = 16;
      ctx.font = `800 ${24 + a * 10}px 'Baloo 2', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(n.kind === 'jump' ? '✧' : n.kind === 'arms' ? '✦' : '♪', n.x, n.y + Math.sin(t * 3 + n.midi) * 4);
      ctx.restore();
    }
  }
}

export function drawLiveBodies(
  ctx: CanvasRenderingContext2D,
  host: GameHost,
  players: LivePlayer[],
  opts: { color?: string; color2?: string; alpha?: number; sparks?: boolean; groundY?: number; height?: number } = {},
) {
  const t = host.t;
  const W = host.W;
  const H = host.H;
  if (host.camera.active) {
    players.forEach((p) => {
      host.camera.drawPlayerAura(ctx, p, W, H, {
        color: p.id === 0 ? (opts.color ?? '#7BE0C3') : (opts.color2 ?? '#FFD166'),
        alpha: opts.alpha ?? 0.5, width: 8, sparks: opts.sparks ?? true, time: t,
      });
    });
  } else {
    players.forEach((p) => {
      const height = opts.height ?? clamp(p.height * H * 0.78, 120, H * 0.4);
      const footY = opts.groundY ?? p.feet.left.y * H;
      drawKid(ctx, {
        x: p.x * W,
        footY: footY - p.jumpLift * H * 1.6,
        height,
        t,
        armsUp: p.armsUp,
        armsWide: p.armsWide,
        crouch: p.crouch ? 0.8 : 0,
        lean: p.lean * 0.4,
        run: clamp(p.motion * 1.6, 0, 1),
        runPhase: t * 5 + p.id,
        glow: 0.55,
        palette: p.id === 1 ? KID_B_PALETTE : undefined,
      });
    });
  }
}

export function drawAmbientStars(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, accent = '#B79CFF') {
  for (let i = 0; i < 44; i++) {
    const x = ((i * 311 + 70) % W);
    const y = ((i * 173 + 30) % (H * 0.8));
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 1.9));
    ctx.globalAlpha = tw * 0.45;
    ctx.fillStyle = i % 7 === 0 ? accent : '#FFF4DD';
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawDuoBadge(ctx: CanvasRenderingContext2D, W: number, H: number, players: LivePlayer[], t: number, yFrac = 0.055) {
  if (players.length < 2) return;
  ctx.save();
  ctx.font = "800 14px 'Baloo 2', sans-serif";
  const label = 'DUO · 2 PLAYERS';
  const w = ctx.measureText(label).width + 34;
  const x = W / 2 - w / 2;
  const y = H * yFrac;
  ctx.fillStyle = 'rgba(23,16,41,0.55)';
  ctx.strokeStyle = 'rgba(255,209,102,0.45)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x + 14, y);
  ctx.arcTo(x + w, y, x + w, y + 26, 13);
  ctx.arcTo(x + w, y + 26, x, y + 26, 13);
  ctx.arcTo(x, y + 26, x, y, 13);
  ctx.arcTo(x, y, x + w, y, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, W / 2, y + 13);
  for (let i = 0; i < 4; i++) {
    const a = t * 1.5 + i * 1.6;
    ctx.fillStyle = i % 2 ? '#7BE0C3' : '#FFD166';
    ctx.beginPath();
    ctx.arc(W / 2 - w / 2 - 12 + Math.cos(a) * 4, y + 13 + Math.sin(a) * 4, 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function glowRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 0.5, width = 3) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function notesAt(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, color: string, t: number) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.5;
  ctx.font = "800 22px 'Baloo 2', sans-serif";
  for (let i = 0; i < n; i++) {
    ctx.fillText('♪', x + Math.cos(t + i * 2) * 40, y + Math.sin(t * 1.3 + i) * 20);
  }
  ctx.restore();
}
