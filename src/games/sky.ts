import { TAU, clamp, damp, lerp, randRange, rr, withAlpha, starPath, easeOutCubic } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { drawKid } from '../art/characters';
import { drawBird, drawStar } from '../art/characters';
import { drawCloud, drawStarfield, floatingIsland, hill, paintSky, sunDisc, drawCrystal } from '../art/scenery';

const META = GAME_META.sky;

interface StarItem {
  x: number; y: number; r: number; taken: boolean; kind: 'star' | 'big';
}
interface CloudHazard {
  x: number; y: number; w: number; h: number; hit: boolean; phase: number;
}
interface Ring {
  x: number; y: number; r: number; passed: boolean; missed: boolean; near: number;
}

const STAGE_SKY = [
  ['#FFE0B2', '#FFB9A3', '#D69BD6', '#6B57A8'],
  ['#FFC9A8', '#F79AA6', '#9B7BD1', '#3B2F72'],
  ['#6E7BD6', '#8D6BC9', '#4A3C86', '#1C1A48'],
];

export class SkyGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private rng = mulberry32(4242);
  private t = 0;
  private distance = 0;
  private goal = 720;
  private speed = 330;
  private player = { x: 0, y: 0, vy: 0, tilt: 0, invuln: 0, spin: 0 };
  private stars: StarItem[] = [];
  private hazards: CloudHazard[] = [];
  private rings: Ring[] = [];
  private starAt = 0.8;
  private hazardAt = 3.2;
  private ringAt = 7;
  private collected = 0;
  private combo = 0;
  private comboAt = 0;
  private stage = 0;
  private done = 0;
  private finished = false;
  private milestone = 0;
  private trailAt = 0;
  private hintStage = 0;
  private flap = 0;

  start(host: GameHost) {
    this.host = host;
    this.rng = mulberry32(4242 + Math.floor(Math.random() * 50));
    this.goal = Math.max(220, Math.round(720 * host.lengthScale));
    this.player.y = host.H * 0.5;
    this.player.x = host.W * 0.3;
    host.setSong('sky');
    host.setProgress(0, `0 / ${this.goal} m`);
    host.setHint('Spread both arms wide to soar', 'arms', 8);
    host.setCombo(0);
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    if (this.done > 0) {
      this.done += dt;
      this.flap += dt * 10;
      if (this.done > 1.5 && !this.finished) {
        this.finished = true;
        host.finish();
      }
      return;
    }
    this.player.invuln = Math.max(0, this.player.invuln - dt);
    this.player.spin = damp(this.player.spin, 0, 2.4, dt);

    // posture controls the flight
    const climb = body.armsUp ? 1 : body.armsWide ? 0.55 : 0;
    const dive = body.crouch ? 1 : 0;
    const targetVy = climb > 0 ? -430 * climb : dive > 0 ? 560 : 70;
    this.player.vy = damp(this.player.vy, targetVy, climb || dive ? 4.5 : 1.6, dt);
    this.player.y += this.player.vy * dt;
    const minY = host.H * 0.22;
    const maxY = host.H * 0.84;
    if (this.player.y < minY) {
      this.player.y = minY;
      this.player.vy = Math.max(0, this.player.vy);
    }
    if (this.player.y > maxY) {
      this.player.y = maxY;
      this.player.vy = Math.min(0, this.player.vy);
    }
    const lean = body.lean;
    this.player.x = damp(this.player.x, host.W * 0.3 + lean * host.W * 0.075, 3.4, dt);
    this.player.tilt = damp(this.player.tilt, lean * 0.32 + (this.player.vy / 1200), 3.2, dt);
    this.flap += dt * (2.4 + (body.armsWide ? 3 : body.armsUp ? 4 : 0));

    this.speed = 330 + host.difficulty * 90 + Math.min(90, this.combo * 5);
    const m = this.speed * dt * 0.025;
    this.distance = Math.min(this.goal, this.distance + m);

    // spawns
    this.starAt -= dt;
    if (this.starAt <= 0) {
      this.starAt = randRange(0.5, 0.95);
      this.spawnStar();
    }
    this.hazardAt -= dt;
    if (this.hazardAt <= 0) {
      this.hazardAt = randRange(2.4, 3.8) - host.difficulty * 0.6;
      this.spawnHazard();
    }
    this.ringAt -= dt;
    if (this.ringAt <= 0) {
      this.ringAt = randRange(7, 10);
      this.spawnRing();
    }

    // move + collide
    const px = this.player.x;
    const py = this.player.y;
    for (const s of this.stars) {
      s.x -= this.speed * dt;
      if (!s.taken && Math.hypot(s.x - px, s.y - py) < 86 + s.r) {
        s.taken = true;
        this.collected++;
        this.combo++;
        this.comboAt = this.t;
        host.setCombo(Math.min(12, this.combo));
        const pts = s.kind === 'big' ? 32 : 15 + Math.min(18, this.combo * 2);
        host.addScore(pts, { x: s.x, y: s.y, color: s.kind === 'big' ? '#FFD166' : '#FFF4DD', label: `+${pts}` });
        host.audio.sfx('star', { pitch: 1 + Math.min(0.4, this.combo * 0.02) });
        host.fx.burst(s.x, s.y, {
          count: s.kind === 'big' ? 16 : 8, kind: 'star', color: ['#FFD166', '#FFF4DD'], speed: 190, life: 0.7, gravity: 120, size: 8, glow: 10,
        });
      }
    }
    this.stars = this.stars.filter((s) => s.x > -80 && !s.taken);
    for (const h of this.hazards) {
      h.x -= this.speed * dt;
      h.phase += dt;
      if (!h.hit && Math.hypot(h.x - px, h.y - py) < 78) {
        h.hit = true;
        this.player.invuln = 2;
        this.player.spin = 7;
        this.combo = 0;
        host.setCombo(0);
        host.shake(16);
        host.audio.sfx('bonk');
        host.popup('Bump!', h.x, h.y, '#FFB3A0', 32);
        host.fx.burst(h.x, h.y, { count: 20, kind: ['dot', 'spark'], color: ['#4A3C86', '#FFF4DD', '#FFD166'], speed: 280, life: 0.9, gravity: 100, size: 8 });
      }
    }
    this.hazards = this.hazards.filter((h) => h.x > -260);
    for (const ring of this.rings) {
      ring.x -= this.speed * dt;
      ring.near = clamp(1 - Math.abs(ring.x - px) / 240);
      if (!ring.passed && !ring.missed) {
        if (ring.x < px - 20) {
          if (Math.abs(ring.y - py) < ring.r * 0.85) {
            ring.passed = true;
            this.combo++;
            this.comboAt = this.t;
            host.setCombo(this.combo);
            host.addScore(80, { x: ring.x, y: ring.y, color: '#FFD166', label: 'RING +80' });
            host.audio.sfx('sparkle');
            host.fx.burst(ring.x, ring.y, { count: 30, kind: ['star', 'ring'], color: ['#FFD166', '#FF9F6B', '#FFF4DD'], speed: 300, life: 1, gravity: 0, size: 16, glow: 12 });
          } else {
            ring.missed = true;
          }
        }
      }
    }
    this.rings = this.rings.filter((r) => r.x > -300);

    if (this.t - this.comboAt > 3.2 && this.combo > 0) {
      this.combo = 0;
      host.setCombo(0);
    }

    // trail
    this.trailAt -= dt;
    if (this.trailAt <= 0 && !this.host.reducedMotion) {
      this.trailAt = 0.05;
      host.fx.ambient('dot', px - 50, py + 20, {
        vx: -randRange(80, 180), vy: randRange(-20, 30), color: ['#FFD166', '#FFF4DD', '#B79CFF'],
        size: randRange(2, 5), life: randRange(0.4, 0.9), glow: 8,
      });
    }

    if (this.distance > this.milestone + 20) {
      this.milestone += 20;
      host.addScore(6, { quiet: true });
    }
    const stage = Math.min(2, Math.floor((this.distance / this.goal) * 3));
    if (stage !== this.stage) {
      this.stage = stage;
      if (stage === 1) host.popup('Above the clouds', px, py - 220, '#FFD166', 48);
      if (stage === 2) host.popup('The star sea', px, py - 220, '#B79CFF', 48);
      host.audio.sfx('whoosh');
    }
    host.setProgress(this.distance / this.goal, `${Math.floor(this.distance)} / ${this.goal} m`);

    if (this.hintStage === 0 && this.distance > 40) {
      this.hintStage = 1;
      host.setHint('Crouch to dive down', 'duck', 6);
    }
    if (this.hintStage === 1 && this.distance > 120) {
      this.hintStage = 2;
      host.setHint('Stretch both arms UP to climb', 'reach', 6);
    }
    if (this.distance >= this.goal) {
      this.done = 0.001;
      host.audio.sfx('success');
      host.setProgress(1, `${this.goal} / ${this.goal} m`);
      host.setPrompt('You touched the star sea!', 'take a bow, sky hero');
      host.fx.burst(px, py, { count: 70, kind: ['star', 'confetti', 'dot'], color: ['#FFD166', '#FF7A5C', '#7BE0C3', '#B79CFF', '#FFF4DD'], speed: 480, life: 2, gravity: 120, size: 11, glow: 12 });
    }
  }

  private spawnStar() {
    const host = this.host;
    const big = this.rng() < 0.16;
    const wave = this.rng() < 0.4;
    const count = wave ? 4 : 1;
    const baseY = randRange(host.H * 0.26, host.H * 0.74);
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: host.W + 120 + i * 80,
        y: clamp(baseY + (wave ? Math.sin(i * 0.9) * 110 : randRange(-40, 40)), host.H * 0.2, host.H * 0.82),
        r: i === 0 && big ? 26 : 16,
        taken: false,
        kind: i === 0 && big ? 'big' : 'star',
      });
    }
  }

  private spawnHazard() {
    const host = this.host;
    this.hazards.push({
      x: host.W + 260,
      y: randRange(host.H * 0.24, host.H * 0.78),
      w: randRange(120, 190),
      h: randRange(60, 90),
      hit: false,
      phase: this.rng() * 5,
    });
  }

  private spawnRing() {
    const host = this.host;
    this.rings.push({ x: host.W + 400, y: randRange(host.H * 0.28, host.H * 0.72), r: 132, passed: false, missed: false, near: 0 });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const stage = STAGE_SKY[this.stage];
    paintSky(ctx, W, H, [
      [0, stage[0]],
      [0.3, stage[1]],
      [0.62, stage[2]],
      [1, stage[3]],
    ]);
    // sun / moon
    if (this.stage < 2) {
      sunDisc(ctx, W * 0.72, H * 0.3, H * 0.13, this.stage === 0 ? '#FFF0B8' : '#FFD9A6', 0.55);
    } else {
      sunDisc(ctx, W * 0.74, H * 0.24, H * 0.11, '#FFF4DD', 0.4);
      drawStarfield(ctx, W, H, 50, 8, this.t, H * 0.7);
    }
    // distant cloud sea
    this.drawCloudSea(ctx, W, H);
    // floating islands
    floatingIsland(ctx, W * 0.14, H * 0.64, 165, '#4E356F', '#7BE0C3', 4, this.t);
    floatingIsland(ctx, W * 0.84, H * 0.4, 115, '#3F2C5E', '#B79CFF', 3, this.t + 2);
    if (this.stage > 0) floatingIsland(ctx, W * 0.63, H * 0.73, 84, '#33244C', '#8FE3C7', 2, this.t + 4);
    drawCloud(ctx, W * 0.3 + Math.sin(this.t * 0.03) * 20, H * 0.72, W * 0.26, H * 0.05, '#FFF4DD', 0.12, 9);
    drawCloud(ctx, W * 0.72 + Math.cos(this.t * 0.025) * 26, H * 0.56, W * 0.22, H * 0.045, '#FFF4DD', 0.1, 5);
    // shooting star
    const cycle = (this.t % 12) / 12;
    if (cycle < 0.18) {
      const k = cycle / 0.18;
      const sx = W * (0.62 + k * 0.22);
      const sy = H * (0.1 + k * 0.08);
      ctx.save();
      ctx.strokeStyle = withAlpha('#FFF4DD', Math.sin(k * Math.PI) * 0.75);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 80, sy - 30);
      ctx.stroke();
      ctx.restore();
    }
    drawBird(ctx, W * 0.4, H * 0.22 + Math.sin(this.t) * 10, 14, this.t, withAlpha('#3A2B58', 0.7));
    drawBird(ctx, W * 0.46, H * 0.18 + Math.cos(this.t) * 10, 10, this.t + 1, withAlpha('#3A2B58', 0.6));
    // aurora ribbons
    if (this.stage === 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const g = ctx.createLinearGradient(0, H * 0.1, 0, H * 0.6);
        g.addColorStop(0, withAlpha(i === 0 ? '#7BE0C3' : i === 1 ? '#B79CFF' : '#FFD166', 0));
        g.addColorStop(0.5, withAlpha(i === 0 ? '#7BE0C3' : i === 1 ? '#B79CFF' : '#FFD166', 0.12));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, H * 0.15 + i * 50);
        for (let x = 0; x <= W; x += 40) {
          ctx.lineTo(x, H * 0.15 + i * 50 + Math.sin(x * 0.004 + this.t * 0.4 + i) * 40);
        }
        ctx.lineTo(W, H * 0.65);
        ctx.lineTo(0, H * 0.65);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // rings
    for (const ring of this.rings) this.drawRing(ctx, ring, host);
    // stars
    for (const s of this.stars) {
      const bob = Math.sin(this.t * 2.4 + s.x * 0.01) * 8;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = s.kind === 'big' ? 40 : 22;
      drawStar(ctx, 0, 0, s.r, s.kind === 'big' ? '#FFD166' : '#FFF4DD', this.t * 0.8 + s.x * 0.01);
      if (s.kind === 'big') {
        ctx.fillStyle = 'rgba(255,244,221,0.5)';
        ctx.beginPath();
        ctx.arc(0, 0, s.r * 0.4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    // hazards
    for (const h of this.hazards) {
      const bob = Math.sin(h.phase * 1.4) * 12;
      ctx.save();
      ctx.translate(h.x, h.y + bob);
      drawCloud(ctx, -h.w / 2, -h.h / 2, h.w, h.h, '#4B346D', 0.96, h.phase);
      // grumpy face
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(-h.w * 0.14, -h.h * 0.05, 6, 0, TAU);
      ctx.arc(h.w * 0.14, -h.h * 0.05, 6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#2A1538';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-h.w * 0.26, -h.h * 0.28);
      ctx.lineTo(-h.w * 0.06, -h.h * 0.2);
      ctx.moveTo(h.w * 0.26, -h.h * 0.28);
      ctx.lineTo(h.w * 0.06, -h.h * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, h.h * 0.14, 12, 0.15, Math.PI - 0.15);
      ctx.stroke();
      // lightning
      if (!host.reducedMotion) {
        ctx.strokeStyle = 'rgba(255,209,102,0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(h.w * 0.1, h.h * 0.1);
        ctx.lineTo(h.w * 0.16, h.h * 0.4);
        ctx.lineTo(h.w * 0.08, h.h * 0.36);
        ctx.lineTo(h.w * 0.2, h.h * 0.7);
        ctx.stroke();
      }
      ctx.restore();
    }

    // player
    const px = this.player.x;
    const py = this.player.y;
    this.drawHero(ctx, px, py, host);
    // foreground clouds
    drawCloud(ctx, -W * 0.05, H * 0.9, W * 0.28, H * 0.1, '#FFF4DD', 0.16, 3);
    drawCloud(ctx, W * 0.72, H * 0.93, W * 0.34, H * 0.12, '#FFF4DD', 0.14, 6);
    // speed streaks
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#FFF4DD';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = ((i * 173 + this.t * 200) % H);
      const x = ((i * 311 + this.t * 520) % W);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 120, y + 10);
      ctx.stroke();
    }
    ctx.restore();
    void easeOutCubic;
    void rr;
    void drawCrystal;
    void hill;
  }

  get debug(): Record<string, number> {
    return { distance: Math.round(this.distance), stage: this.stage, stars: this.collected, combo: this.combo, hazards: this.hazards.length };
  }

  private drawHero(ctx: CanvasRenderingContext2D, x: number, y: number, host: GameHost) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.player.tilt * 0.5 + this.player.spin * 0.08 - 0.1);
    if (this.player.invuln > 0 && Math.floor(this.t * 12) % 2 === 0) ctx.globalAlpha = 0.55;
    // flowing cape attached at the shoulders
    const capeWave = Math.sin(this.flap * 0.8) * 14;
    ctx.fillStyle = '#DE4C45';
    ctx.strokeStyle = '#2A1538';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -42);
    ctx.bezierCurveTo(-70, -66 + capeWave * 0.4, -132, -22 + capeWave, -196, -44 + capeWave * 0.6);
    ctx.bezierCurveTo(-160, 10 + capeWave, -96, 32 + capeWave * 1.2, -12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF7A5C';
    ctx.beginPath();
    ctx.moveTo(-8, -36);
    ctx.bezierCurveTo(-58, -50 + capeWave * 0.3, -104, -12 + capeWave * 0.8, -154, -30 + capeWave * 0.5);
    ctx.bezierCurveTo(-126, 8 + capeWave, -74, 20 + capeWave, -8, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, -38);
    ctx.bezierCurveTo(-70, -50 + capeWave * 0.4, -130, -10 + capeWave, -188, -36 + capeWave * 0.6);
    ctx.stroke();
    // gold cape clasp
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = '#2A1538';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-8, -40, 8, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // speed ribbon
    ctx.strokeStyle = withAlpha('#FFF4DD', 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.bezierCurveTo(-70, -24, -130, 4, -190, -12);
    ctx.stroke();
    const live = host.camera.active && host.body.present
      ? host.camera.drawCutout(ctx, host.body.pose, 0, 70, 178, {
          glowColor: '#FFD166', glow: 30, slot: 0, lean: 0,
        })
      : false;
    if (!live) {
      drawKid(ctx, {
        x: 0,
        footY: 62,
        height: 158,
        t: this.t,
        air: 0.6,
        armsWide: true,
        lean: 0,
        glow: 0.5,
        palette: undefined,
      });
    }
    ctx.restore();
  }

  private drawRing(ctx: CanvasRenderingContext2D, ring: Ring, host: GameHost) {
    const near = ring.near;
    ctx.save();
    ctx.translate(ring.x, ring.y);
    ctx.scale(Math.max(0.25, Math.abs(Math.cos(this.t * 0.8 + ring.r)) * 0.5 + 0.5), 1);
    ctx.shadowColor = '#FFD166';
    ctx.shadowBlur = 24 + near * 30;
    ctx.strokeStyle = ring.passed ? withAlpha('#7BE0C3', 0.35) : withAlpha('#FFD166', 0.85);
    ctx.lineWidth = 12 + near * 5;
    ctx.beginPath();
    ctx.arc(0, 0, ring.r, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,244,221,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, ring.r - 14, 0, TAU);
    ctx.stroke();
    // little stars on ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + this.t * 0.4;
      ctx.fillStyle = withAlpha('#FFF4DD', 0.7);
      starPath(ctx, Math.cos(a) * ring.r, Math.sin(a) * ring.r, 4, 7, 3, a);
      ctx.fill();
    }
    ctx.restore();
    // guide arrow
    if (near > 0.15 && !ring.passed && !ring.missed) {
      ctx.save();
      ctx.globalAlpha = near * 0.6;
      ctx.strokeStyle = '#FFF4DD';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(ring.x - 220, ring.y);
      ctx.lineTo(ring.x - ring.r - 20, ring.y);
      ctx.stroke();
      ctx.restore();
    }
    void host;
  }

  private drawCloudSea(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const base = H * 0.86;
    const g = ctx.createLinearGradient(0, base - 80, 0, H);
    g.addColorStop(0, withAlpha('#FFF4DD', 0));
    g.addColorStop(1, withAlpha('#FFF4DD', this.stage === 2 ? 0.08 : 0.24));
    ctx.fillStyle = g;
    ctx.fillRect(0, base - 80, W, 160);
    for (let i = 0; i < 6; i++) {
      const x = ((i * 331 + this.t * (10 + i * 2)) % (W + 300)) - 150;
      drawCloud(ctx, x, base + (i % 3) * 22, 240 + (i % 3) * 70, 54, '#FFF4DD', 0.15, i);
    }
    void hill;
  }
}

export function drawSkyCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#FFE0B2');
  sky.addColorStop(0.36, '#FFB9A3');
  sky.addColorStop(0.68, '#C99AD6');
  sky.addColorStop(1, '#5C4B94');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  sunDisc(ctx, W * 0.66, H * 0.3, H * 0.16, '#FFF0B8', 0.55);
  drawCloud(ctx, W * 0.05, H * 0.18, W * 0.25, H * 0.09, '#FFF4DD', 0.45, 2);
  drawCloud(ctx, W * 0.6, H * 0.12, W * 0.3, H * 0.1, '#FFE8E2', 0.35, 6);
  floatingIsland(ctx, W * 0.2, H * 0.7, W * 0.15, '#5A3E7E', '#8E6BB5', 4, t);
  // stars
  for (let i = 0; i < 6; i++) {
    drawStar(ctx, W * 0.4 + i * W * 0.08, H * 0.3 + Math.sin(t + i) * 16, 12 + (i % 2) * 4, '#FFD166', t * 0.5 + i, 12);
  }
  // flying kid with cape
  ctx.save();
  ctx.translate(W * 0.46, H * 0.55);
  ctx.rotate(-0.18);
  ctx.fillStyle = '#DE4C45';
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-6, -36);
  ctx.bezierCurveTo(-56, -54, -102, -10, -148, -34);
  ctx.bezierCurveTo(-118, 4, -66, 18, -6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FF7A5C';
  ctx.beginPath();
  ctx.moveTo(-4, -30);
  ctx.bezierCurveTo(-46, -42, -80, -4, -116, -22);
  ctx.bezierCurveTo(-94, 6, -54, 12, -4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-4, -36, 7, 0, TAU);
  ctx.fill();
  ctx.stroke();
  drawKid(ctx, { x: 0, footY: 48, height: H * 0.3, t, air: 0.5, armsWide: true, glow: 0.5 });
  ctx.restore();
  drawCloud(ctx, -W * 0.06, H * 0.88, W * 0.36, H * 0.14, '#FFF4DD', 0.2, 3);
  drawCloud(ctx, W * 0.74, H * 0.9, W * 0.32, H * 0.12, '#FFF4DD', 0.18, 7);
}
