import { TAU, clamp, withAlpha } from '../core/util';
import type { GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { LazyExperience, type LazyNote } from './lazy-shared';

const META = GAME_META.storyWorlds;

interface Chapter {
  title: string;
  line: string;
  sky: [string, string, string];
}

const CHAPTERS: Chapter[] = [
  { title: 'A seed in the dark', line: 'cup your hands around the little light', sky: ['#0B0A1E', '#1A1838', '#2B1F4A'] },
  { title: 'The garden wakes', line: 'raise your hands to call the sun', sky: ['#2B1B3F', '#6B3F5A', '#D98A6C'] },
  { title: 'A river of stars', line: 'sweep sideways to turn the page', sky: ['#0A1A2E', '#163A52', '#2E6B73'] },
  { title: 'The moon listens', line: 'open both palms for the ending', sky: ['#0A0A20', '#262A5C', '#4959A0'] },
];

interface Firefly {
  x: number;
  y: number;
  phase: number;
  color: string;
  speed: number;
}

/** STORY WORLDS — a small, wordless story that answers to a resting body. */
export class StoryWorldsGame extends LazyExperience {
  meta: GameMeta = META;
  protected song = 'lazyCosmic' as const;
  protected bpm = 54;
  protected hint = 'Small gestures turn the story · open both palms to move on';
  protected hintIcon = 'reach' as const;
  protected colors: [string, string, string] = ['#0B0A1E', '#1A1838', '#2B1F4A'];
  protected mirrorAlpha = 0.3;
  protected mirrorTint = '#3A2F72';
  private chapter = 0;
  private chapterT = 0;
  private fireflies: Firefly[] = [];
  private growth = 0;
  private lastTurn = 0;
  private turnFlash = 0;
  private stars: Array<{ x: number; y: number; phase: number; color: string }> = [];

  protected startScene(_host: GameHost) {
    this.chapter = 0;
    this.chapterT = 0;
    this.growth = 0;
    this.fireflies = [];
    this.stars = [];
    for (let i = 0; i < 26; i++) {
      this.fireflies.push({
        x: Math.random(), y: 0.3 + Math.random() * 0.55,
        phase: Math.random() * TAU, color: i % 3 === 0 ? '#FFD166' : '#7BE0C3', speed: 0.3 + Math.random() * 0.5,
      });
    }
    for (let i = 0; i < 70; i++) {
      this.stars.push({ x: Math.random(), y: Math.random() * 0.7, phase: Math.random() * TAU, color: i % 8 === 0 ? '#B79CFF' : '#FFF4DD' });
    }
  }

  protected updateScene(dt: number) {
    this.chapterT += dt;
    const target = this.chapter;
    this.colors = CHAPTERS[target].sky;
    for (const f of this.fireflies) {
      f.phase += dt * f.speed;
      f.x += Math.sin(f.phase * 0.7) * dt * 0.01;
      f.y += Math.cos(f.phase) * dt * 0.006;
      for (const p of this.pointers) {
        const dd = Math.hypot(f.x - p.x, f.y - p.y);
        if (dd < 0.14) {
          f.x += (p.x - f.x) * dt * 0.5;
          f.y += (p.y - f.y) * dt * 0.5;
        }
      }
    }
    const palms = this.pointers.filter((p) => p.palm || p.pinching).length;
    this.growth = clamp(this.growth + (palms ? dt * 0.3 : -dt * 0.02), 0, 1);
    if (palms >= 2 && this.t - this.lastTurn > 4 && this.chapter < CHAPTERS.length - 1) {
      this.lastTurn = this.t;
      this.chapter++;
      this.chapterT = 0;
      this.turnFlash = 1.4;
      this.host.audio.playChord([
        this.host.audio.scaleNote(0, 1), this.host.audio.scaleNote(4, 1), this.host.audio.scaleNote(7, 1),
      ], { voice: 'bell', gain: 0.025, dur: 3 });
      this.host.fx.burst(this.host.W * 0.5, this.host.H * 0.4, {
        count: 34, kind: ['star', 'dot'], color: ['#FFD166', '#B79CFF', '#FFF4DD'],
        speed: 260, life: 2.2, gravity: 0, size: 7, glow: 14,
      });
    }
    this.turnFlash = Math.max(0, this.turnFlash - dt * 1.6);
    for (const s of this.stars) s.phase += dt;
  }

  protected onNote(n: LazyNote) {
    this.host.fx.spawn({
      x: n.x * this.host.W, y: n.y * this.host.H, kind: 'star',
      color: n.pointer.color, speed: 30, angle: -Math.PI / 2, life: 2.2, gravity: 0, size: 5, glow: 12,
    });
  }

  protected renderScene(ctx: CanvasRenderingContext2D, _host: GameHost, W: number, H: number) {
    const ch = CHAPTERS[this.chapter];
    // stars
    for (const s of this.stars) {
      const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.globalAlpha = tw * 0.55;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, 1.2 + (s.phase % 2), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // moon / sun
    const sunX = W * 0.72;
    const sunY = H * (0.22 + (this.chapter === 1 ? 0.06 : 0)) + Math.sin(this.t * 0.1) * 4;
    const sunR = H * 0.08;
    const g = ctx.createRadialGradient(sunX - sunR * 0.3, sunY - sunR * 0.3, sunR * 0.1, sunX, sunY, sunR * 2.4);
    g.addColorStop(0, withAlpha('#FFF4DD', 0.9));
    g.addColorStop(0.35, withAlpha(this.chapter === 1 ? '#FFD166' : '#B79CFF', 0.35));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 2.4, 0, TAU);
    ctx.fill();
    // hill
    const hill = ctx.createLinearGradient(0, H * 0.62, 0, H);
    hill.addColorStop(0, withAlpha('#1F3A3A', 0.25));
    hill.addColorStop(1, withAlpha('#0A1A24', 0.7));
    ctx.fillStyle = hill;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.82);
    ctx.quadraticCurveTo(W * 0.3, H * 0.66, W * 0.62, H * 0.8);
    ctx.quadraticCurveTo(W * 0.82, H * 0.9, W, H * 0.78);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // the growing plant / light
    const baseX = W * 0.4;
    const baseY = H * 0.82;
    const grow = 0.25 + this.growth * 0.75;
    ctx.strokeStyle = withAlpha('#7BE0C3', 0.6);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(baseX + Math.sin(this.t * 0.5) * 14, baseY - H * 0.16 * grow, baseX, baseY - H * 0.28 * grow);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = 0.16 + i * 0.12;
      const side = i % 2 ? 1 : -1;
      ctx.strokeStyle = withAlpha('#7BE0C3', 0.35);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY - H * a * grow);
      ctx.quadraticCurveTo(baseX + side * 30, baseY - H * (a + 0.04) * grow, baseX + side * 48, baseY - H * (a + 0.02) * grow);
      ctx.stroke();
    }
    // seed / bloom
    const bloomR = H * (0.03 + this.growth * 0.05);
    ctx.fillStyle = withAlpha('#FFD166', 0.8);
    ctx.shadowColor = '#FFD166';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(baseX, baseY - H * 0.28 * grow, bloomR, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    // fireflies
    for (const f of this.fireflies) {
      const a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(f.phase * 2));
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x * W, f.y * H, 2 + (f.phase % 2), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // story text
    const fade = clamp(Math.min(this.chapterT, 3 - this.chapterT + 1) * 0.8);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFF4DD';
    ctx.font = "800 28px 'Baloo 2', sans-serif";
    ctx.fillText(ch.title, W / 2, H * 0.17);
    ctx.font = "700 16px 'Nunito', sans-serif";
    ctx.fillStyle = 'rgba(255,244,221,0.65)';
    ctx.fillText(ch.line, W / 2, H * 0.17 + 30);
    ctx.restore();
    if (this.turnFlash > 0) {
      ctx.fillStyle = `rgba(255,244,221,${this.turnFlash * 0.18})`;
      ctx.fillRect(0, 0, W, H);
    }
    // chapter dots
    ctx.save();
    for (let i = 0; i < CHAPTERS.length; i++) {
      ctx.fillStyle = i === this.chapter ? '#FFD166' : 'rgba(255,244,221,0.25)';
      ctx.beginPath();
      ctx.arc(W / 2 + (i - (CHAPTERS.length - 1) / 2) * 18, H * 0.94, 3.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    void fade;
    this.gentleHint(ctx, W, H, 'small gestures · both palms to turn the page');
  }
}

export function drawStoryWorldsCard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  LazyExperience.paintCard(ctx, w, h, ['#0B0A1E', '#1A1838', '#2B1F4A'], 8);
  ctx.fillStyle = 'rgba(255,244,221,0.7)';
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.26, h * 0.055, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(123,224,195,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.82);
  ctx.quadraticCurveTo(w * 0.42 + Math.sin(t) * 8, h * 0.6, w * 0.4, h * 0.48);
  ctx.stroke();
}
