import { TAU, clamp, damp, lerp, randRange, withAlpha, starPath, easeOutCubic } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { drawKid } from '../art/characters';
import { drawCrystal, paintSky, speedLines } from '../art/scenery';

const META = GAME_META.lava;
const INK = '#2A1538';

interface Step {
  x: number;
  lowY: number;
  highY: number | null;
  w: number;
  highW: number;
  gemLow: boolean;
  gemHigh: boolean;
  geyser: boolean;
  geyserPhase: number;
  geyserHit: boolean;
  gemTaken: boolean;
}

interface LavaPalette {
  sky: string[];
  rock: string;
  rock2: string;
  top: string;
  lava: string[];
  glow: string;
  far: string;
}

interface Stone {
  x: number;
  y: number;
  w: number;
  h: number;
  crystal: boolean;
}

export class LavaGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private steps: Step[] = [];
  private total = 14;
  private index = 0;
  private camX = 0;
  private player = { x: 0, y: 660, jumpT: -1, jumpDur: 0.72, fromX: 0, fromY: 660, toX: 0, toY: 660, high: false, land: 0 };
  private jumping = false;
  private idle = 0;
  private lavaRise = 0;
  private lavaYBase = 0;
  private stage = 0;
  private ending = 0;
  private done = false;
  private combo = 0;
  private comboAt = 0;
  private t = 0;
  private usedHigh = 0;
  private crouchPose = 0;
  private collected = 0;
  private rng = mulberry32(0);
  private ambientAt = 0;
  private hintStage = 0;

  start(host: GameHost) {
    this.host = host;
    this.rng = mulberry32(9184);
    this.total = Math.max(5, Math.round((host.difficulty > 0.7 ? 15 : 14) * host.lengthScale));
    this.buildLevel();
    const first = this.steps[0];
    this.player = { x: first.x, y: first.lowY, jumpT: -1, jumpDur: 0.7, fromX: first.x, fromY: first.lowY, toX: first.x, toY: first.lowY, high: false, land: 0 };
    this.camX = this.player.x - host.W * 0.32;
    this.idle = 0;
    this.lavaRise = 0;
    host.setProgress(1 / this.total, `1 / ${this.total} stones`);
    host.setHint('Jump to hop between the stones', 'jump', 10);
    host.setPrompt();
    host.setCombo(0);
    host.audio.setSong('lava');
  }

  private buildLevel() {
    const H = this.host.H;
    const W = this.host.W;
    this.steps = [];
    let x = 0;
    let y = H * 0.72;
    const diff = this.host.difficulty;
    for (let i = 0; i < this.total; i++) {
      if (i === 0) {
        this.steps.push(this.makeStep(x, y, 330, false, false, false));
        continue;
      }
      const gap = lerp(250, 330, this.rng()) - diff * 38 + (i % 4 === 0 ? 30 : 0);
      x += gap;
      const targetY = clamp(y + randRange(-110, 90), H * 0.44, H * 0.78);
      y = lerp(y, targetY, 0.8);
      const highChance = i > 2 ? 0.36 + diff * 0.16 : 0.2;
      const hasHigh = this.rng() < highChance;
      const step = this.makeStep(
        x,
        y,
        lerp(220, 290, this.rng()),
        hasHigh,
        i > 1 && this.rng() < 0.24 + diff * 0.2,
        this.rng() < 0.78,
      );
      this.steps.push(step);
    }
    // guarantee some sky paths
    for (let i = 5; i < this.total; i += 4) {
      if (!this.steps[i].highY) {
        this.steps[i].highY = clamp(this.steps[i].lowY - 160, H * 0.3, H * 0.5);
        this.steps[i].highW = 190;
        this.steps[i].gemHigh = true;
      }
    }
    // guarantee geysers for teaching
    if (!this.steps.some((s) => s.geyser)) {
      const s = this.steps[Math.min(4, this.steps.length - 1)];
      s.geyser = true;
    }
  }

  private makeStep(x: number, y: number, w: number, high: boolean, geyser: boolean, gem: boolean): Step {
    return {
      x, lowY: y, highY: high ? clamp(y - randRange(130, 190), this.host.H * 0.28, this.host.H * 0.52) : null,
      w, highW: high ? 190 : 0, gemLow: gem, gemHigh: high,
      geyser, geyserPhase: -1, geyserHit: false, gemTaken: false,
    };
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    const step = this.steps[this.index];
    this.crouchPose = damp(this.crouchPose, body.crouch ? 1 : 0, 12, dt);

    // ambient
    this.ambientAt -= dt;
    if (this.ambientAt <= 0) {
      this.ambientAt = this.host.reducedMotion ? 0.35 : 0.12;
      const x = this.camX + randRange(0, host.W);
      host.fx.ambient('ember', x, host.H + 10, {
        vx: randRange(-20, 20), vy: randRange(-60, -25), color: ['#FFB35C', '#FF7A5C', '#FFD166'],
        size: randRange(1.5, 4), life: randRange(2.5, 5), glow: 10,
      });
    }

    if (this.done) {
      this.ending += dt;
      if (this.ending > 1.4) {
        this.done = false;
        this.host.finish();
      }
      return;
    }

    // decay combo
    if (this.t - this.comboAt > 3.2 && this.combo > 0) {
      this.combo = 0;
      host.setCombo(0);
    }

    if (this.player.jumpT >= 0) {
      this.updateJump(dt);
    } else {
      this.idle += dt;
      // crouch to dodge a fire jet, and give positive feedback for it
      if (step?.geyser && !step.geyserHit && this.index > 1) {
        step.geyserPhase += dt;
        if (step.geyserPhase > 1.1 && step.geyserPhase < 2.35) {
          host.setPrompt('DUCK!', 'hide from the fire');
          if (!body.crouch) {
            if (step.geyserPhase > 1.45 && step.geyserPhase < 2.1 && !step.geyserHit) {
              step.geyserHit = true;
              this.combo = 0;
              host.setCombo(0);
              host.addScore(-12, { x: this.player.x, y: this.player.y - 130, color: '#FFB3A0' });
              host.shake(12);
              host.audio.sfx('soft');
              host.fx.burst(this.player.x, this.player.y - 60, { count: 12, kind: 'spark', color: ['#FFB35C', '#FF7A5C'], speed: 220, life: 0.6, gravity: 200 });
            }
          } else if (step.geyserPhase > 1.9 && !step.geyserHit) {
            step.geyserHit = true;
            host.addScore(18, { x: this.player.x, y: this.player.y - 130, color: '#7BE0C3', label: '+18 cool!' });
            host.audio.sfx('coin');
          }
        }
        if (step.geyserPhase > 2.45 && step.geyserHit) {
          step.geyser = false;
        }
      } else {
        host.setPrompt();
      }

      // lava tide gently encourages movement; never a fail state
      if (this.idle > 3.2) {
        this.lavaRise = damp(this.lavaRise, 1, 1.6, dt);
        if (this.idle > 6.4 && this.index < this.total - 1) {
          this.autoHop();
        }
      } else {
        this.lavaRise = damp(this.lavaRise, 0, 3, dt);
      }

      if (body.justJumped && this.index < this.total - 1) {
        this.beginJump(body);
      }
    }

    // camera
    const targetCam = this.player.x - host.W * 0.32;
    this.camX = damp(this.camX, targetCam, 4.2, dt);
    this.lavaYBase = host.H - 86 + this.lavaRise * 34;

    // progress stage transitions
    const prog = this.index / this.total;
    const newStage = Math.min(2, Math.floor(prog * 3 + 0.0001));
    if (newStage !== this.stage) {
      this.stage = newStage;
      if (newStage === 1) host.popup('Crystal Vents', this.player.x, this.player.y - 220, '#7BE0C3', 52);
      if (newStage === 2) host.popup('The Volcano Heart', this.player.x, this.player.y - 220, '#FFD166', 52);
      host.audio.sfx('sparkle');
    }

    // hints
    if (this.hintStage === 0 && this.index === 2 && body.justJumped === false) {
      this.hintStage = 1;
      host.setHint('Stretch BOTH arms up + jump for the sky path', 'reach', 8);
    }
    if (this.hintStage === 1 && this.index >= 5) {
      this.hintStage = 2;
      host.setHint('Crouch to duck the fire jets', 'duck', 7);
    }
  }

  private autoHop() {
    this.idle = 0;
    this.lavaRise = 0;
    const body = { justJumped: true } as BodyState;
    this.beginJump({ ...body, armsUp: false });
    this.host.audio.sfx('boing');
    this.host.popup('whoosh!', this.player.x, this.player.y - 160, '#FFD166', 34);
  }

  private beginJump(body: BodyState) {
    const host = this.host;
    const next = this.steps[this.index + 1];
    if (!next) return;
    const useHigh = (!!body.armsUp || body.reach) && next.highY !== null;
    const toY = useHigh ? (next.highY as number) : next.lowY;
    this.jumping = true;
    this.usedHigh = useHigh ? 1 : 0;
    this.player.jumpT = 0;
    this.player.fromX = this.player.x;
    this.player.fromY = this.player.y;
    this.player.toX = next.x;
    this.player.toY = toY;
    this.player.high = useHigh;
    const d = Math.hypot(next.x - this.player.x, toY - this.player.y);
    this.player.jumpDur = clamp(0.5 + d / 1500, 0.55, 0.85);
    this.idle = 0;
    this.lavaRise = 0;
    host.audio.sfx('jump', { pitch: useHigh ? 1.12 : 1 });
    host.fx.burst(this.player.x, this.player.y - 10, {
      count: 12, kind: 'dot', color: ['#FFB35C', '#FFD166', '#8A5FC3'], speed: 180, spread: TAU,
      life: 0.5, gravity: 420, size: 5, glow: 8,
    });
    if (useHigh) host.setHint('Sky path!', 'reach', 2.4);
  }

  private updateJump(dt: number) {
    const p = this.player;
    p.jumpT += dt / p.jumpDur;
    const k = clamp(p.jumpT);
    const e = easeOutCubic(k);
    p.x = lerp(p.fromX, p.toX, e);
    p.y = lerp(p.fromY, p.toY, k) - Math.sin(k * Math.PI) * 170;
    if (k >= 1) {
      p.x = p.toX;
      p.y = p.toY;
      p.jumpT = -1;
      this.jumping = false;
      this.onLand();
    }
  }

  private onLand() {
    const host = this.host;
    const prevIndex = this.index;
    this.index++;
    const step = this.steps[this.index];
    this.idle = 0;
    this.lavaRise = 0;
    host.audio.sfx('land', { pitch: 0.9 });
    host.shake(5);
    host.fx.burst(this.player.x, this.player.y, {
      count: 18, kind: ['dot', 'spark'], color: ['#FFD166', '#FFB35C', '#FFF4DD', '#7BE0C3'],
      speed: 260, spread: Math.PI * 2, life: 0.6, gravity: 700, size: 5, glow: 10,
    });
    this.combo = Math.min(9, this.combo + 1);
    this.comboAt = this.t;
    host.setCombo(this.combo);
    const bonus = 20 + this.combo * 6 + (this.usedHigh ? 24 : 0);
    host.addScore(bonus, { x: this.player.x, y: this.player.y - 170, color: this.usedHigh ? '#7BE0C3' : '#FFD166', quiet: true });
    // collectible
    if (step && !step.gemTaken) {
      const gemX = step.x;
      const gemY = (this.usedHigh ? step.highY ?? step.lowY : step.lowY) - 120;
      const d = Math.hypot(gemX - this.player.x, gemY - (this.player.y - 80));
      if (d < 150 && (this.usedHigh ? step.gemHigh : step.gemLow)) {
        step.gemTaken = true;
        this.collected++;
        host.addScore(25, { x: gemX, y: gemY, color: '#FFD166', label: '+25' });
        host.audio.sfx('coin');
        host.fx.burst(gemX, gemY, { count: 10, kind: 'star', color: ['#FFD166', '#FFF4DD'], speed: 170, life: 0.7, gravity: 260, size: 10 });
      }
    }
    if (this.usedHigh) {
      host.popup('SKY PATH', this.player.x, this.player.y - 260, '#7BE0C3', 34);
    }
    if (step?.geyser) step.geyserPhase = 0;
    host.setProgress((this.index + 1) / this.total, `${this.index + 1} / ${this.total} stones`);
    if (this.index >= this.total - 1) {
      this.done = true;
      this.ending = 0;
      this.combo = 0;
      host.setCombo(this.combo);
      host.audio.sfx('success');
      host.setPrompt('You reached the heart!', 'the volcano is warm and happy');
      const cx = this.player.x;
      const cy = this.player.y - 160;
      host.fx.burst(cx, cy, { count: 60, kind: ['star', 'confetti', 'dot'], color: ['#FFD166', '#FF7A5C', '#7BE0C3', '#FFF4DD', '#B79CFF'], speed: 420, life: 1.8, gravity: 300, size: 9, glow: 10 });
      host.fx.burst(cx, cy, { count: 20, kind: 'ring', color: ['#FFD166', '#FF7A5C'], speed: 300, life: 1.2, gravity: 0, size: 70 });
    }
    void prevIndex;
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const cam = this.camX;
    const stage = this.stage;
    const palettes: LavaPalette[] = [
      { sky: ['#1B0F2B', '#3A1B3E', '#6B2A3C', '#C24A3C'], rock: '#2D1838', rock2: '#40224A', top: '#5A3359', lava: ['#FF7A3C', '#FF4D45', '#8F1E3A'], glow: 'rgba(255,120,70,0.5)', far: '#2A1538' },
      { sky: ['#141531', '#2B1F4C', '#4A2A5B', '#8C3E57'], rock: '#2A2346', rock2: '#3A2E5E', top: '#5D4A7A', lava: ['#7BE0C3', '#3DB8A8', '#1A5A63'], glow: 'rgba(123,224,195,0.4)', far: '#211C3C' },
      { sky: ['#260E22', '#4A162E', '#7A2436', '#D9563E'], rock: '#38182F', rock2: '#512338', top: '#7A3E4A', lava: ['#FFB35C', '#FF6B4A', '#A61E37'], glow: 'rgba(255,160,80,0.55)', far: '#2E0F24' },
    ];
    const pal = palettes[stage];
    paintSky(ctx, W, H, [
      [0, pal.sky[0]],
      [0.35, pal.sky[1]],
      [0.68, pal.sky[2]],
      [0.9, pal.sky[3]],
    ]);
    // far glow
    const glow = ctx.createRadialGradient(W * 0.5, H * 1.05, 40, W * 0.5, H * 1.05, H * 0.9);
    glow.addColorStop(0, pal.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // distant volcano arches
    ctx.save();
    ctx.translate(-cam * 0.15, 0);
    jaggedBackground(ctx, W * 1.4, H, H * 0.55, 180, pal.far, 3);
    ctx.restore();
    // lava falls in the distance
    this.drawLavaFall(ctx, W * 0.18 - cam * 0.12, H * 0.2, 90, H * 0.55, 0.7);
    this.drawLavaFall(ctx, W * 0.78 - cam * 0.1, H * 0.12, 70, H * 0.62, 0.55);
    // mid rocks
    ctx.save();
    ctx.translate(-cam * 0.35, 0);
    jaggedBackground(ctx, W * 1.6, H, H * 0.72, 210, pal.rock, 8);
    ctx.restore();
    // ceiling stalactites (near parallax)
    ctx.save();
    ctx.translate(-cam * 0.55, 0);
    for (let i = 0; i < 9; i++) {
      const sx = ((i * 271 + 70) % (W + 600)) - 150;
      const sw = 34 + (i % 4) * 22;
      const sh = 70 + (i % 5) * 34;
      ctx.fillStyle = i % 2 ? '#2A1538' : '#351A42';
      ctx.strokeStyle = '#170C22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx - sw / 2, -20);
      ctx.lineTo(sx, sh);
      ctx.lineTo(sx + sw / 2, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = withAlpha('#FFB35C', 0.3);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 4, 0);
      ctx.lineTo(sx + 2, sh * 0.6);
      ctx.stroke();
    }
    ctx.restore();
    // crystals
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 431 + 90) % (W + 500)) - cam * 0.45;
      if (cx < -100 || cx > W + 100) continue;
      drawCrystal(ctx, cx, H * (0.48 + (i % 3) * 0.09), 16 + (i % 4) * 7, i % 2 ? '#7BE0C3' : '#FFD166', 0.35);
    }
    // platforms
    for (let i = 0; i < this.steps.length; i++) {
      const s = this.steps[i];
      const sx = s.x - cam;
      if (sx < -500 || sx > W + 500) continue;
      this.drawStone(ctx, { x: s.x, y: s.lowY, w: s.w, h: 70, crystal: i % 3 === 0 }, cam, pal, i === this.index);
      if (s.highY !== null) {
        this.drawStone(ctx, { x: s.x + 20, y: s.highY, w: s.highW, h: 46, crystal: true }, cam, pal, false);
      }
      if (s.gemLow && !s.gemTaken) this.drawGem(ctx, s.x - cam, s.lowY - 120, this.t, '#FFD166');
      if (s.gemHigh && s.highY !== null && !s.gemTaken) this.drawGem(ctx, s.x + 20 - cam, s.highY - 100, this.t + 1.4, '#7BE0C3');
      if (s.geyser && this.index === i) this.drawGeyser(ctx, s, cam);
    }

    // lava
    const lavaY = this.lavaYBase;
    this.drawLava(ctx, W, H, lavaY, pal, this.t);

    // player
    const px = this.player.x - cam;
    const footY = this.player.y;
    const air = this.player.jumpT >= 0 ? Math.sin(clamp(this.player.jumpT) * Math.PI) : 0;
    if (!this.jumping) {
      // landing squash
      this.player.land = Math.max(0, this.player.land - 0.06);
    }
    ctx.save();
    // shadow on the stone while grounded
    if (!this.jumping) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#170C22';
      ctx.beginPath();
      ctx.ellipse(px, footY + 2, 34, 8, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const live = host.camera.active && host.body.present
      ? host.camera.drawCutout(ctx, host.body.pose, px, footY, 205, {
          glowColor: '#FFD166', glow: 30, slot: 0, alpha: 1,
        })
      : false;
    if (!live) {
      drawKid(ctx, {
        x: px,
        footY,
        height: 188,
        t: this.t,
        air,
        crouch: this.jumping ? 0 : this.crouchPose,
        lean: 0,
        armsUp: this.jumping && this.usedHigh === 1,
        run: 0.2,
        glow: 0.7,
      });
    }
    ctx.restore();

    // lava bubbles jump above lava (drawn here for depth)
    this.drawLavaFoam(ctx, W, H, lavaY, pal, this.t);
    // heat shimmer
    if (!host.reducedMotion) speedLines(ctx, W, H, 10, '#FFB35C', this.t, 4);
    void cam;
  }

  private drawStone(
    ctx: CanvasRenderingContext2D,
    st: Stone,
    cam: number,
    pal: LavaPalette,
    active: boolean,
  ) {
    const x = st.x - cam;
    const y = st.y;
    ctx.save();
    // glow under
    const g = ctx.createRadialGradient(x, y + 20, 6, x, y + 20, st.w * 0.8);
    g.addColorStop(0, withAlpha('#FF7A3C', 0.16));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - st.w, y - 40, st.w * 2, 150);
    // body
    ctx.fillStyle = pal.rock2;
    ctx.strokeStyle = '#160B20';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x - st.w / 2, y);
    ctx.quadraticCurveTo(x - st.w * 0.58, y + st.h, x - st.w * 0.36, y + st.h + 14);
    ctx.quadraticCurveTo(x - st.w * 0.12, y + st.h + 30, x + st.w * 0.04, y + st.h + 10);
    ctx.quadraticCurveTo(x + st.w * 0.3, y + st.h + 34, x + st.w * 0.4, y + st.h - 3);
    ctx.quadraticCurveTo(x + st.w * 0.56, y + st.h - 18, x + st.w / 2, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // top face
    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.ellipse(x, y - 2, st.w * 0.5, 18, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = withAlpha('#FFF4DD', 0.16);
    ctx.lineWidth = 3;
    ctx.stroke();
    // branching lava cracks
    ctx.strokeStyle = withAlpha('#FFB35C', 0.65);
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#FF7A3C';
    ctx.shadowBlur = 9;
    for (let i = 0; i < 2; i++) {
      const seed = st.x * 0.013 + i * 5.7;
      const cx = x - st.w * 0.2 + i * st.w * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, y + 10);
      ctx.lineTo(cx + Math.sin(seed) * 9, y + 26);
      ctx.lineTo(cx - 5 + Math.sin(seed * 2) * 7, y + 38);
      ctx.lineTo(cx + 4, y + 52);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 2, y + 28);
      ctx.lineTo(cx - 16, y + 38);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // molten rim
    ctx.strokeStyle = withAlpha('#FFD166', 0.38);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y - 2, st.w * 0.48, 16, 0, 0, TAU);
    ctx.stroke();
    if (active) {
      ctx.strokeStyle = withAlpha('#FFD166', 0.32);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 4, st.w * 0.56, 22, 0, 0, TAU);
      ctx.stroke();
    }
    // little crystals
    if (st.crystal) {
      drawCrystal(ctx, x - st.w * 0.35, y - 6, 12, '#7BE0C3', 0.4);
      drawCrystal(ctx, x + st.w * 0.3, y - 2, 9, '#FFD166', 0.3);
    }
    ctx.restore();
  }

  private drawGem(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, color: string) {
    const bob = Math.sin(t * 2.6) * 7;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(Math.sin(t * 1.3) * 0.16);
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillStyle = color;
    starPath(ctx, 0, 0, 4, 20, 8);
    ctx.fill();
    ctx.fillStyle = withAlpha('#FFF4DD', 0.8);
    starPath(ctx, 0, 0, 4, 9, 3.6);
    ctx.fill();
    ctx.restore();
  }

  private drawGeyser(ctx: CanvasRenderingContext2D, s: Step, cam: number) {
    if (!s.geyser || s.geyserPhase < 0) return;
    const x = s.x - cam;
    const y = s.lowY;
    const phase = s.geyserPhase;
    if (phase < 1.1) {
      const p = phase / 1.1;
      ctx.save();
      ctx.strokeStyle = withAlpha('#FFB35C', 0.4 + p * 0.5);
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.ellipse(x, y - 4, 34 + p * 10, 10 + p * 3, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }
    if (phase > 2.35) return;
    const k = clamp((phase - 1.1) / 0.3) * clamp((2.35 - phase) / 0.35);
    const h = 150 + Math.sin(this.t * 16) * 14;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x, y, x, y - h);
    g.addColorStop(0, 'rgba(255,225,140,0.95)');
    g.addColorStop(0.55, 'rgba(255,140,70,0.8)');
    g.addColorStop(1, 'rgba(255,90,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 22 * k, y);
    for (let i = 0; i <= 6; i++) {
      const yy = y - (h * i) / 6;
      ctx.lineTo(x - (10 + i * 3) * k + Math.sin(this.t * 14 + i) * 8, yy);
    }
    for (let i = 6; i >= 0; i--) {
      const yy = y - (h * i) / 6;
      ctx.lineTo(x + (10 + i * 3) * k + Math.sin(this.t * 14 + i + 2) * 8, yy);
    }
    ctx.lineTo(x + 22 * k, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (Math.random() < 0.3) {
      this.host.fx.spawn({ x: x + randRange(-20, 20), y: y - h * Math.random(), kind: 'ember', color: ['#FFD166', '#FF7A5C'], speed: 100, gravity: -80, life: 0.6, size: 5, glow: 8 });
    }
  }

  private drawLava(ctx: CanvasRenderingContext2D, W: number, H: number, y: number, pal: LavaPalette, t: number) {
    const g = ctx.createLinearGradient(0, y - 30, 0, H);
    g.addColorStop(0, pal.lava[0]);
    g.addColorStop(0.35, pal.lava[1]);
    g.addColorStop(1, pal.lava[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, y);
    for (let x = 0; x <= W; x += 30) {
      ctx.lineTo(x, y + Math.sin(x * 0.012 + t * 1.6) * 8 + Math.sin(x * 0.03 - t * 2.2) * 4);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // bright crest
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = withAlpha(pal.lava[0], 0.9);
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = y + Math.sin(x * 0.012 + t * 1.6) * 8 + Math.sin(x * 0.03 - t * 2.2) * 4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    ctx.restore();
    // big rolling bubbles
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 431 + t * (18 + i * 8)) % (W + 200)) - 100;
      const by = y + 34 + (i % 3) * 30;
      const br = 12 + (i % 3) * 7 + Math.sin(t * 2 + i) * 3;
      ctx.fillStyle = withAlpha(pal.lava[0], 0.85);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha('#FFF4DD', 0.3);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawLavaFoam(ctx: CanvasRenderingContext2D, W: number, H: number, y: number, pal: LavaPalette, t: number) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 197 + t * 30) % (W + 120)) - 60;
      const yy = y - 4 + Math.sin(t * 3 + i) * 4;
      ctx.fillStyle = withAlpha('#FFF4DD', 0.22 + (i % 3) * 0.05);
      ctx.beginPath();
      ctx.ellipse(x, yy, 18 + (i % 4) * 9, 4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    void H;
  }

  private drawLavaFall(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha: number) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(255,180,90,0.0)');
    g.addColorStop(0.2, 'rgba(255,140,70,0.35)');
    g.addColorStop(1, 'rgba(255,90,50,0.02)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x - w * 0.3, y + h * 0.5, x - w * 0.6, y + h);
    ctx.lineTo(x + w * 0.6, y + h);
    ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.45, x + w / 2, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  get debug(): Record<string, number> {
    return { index: this.index, total: this.total, collected: this.collected };
  }
}

const LAVA_PALETTES: LavaPalette[] = [
  { sky: ['#1B0F2B', '#3A1B3E', '#6B2A3C', '#C24A3C'], rock: '#2D1838', rock2: '#40224A', top: '#5A3359', lava: ['#FF7A3C', '#FF4D45', '#8F1E3A'], glow: 'rgba(255,120,70,0.5)', far: '#2A1538' },
];

function jaggedBackground(ctx: CanvasRenderingContext2D, W: number, H: number, baseY: number, amp: number, color: string, seed: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  let x = 0;
  let i = 0;
  while (x < W) {
    x += 70;
    const y = baseY - Math.abs(Math.sin(i * 1.7 + seed) * amp) - 20;
    ctx.lineTo(x, y);
    ctx.lineTo(x + 30, y + 40 + (i % 3) * 20);
    i++;
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  void H;
}

export function drawLavaCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const pal = LAVA_PALETTES[0];
  paintSky(ctx, W, H, [
    [0, pal.sky[0]], [0.35, pal.sky[1]], [0.68, pal.sky[2]], [0.92, pal.sky[3]],
  ]);
  const glow = ctx.createRadialGradient(W * 0.5, H * 1.1, 10, W * 0.5, H * 1.1, H);
  glow.addColorStop(0, pal.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  jaggedBackground(ctx, W, H, H * 0.62, H * 0.18, '#2A1538', 4);
  jaggedBackground(ctx, W, H, H * 0.78, H * 0.12, '#3D1F43', 9);
  // stones
  const stones = [
    [W * 0.1, H * 0.78, W * 0.26],
    [W * 0.4, H * 0.62, W * 0.3],
    [W * 0.73, H * 0.7, W * 0.28],
  ];
  for (const [x, y, w] of stones) {
    ctx.fillStyle = '#40224A';
    ctx.strokeStyle = '#160B20';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, 18, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5A3359';
    ctx.beginPath();
    ctx.ellipse(x, y - 3, w * 0.46, 13, 0, 0, TAU);
    ctx.fill();
  }
  drawCrystal(ctx, W * 0.2, H * 0.48, 18, '#7BE0C3', 0.4);
  drawCrystal(ctx, W * 0.86, H * 0.52, 14, '#FFD166', 0.4);
  // lava
  const y = H * 0.88;
  const g = ctx.createLinearGradient(0, y - 20, 0, H);
  g.addColorStop(0, pal.lava[0]);
  g.addColorStop(0.4, pal.lava[1]);
  g.addColorStop(1, pal.lava[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, y);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.03 + t) * 4);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  drawKid(ctx, { x: W * 0.4, footY: H * 0.62, height: H * 0.3, t, air: 0.5, armsUp: true, palette: undefined });
  // embers
  for (let i = 0; i < 16; i++) {
    const x = ((i * 97 + t * 20) % W);
    const yy = H * 0.35 + ((i * 53) % (H * 0.5));
    ctx.fillStyle = withAlpha(i % 2 ? '#FFD166' : '#FF7A5C', 0.7);
    ctx.beginPath();
    ctx.arc(x, yy, 1.5 + (i % 3), 0, TAU);
    ctx.fill();
  }
  // glow rim
  ctx.strokeStyle = 'rgba(255,209,102,0.25)';
  ctx.lineWidth = 20;
  ctx.strokeRect(-10, -10, W + 20, H + 20);
}
