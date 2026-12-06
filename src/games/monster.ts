import { TAU, clamp, damp, lerp, randRange, rr, withAlpha, starPath, heartPath } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { drawKid, drawMonster } from '../art/characters';
import { drawBird } from '../art/characters';
import { drawCloud, hill, sunDisc } from '../art/scenery';

const META = GAME_META.monster;

type Kind = 'rock' | 'branch' | 'berry' | 'heart';
interface Obstacle {
  kind: Kind;
  x: number;
  baseY: number;
  size: number;
  hit: boolean;
  taken: boolean;
  bob: number;
  lane: number;
}

export class MonsterGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private rng = mulberry32(731);
  private t = 0;
  private speed = 280;
  private speedSmooth = 280;
  private distance = 0;
  private goal = 600;
  private lead = 60;
  private running = 0;
  private jumpT = -1;
  private jumpDur = 0.72;
  private crouch = 0;
  private obstacles: Obstacle[] = [];
  private spawnAt = 1.4;
  private berries = 0;
  private combo = 0;
  private comboAt = 0;
  private hug = 0;
  private done = 0;
  private finished = false;
  private dustAt = 0;
  private hintStage = 0;
  private monsterMood: 'chase' | 'happy' | 'tickle' = 'chase';
  private playerPhase = 0;
  private milestone = 0;
  private scoreTick = 0;

  start(host: GameHost) {
    this.host = host;
    this.rng = mulberry32(731 + Math.floor(Math.random() * 100));
    this.goal = Math.max(180, Math.round(600 * host.lengthScale));
    host.setSong('monster');
    host.setProgress(0, `0 / ${this.goal} m`);
    host.setHint('Run in place to race Grumble', 'run', 8);
    host.setCombo(0);
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    if (this.done > 0) {
      this.done += dt;
      this.monsterMood = 'happy';
      if (this.done > 1.6 && !this.finished) {
        this.finished = true;
        host.finish();
      }
      return;
    }
    this.crouch = damp(this.crouch, body.crouch ? 1 : 0, 13, dt);
    this.running = damp(this.running, Math.max(body.running, body.motion * 0.7), 5, dt);

    if (body.justJumped && this.jumpT < 0 && this.hug <= 0) {
      this.jumpT = 0;
      host.audio.sfx('jump');
      host.fx.burst(host.W * 0.3, host.H * 0.78, {
        count: 10, kind: 'dot', color: ['#B79CFF', '#FFF4DD', '#FFD166'], speed: 160, gravity: 500, life: 0.5, size: 5,
      });
    }
    if (this.jumpT >= 0) {
      this.jumpT += dt / this.jumpDur;
      if (this.jumpT >= 1) this.jumpT = -1;
    }
    const jumpLift = this.jumpT >= 0 ? Math.sin(clamp(this.jumpT) * Math.PI) * 205 : 0;

    if (this.hug > 0) {
      this.hug -= dt;
      this.speedSmooth = damp(this.speedSmooth, 0, 8, dt);
      if (this.hug <= 0) {
        this.lead = 58;
        this.monsterMood = 'chase';
        host.setPrompt();
      }
      host.setPrompt('A grumble hug!', 'shake it off and run again');
      this.updateObstacles(dt, 0);
      this.playerPhase += 0;
      return;
    }

    const wantedSpeed = 250 + this.running * 380 + (this.jumpT >= 0 ? 30 : 0);
    this.speedSmooth = damp(this.speedSmooth, wantedSpeed, 2.6, dt);
    this.speed = this.speedSmooth;
    const meters = this.speed * dt * 0.025;
    this.distance = Math.min(this.goal, this.distance + meters);
    this.playerPhase += dt * (4 + this.running * 7);

    // monster lead — a friendly chase, never a fail
    const rate = this.running > 0.3 ? 6.5 : -3.2;
    this.lead = clamp(this.lead + rate * dt - (this.crouch > 0.4 ? 0.6 * dt : 0), 0, 100);
    if (this.lead <= 0.5) this.startHug();

    // dust
    this.dustAt -= dt;
    if (this.dustAt <= 0 && this.speed > 200) {
      this.dustAt = 0.09;
      host.fx.ambient('dot', host.W * 0.3 - 30, host.H * 0.785, {
        vx: -randRange(40, 130), vy: -randRange(10, 40), color: ['#FFF4DD', '#F8E6C6'],
        size: randRange(3, 7), life: randRange(0.35, 0.7), drag: 2.5,
      });
    }

    this.spawnAt -= dt;
    if (this.spawnAt <= 0) {
      this.spawnObstacle();
      const diff = host.difficulty;
      this.spawnAt = randRange(1.35, 1.9) - diff * 0.4;
    }
    this.updateObstacles(dt, jumpLift);

    // score for distance
    if (this.distance > this.milestone + 20) {
      this.milestone += 20;
      host.addScore(8, { quiet: true });
    }
    this.scoreTick = Math.floor(this.distance);

    // combo decay
    if (this.t - this.comboAt > 2.8 && this.combo > 0) {
      this.combo = 0;
      host.setCombo(0);
    }

    host.setProgress(this.distance / this.goal, `${Math.floor(this.distance)} / ${this.goal} m`);

    // goals + hints
    if (this.hintStage === 0 && this.distance > 32) {
      this.hintStage = 1;
      host.setHint('Jump over the gumdrops', 'jump', 6);
    }
    if (this.hintStage === 1 && this.distance > 100) {
      this.hintStage = 2;
      host.setHint('Duck under the candy vines', 'duck', 6);
    }
    if (!this.obstacles.some((o) => o.kind === 'branch' && !o.hit && o.x > host.W * 0.45)) {
      host.setPrompt();
    }

    if (this.distance >= this.goal) {
      this.finishJourney();
    }
  }

  private spawnObstacle() {
    const host = this.host;
    const ground = host.H * 0.78;
    const r = this.rng();
    let kind: Kind;
    if (r < 0.4) kind = 'rock';
    else if (r < 0.7) kind = 'branch';
    else if (r < 0.955) kind = 'berry';
    else kind = 'heart';
    const x = host.W + (kind === 'rock' ? 80 : kind === 'branch' ? 170 : 60);
    let baseY = ground;
    let size = 96;
    if (kind === 'berry') baseY = ground - randRange(180, 300);
    else if (kind === 'heart') baseY = ground - randRange(220, 290);
    else if (kind === 'branch') baseY = ground - 250;
    else size = randRange(78, 108);
    this.obstacles.push({ kind, x, baseY, size, hit: false, taken: false, bob: this.rng() * 6, lane: 0 });
  }

  private updateObstacles(dt: number, jumpLift: number) {
    const host = this.host;
    const playerX = host.W * 0.3;
    const ground = host.H * 0.78;
    for (const o of this.obstacles) {
      o.x -= this.speed * dt;
      o.bob += dt;
      if (o.taken || o.hit) continue;
      const inWindow = o.x < playerX + 46 && o.x > playerX - 74;
      if (!inWindow) continue;
      if (o.kind === 'berry' || o.kind === 'heart') {
        const by = o.baseY + Math.sin(o.bob * 2.5) * 7;
        const distY = Math.abs(by - (ground - jumpLift - 90));
        if (Math.hypot(o.x - playerX, distY) < 110 || (o.kind === 'heart' && jumpLift > 20)) {
          o.taken = true;
          this.berries++;
          this.combo++;
          this.comboAt = this.t;
          host.setCombo(Math.min(9, this.combo));
          const pts = o.kind === 'heart' ? 60 : 14 + Math.min(20, this.combo * 2);
          host.addScore(pts, { x: o.x, y: by, color: o.kind === 'heart' ? '#FF7A5C' : '#FFD166', label: o.kind === 'heart' ? '+60' : `+${pts}` });
          host.audio.sfx(o.kind === 'heart' ? 'heart' : 'coin');
          host.fx.burst(o.x, by, {
            count: o.kind === 'heart' ? 16 : 9,
            kind: o.kind === 'heart' ? ['heart', 'star'] : 'star',
            color: o.kind === 'heart' ? ['#FF7A5C', '#FFD166'] : ['#FFD166', '#FF7A5C'],
            speed: 220, life: 0.8, gravity: 260, size: 10, glow: 8,
          });
          if (o.kind === 'heart') {
            this.lead = Math.min(100, this.lead + 18);
            host.popup('BERRY LOVE', o.x, by - 50, '#FF7A5C', 30);
          }
        }
        continue;
      }
      if (o.kind === 'rock') {
        if (jumpLift < 74) {
          o.hit = true;
          this.hitObstacle(o, 'bonk');
        } else if (o.x < playerX - 20) {
          this.dodgeSuccess(o, 'over the gumdrop');
        }
      } else if (o.kind === 'branch') {
        if (this.crouch < 0.5) {
          o.hit = true;
          this.hitObstacle(o, 'leafy bonk');
        } else if (o.x < playerX - 20) {
          this.dodgeSuccess(o, 'under the vine');
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.x > -260 && !(o.hit && o.x < playerX - 200));
  }

  private hitObstacle(o: Obstacle, label: string) {
    const host = this.host;
    this.combo = 0;
    host.setCombo(0);
    host.addScore(-5, { quiet: true });
    host.shake(14);
    host.audio.sfx('bonk');
    this.speedSmooth *= 0.55;
    this.lead = Math.max(0, this.lead - 16);
    host.popup(label, o.x, o.baseY - 120, '#FFB3A0', 32);
    host.fx.burst(o.x, o.baseY - 30, {
      count: 14, kind: ['dot', 'spark'], color: ['#FF7A5C', '#FFD166', '#FFF4DD'], speed: 300, gravity: 900, life: 0.8, size: 6,
    });
    if (o.kind === 'berry' || o.kind === 'heart') return;
    o.taken = true;
  }

  private dodgeSuccess(o: Obstacle, label: string) {
    const host = this.host;
    this.combo = Math.min(9, this.combo + 1);
    this.comboAt = this.t;
    host.setCombo(this.combo);
    host.addScore(5, { quiet: true });
    host.setPrompt();
    if (this.combo % 3 === 0) {
      host.popup(label, o.x, o.baseY - 160, '#7BE0C3', 30);
    }
    host.audio.sfx('whoosh', { volume: 0.4 });
  }

  private startHug() {
    if (this.hug > 0) return;
    this.hug = 1.35;
    this.lead = 0;
    this.combo = 0;
    this.host.setCombo(0);
    this.monsterMood = 'tickle';
    this.host.audio.sfx('giggle');
    this.host.audio.sfx('roar', { volume: 0.4, pitch: 1.4 });
    this.host.popup('HUG ATTACK!', this.host.W * 0.3, this.host.H * 0.45, '#FF7A5C', 44);
    const x = this.host.W * 0.3 - 80;
    const y = this.host.H * 0.72;
    this.host.fx.burst(x, y, { count: 12, kind: 'heart', color: ['#FF7A5C', '#F04F78', '#FFD166'], speed: 220, life: 1.2, gravity: -40, size: 14 });
    this.host.shake(8);
  }

  private finishJourney() {
    if (this.done > 0) return;
    this.done = 0.001;
    this.monsterMood = 'happy';
    this.host.audio.sfx('success');
    this.host.setProgress(1, `${this.goal} / ${this.goal} m`);
    this.host.setPrompt('Picnic time!', 'Grumble was only ever after a hug');
    const x = this.host.W * 0.3;
    const y = this.host.H * 0.6;
    this.host.fx.burst(x, y, { count: 60, kind: ['confetti', 'star', 'heart', 'dot'], color: ['#FFD166', '#FF7A5C', '#7BE0C3', '#B79CFF', '#FFF4DD'], speed: 460, life: 1.8, gravity: 280, size: 10, glow: 8 });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const ground = H * 0.78;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#FFD9A6');
    sky.addColorStop(0.32, '#FFC1B4');
    sky.addColorStop(0.62, '#C99AD6');
    sky.addColorStop(1, '#6D4C93');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    sunDisc(ctx, W * 0.76, H * 0.2, H * 0.11, '#FFE9A8', 0.5);
    drawCloud(ctx, W * 0.06, H * 0.16, W * 0.2, 46, '#FFF4DD', 0.55, 2);
    drawCloud(ctx, W * 0.6, H * 0.1, W * 0.16, 34, '#FFE8E2', 0.4, 7);
    drawCloud(ctx, W * 0.86, H * 0.32, W * 0.2, 40, '#FFD9E2', 0.35, 4);
    // distant mountains
    hill(ctx, W, H, H * 0.55, 26, '#B47FB8', 1.2, this.t, 2, 0.0026, 32);
    hill(ctx, W, H, H * 0.62, 32, '#8B5C9C', 3.4, this.t, 4, 0.003, 28);
    // candy trees + lollipops
    this.drawCandyForest(ctx, W, H, ground);
    // ground
    const gg = ctx.createLinearGradient(0, ground, 0, H);
    gg.addColorStop(0, '#7BE0C3');
    gg.addColorStop(0.2, '#4FC9A8');
    gg.addColorStop(0.6, '#2E9B86');
    gg.addColorStop(1, '#1F6B64');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, ground + Math.sin(this.t * 1.4) * 2);
    for (let x = 0; x <= W; x += 24) {
      ctx.lineTo(x, ground + Math.sin(x * 0.01 + this.t * 1.3) * 3);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // path
    ctx.fillStyle = withAlpha('#FFE0B8', 0.32);
    ctx.beginPath();
    ctx.moveTo(0, ground + 16);
    for (let x = 0; x <= W; x += 40) {
      ctx.lineTo(x, ground + 18 + Math.sin(x * 0.006) * 10);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // flowers
    for (let i = 0; i < 12; i++) {
      const x = ((i * 271 + 90) % W) - 0;
      const y = ground + 50 + (i % 3) * 36;
      this.drawFlower(ctx, x, y, 8 + (i % 3) * 3, i % 2 === 0, this.t + i);
    }

    const playerX = W * 0.3;
    // monster
    const monsterX = playerX - (86 + (this.lead / 100) * 120);
    const monsterSize = 190;
    const monsterRun = this.hug > 0 ? 0 : 0.6 + this.running * 0.4;
    drawMonster(ctx, monsterX, ground + 4, monsterSize, this.t, {
      mood: this.monsterMood,
      flip: false,
      run: monsterRun,
    });
    if (this.hug > 0) {
      // hug arm streaks + hearts
      for (let i = 0; i < 4; i++) {
        const hx = lerp(monsterX + 50, playerX - 6, i / 3);
        const hy = ground - 110 + Math.sin(this.t * 8 + i) * 18;
        ctx.fillStyle = withAlpha('#FF7A5C', 0.5);
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, TAU);
        ctx.fill();
      }
    }

    // obstacles
    for (const o of this.obstacles) {
      if (o.taken) continue;
      this.drawObstacle(ctx, o, host);
    }

    // player
    const jumpLift = this.jumpT >= 0 ? Math.sin(clamp(this.jumpT) * Math.PI) * 205 : 0;
    const footY = ground - jumpLift;
    ctx.save();
    if (jumpLift < 10) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#1E1233';
      ctx.beginPath();
      ctx.ellipse(playerX + 8, ground + 4, 34, 9, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const live = host.camera.active && host.body.present
      ? host.camera.drawCutout(ctx, host.body.pose, playerX, footY, 205, {
          glowColor: '#FF7A5C', glow: 28, slot: 0,
        })
      : false;
    if (!live) {
      drawKid(ctx, {
        x: playerX,
        footY,
        height: 195,
        t: this.t,
        run: this.hug > 0 ? 0 : 0.4 + this.running * 0.7,
        runPhase: this.playerPhase,
        air: jumpLift / 205,
        crouch: this.crouch,
        lean: 0,
        glow: 0.55,
      });
    }
    ctx.restore();

    // finish picnic flag
    if (this.distance > this.goal * 0.92) {
      const flagX = W * 0.72 + (this.goal - this.distance) * 46;
      this.drawPicnic(ctx, flagX, ground);
    }

    // vignette-ish ground shadow
    const fg = ctx.createLinearGradient(0, H * 0.86, 0, H);
    fg.addColorStop(0, 'rgba(23,16,41,0)');
    fg.addColorStop(1, 'rgba(23,16,41,0.35)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, H * 0.86, W, H * 0.14);

    // speed streaks
    if (this.running > 0.4) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = '#FFF4DD';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const y = H * 0.4 + Math.random() * H * 0.3;
        ctx.beginPath();
        ctx.moveTo(W * 0.4 + Math.random() * W * 0.55, y);
        ctx.lineTo(W * 0.45 + Math.random() * W * 0.55, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle, host: GameHost) {
    const ground = host.H * 0.78;
    if (o.kind === 'rock') {
      const w = o.size;
      ctx.save();
      ctx.translate(o.x, ground + 4);
      // shadow
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#1E1233';
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.55, 8, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      // gumdrop
      const g = ctx.createLinearGradient(0, -w * 0.8, 0, 0);
      g.addColorStop(0, '#B79CFF');
      g.addColorStop(1, '#7C51B3');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#3A1F4E';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-w * 0.52, 0);
      ctx.bezierCurveTo(-w * 0.6, -w * 0.7, -w * 0.2, -w * 0.9, 0, -w * 0.9);
      ctx.bezierCurveTo(w * 0.25, -w * 0.9, w * 0.6, -w * 0.68, w * 0.52, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // sugar
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = withAlpha('#FFF4DD', 0.55);
        ctx.beginPath();
        ctx.arc(Math.sin(i * 3 + o.bob) * w * 0.35, -w * 0.5 + Math.cos(i * 2) * w * 0.25, 2.2, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = withAlpha('#FFD166', 0.9);
      starPath(ctx, 0, -w * 0.58, 4, 8, 3, o.bob);
      ctx.fill();
      ctx.restore();
      // jump hint arrow
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(o.x, ground - 6, w * 0.9, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (o.kind === 'branch') {
      const top = ground - 250;
      ctx.save();
      ctx.strokeStyle = '#4A2A63';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(o.x - 180, top - 20);
      ctx.quadraticCurveTo(o.x - 20, top + 54, o.x + 130, top + 10);
      ctx.stroke();
      ctx.strokeStyle = '#7BE0C3';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(o.x - 180, top - 20);
      ctx.quadraticCurveTo(o.x - 20, top + 54, o.x + 130, top + 10);
      ctx.stroke();
      // leaves
      for (let i = 0; i < 6; i++) {
        const lx = o.x - 150 + i * 58;
        const ly = top + 10 + Math.sin(i * 1.4) * 26;
        ctx.fillStyle = i % 2 ? '#2E9B86' : '#4FC9A8';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 30, 13, -0.5 + Math.sin(this.t + i) * 0.05, 0, TAU);
        ctx.fill();
      }
      // candy berries
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#FF7A5C';
        ctx.beginPath();
        ctx.arc(o.x - 60 + i * 55, top + 48 + (i % 2) * 14, 8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // duck hint
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(o.x, top + 84);
      ctx.lineTo(o.x, top + 130);
      ctx.moveTo(o.x - 12, top + 118);
      ctx.lineTo(o.x, top + 130);
      ctx.lineTo(o.x + 12, top + 118);
      ctx.stroke();
      ctx.restore();
    } else if (o.kind === 'berry') {
      const by = o.baseY + Math.sin(o.bob * 2.5) * 7;
      ctx.save();
      ctx.translate(o.x, by);
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = 22;
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + o.bob;
        ctx.fillStyle = i === 1 ? '#FF7A5C' : '#FFD166';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 18, Math.sin(a) * 9, 11 - i * 1.5, 0, TAU);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2E9B86';
      ctx.beginPath();
      ctx.ellipse(0, -18, 13, 6, -0.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else {
      const by = o.baseY + Math.sin(o.bob * 2.1) * 9;
      ctx.save();
      ctx.translate(o.x, by);
      ctx.shadowColor = '#FF7A5C';
      ctx.shadowBlur = 30;
      heartPath(ctx, 0, 0, 44);
      ctx.fillStyle = '#FF7A5C';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = withAlpha('#FFF4DD', 0.8);
      heartPath(ctx, -6, -4, 14);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawCandyForest(ctx: CanvasRenderingContext2D, W: number, H: number, ground: number) {
    for (let i = 0; i < 6; i++) {
      const x = ((i * 337 + 140) % (W + 300)) - 100;
      const y = ground - 40 - (i % 3) * 18;
      const s = 0.75 + (i % 3) * 0.16;
      // trunk
      ctx.strokeStyle = '#7A4A63';
      ctx.lineWidth = 16 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 12, y - 70 * s, x + 10, y - 130 * s);
      ctx.stroke();
      // lollipop canopy
      const cx = x + 10;
      const cy = y - 150 * s;
      const r = 55 * s;
      ctx.fillStyle = i % 2 ? '#FFB3C7' : '#FFD166';
      ctx.strokeStyle = '#3A1F4E';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 4, 0, TAU);
      ctx.clip();
      ctx.strokeStyle = withAlpha('#FFF4DD', 0.65);
      ctx.lineWidth = 8 * s;
      for (let k = -3; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(cx - r, cy + k * 16 * s - r);
        ctx.lineTo(cx + r, cy + k * 16 * s + r);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = withAlpha('#FFF4DD', 0.35);
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.3, cy - r * 0.35, r * 0.26, r * 0.14, -0.6, 0, TAU);
      ctx.fill();
    }
    // tiny birds
    drawBird(ctx, W * 0.2, H * 0.18, 12, this.t, '#7A4A63');
    drawBird(ctx, W * 0.28, H * 0.14, 9, this.t + 1, '#7A4A63');
  }

  private drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, warm: boolean, t: number) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 1.3) * 2);
    ctx.strokeStyle = '#1F6B64';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * 2.2);
    ctx.stroke();
    ctx.fillStyle = warm ? '#FFD166' : '#FFB3C7';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.7, -r * 2.2 + Math.sin(a) * r * 0.7, r * 0.6, r * 0.36, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#FFF4DD';
    ctx.beginPath();
    ctx.arc(0, -r * 2.2, r * 0.36, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  get debug(): Record<string, number> {
    return { distance: Math.round(this.distance), lead: Math.round(this.lead), berries: this.berries, obstacles: this.obstacles.length, hug: this.hug };
  }

  private drawPicnic(ctx: CanvasRenderingContext2D, x: number, ground: number) {
    ctx.save();
    ctx.translate(x, ground - 6);
    // blanket
    ctx.fillStyle = '#FF7A5C';
    ctx.strokeStyle = '#3A1F4E';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-100, 0);
    ctx.lineTo(100, 0);
    ctx.lineTo(80, 22);
    ctx.lineTo(-80, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = withAlpha('#FFF4DD', 0.6);
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(i * 26, 10, 6, 0, TAU);
      ctx.fill();
    }
    // basket
    ctx.fillStyle = '#C79227';
    ctx.strokeStyle = '#3A1F4E';
    ctx.lineWidth = 4;
    rr(ctx, -30, -56, 60, 42, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#7A4A63';
    ctx.beginPath();
    ctx.arc(0, -56, 26, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, -50, 6, 0, TAU);
    ctx.fill();
    // flag
    ctx.strokeStyle = '#3A1F4E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, -10);
    ctx.lineTo(64, -100);
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(64, -100);
    ctx.lineTo(115, -86);
    ctx.lineTo(64, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawMonsterCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const ground = H * 0.78;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#FFD9A6');
  sky.addColorStop(0.36, '#FFC1B4');
  sky.addColorStop(0.68, '#C99AD6');
  sky.addColorStop(1, '#6D4C93');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  sunDisc(ctx, W * 0.75, H * 0.24, H * 0.13, '#FFE9A8', 0.5);
  drawCloud(ctx, W * 0.06, H * 0.16, W * 0.24, H * 0.09, '#FFF4DD', 0.5, 2);
  hill(ctx, W, H, H * 0.58, H * 0.05, '#B47FB8', 1.2, t * 0.2, 1, 0.0026, 32);
  hill(ctx, W, H, H * 0.66, H * 0.06, '#8B5C9C', 3.4, t * 0.2, 1, 0.003, 28);
  const gg = ctx.createLinearGradient(0, ground, 0, H);
  gg.addColorStop(0, '#7BE0C3');
  gg.addColorStop(0.5, '#3CB79C');
  gg.addColorStop(1, '#1F6B64');
  ctx.fillStyle = gg;
  ctx.fillRect(0, ground, W, H - ground);
  // candy trees
  for (const [x, s] of [
    [W * 0.12, 0.8],
    [W * 0.85, 0.7],
  ] as const) {
    ctx.strokeStyle = '#7A4A63';
    ctx.lineWidth = 13 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, ground);
    ctx.lineTo(x, ground - 90 * s);
    ctx.stroke();
    ctx.fillStyle = '#FFB3C7';
    ctx.strokeStyle = '#3A1F4E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, ground - 105 * s, 50 * s, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  drawMonster(ctx, W * 0.26, ground + 4, H * 0.4, t, { mood: 'chase', run: 0.8 });
  drawKid(ctx, {
    x: W * 0.56, footY: ground, height: H * 0.42, t, run: 1, runPhase: t * 9, armsUp: false, glow: 0.5,
  });
  // berries
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 1 ? '#FF7A5C' : '#FFD166';
    ctx.beginPath();
    ctx.arc(W * 0.73 + i * 22, H * 0.44 + Math.sin(t + i) * 6, 9, 0, TAU);
    ctx.fill();
  }
}
