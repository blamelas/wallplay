import { TAU, clamp, withAlpha } from '../core/util';
import type { Game, GameHost, GameMeta } from '../game/types';
import type { GameId } from '../game/types';
import { livePlayers } from './live-utils';
import type { LivePlayer } from '../vision/types';

export interface LazyPointer {
  id: string;
  playerId: number;
  hand: 'left' | 'right';
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  gesture: string;
  pinching: boolean;
  pinchStarted: boolean;
  pinchReleased: boolean;
  palm: boolean;
  palmStarted: boolean;
  fist: boolean;
  wave: boolean;
  confidence: number;
  size: number;
  color: string;
}

const PLAYER_COLORS = [
  ['#7BE0C3', '#FFD166'],
  ['#B79CFF', '#FF9F6B'],
];
const UNASSIGNED = ['#B79CFF', '#7CC7FF', '#FFB3C7', '#A8E6CF'];

function handColor(playerId: number, side: -1 | 0 | 1, fallback = 0): string {
  if (playerId >= 0) {
    const pair = PLAYER_COLORS[playerId % PLAYER_COLORS.length];
    return side > 0 ? pair[1] : pair[0];
  }
  return UNASSIGNED[fallback % UNASSIGNED.length];
}

export function lazyPointers(host: GameHost): LazyPointer[] {
  const hands = host.hands?.hands?.filter((h) => h.present) ?? [];
  if (host.source === 'camera' && hands.length) {
    return hands.map((h, i) => {
      const pid = h.playerId ?? -1;
      const color = handColor(pid, h.side, i);
      const tip = h.landmarks?.[8] ?? { x: h.x, y: h.y };
      return {
        id: `h${h.id}`,
        playerId: pid,
        hand: h.side > 0 ? 'right' : 'left',
        x: tip.x, y: tip.y, vx: h.vx, vy: h.vy, speed: h.speed,
        gesture: h.gesture, pinching: h.pinching, pinchStarted: h.pinchStarted,
        pinchReleased: h.pinchReleased, palm: h.palm, palmStarted: h.palmStarted,
        fist: h.fist, wave: h.wave, confidence: h.confidence, size: h.size,
        color,
      };
    });
  }
  return lazyPointersFromBodies(livePlayers(host));
}

function lazyPointersFromBodies(players: LivePlayer[]): LazyPointer[] {
  const out: LazyPointer[] = [];
  const now = performance.now();
  players.forEach((p, pi) => {
    const pairs: Array<['left' | 'right', { x: number; y: number }, { x: number; y: number }]> = [
      ['left', p.hands.left, p.pose.lElbow],
      ['right', p.hands.right, p.pose.rElbow],
    ];
    for (const [hand, wrist, elbow] of pairs) {
      const id = `p${p.id}-${hand}`;
      const color = handColor(p.id, hand === 'left' ? -1 : 1, pi * 2);
      const prev = lastBodyHands.get(id);
      let vx = (wrist.x - elbow.x) * 0.8;
      let vy = (wrist.y - elbow.y) * 0.8;
      let speed = p.motion * 0.7;
      if (prev) {
        const dt = Math.max(0.008, (now - prev.t) / 1000);
        vx = (wrist.x - prev.x) / dt;
        vy = (wrist.y - prev.y) / dt;
        speed = Math.max(speed, Math.hypot(vx, vy) * 0.7);
      }
      lastBodyHands.set(id, { x: wrist.x, y: wrist.y, t: now });
      out.push({
        id,
        playerId: p.id,
        hand,
        x: wrist.x, y: wrist.y,
        vx, vy, speed,
        gesture: p.armsWide ? 'open-palm' : p.reach ? 'point-up' : 'none',
        pinching: false, pinchStarted: false, pinchReleased: false,
        palm: p.armsWide, palmStarted: false, fist: false, wave: false,
        confidence: 0.6, size: 0.06, color,
      });
    }
  });
  return out;
}

const lastBodyHands = new Map<string, { x: number; y: number; t: number }>();

export interface LazyNote {
  pointer: LazyPointer;
  midi: number;
  kind: 'move' | 'pinch' | 'palm' | 'ambient' | 'wave';
  x: number;
  y: number;
}

/**
 * Gentle movement-to-music: slow quantised notes, scale-safe, cooldowns per
 * pointer. Stillness is not punished; the song bed keeps composing underneath.
 */
export class LazyMusic {
  private clock = 0;
  private nextBeat = 0;
  private step = 0;
  private lastNote = new Map<string, number>();
  private lastChord = new Map<string, number>();
  private lastPinch = new Map<string, number>();
  bpm: number;
  intensity = 0.25;

  constructor(bpm = 60) {
    this.bpm = bpm;
  }

  update(dt: number, host: GameHost, pointers: LazyPointer[], onNote?: (n: LazyNote) => void) {
    const d = Math.min(dt, 0.05);
    this.clock += d;
    const movement = pointers.reduce((a, p) => a + clamp(p.speed * 1.6), 0) / Math.max(1, pointers.length);
    this.intensity = clamp(0.22 + movement * 0.35 + pointers.filter((p) => p.pinching || p.palm).length * 0.06, 0.2, 0.62);
    host.audio.setEnergy(this.intensity);
    const beat = 60 / this.bpm;
    if (this.clock >= this.nextBeat) {
      while (this.clock >= this.nextBeat) {
        this.step++;
        // The room breathes even when nobody moves: one soft note every 4 beats.
        if (this.step % 4 === 0) {
          const midi = host.audio.scaleNote((this.step / 4) % 5, 1);
          host.audio.playNote(midi, { voice: 'glass', gain: 0.012, dur: 2.4 });
          onNote?.({
            pointer: pointers[0] ?? { id: 'ambient', playerId: 0, hand: 'left', x: 0.5, y: 0.5, vx: 0, vy: 0, speed: 0, gesture: 'none', pinching: false, pinchStarted: false, pinchReleased: false, palm: false, palmStarted: false, fist: false, wave: false, confidence: 1, size: 0.06, color: '#B79CFF' },
            midi, kind: 'ambient', x: 0.5, y: 0.45,
          });
        }
        this.nextBeat += beat * 2;
      }
      if (this.nextBeat < this.clock - 1) this.nextBeat = this.clock + beat * 2;
    }
    for (const p of pointers) {
      if (p.speed > 0.08 && this.clock - (this.lastNote.get(p.id) ?? -10) > 0.55) {
        this.lastNote.set(p.id, this.clock);
        const deg = Math.floor(clamp(1 - p.y) * 7) + (p.playerId === 1 ? 2 : 0);
        const midi = host.audio.scaleNote(deg, 1);
        host.audio.playNote(midi, { voice: 'glass', gain: 0.016 + clamp(p.speed) * 0.02, dur: 1.1 });
        onNote?.({ pointer: p, midi, kind: 'move', x: p.x, y: p.y });
      }
      if (p.pinchStarted && this.clock - (this.lastPinch.get(p.id) ?? -10) > 0.5) {
        this.lastPinch.set(p.id, this.clock);
        const deg = Math.floor(clamp(1 - p.y) * 7);
        const midi = host.audio.scaleNote(deg, 1);
        host.audio.playChord([midi, midi + 4, midi + 7], { voice: 'bell', gain: 0.014, dur: 2.2 });
        host.audio.drum('wood', 0.25);
        onNote?.({ pointer: p, midi, kind: 'pinch', x: p.x, y: p.y });
      }
      if (p.palmStarted && this.clock - (this.lastChord.get(p.id) ?? -10) > 1.6) {
        this.lastChord.set(p.id, this.clock);
        const deg = Math.floor(clamp(1 - p.y) * 5);
        host.audio.playChord([host.audio.scaleNote(deg, 1), host.audio.scaleNote(deg + 2, 1), host.audio.scaleNote(deg + 4, 1)], { voice: 'glass', gain: 0.012, dur: 3 });
        onNote?.({ pointer: p, midi: host.audio.scaleNote(deg, 1), kind: 'palm', x: p.x, y: p.y });
      }
    }
  }
}

export interface TrailPoint {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

/** Shared scene scaffolding for the sofa-friendly experiences. */
export abstract class LazyExperience implements Game {
  abstract meta: GameMeta;
  protected host!: GameHost;
  protected t = 0;
  protected pointers: LazyPointer[] = [];
  protected music: LazyMusic = new LazyMusic(60);
  protected trails: TrailPoint[] = [];
  protected notePops: Array<{ x: number; y: number; life: number; max: number; color: string; size: number }> = [];
  protected abstract song: import('../audio/audio').SongId;
  protected abstract bpm: number;
  protected abstract hint: string;
  protected abstract hintIcon: import('../art/icons').MoveIcon;
  protected abstract colors: [string, string, string];
  protected mirrorAlpha = 0.55;
  protected mirrorTint = '#2C2158';
  protected vignette = 0.5;
  private trailAt = 0;

  start(host: GameHost) {
    this.host = host;
    this.t = 0;
    this.pointers = [];
    this.trails = [];
    this.notePops = [];
    this.music = new LazyMusic(this.bpm);
    host.setSong(this.song);
    host.setHint(this.hint, this.hintIcon, 12);
    host.setPrompt();
    this.startScene(host);
  }

  update(dt: number, _body: import('../vision/types').BodyState) {
    const host = this.host;
    this.t += dt;
    this.pointers = lazyPointers(host);
    this.music.update(dt, host, this.pointers, (n) => {
      this.notePops.push({ x: n.x, y: n.y, life: 1.4, max: 1.4, color: n.pointer.color, size: n.kind === 'pinch' ? 46 : 28 });
      this.onNote(n);
    });
    this.trailAt -= dt;
    if (this.trailAt <= 0) {
      this.trailAt = 0.045;
      for (const p of this.pointers) {
        if (p.speed < 0.015 && !p.pinching) continue;
        this.trails.push({ x: p.x, y: p.y, life: 2.4, max: 2.4, color: p.color, size: 3 + clamp(p.speed) * 9 });
      }
      if (this.trails.length > 700) this.trails.splice(0, this.trails.length - 700);
    }
    for (const tr of this.trails) tr.life -= dt;
    this.trails = this.trails.filter((tr) => tr.life > 0);
    for (const n of this.notePops) n.life -= dt;
    this.notePops = this.notePops.filter((n) => n.life > 0);
    this.updateScene(dt);
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const [a, b, c] = this.colors;
    const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, a);
    g.addColorStop(0.55, b);
    g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (host.camera.active) {
      host.camera.drawMirror(ctx, W, H, {
        alpha: this.mirrorAlpha,
        tint: this.mirrorTint,
        tintAlpha: 0.32,
        vignette: this.vignette,
        soft: 0.05,
      });
    }
    this.renderScene(ctx, host, W, H);
    this.drawTrails(ctx, W, H);
    this.drawPointers(ctx, W, H);
    for (const n of this.notePops) {
      const a2 = clamp(n.life / n.max);
      ctx.save();
      ctx.globalAlpha = a2;
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(n.x * W, n.y * H, n.size * (1.2 - a2 * 0.7), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  protected abstract startScene(host: GameHost): void;
  protected abstract updateScene(dt: number): void;
  protected abstract renderScene(ctx: CanvasRenderingContext2D, host: GameHost, W: number, H: number): void;
  protected onNote(_n: LazyNote) {
    /* experiences may react */
  }

  protected drawTrails(ctx: CanvasRenderingContext2D, W: number, H: number) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const tr of this.trails) {
      const a = clamp(tr.life / tr.max) * 0.5;
      ctx.globalAlpha = a;
      ctx.fillStyle = tr.color;
      ctx.shadowColor = tr.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(tr.x * W, tr.y * H, tr.size * (0.4 + a), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  protected drawPointers(ctx: CanvasRenderingContext2D, W: number, H: number) {
    for (const p of this.pointers) {
      const x = p.x * W;
      const y = p.y * H;
      const r = 14 + clamp(p.speed) * 10 + (p.pinching ? 8 : 0);
      ctx.save();
      ctx.globalAlpha = 0.85;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r * 2.2);
      grad.addColorStop(0, withAlpha(p.color, 0.55));
      grad.addColorStop(1, withAlpha(p.color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha('#FFF4DD', 0.6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
      if (p.pinching) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x, y, r + 7, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  protected ambientDots(ctx: CanvasRenderingContext2D, W: number, H: number, count: number, alpha = 0.35) {
    for (let i = 0; i < count; i++) {
      const x = ((i * 277 + 53) % W);
      const y = ((i * 151 + 37) % H);
      const tw = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(this.t * 0.5 + i * 2.1));
      ctx.globalAlpha = tw * alpha;
      ctx.fillStyle = i % 11 === 0 ? '#FFD166' : i % 7 === 0 ? '#B79CFF' : '#FFF4DD';
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 3) * 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  protected playerColors(pointer: LazyPointer): string {
    return pointer.color;
  }

  /** Small text at the bottom, only for the first few seconds. */
  protected gentleHint(ctx: CanvasRenderingContext2D, W: number, H: number, text: string) {
    if (this.t > 8) return;
    const a = clamp((8 - this.t) / 2) * 0.7;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = "800 20px 'Baloo 2', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFF4DD';
    ctx.fillText(text, W / 2, H * 0.9);
    ctx.restore();
  }

  get debug(): Record<string, number | string> {
    return {
      pointers: this.pointers.length,
      hands: this.host?.hands?.count ?? 0,
      posture: this.host?.posture?.posture ?? 'unknown',
      trails: this.trails.length,
      t: Math.round(this.t),
    };
  }

  /** A card painter can reuse the same palette without booting the game. */
  static paintCard(ctx: CanvasRenderingContext2D, w: number, h: number, colors: [string, string, string], seed: number) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.55, colors[1]);
    g.addColorStop(1, colors[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = ((i * 197 + seed * 71) % w);
      const y = ((i * 113 + seed * 37) % h);
      const r = 2 + (i % 5) * 2.4;
      ctx.fillStyle = withAlpha(i % 4 === 0 ? '#FFD166' : i % 3 === 0 ? '#B79CFF' : '#FFF4DD', 0.18 + (i % 4) * 0.1);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = withAlpha('#FFF4DD', 0.32);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.55, h * 0.16, 0, TAU);
    ctx.stroke();
  }
}

export type LazyId = Extract<GameId, 'dreamPainter' | 'cosmicTouch' | 'magicBubbles' | 'aquarium' | 'cloudGarden' | 'musicDreams' | 'magicMirror' | 'storyWorlds'>;
