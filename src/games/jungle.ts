import { TAU, clamp, damp, randRange, rr, withAlpha, starPath, leafPath } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { drawKid, drawBird } from '../art/characters';
import { drawLog, hill, paintSky, speedLines } from '../art/scenery';

const META = GAME_META.jungle;

type Kind = 'log' | 'vine' | 'fruit' | 'firefly' | 'fork';
interface Thing {
  kind: Kind;
  x: number;
  y: number;
  size: number;
  hit: boolean;
  taken: boolean;
  bob: number;
  dir: number;
}

interface Fork {
  x: number;
  taken: boolean;
  choice: -1 | 0 | 1;
}

const STAGE_TINT = [
  { sky: '#173A3A', mid: '#1F5A4E', near: '#2C7A5D', ground: '#3D9B6A', light: '#FFE9A8' },
  { sky: '#123A44', mid: '#1A5E63', near: '#267C72', ground: '#3A9C84', light: '#B9F3E4' },
  { sky: '#2A2A3D', mid: '#3A4E55', near: '#5C7460', ground: '#8B9C5E', light: '#FFD166' },
];

export class JungleGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private rng = mulberry32(5511);
  private t = 0;
  private distance = 0;
  private goal = 760;
  private speed = 320;
  private player = { jumpT: -1, crouch: 0, jumpDur: 0.72, lane: 0, phase: 0 };
  private things: Thing[] = [];
  private forks: Fork[] = [];
  private spawnAt = 1.7;
  private forkAt = 130;
  private stage = 0;
  private done = 0;
  private finished = false;
  private combo = 0;
  private comboAt = 0;
  private fruit = 0;
  private milestone = 0;
  private hintStage = 0;
  private path: -1 | 0 | 1 = 0;
  private pathUntil = 0;
  private ambientAt = 0;
  private nearestFork: Fork | null = null;

  start(host: GameHost) {
    this.host = host;
    this.rng = mulberry32(5511 + Math.floor(Math.random() * 40));
    this.goal = Math.max(240, Math.round(760 * host.lengthScale));
    host.setSong('jungle');
    host.setProgress(0, `0 / ${this.goal} m`);
    host.setHint('Jump the mossy logs', 'jump', 8);
    host.setCombo(0);
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    if (this.done > 0) {
      this.done += dt;
      if (this.done > 1.6 && !this.finished) {
        this.finished = true;
        host.finish();
      }
      return;
    }
    this.player.crouch = damp(this.player.crouch, body.crouch ? 1 : 0, 13, dt);
    if (body.justJumped && this.player.jumpT < 0) {
      this.player.jumpT = 0;
      host.audio.sfx('jump');
      host.fx.burst(host.W * 0.3, host.H * 0.79, { count: 9, kind: 'leaf', color: ['#7BE0C3', '#FFD166', '#2E9B86'], speed: 150, gravity: 420, life: 0.7, size: 7 });
    }
    if (this.player.jumpT >= 0) {
      this.player.jumpT += dt / this.player.jumpDur;
      if (this.player.jumpT >= 1) this.player.jumpT = -1;
    }
    const jumpLift = this.player.jumpT >= 0 ? Math.sin(clamp(this.player.jumpT) * Math.PI) * 198 : 0;
    this.player.phase += dt * 7;
    this.player.lane = damp(this.player.lane, body.lean * 1.2, 2.5, dt);

    this.speed = 310 + host.difficulty * 50;
    this.distance = Math.min(this.goal, this.distance + this.speed * dt * 0.025);

    // forks
    this.nearestFork = null;
    for (const f of this.forks) {
      f.x -= this.speed * dt;
      if (!f.taken && f.x < host.W * 0.62 && f.x > host.W * 0.38) {
        this.nearestFork = f;
        f.choice = body.lean < -0.35 ? -1 : body.lean > 0.35 ? 1 : 0;
        host.setPrompt('LEAN to choose a path', 'river or canopy');
      }
      if (!f.taken && f.x < host.W * 0.3) {
        f.taken = true;
        this.path = f.choice;
        this.pathUntil = this.t + 14;
        host.setPrompt();
        host.audio.sfx('whoosh');
        if (f.choice === 0) host.popup('Middle path', host.W * 0.3, host.H * 0.35, '#FFD166', 40);
        else host.popup(f.choice < 0 ? 'River path' : 'Canopy path', host.W * 0.3, host.H * 0.35, f.choice < 0 ? '#7BE0C3' : '#FFD166', 40);
        host.addScore(40, { quiet: true });
        host.fx.burst(host.W * 0.3, host.H * 0.7, { count: 18, kind: 'leaf', color: ['#7BE0C3', '#FFD166'], speed: 260, gravity: 200, life: 1, size: 8 });
      }
    }
    if (this.pathUntil < this.t) this.path = 0;
    this.forks = this.forks.filter((f) => f.x > -200);
    if (this.distance > this.forkAt) {
      this.forkAt += 190;
      this.forks.push({ x: host.W + 300, taken: false, choice: 0 });
    }

    // spawn things
    this.spawnAt -= dt;
    if (this.spawnAt <= 0) {
      this.spawnThing();
      this.spawnAt = randRange(1.5, 2.2) - host.difficulty * 0.4;
    }

    const px = host.W * 0.3;
    for (const o of this.things) {
      o.x -= this.speed * dt;
      o.bob += dt;
      if (o.hit || o.taken) continue;
      const inWindow = o.x < px + 50 && o.x > px - 86;
      if (!inWindow) continue;
      if (o.kind === 'log') {
        if (jumpLift < 70) {
          o.hit = true;
          o.taken = true;
          this.bump(o, 'leafy stumble');
        } else if (o.x < px - 20) {
          this.success(o, 'over the log');
        }
      } else if (o.kind === 'vine') {
        if (this.player.crouch < 0.45) {
          o.hit = true;
          o.taken = true;
          this.bump(o, 'tangled!');
        } else if (o.x < px - 20) {
          this.success(o, 'under the vine');
        }
      } else if (o.kind === 'fruit') {
        const reach = body.armsUp || body.reach;
        if (reach) {
          o.taken = true;
          this.fruit++;
          this.combo++;
          this.comboAt = this.t;
          host.setCombo(this.combo);
          const pts = 24 + Math.min(20, this.combo * 3);
          host.addScore(pts, { x: o.x, y: o.y, color: '#FFD166', label: `+${pts}` });
          host.audio.sfx('coin');
          host.fx.burst(o.x, o.y, { count: 12, kind: ['star', 'dot'], color: ['#FFD166', '#7BE0C3', '#FFF4DD'], speed: 220, life: 0.9, gravity: 180, size: 9, glow: 10 });
        } else if (o.x < px - 80) {
          o.taken = true;
          host.popup('missed fruit', o.x, o.y, '#FFD166', 26);
        }
      } else if (o.kind === 'firefly') {
        o.taken = true;
        this.combo++;
        this.comboAt = this.t;
        host.setCombo(this.combo);
        host.addScore(6, { x: o.x, y: o.y, color: '#B9F3E4', quiet: true });
        host.audio.sfx('tick', { volume: 0.3, pitch: 2 });
        host.fx.burst(o.x, o.y, { count: 3, kind: 'dot', color: ['#B9F3E4', '#7BE0C3'], speed: 60, life: 0.7, size: 3, glow: 14 });
      }
    }
    this.things = this.things.filter((o) => o.x > -300);

    if (this.t - this.comboAt > 3.4 && this.combo > 0) {
      this.combo = 0;
      host.setCombo(0);
    }

    // ambient leaves + fireflies
    this.ambientAt -= dt;
    if (this.ambientAt <= 0) {
      this.ambientAt = host.reducedMotion ? 0.6 : 0.18;
      host.fx.ambient(host.reducedMotion ? 'dot' : 'leaf', host.W + 40, randRange(0, host.H * 0.6), {
        vx: -randRange(30, 90), vy: randRange(4, 30), color: ['#7BE0C3', '#FFD166', '#2E9B86', '#FFF4DD'],
        size: randRange(4, 9), life: randRange(2.5, 5), wobbleSpeed: 2,
      });
    }
    // fireflies near the player
    if (Math.random() < 0.25) {
      host.fx.ambient('dot', randRange(host.W * 0.1, host.W * 0.9), randRange(host.H * 0.3, host.H * 0.7), {
        vx: randRange(-12, 12), vy: randRange(-18, 4), color: ['#B9F3E4', '#FFD166'], size: randRange(2, 4), life: randRange(1.5, 3), glow: 14,
      });
    }

    if (this.distance > this.milestone + 20) {
      this.milestone += 20;
      host.addScore(7, { quiet: true });
    }
    const stage = Math.min(2, Math.floor((this.distance / this.goal) * 3));
    if (stage !== this.stage) {
      this.stage = stage;
      if (stage === 1) host.popup('Fern River', px, host.H * 0.35, '#7BE0C3', 46);
      if (stage === 2) host.popup('Temple Steps', px, host.H * 0.35, '#FFD166', 46);
      host.audio.sfx('sparkle');
    }
    host.setProgress(this.distance / this.goal, `${Math.floor(this.distance)} / ${this.goal} m`);

    if (this.hintStage === 0 && this.distance > 35) {
      this.hintStage = 1;
      host.setHint('Crouch under the hanging vines', 'duck', 6);
    }
    if (this.hintStage === 1 && this.distance > 90) {
      this.hintStage = 2;
      host.setHint('Reach UP to pick the golden fruit', 'reach', 7);
    }
    if (this.hintStage === 2 && this.distance > 160) {
      this.hintStage = 3;
      host.setHint('Lean at the fork to choose your path', 'lean', 7);
    }

    if (this.distance >= this.goal) {
      this.done = 0.001;
      host.audio.sfx('success');
      host.setProgress(1, `${this.goal} / ${this.goal} m`);
      host.setPrompt('You found the hidden temple!', 'the fireflies are dancing');
      host.fx.burst(px, host.H * 0.55, { count: 70, kind: ['star', 'leaf', 'confetti'], color: ['#FFD166', '#7BE0C3', '#FFF4DD', '#FF7A5C'], speed: 420, life: 2, gravity: 220, size: 10, glow: 8 });
    }
  }

  private bump(o: Thing, label: string) {
    const host = this.host;
    this.combo = 0;
    host.setCombo(0);
    host.shake(13);
    host.audio.sfx('bonk');
    host.addScore(-4, { quiet: true });
    host.popup(label, o.x, host.H * 0.55, '#FFB3A0', 32);
    host.fx.burst(o.x, o.y, { count: 12, kind: ['leaf', 'dot'], color: ['#7BE0C3', '#FFD166', '#FFF4DD'], speed: 300, gravity: 800, life: 0.8, size: 7 });
  }

  private success(o: Thing, label: string) {
    const host = this.host;
    this.combo = Math.min(10, this.combo + 1);
    this.comboAt = this.t;
    host.setCombo(this.combo);
    host.addScore(5, { quiet: true });
    host.audio.sfx('whoosh', { volume: 0.35 });
    if (this.combo % 3 === 0) host.popup(label, o.x, host.H * 0.5, '#7BE0C3', 28);
  }

  private spawnThing() {
    const host = this.host;
    const ground = host.H * 0.79;
    const r = this.rng();
    let kind: Kind;
    if (r < 0.34) kind = 'log';
    else if (r < 0.58) kind = 'vine';
    else if (r < 0.82) kind = 'fruit';
    else kind = 'firefly';
    const x = host.W + (kind === 'vine' ? 150 : 80);
    let y = ground;
    let size = 90;
    if (kind === 'vine') y = ground - 280;
    if (kind === 'fruit') y = ground - randRange(230, 330);
    if (kind === 'firefly') {
      y = ground - randRange(120, 330);
      size = 18;
    }
    this.things.push({ kind, x, y, size, hit: false, taken: false, bob: this.rng() * 6, dir: this.rng() < 0.5 ? -1 : 1 });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const tint = STAGE_TINT[this.stage];
    paintSky(ctx, W, H, [
      [0, tint.sky],
      [0.4, tint.mid],
      [0.75, tint.near],
      [1, tint.ground],
    ]);
    // light shafts
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const g = ctx.createLinearGradient(W * (0.1 + i * 0.2), 0, W * (0.2 + i * 0.2), H);
      g.addColorStop(0, withAlpha(tint.light, 0.12));
      g.addColorStop(1, withAlpha(tint.light, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(W * (0.1 + i * 0.2), 0);
      ctx.lineTo(W * (0.18 + i * 0.2), 0);
      ctx.lineTo(W * (0.34 + i * 0.2), H);
      ctx.lineTo(W * (0.2 + i * 0.2), H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // far water / mist
    hill(ctx, W, H, H * 0.62, 18, withAlpha('#6FB7A0', 0.4), 1.2, this.t, 2, 0.0026, 32);
    // distant waterfall
    this.drawWaterfall(ctx, W * 0.08, H * 0.35, 46, H * 0.42);
    // tree trunks
    for (let i = 0; i < 5; i++) {
      const x = ((i * 397 + 110) % (W + 240)) - 120;
      this.drawTrunk(ctx, x, H * 0.78, H * (0.55 + (i % 3) * 0.06), i % 2 === 0);
    }
    // canopy
    this.drawCanopy(ctx, W, H);
    // ground
    const ground = H * 0.79;
    const gg = ctx.createLinearGradient(0, ground, 0, H);
    gg.addColorStop(0, '#4FAE6D');
    gg.addColorStop(0.25, '#367F52');
    gg.addColorStop(1, '#1B4E37');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, ground);
    for (let x = 0; x <= W; x += 22) ctx.lineTo(x, ground + Math.sin(x * 0.008 + this.t) * 2);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // path stones
    ctx.fillStyle = withAlpha('#FFE9A8', 0.14);
    for (let i = 0; i < 14; i++) {
      const x = ((i * 197 - this.t * 40) % (W + 200)) - 100;
      ctx.beginPath();
      ctx.ellipse(x, ground + 40 + (i % 4) * 28, 34, 8, 0, 0, TAU);
      ctx.fill();
    }
    // temple in the distance near the end
    if (this.distance > this.goal * 0.75) this.drawTemple(ctx, W * 0.78 - (this.goal - this.distance) * 14, ground);

    // forks
    for (const f of this.forks) this.drawFork(ctx, f, host);

    // things
    for (const o of this.things) this.drawThing(ctx, o, host);

    // animals
    this.drawMonkey(ctx, W * 0.12, H * 0.38, this.t);
    this.drawFrog(ctx, W * 0.82, ground + 10, this.t);
    drawBird(ctx, W * 0.55, H * 0.18, 10, this.t, withAlpha('#0E2A26', 0.7));
    drawBird(ctx, W * 0.62, H * 0.15, 8, this.t + 1, withAlpha('#0E2A26', 0.6));

    // fireflies ambient drawn by fx; player
    const playerX = W * 0.3 + this.player.lane * 36;
    const jumpLift = this.player.jumpT >= 0 ? Math.sin(clamp(this.player.jumpT) * Math.PI) * 198 : 0;
    ctx.save();
    if (jumpLift < 8) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#0E2A26';
      ctx.beginPath();
      ctx.ellipse(playerX, ground + 4, 34, 9, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const live = host.camera.active && host.body.present
      ? host.camera.drawCutout(ctx, host.body.pose, playerX, ground - jumpLift, 202, {
          glowColor: '#7BE0C3', glow: 26, slot: 0, lean: this.player.lane * 0.06,
        })
      : false;
    if (!live) {
      drawKid(ctx, {
        x: playerX,
        footY: ground - jumpLift,
        height: 194,
        t: this.t,
        run: 0.55,
        runPhase: this.player.phase,
        air: jumpLift / 198,
        crouch: this.player.crouch,
        lean: this.player.lane * 0.4,
        armsUp: false,
        glow: 0.45,
        palette: undefined,
      });
    }
    ctx.restore();

    // foreground ferns
    for (let i = 0; i < 6; i++) {
      const x = ((i * 311 + 50) % (W + 200)) - 100;
      this.drawFern(ctx, x, H + 10, 80 + (i % 3) * 30, i % 2 === 0);
    }
    if (!host.reducedMotion) speedLines(ctx, W, H, 5, '#B9F3E4', this.t, 2);
  }

  private drawTrunk(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, moss: boolean) {
    ctx.save();
    ctx.fillStyle = '#123A33';
    ctx.strokeStyle = '#0C2622';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 30, baseY);
    ctx.bezierCurveTo(x - 20, baseY - h * 0.4, x - 42, baseY - h * 0.7, x - 16, baseY - h);
    ctx.lineTo(x + 20, baseY - h);
    ctx.bezierCurveTo(x + 6, baseY - h * 0.6, x + 34, baseY - h * 0.35, x + 34, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = withAlpha('#6FB7A0', 0.3);
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 8 + i * 12, baseY - h * 0.1);
      ctx.bezierCurveTo(x - 2 + i * 10, baseY - h * 0.4, x - 16 + i * 8, baseY - h * 0.7, x + 2 + i * 6, baseY - h * 0.92);
      ctx.stroke();
    }
    if (moss) {
      ctx.fillStyle = withAlpha('#7BE0C3', 0.5);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(x + (i - 2) * 14, baseY - h * (0.3 + i * 0.16), 12, 6, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawCanopy(ctx: CanvasRenderingContext2D, W: number, H: number) {
    ctx.save();
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer === 0 ? '#0E2A26' : '#164739';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, H * (0.1 + layer * 0.04));
      for (let x = W; x >= 0; x -= 60) {
        const y = H * (0.1 + layer * 0.04) + Math.sin(x * 0.008 + layer * 2 + this.t * 0.05) * 30 + (x % 3) * 8;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      // leaf clusters hanging
      for (let i = 0; i < 8; i++) {
        const x = ((i * 331 + layer * 90 + this.t * 6) % (W + 160)) - 80;
        leafPath(ctx, x, H * (0.12 + layer * 0.04) + Math.sin(i * 2) * 20, 60 + (i % 3) * 20, 24, Math.PI + Math.sin(this.t * 1.2 + i) * 0.08);
        ctx.fillStyle = layer === 0 ? withAlpha('#2E7A5D', 0.85) : withAlpha('#4FAE6D', 0.65);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawWaterfall(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, withAlpha('#B9F3E4', 0.1));
    g.addColorStop(0.3, withAlpha('#B9F3E4', 0.35));
    g.addColorStop(1, withAlpha('#7BE0C3', 0.1));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = withAlpha('#FFF4DD', 0.4);
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      const xx = x + (i / 5) * w;
      ctx.moveTo(xx, y);
      ctx.bezierCurveTo(xx + 8, y + h * 0.3, xx - 8, y + h * 0.6, xx + 4, y + h);
      ctx.stroke();
    }
    // mist
    ctx.fillStyle = withAlpha('#FFF4DD', 0.12);
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h, w * 1.6, 22, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawFern(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, flip: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -1 : 1, 1);
    ctx.strokeStyle = '#0E3D2C';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate(-0.9 + i * 0.28);
      leafPath(ctx, 0, 0, size * (0.6 + (i % 2) * 0.2), size * 0.14, 0);
      ctx.fillStyle = i % 2 ? '#1F6B4E' : '#1A5A44';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawThing(ctx: CanvasRenderingContext2D, o: Thing, host: GameHost) {
    const ground = host.H * 0.79;
    if (o.kind === 'log') {
      drawLog(ctx, o.x - o.size, ground - 62, o.size * 2, 62, '#5A3B2E', '#C79227', '#0E2A26');
      // mushroom
      ctx.fillStyle = '#FF7A5C';
      ctx.beginPath();
      ctx.ellipse(o.x + o.size * 0.4, ground - 66, 12, 7, 0, Math.PI, TAU);
      ctx.fill();
    } else if (o.kind === 'vine') {
      const top = o.y;
      ctx.save();
      ctx.strokeStyle = '#2E7A5D';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(o.x, top - 120);
      ctx.bezierCurveTo(o.x - 20, top + 20, o.x + 26, top + 80, o.x, ground - 210 + Math.sin(this.t + o.bob) * 8);
      ctx.stroke();
      // leaves along vine
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        leafPath(ctx, o.x + Math.sin(t * 4) * 14, top + t * 120, 34, 14, 0.5 + i * 0.2);
        ctx.fillStyle = i % 2 ? '#4FAE6D' : '#2E9B86';
        ctx.fill();
      }
      // flowers
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 1 ? '#FFD166' : '#FF7A5C';
        ctx.beginPath();
        ctx.arc(o.x + 18 - i * 16, top + 50 + i * 30, 7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // duck hint
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(o.x, ground - 260);
      ctx.lineTo(o.x, ground - 300);
      ctx.moveTo(o.x - 10, ground - 286);
      ctx.lineTo(o.x, ground - 300);
      ctx.lineTo(o.x + 10, ground - 286);
      ctx.stroke();
      ctx.restore();
    } else if (o.kind === 'fruit') {
      const y = o.y + Math.sin(this.t * 2 + o.bob) * 7;
      ctx.save();
      ctx.strokeStyle = '#2E7A5D';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(o.x, y - 70);
      ctx.lineTo(o.x, y - 8);
      ctx.stroke();
      // glow fruit
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(o.x, y, 20, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = withAlpha('#FFF4DD', 0.75);
      ctx.beginPath();
      ctx.arc(o.x - 6, y - 7, 6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2E9B86';
      leafPath(ctx, o.x + 4, y - 18, 28, 11, 0.5);
      ctx.fill();
      // reach hint
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#FFD166';
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(o.x, y, 42, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (o.kind === 'firefly') {
      const y = o.y + Math.sin(this.t * 1.8 + o.bob) * 16;
      ctx.save();
      ctx.shadowColor = '#B9F3E4';
      ctx.shadowBlur = 26;
      ctx.fillStyle = '#B9F3E4';
      ctx.beginPath();
      ctx.arc(o.x, y, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#FFF4DD';
      ctx.beginPath();
      ctx.arc(o.x, y, 2.6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFork(ctx: CanvasRenderingContext2D, f: Fork, host: GameHost) {
    if (f.taken) return;
    const ground = host.H * 0.79;
    const x = f.x;
    ctx.save();
    ctx.globalAlpha = clamp(1 - Math.abs(x - host.W * 0.5) / (host.W * 0.8), 0.2, 1);
    // signpost
    ctx.strokeStyle = '#5A3B2E';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x, ground);
    ctx.lineTo(x, ground - 180);
    ctx.stroke();
    ctx.fillStyle = '#C79227';
    ctx.strokeStyle = '#0E2A26';
    ctx.lineWidth = 4;
    rr(ctx, x - 90, ground - 200, 180, 54, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2A1538';
    ctx.font = "800 24px 'Baloo 2', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RIVER  ◀   ▶  CANOPY', x, ground - 172);
    // glow choice arrows
    for (const dir of [-1, 1] as const) {
      const bx = x + dir * 110;
      ctx.fillStyle = withAlpha(dir < 0 ? '#7BE0C3' : '#FFD166', 0.75);
      leafPath(ctx, bx, ground - 90, 40, 18, dir < 0 ? -1.1 : 1.1);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMonkey(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 1.5) * 6);
    const swing = Math.sin(t * 1.2) * 0.18;
    ctx.rotate(swing);
    // hanging vine
    ctx.strokeStyle = '#2E7A5D';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.lineTo(0, 0);
    ctx.stroke();
    // body
    ctx.fillStyle = '#7A4A63';
    ctx.strokeStyle = '#0E2A26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 18, 20, 26, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -12, 18, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // face
    ctx.fillStyle = '#FFD9B8';
    ctx.beginPath();
    ctx.ellipse(0, -8, 12, 10, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2A1538';
    ctx.beginPath();
    ctx.arc(-5, -11, 2, 0, TAU);
    ctx.arc(5, -11, 2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#2A1538';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -5, 5, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // arms holding vine
    ctx.strokeStyle = '#7A4A63';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.quadraticCurveTo(-26, -14, -6, -28);
    ctx.moveTo(14, 8);
    ctx.quadraticCurveTo(26, -14, 6, -28);
    ctx.stroke();
    ctx.restore();
  }

  private drawFrog(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
    const hop = Math.max(0, Math.sin(t * 2.2)) * 12;
    ctx.save();
    ctx.translate(x, y - hop);
    ctx.fillStyle = '#7BE0C3';
    ctx.strokeStyle = '#0E2A26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 15, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-8, -12, 8, 0, TAU);
    ctx.arc(8, -12, 8, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2A1538';
    ctx.beginPath();
    ctx.arc(-8, -13, 2.4, 0, TAU);
    ctx.arc(8, -13, 2.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  get debug(): Record<string, number> {
    return { distance: Math.round(this.distance), stage: this.stage, fruit: this.fruit, combo: this.combo, path: this.path };
  }

  private drawTemple(ctx: CanvasRenderingContext2D, x: number, ground: number) {
    ctx.save();
    ctx.translate(x, ground);
    ctx.fillStyle = '#6C7A63';
    ctx.strokeStyle = '#1B4E37';
    ctx.lineWidth = 6;
    rr(ctx, -120, -240, 240, 240, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#233D33';
    ctx.beginPath();
    ctx.moveTo(-150, -240);
    ctx.lineTo(0, -300);
    ctx.lineTo(150, -240);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // doorway glow
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(-50, 0);
    ctx.lineTo(-50, -110);
    ctx.quadraticCurveTo(0, -165, 50, -110);
    ctx.lineTo(50, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = withAlpha('#FFF4DD', 0.4);
    ctx.beginPath();
    ctx.arc(0, -50, 60, 0, TAU);
    ctx.fill();
    // vines
    ctx.strokeStyle = '#2E7A5D';
    ctx.lineWidth = 6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-110 + i * 70, -290);
      ctx.bezierCurveTo(-100 + i * 70, -240, -130 + i * 60, -170, -90 + i * 50, -100);
      ctx.stroke();
    }
    // gems
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? '#7BE0C3' : '#FFD166';
      starPath(ctx, -70 + i * 70, -215, 4, 10, 4, this.t);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawJungleCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const ground = H * 0.8;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#143E3B');
  sky.addColorStop(0.4, '#1F5A4E');
  sky.addColorStop(0.78, '#2C7A5D');
  sky.addColorStop(1, '#3D9B6A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // light shaft
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(W * 0.2, 0, W * 0.45, H);
  g.addColorStop(0, 'rgba(255,233,168,0.22)');
  g.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(W * 0.18, 0);
  ctx.lineTo(W * 0.32, 0);
  ctx.lineTo(W * 0.58, H);
  ctx.lineTo(W * 0.3, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  hill(ctx, W, H, H * 0.64, 14, 'rgba(111,183,160,0.35)', 1.2, t * 0.2, 1, 0.003, 32);
  // trunks
  for (const [x, w] of [
    [W * 0.1, 34],
    [W * 0.88, 28],
  ] as const) {
    ctx.fillStyle = '#123A33';
    ctx.beginPath();
    ctx.moveTo(x - w, ground);
    ctx.bezierCurveTo(x - w * 0.6, ground * 0.5, x - w * 1.2, ground * 0.2, x - w * 0.5, 0);
    ctx.lineTo(x + w * 0.5, 0);
    ctx.bezierCurveTo(x + w * 1.2, ground * 0.2, x + w * 0.6, ground * 0.5, x + w, ground);
    ctx.closePath();
    ctx.fill();
  }
  // canopy
  ctx.fillStyle = '#0E2A26';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H * 0.14);
  for (let x = W; x >= 0; x -= 50) ctx.lineTo(x, H * 0.14 + Math.sin(x * 0.01 + t) * 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#164739';
  for (let i = 0; i < 8; i++) {
    const x = (i * W) / 7;
    leafPath(ctx, x, H * 0.12, 70, 26, Math.PI + Math.sin(i + t) * 0.1);
    ctx.fill();
  }
  // ground
  const gg = ctx.createLinearGradient(0, ground, 0, H);
  gg.addColorStop(0, '#4FAE6D');
  gg.addColorStop(0.4, '#367F52');
  gg.addColorStop(1, '#1B4E37');
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, ground);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, ground + Math.sin(x * 0.01) * 3);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  // log
  drawLog(ctx, W * 0.12, ground - 40, W * 0.28, 48, '#5A3B2E', '#C79227', '#0E2A26');
  drawKid(ctx, {
    x: W * 0.5, footY: ground - 70, height: H * 0.34, t, air: 0.8, run: 0.5, armsUp: true, glow: 0.5,
  });
  // fireflies
  for (let i = 0; i < 12; i++) {
    const x = ((i * 137 + t * 18) % W);
    const y = H * 0.4 + ((i * 61) % (H * 0.4));
    ctx.save();
    ctx.shadowColor = '#B9F3E4';
    ctx.shadowBlur = 16;
    ctx.fillStyle = i % 3 === 0 ? '#FFD166' : '#B9F3E4';
    ctx.beginPath();
    ctx.arc(x, y + Math.sin(t + i) * 6, 3 + (i % 3), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // temple silhouette
  ctx.fillStyle = 'rgba(27,78,55,0.75)';
  ctx.beginPath();
  ctx.moveTo(W * 0.78, ground);
  ctx.lineTo(W * 0.78, ground - H * 0.28);
  ctx.lineTo(W * 0.83, ground - H * 0.36);
  ctx.lineTo(W * 0.88, ground - H * 0.28);
  ctx.lineTo(W * 0.88, ground);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 1 ? '#7BE0C3' : '#FFD166';
    ctx.beginPath();
    ctx.arc(W * 0.83, ground - H * (0.2 - i * 0.04), 4, 0, TAU);
    ctx.fill();
  }
}
