import { TAU, clamp, randRange, withAlpha, starPath } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState, PosePoints } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { drawBodyGlow, drawKid } from '../art/characters';
import { drawBubble, paintSky } from '../art/scenery';
import { drawDuoBadge, livePlayers } from './live-utils';

const META = GAME_META.bubbles;

type Special = 'none' | 'gold' | 'rainbow' | 'giant';

interface Bubble {
  x: number; y: number; vx: number; vy: number; r: number;
  phase: number; spin: number;
  a: string; b: string;
  special: Special;
  alive: boolean;
  born: number;
}

interface Collider {
  x: number; y: number; r: number;
}

const HUES: Array<[string, string]> = [
  ['#7BE0C3', '#B79CFF'],
  ['#B79CFF', '#7CC7FF'],
  ['#FFD166', '#FF9F6B'],
  ['#FFB3C7', '#7BE0C3'],
  ['#7CC7FF', '#B79CFF'],
  ['#FF9F6B', '#FFD166'],
];

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export class BubbleGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private rng = mulberry32(3301);
  private t = 0;
  private bubbles: Bubble[] = [];
  private goal = 55;
  private maxTime = 105;
  private popped = 0;
  private combo = 0;
  private bestCombo = 0;
  private comboAt = 0;
  private done = 0;
  private finished = false;
  private currentBody: BodyState | null = null;
  private popFlash = 0;
  private hintStage = 0;
  private lastNote = 0;
  private whaleX = -0.2;
  private whaleT = 0;

  start(host: GameHost) {
    this.host = host;
    this.rng = mulberry32(3301);
    this.goal = Math.max(20, Math.round(55 * host.lengthScale));
    this.maxTime = Math.round(105 * host.lengthScale);
    host.setSong('bubbles');
    host.setProgress(0, `0 / ${this.goal} bubbles`);
    host.setHint('Move your hands, feet and head to pop bubbles', 'arms', 9);
    host.setCombo(0);
    for (let i = 0; i < 22; i++) this.spawn(true);
  }

  private spawn(initial = false) {
    const host = this.host;
    const W = host.W;
    const H = host.H;
    const roll = this.rng();
    const special: Special = roll < 0.07 ? 'giant' : roll < 0.13 ? 'gold' : roll < 0.18 ? 'rainbow' : 'none';
    const r = special === 'giant' ? randRange(95, 135) : randRange(30, 82);
    const hues = HUES[Math.floor(this.rng() * HUES.length)];
    const b: Bubble = {
      x: initial ? randRange(0, W) : randRange(0, W),
      y: initial ? randRange(0, H) : H + r + randRange(0, H * 0.3),
      vx: randRange(-26, 26),
      vy: special === 'giant' ? randRange(-14, -4) : randRange(-42, -14),
      r,
      phase: this.rng() * TAU,
      spin: randRange(-0.4, 0.4),
      a: special === 'gold' ? '#FFD166' : special === 'rainbow' ? '#FF9F6B' : hues[0],
      b: special === 'gold' ? '#FFF4DD' : special === 'rainbow' ? '#B79CFF' : hues[1],
      special,
      alive: true,
      born: this.t,
    };
    this.bubbles.push(b);
  }

  private colliders(body: BodyState): Collider[] {
    const host = this.host;
    const W = host.W;
    const H = host.H;
    const out: Collider[] = [];
    const add = (pose: PosePoints, scale: number) => {
      const p = (v: { x: number; y: number }) => ({ x: v.x * W, y: v.y * H });
      const head = p(pose.head);
      const hips = p(pose.lHip);
      const lh = p(pose.lHip);
      const rh = p(pose.rHip);
      const torso = Math.max(30, Math.hypot(head.x - (lh.x + rh.x) / 2, head.y - (lh.y + rh.y) / 2));
      const bodyR = clamp(torso * 0.38, 34, 86) * scale;
      out.push({ x: head.x, y: head.y, r: bodyR * 0.9 });
      out.push({ x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2, r: bodyR });
      for (const w of [pose.lWrist, pose.rWrist]) {
        const pw = p(w);
        out.push({ x: pw.x, y: pw.y, r: bodyR * 0.72 });
      }
      for (const f of [pose.lAnkle, pose.rAnkle]) {
        const pf = p(f);
        out.push({ x: pf.x, y: pf.y, r: bodyR * 0.6 });
      }
      void hips;
    };
    const stable = body.players?.filter((p) => p.present) ?? [];
    if (stable.length) {
      stable.forEach((p) => add(p.pose, 1));
    } else {
      add(body.pose, 1);
      if (body.second) add(body.second.pose, 0.9);
    }
    return out;
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    this.popFlash = Math.max(0, this.popFlash - dt * 3);
    if (this.done > 0) {
      this.done += dt;
      this.updateBubbles(dt, true);
      if (this.done > 1.6 && !this.finished) {
        this.finished = true;
        host.finish();
      }
      return;
    }
    this.whaleT += dt;
    this.whaleX += dt * 0.015;
    if (this.whaleX > 1.3) {
      this.whaleX = -0.25;
      this.whaleT = 0;
    }

    const colliders = this.colliders(body);
    const targetCount = 18 + Math.round(host.difficulty * 10);
    this.updateBubbles(dt, false);
    if (this.bubbles.length < targetCount) this.spawn();

    // pops
    for (const b of this.bubbles) {
      if (!b.alive) continue;
      for (const c of colliders) {
        const d = Math.hypot(b.x - c.x, b.y - c.y);
        if (d < b.r + c.r * 0.82) {
          this.pop(b, c.x, c.y);
          break;
        }
      }
    }
    this.bubbles = this.bubbles.filter((b) => b.alive);

    if (this.t - this.comboAt > 1.7 && this.combo > 0) {
      this.combo = 0;
      host.setCombo(0);
    }
    host.setProgress(Math.min(1, this.popped / this.goal), `${this.popped} / ${this.goal} bubbles`);

    if (this.hintStage === 0 && this.popped >= 8) {
      this.hintStage = 1;
      host.setHint('Pop quickly to build a melody', 'dance', 6);
    }
    if (this.hintStage === 1 && this.popped >= 24) {
      this.hintStage = 2;
      host.setHint('Golden bubbles are worth extra', 'arms', 6);
    }

    // ambient plankton
    if (Math.random() < 0.5 && !host.reducedMotion) {
      host.fx.ambient('dot', randRange(0, host.W), host.H + 8, {
        vx: randRange(-6, 6), vy: randRange(-22, -8), color: ['#B9F3E4', '#7BE0C3', '#FFF4DD'], size: randRange(1.5, 3.5), life: randRange(4, 8), glow: 6,
      });
    }

    if (this.popped >= this.goal || this.t > this.maxTime) this.finish();
  }

  private updateBubbles(dt: number, celebration: boolean) {
    const host = this.host;
    const W = host.W;
    const H = host.H;
    for (const b of this.bubbles) {
      if (!b.alive) continue;
      b.phase += dt * (0.8 + b.spin * 0.3);
      b.x += (b.vx + Math.sin(b.phase * 0.7) * 14) * dt;
      b.y += (b.vy + Math.sin(b.phase * 0.4) * 8) * dt;
      if (celebration) b.y -= dt * 30;
      if (b.x < -b.r) b.x = W + b.r;
      if (b.x > W + b.r) b.x = -b.r;
      if (b.y < -b.r * 2) {
        if (celebration) {
          b.alive = false;
        } else {
          b.y = H + b.r + randRange(0, 80);
          b.x = randRange(0, W);
          b.vy = randRange(-40, -12);
        }
      }
      if (b.y > H + b.r * 2) b.y = H + b.r;
    }
  }

  private pop(b: Bubble, cx: number, cy: number) {
    const host = this.host;
    b.alive = false;
    this.popped++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboAt = this.t;
    this.popFlash = 1;
    host.setCombo(this.combo);
    const mult = 1 + Math.min(1.4, this.combo * 0.08);
    if (b.special === 'giant') {
      host.addScore(Math.round(30 * mult), { x: b.x, y: b.y, color: '#FFD166', label: `+${Math.round(30 * mult)}` });
      host.audio.sfx('bubbleGiant', { pitch: 0.9 });
      host.audio.noteNow(48, { voice: 'marimba', gain: 0.09, dur: 0.6 });
      host.shake(6);
      // split into small bubbles
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * TAU + this.rng();
        this.bubbles.push({
          x: b.x + Math.cos(ang) * b.r * 0.5,
          y: b.y + Math.sin(ang) * b.r * 0.5,
          vx: Math.cos(ang) * 120,
          vy: Math.sin(ang) * 80 - 30,
          r: randRange(24, 40),
          phase: this.rng() * TAU,
          spin: this.rng() - 0.5,
          a: '#7BE0C3',
          b: '#B79CFF',
          special: 'none',
          alive: true,
          born: this.t,
        });
      }
      host.fx.burst(b.x, b.y, { count: 26, kind: ['bubble', 'ring', 'dot'], color: ['#7BE0C3', '#B79CFF', '#FFF4DD', '#7CC7FF'], speed: 320, life: 1.2, gravity: -40, size: 22 });
    } else if (b.special === 'gold') {
      host.addScore(Math.round(60 * mult), { x: b.x, y: b.y, color: '#FFD166', label: `+${Math.round(60 * mult)}` });
      host.audio.sfx('star');
      host.audio.noteNow(84, { voice: 'bell', gain: 0.07 });
      host.fx.burst(b.x, b.y, { count: 22, kind: ['star', 'spark'], color: ['#FFD166', '#FFF4DD', '#FF9F6B'], speed: 260, life: 1, gravity: 100, size: 11, glow: 14 });
    } else if (b.special === 'rainbow') {
      host.addScore(Math.round(40 * mult), { x: b.x, y: b.y, color: '#FF9F6B', label: `+${Math.round(40 * mult)}` });
      host.audio.sfx('sparkle');
      for (let i = 0; i < 3; i++) host.audio.noteNow(72 + i * 4, { voice: 'glass', gain: 0.035 });
      host.fx.burst(b.x, b.y, { count: 28, kind: ['dot', 'star', 'ring'], color: ['#FF7A5C', '#FFD166', '#7BE0C3', '#7CC7FF', '#B79CFF'], speed: 300, life: 1.2, gravity: 20, size: 14, glow: 10 });
    } else {
      const pts = Math.round(10 * mult);
      host.addScore(pts, { x: b.x, y: b.y, color: '#FFF4DD', quiet: true });
      host.audio.sfx('pop', { pitch: 0.85 + (this.combo % 8) * 0.07, volume: 0.8 });
      const note = 60 + SCALE[this.combo % SCALE.length] + (this.combo > 9 ? 12 : 0);
      if (this.t - this.lastNote > 0.055) {
        host.audio.noteNow(note, { voice: 'glass', gain: 0.055, dur: 0.5 });
        this.lastNote = this.t;
      }
      host.fx.burst(b.x, b.y, {
        count: 6 + Math.min(10, Math.round(b.r / 10)),
        kind: ['dot', 'bubble', 'ring'],
        color: [b.a, b.b, '#FFF4DD'],
        speed: 140 + b.r,
        life: 0.7,
        gravity: -20,
        size: Math.max(6, b.r * 0.28),
        glow: 8,
      });
    }
    host.fx.burst(b.x, b.y, { count: 4, kind: 'ring', color: [b.a, b.b], speed: 20, life: 0.5, gravity: 0, size: b.r * 0.9 });
    void cx;
    void cy;
  }

  private finish() {
    if (this.done > 0) return;
    this.done = 0.001;
    this.host.audio.sfx('success');
    this.host.setProgress(1, `${this.popped} / ${this.goal} bubbles`);
    this.host.setPrompt('Bubble symphony!', 'you made a whole song with your body');
    this.host.fx.burst(this.host.W * 0.5, this.host.H * 0.5, {
      count: 80, kind: ['bubble', 'star', 'confetti', 'dot'], color: ['#7BE0C3', '#B79CFF', '#FFD166', '#FF9F6B', '#FFF4DD'],
      speed: 480, life: 2.2, gravity: -30, size: 16, glow: 10,
    });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    // lagoon
    paintSky(ctx, W, H, [[0, '#07222F'], [0.35, '#0C3E4C'], [0.68, '#0F615F'], [1, '#0A3A3F']]);
    const live = host.camera.active
      ? host.camera.drawMirror(ctx, W, H, { alpha: 0.9, tint: '#0F615F', tintAlpha: 0.22, vignette: 0.38 })
      : false;
    if (live) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#07222F';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    // light rays
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = W * (0.08 + i * 0.21) + Math.sin(this.t * 0.2 + i) * 30;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, withAlpha('#B9F3E4', 0.1));
      g.addColorStop(0.55, withAlpha('#7BE0C3', 0.035));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 70, 0);
      ctx.lineTo(x + 260, H);
      ctx.lineTo(x + 80, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // distant whale silhouette
    this.drawWhale(ctx, W, H);
    // corals
    this.drawCorals(ctx, W, H);
    // caustics
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = '#B9F3E4';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const y = H * 0.2 + i * H * 0.09;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) {
        const yy = y + Math.sin(x * 0.01 + this.t * 1.2 + i) * 8;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // bubbles (back)
    for (const b of this.bubbles) {
      if (b.special === 'giant') drawBubble(ctx, b.x, b.y, b.r, b.a, b.b, this.t + b.phase, 0);
    }
    // players
    if (live && this.currentBody) {
      const players = this.currentBody.players?.filter((p) => p.present) ?? [];
      if (players.length) {
        for (const p of players) {
          host.camera.drawPlayerAura(ctx, p, W, H, {
            color: p.id === 0 ? '#B9F3E4' : '#FFD166',
            alpha: 0.5, width: 8, sparks: true, time: this.t,
          });
        }
      } else {
        host.camera.drawBodyAura(ctx, this.currentBody.pose, W, H, { color: '#B9F3E4', alpha: 0.45, width: 8, sparks: true, time: this.t });
      }
      // little hand glows over live video
      const hands = this.currentBody.players?.length
        ? this.currentBody.players.flatMap((p) => [p.hands.left, p.hands.right])
        : [this.currentBody.hands.left, this.currentBody.hands.right];
      for (const [i, h] of hands.entries()) {
        ctx.save();
        const col = i % 2 ? '#FFD166' : '#B9F3E4';
        ctx.shadowColor = col;
        ctx.shadowBlur = 18;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(h.x * W, h.y * H, 8 + Math.sin(this.t * 4 + i) * 2, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    } else {
      this.drawBody(ctx, host, this.currentBody);
    }
    // bubbles (front)
    for (const b of this.bubbles) {
      if (b.special !== 'giant') drawBubble(ctx, b.x, b.y, b.r, b.a, b.b, this.t + b.phase, 0);
      if (b.special === 'gold') {
        starPath(ctx, b.x, b.y, 5, b.r * 0.34, b.r * 0.15, this.t + b.phase);
        ctx.fillStyle = 'rgba(255,236,170,0.85)';
        ctx.fill();
      }
      if (b.special === 'rainbow') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.7, this.t, this.t + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.45, this.t + 2, this.t + 4);
        ctx.stroke();
        ctx.restore();
      }
    }
    drawDuoBadge(ctx, W, H, livePlayers(host), this.t, 0.115);

    // pop flash
    if (this.popFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.popFlash * 0.05;
      ctx.fillStyle = '#B9F3E4';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    // foreground water veil
    const veil = ctx.createLinearGradient(0, H * 0.75, 0, H);
    veil.addColorStop(0, 'rgba(7,34,47,0)');
    veil.addColorStop(1, 'rgba(7,34,47,0.55)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, H * 0.75, W, H * 0.25);
  }

  private drawBody(ctx: CanvasRenderingContext2D, host: GameHost, body: BodyState | null) {
    if (!body || (!body.present && body.source === 'camera')) return;
    const opts = { color: '#FFF4DD', scarf: '#FF7A5C', t: this.t, alpha: 0.95 };
    drawBodyGlow(ctx, body.pose, host.W, host.H, opts);
    if (body.second) {
      drawBodyGlow(ctx, body.second.pose, host.W, host.H, { color: '#D8FFF5', scarf: '#7BE0C3', t: this.t, alpha: 0.7 });
    }
    if (this.combo > 2) {
      // halo of notes around the player
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#FFD166';
      ctx.font = "700 28px 'Baloo 2', sans-serif";
      const hx = body.pose.head.x * host.W;
      const hy = body.pose.head.y * host.H - 90;
      for (let i = 0; i < Math.min(6, this.combo); i++) {
        ctx.fillText('♪', hx + Math.cos(this.t * 2 + i) * 70, hy + Math.sin(this.t * 2.4 + i) * 20);
      }
      ctx.restore();
    }
  }

  private drawWhale(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const x = this.whaleX * W;
    const y = H * 0.35 + Math.sin(this.whaleT * 0.5) * 20;
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#B9F3E4';
    ctx.beginPath();
    ctx.ellipse(x, y, W * 0.16, H * 0.07, -0.06, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - W * 0.15, y);
    ctx.quadraticCurveTo(x - W * 0.23, y - H * 0.06, x - W * 0.25, y + H * 0.02);
    ctx.quadraticCurveTo(x - W * 0.21, y + H * 0.05, x - W * 0.15, y + H * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#07222F';
    ctx.beginPath();
    ctx.arc(x + W * 0.09, y - H * 0.01, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawCorals(ctx: CanvasRenderingContext2D, W: number, H: number) {
    // sea floor
    const floor = H * 0.9;
    const g = ctx.createLinearGradient(0, floor - 40, 0, H);
    g.addColorStop(0, 'rgba(10,58,63,0)');
    g.addColorStop(1, '#072A30');
    ctx.fillStyle = g;
    ctx.fillRect(0, floor - 60, W, H);
    // coral clusters
    for (let i = 0; i < 5; i++) {
      const x = W * (0.1 + i * 0.2);
      const base = H + 10;
      const color = i % 2 ? '#1A6B63' : '#8C4F7A';
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (let b = 0; b < 4; b++) {
        ctx.beginPath();
        ctx.moveTo(x + (b - 1.5) * 22, base);
        ctx.bezierCurveTo(x + (b - 1.5) * 30, base - 60, x + (b - 1.5) * 14, base - 100, x + (b - 1.5) * 26, base - 130 - (b % 2) * 20);
        ctx.stroke();
      }
      ctx.lineWidth = 4;
      ctx.strokeStyle = withAlpha(color, 0.6);
      for (let b = 0; b < 4; b++) {
        const bx = x + (b - 1.5) * 22;
        const by = base - 90;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + 20, by - 20, bx + 8, by - 40);
        ctx.stroke();
      }
    }
    // seaweed
    for (let i = 0; i < 16; i++) {
      const x = ((i * 197 + 40) % W);
      const h = 50 + (i % 5) * 35;
      ctx.strokeStyle = withAlpha('#2E8B7A', 0.5);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.bezierCurveTo(x + Math.sin(i + this.t) * 20, H - h * 0.4, x - Math.sin(i * 2 + this.t) * 24, H - h * 0.7, x + Math.sin(i * 3 + this.t) * 14, H - h);
      ctx.stroke();
    }
  }

  get debug(): Record<string, number> {
    return { popped: this.popped, combo: this.combo };
  }
}

export function drawBubblesCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  paintSky(ctx, W, H, [[0, '#07222F'], [0.4, '#0C3E4C'], [0.72, '#0F615F'], [1, '#0A3A3F']]);
  // rays
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(185,243,228,0.15)');
    g.addColorStop(1, 'rgba(185,243,228,0)');
    ctx.fillStyle = g;
    ctx.fillRect(W * (0.1 + i * 0.24), 0, W * 0.06, H);
  }
  ctx.restore();
  // bubbles
  const bubbles = [
    [0.18, 0.36, 0.11], [0.34, 0.2, 0.06], [0.55, 0.42, 0.15],
    [0.74, 0.25, 0.08], [0.86, 0.55, 0.1], [0.42, 0.68, 0.07],
    [0.63, 0.75, 0.05],
  ];
  for (let i = 0; i < bubbles.length; i++) {
    const [x, y, r] = bubbles[i];
    const col = HUES[i % HUES.length];
    drawBubble(ctx, W * x, H * y + Math.sin(t + i) * 6, Math.min(W, H) * r, col[0], col[1], t + i, 0);
  }
  // kid as the bubble-popper
  drawKid(ctx, {
    x: W * 0.46, footY: H * 0.82, height: H * 0.38, t, armsWide: true, air: 0.35, glow: 0.8,
  });
  // corals
  ctx.fillStyle = '#072A30';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.9);
  for (let x = 0; x <= W; x += 30) ctx.lineTo(x, H * 0.9 + Math.sin(x * 0.02) * 10);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = i % 2 ? '#1A6B63' : '#8C4F7A';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    const x = W * (0.15 + i * 0.24);
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.moveTo(x + (b - 1) * 18, H);
      ctx.bezierCurveTo(x + (b - 1) * 24, H * 0.95, x + (b - 1) * 10, H * 0.9, x + (b - 1) * 22, H * 0.84);
      ctx.stroke();
    }
  }
}
