import { TAU, clamp, damp, randRange, withAlpha, starPath, leafPath } from '../core/util';
import { mulberry32 } from '../core/rng';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import { drawKid, drawOwl } from '../art/characters';
import { drawStarfield, hill, paintSky, drawLantern } from '../art/scenery';

const META = GAME_META.ninja;

type Kind = 'star' | 'branch' | 'lantern' | 'swipe';
interface Wave {
  kind: Kind;
  x: number;
  y: number;
  state: 'incoming' | 'resolved' | 'missed' | 'grabbed';
  bob: number;
  spin: number;
  cue: number;
}

const BASE_TOTAL = 20;

export class NinjaGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private rng = mulberry32(8862);
  private total = BASE_TOTAL;
  private t = 0;
  private playerX = 0;
  private groundY = 0;
  private waves: Wave[] = [];
  private spawned = 0;
  private resolved = 0;
  private combo = 0;
  private comboAt = 0;
  private spawnAt = 1.6;
  private speed = 480;
  private currentBody: BodyState | null = null;
  private jumpLift = 0;
  private jumpT = -1;
  private crouch = 0;
  private lean = 0;
  private stumble = 0;
  private senseiThrow = 0;
  private senseiNod = 0;
  private done = 0;
  private finished = false;
  private hintSeen = new Set<Kind>();
  private sequence: Kind[] = [];
  private gong = 0;
  private lastPrompt = '';
  private lanterns: Array<{ x: number; y: number; phase: number; color: string }> = [];
  private bamboo: Array<{ x: number; h: number; sw: number }> = [];

  start(host: GameHost) {
    this.host = host;
    this.rng = mulberry32(8862 + Math.floor(Math.random() * 99));
    this.playerX = host.W * 0.32;
    this.groundY = host.H * 0.8;
    for (let i = 0; i < 8; i++) {
      this.lanterns.push({
        x: host.W * (0.08 + i * 0.12), y: host.H * (0.12 + (i % 3) * 0.04),
        phase: this.rng() * TAU, color: ['#FF8A5B', '#FFD166', '#FFB3C7'][i % 3],
      });
    }
    for (let i = 0; i < 10; i++) {
      this.bamboo.push({ x: host.W * (0.02 + i * 0.11), h: host.H * (0.45 + this.rng() * 0.2), sw: this.rng() * 2 });
    }
    this.buildSequence();
    this.total = Math.max(6, Math.round(BASE_TOTAL * host.lengthScale));
    host.setSong('ninja');
    host.setProgress(0, `0 / ${this.total} waves`);
    host.setHint('Watch Sensei Owl. Jump, duck, reach and lean!', 'jump', 9);
    host.setCombo(0);
  }

  private buildSequence() {
    const base: Kind[] = ['star', 'branch', 'lantern', 'swipe'];
    this.sequence = base.slice();
    while (this.sequence.length < this.total) {
      const last = this.sequence[this.sequence.length - 1];
      const last2 = this.sequence[this.sequence.length - 2];
      let k: Kind = base[Math.floor(this.rng() * base.length)];
      if (k === last || (k === last2 && this.rng() < 0.5)) {
        k = base[(base.indexOf(k) + 1) % base.length];
      }
      this.sequence.push(k);
    }
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.currentBody = body;
    this.crouch = damp(this.crouch, body.crouch ? 1 : 0, 14, dt);
    this.lean = damp(this.lean, body.lean, 8, dt);
    if (body.justJumped && this.jumpT < 0) {
      this.jumpT = 0;
      host.audio.sfx('jump');
    }
    if (this.jumpT >= 0) {
      this.jumpT += dt / 0.76;
      if (this.jumpT >= 1) this.jumpT = -1;
    }
    this.jumpLift = this.jumpT >= 0 ? Math.sin(clamp(this.jumpT) * Math.PI) * 175 : 0;
    this.stumble = Math.max(0, this.stumble - dt * 2.4);
    this.senseiThrow = Math.max(0, this.senseiThrow - dt * 1.6);
    this.senseiNod = Math.max(0, this.senseiNod - dt * 1.8);
    this.gong = Math.max(0, this.gong - dt);

    if (this.done > 0) {
      this.done += dt;
      if (this.done > 2 && !this.finished) {
        this.finished = true;
        host.finish();
      }
      return;
    }

    this.speed = 460 + host.difficulty * 140;
    if (this.spawned < this.total) {
      this.spawnAt -= dt;
      const active = this.waves.some((w) => w.state === 'incoming');
      if (this.spawnAt <= 0 && !active) {
        this.spawnWave();
        this.spawnAt = Math.max(0.8, 1.8 - host.difficulty * 0.4) + (this.spawned % 4 === 0 ? 0.35 : 0);
      }
    }

    let cuePrompt = '';
    for (const w of this.waves) {
      w.x -= this.speed * dt;
      w.bob += dt;
      w.cue = clamp((this.playerX + host.W * 0.42 - w.x) / (host.W * 0.12));
      if (w.state === 'incoming') {
        const correct = this.isCorrect(w.kind, body);
        if (w.x < this.playerX + host.W * 0.16 && w.x > this.playerX - 20) {
          if (correct) this.resolveWave(w, true);
        }
        if (w.state === 'incoming' && w.x < this.playerX - 55) {
          this.resolveWave(w, false);
        }
        if (w.state === 'incoming' && w.x < this.playerX + host.W * 0.5) {
          cuePrompt = this.promptFor(w.kind);
          if (!this.hintSeen.has(w.kind)) {
            this.hintSeen.add(w.kind);
            this.showHint(w.kind);
          }
        }
      }
    }
    this.waves = this.waves.filter((w) => w.state === 'incoming' || w.x > this.playerX - host.W * 0.16);
    // the row above removes resolved waves quickly; re-add a fade marker for rendering
    if (cuePrompt && cuePrompt !== this.lastPrompt) {
      this.lastPrompt = cuePrompt;
      host.setPrompt(cuePrompt, this.subFor(cuePrompt));
    } else if (!cuePrompt && this.lastPrompt && this.spawned < this.total) {
      this.lastPrompt = '';
      host.setPrompt();
    }

    if (this.t - this.comboAt > 4 && this.combo > 0) {
      this.combo = 0;
      host.setCombo(0);
    }

    // ambient fireflies / leaves
    if (Math.random() < 0.35 && !host.reducedMotion) {
      host.fx.ambient('dot', randRange(0, host.W), randRange(host.H * 0.3, host.H * 0.7), {
        vx: randRange(-10, 10), vy: randRange(-16, 2), color: ['#FFD166', '#FFF4DD', '#B79CFF'], size: randRange(1.5, 3), life: randRange(2, 4), glow: 10,
      });
    }

    host.setProgress(this.resolved / this.total, `${this.resolved} / ${this.total} waves`);

    if (this.spawned >= this.total && this.waves.every((w) => w.state !== 'incoming') && this.resolved >= this.total) {
      this.finishDojo();
    }
  }

  private isCorrect(kind: Kind, body: BodyState): boolean {
    switch (kind) {
      case 'star':
        return this.jumpLift > 42 || body.jump;
      case 'branch':
        return this.crouch > 0.45;
      case 'lantern':
        return body.armsUp || body.reach;
      case 'swipe':
        return this.lean < -0.22;
    }
  }

  private promptFor(kind: Kind) {
    return kind === 'star' ? 'JUMP!' : kind === 'branch' ? 'DUCK!' : kind === 'lantern' ? 'REACH UP!' : 'LEAN LEFT!';
  }

  private subFor(prompt: string) {
    return prompt === 'JUMP!' ? 'clear the rolling star' : prompt === 'DUCK!' ? 'under the bamboo' : prompt === 'REACH UP!' ? 'catch the lantern' : 'ride the wind';
  }

  private showHint(kind: Kind) {
    const host = this.host;
    if (kind === 'star') host.setHint('Jump over the rolling stars', 'jump', 5);
    if (kind === 'branch') host.setHint('Duck under the bamboo', 'duck', 5);
    if (kind === 'lantern') host.setHint('Reach up to catch the glowing lantern', 'reach', 5);
    if (kind === 'swipe') host.setHint('Lean left with the wind', 'lean', 5);
  }

  private spawnWave() {
    const kind = this.sequence[this.spawned];
    const host = this.host;
    const y = kind === 'star' ? this.groundY - 22 : kind === 'branch' ? this.groundY - 210 : kind === 'lantern' ? this.groundY - 330 : this.groundY - 150;
    this.waves.push({ kind, x: host.W + 120, y, state: 'incoming', bob: this.rng() * 6, spin: 0, cue: 0 });
    this.spawned++;
    this.senseiThrow = 1;
    host.audio.sfx(kind === 'lantern' ? 'sparkle' : kind === 'swipe' ? 'whoosh' : 'shuriken', { volume: 0.7 });
    host.fx.burst(host.W * 0.82, y, {
      count: 6, kind: 'dot', color: ['#FFD166', '#B79CFF'], speed: 100, life: 0.4, gravity: 100, size: 3,
    });
  }

  private resolveWave(w: Wave, success: boolean) {
    const host = this.host;
    if (w.state !== 'incoming') return;
    w.state = success ? 'resolved' : 'missed';
    this.resolved++;
    if (success) {
      this.combo++;
      this.comboAt = this.t;
      host.setCombo(this.combo);
      const base = w.kind === 'lantern' ? 45 : 25;
      const pts = base + Math.min(36, this.combo * 3);
      host.addScore(pts, { x: this.playerX, y: this.groundY - 160, color: '#FFD166', label: `+${pts}` });
      host.audio.sfx(w.kind === 'lantern' ? 'coin' : w.kind === 'swipe' ? 'whoosh' : 'sparkle');
      if (w.kind === 'lantern') {
        host.audio.sfx('star', { volume: 0.6 });
        host.fx.burst(w.x, w.y, { count: 18, kind: ['star', 'dot'], color: ['#FFD166', '#FFF4DD'], speed: 240, life: 1, gravity: 80, size: 10, glow: 12 });
        host.popup('LIGHT CAUGHT', w.x, w.y - 40, '#FFD166', 28);
      } else {
        host.fx.burst(w.x, w.y, { count: 14, kind: ['spark', 'dot', 'petal'], color: ['#FFD166', '#7BE0C3', '#B79CFF'], speed: 280, life: 0.8, gravity: 260, size: 7, glow: 6 });
      }
      this.senseiNod = 1;
    } else {
      this.combo = 0;
      host.setCombo(0);
      this.stumble = 1;
      host.shake(11);
      host.audio.sfx('bonk');
      host.popup('bonk!', this.playerX, this.groundY - 220, '#FFB3A0', 30);
      host.fx.burst(w.x, w.y, { count: 12, kind: ['dot', 'star'], color: ['#FFB3A0', '#FFF4DD'], speed: 260, life: 0.8, gravity: 400, size: 8 });
    }
    if (this.resolved >= this.total) {
      this.finishDojo();
    }
  }

  private finishDojo() {
    if (this.done > 0) return;
    this.done = 0.001;
    this.gong = 1;
    this.host.audio.sfx('success');
    this.host.setProgress(1, `${this.total} / ${this.total} waves`);
    this.host.setPrompt('Sensei bows to you', 'a true wall ninja');
    this.host.audio.sfx('drum', { volume: 1.2 });
    for (let i = 0; i < 3; i++) {
      this.host.fx.burst(this.host.W * (0.25 + i * 0.25), this.host.H * (0.25 + (i % 2) * 0.12), {
        count: 28, kind: ['star', 'spark', 'dot'], color: ['#FFD166', '#FF8A5B', '#B79CFF', '#7BE0C3'],
        speed: 380, life: 1.6, gravity: 90, size: 9, glow: 12,
      });
    }
    this.host.fx.burst(this.host.W * 0.5, this.host.H * 0.4, {
      count: 40, kind: ['confetti', 'star'], color: ['#FFD166', '#FF7A5C', '#7BE0C3', '#B79CFF'], speed: 460, life: 2, gravity: 200, size: 10,
    });
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const ground = this.groundY;
    paintSky(ctx, W, H, [[0, '#0B0B24'], [0.35, '#191239'], [0.7, '#2B1B52'], [1, '#201237']]);
    drawStarfield(ctx, W, H, 60, 19, this.t, H * 0.7);
    // moon
    ctx.save();
    ctx.shadowColor = '#FFF4DD';
    ctx.shadowBlur = 40;
    ctx.fillStyle = '#FFF4DD';
    ctx.beginPath();
    ctx.arc(W * 0.78, H * 0.2, H * 0.1, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = withAlpha('#E8D4B4', 0.4);
    ctx.beginPath();
    ctx.arc(W * 0.75, H * 0.17, H * 0.02, 0, TAU);
    ctx.arc(W * 0.81, H * 0.23, H * 0.03, 0, TAU);
    ctx.fill();
    ctx.restore();
    // mountains
    hill(ctx, W, H, H * 0.58, 30, '#1C1338', 2.1, this.t, 1, 0.0024, 34);
    hill(ctx, W, H, H * 0.66, 24, '#241843', 5.7, this.t, 2, 0.003, 30);
    // bamboo forest
    for (const b of this.bamboo) {
      const sway = Math.sin(this.t * 0.6 + b.sw) * 10;
      const x = b.x;
      ctx.strokeStyle = '#101C2A';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.quadraticCurveTo(x + sway * 0.4, ground - b.h * 0.55, x + sway, ground - b.h);
      ctx.stroke();
      ctx.strokeStyle = withAlpha('#7BE0C3', 0.18);
      ctx.lineWidth = 3;
      for (let i = 1; i < 4; i++) {
        const yy = ground - (b.h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(x - 6, yy);
        ctx.lineTo(x + 6, yy);
        ctx.stroke();
      }
      // leaves
      for (let i = 0; i < 4; i++) {
        const lx = x + sway + Math.sin(i * 2 + b.sw) * 26;
        const ly = ground - b.h * (0.55 + i * 0.1);
        leafPath(ctx, lx, ly, 34, 12, -0.4 + Math.sin(this.t + i) * 0.06);
        ctx.fillStyle = 'rgba(20,40,40,0.65)';
        ctx.fill();
      }
    }
    // torii gate
    this.drawTorii(ctx, W * 0.87, ground, H * 0.34);
    // lanterns
    for (const l of this.lanterns) {
      ctx.strokeStyle = 'rgba(255,244,221,0.15)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(l.x, 0);
      ctx.quadraticCurveTo(l.x + 10, l.y - 30, l.x, l.y - 18);
      ctx.stroke();
      drawLantern(ctx, l.x, l.y, 24, l.color, l.color, this.t + l.phase);
    }
    // ground dojo deck
    const g = ctx.createLinearGradient(0, ground, 0, H);
    g.addColorStop(0, '#2D1C3E');
    g.addColorStop(1, '#160D22');
    ctx.fillStyle = g;
    ctx.fillRect(0, ground, W, H - ground);
    ctx.strokeStyle = withAlpha('#FFD166', 0.2);
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = ground + (H - ground) * (i / 10);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const x = (i / 8) * W;
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.lineTo(x - W * 0.06, H);
      ctx.stroke();
    }
    ctx.strokeStyle = withAlpha('#FFD166', 0.4);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, ground);
    ctx.lineTo(W, ground);
    ctx.stroke();

    // sensei owl
    drawOwl(ctx, W * 0.82, ground + 2, H * 0.16, this.t, Math.sin(this.t * 1.3) > 0.97);
    // sensei's folding fan
    {
      const throwK = this.senseiThrow;
      ctx.save();
      ctx.translate(W * 0.82 - 84, ground - H * 0.1);
      ctx.rotate(-0.6 - throwK * 0.9);
      const r = H * 0.075;
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = '#2A1538';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -1.05, 1.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(42,21,56,0.45)';
      ctx.lineWidth = 2;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(i * 0.3) * r, Math.sin(i * 0.3) * r);
        ctx.stroke();
      }
      ctx.fillStyle = '#FF7A5C';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // waves / incoming
    for (const w of this.waves) {
      if (w.state !== 'incoming') continue;
      this.drawWave(ctx, w, host);
    }

    // player
    const px = this.playerX + (this.stumble > 0 ? Math.sin(this.stumble * 30) * 10 : 0) + this.lean * 16;
    const footY = ground - this.jumpLift;
    ctx.save();
    if (this.jumpLift < 10) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#0B0715';
      ctx.beginPath();
      ctx.ellipse(px + 4, ground + 4, 34, 9, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const live = host.camera.active && host.body.present
      ? host.camera.drawCutout(ctx, host.body.pose, px, footY, H * 0.245, {
          glowColor: '#B79CFF', glow: 28, slot: 0, lean: this.lean * 0.08,
        })
      : false;
    if (!live) {
      drawKid(ctx, {
        x: px,
        footY,
        height: H * 0.22,
        t: this.t,
        run: 0.2,
        runPhase: this.t * 2,
        air: this.jumpLift / 175,
        crouch: this.crouch,
        lean: this.lean,
        armsUp: this.currentBody?.armsUp ?? false,
        armsWide: this.currentBody?.armsWide ?? false,
        glow: 0.55,
        palette: undefined,
      });
    }
    ctx.restore();

    // gong waves
    if (this.gong > 0) {
      ctx.save();
      ctx.globalAlpha = this.gong * 0.5;
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(W * 0.78, H * 0.2, (1 - this.gong) * W * 0.4 + i * 60, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    // foreground grass
    for (let i = 0; i < 20; i++) {
      const x = (i / 20) * W;
      ctx.strokeStyle = 'rgba(10,20,30,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.quadraticCurveTo(x + 10, H - 26, x + 4 + Math.sin(this.t + i) * 6, H - 48);
      ctx.stroke();
    }
  }

  get debug(): Record<string, string | number> {
    const active = this.waves.find((w) => w.state === 'incoming');
    return { spawned: this.spawned, resolved: this.resolved, combo: this.combo, wave: active?.kind ?? 'none', waveX: active ? Math.round(active.x) : 0 };
  }

  private drawTorii(ctx: CanvasRenderingContext2D, x: number, ground: number, h: number) {
    ctx.save();
    ctx.strokeStyle = '#8C2A55';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 70, ground);
    ctx.lineTo(x - 56, ground - h);
    ctx.moveTo(x + 70, ground);
    ctx.lineTo(x + 56, ground - h);
    ctx.stroke();
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(x - 110, ground - h + 18);
    ctx.quadraticCurveTo(x, ground - h - 18, x + 110, ground - h + 18);
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x - 82, ground - h + 58);
    ctx.lineTo(x + 82, ground - h + 58);
    ctx.stroke();
    ctx.restore();
  }

  private drawWave(ctx: CanvasRenderingContext2D, w: Wave, host: GameHost) {
    const y = w.y + Math.sin(w.bob * 3) * 4;
    ctx.save();
    if (w.kind === 'star') {
      ctx.translate(w.x, y);
      ctx.rotate(this.t * 9);
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#FFD166';
      starPath(ctx, 0, 0, 4, 34, 13, 0);
      ctx.fill();
      ctx.fillStyle = '#2A1538';
      starPath(ctx, 0, 0, 4, 14, 6, 0);
      ctx.fill();
      ctx.restore();
      // dust trail
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#FFD166';
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(w.x + i * 28, y, 6 - i, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    } else if (w.kind === 'branch') {
      ctx.save();
      ctx.strokeStyle = '#2E7A5D';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w.x - 150, y - 24);
      ctx.quadraticCurveTo(w.x, y + 20, w.x + 150, y - 10);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        leafPath(ctx, w.x - 100 + i * 46, y + Math.sin(i * 1.8) * 12, 46, 16, -0.6 + i * 0.2);
        ctx.fillStyle = i % 2 ? '#3CB79C' : '#2E9B86';
        ctx.fill();
      }
      ctx.strokeStyle = '#8C2A55';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(w.x + 140, y - 20);
      ctx.lineTo(w.x + 180, y - 60);
      ctx.stroke();
      ctx.restore();
    } else if (w.kind === 'lantern') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,244,221,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w.x + 90, 0);
      ctx.quadraticCurveTo(w.x + 30, y - 120, w.x, y - 24);
      ctx.stroke();
      drawLantern(ctx, w.x, y, 42, '#FFB35C', '#FFD166', this.t);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = withAlpha('#B9F3E4', 0.25 + i * 0.04);
        ctx.lineWidth = 3;
        ctx.beginPath();
        const yy = y - 60 + i * 22;
        ctx.moveTo(w.x + 20, yy);
        ctx.bezierCurveTo(w.x - 40, yy - 10, w.x - 100, yy + 12, w.x - 180, yy - 4);
        ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {
        leafPath(ctx, w.x - i * 40 + Math.sin(this.t * 2 + i) * 20, y - 30 + i * 14, 30, 10, Math.PI + 0.4);
        ctx.fillStyle = withAlpha('#7BE0C3', 0.6);
        ctx.fill();
      }
      ctx.restore();
    }
    // cue badge
    if (w.x < host.W * 0.9 && w.state === 'incoming') {
      const alpha = clamp((host.W * 0.9 - w.x) / (host.W * 0.16));
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      const bx = w.x;
      const by = y - 110;
      ctx.fillStyle = 'rgba(23,16,41,0.65)';
      ctx.strokeStyle = withAlpha('#FFD166', 0.7);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, 34, 0, TAU);
      ctx.fill();
      ctx.stroke();
      drawCue(ctx, bx, by, 22, w.kind);
      ctx.restore();
    }
  }
}

function drawCue(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, kind: Kind) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#FFD166';
  ctx.fillStyle = '#FFD166';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'star') {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.7);
    ctx.lineTo(0, -s * 0.6);
    ctx.moveTo(-s * 0.45, -s * 0.15);
    ctx.lineTo(0, -s * 0.62);
    ctx.lineTo(s * 0.45, -s * 0.15);
    ctx.stroke();
  } else if (kind === 'branch') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.7);
    ctx.lineTo(0, s * 0.6);
    ctx.moveTo(-s * 0.45, s * 0.15);
    ctx.lineTo(0, s * 0.62);
    ctx.lineTo(s * 0.45, s * 0.15);
    ctx.stroke();
  } else if (kind === 'lantern') {
    // two arms up
    ctx.beginPath();
    ctx.arc(0, -s * 0.4, s * 0.18, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.15);
    ctx.lineTo(0, s * 0.35);
    ctx.moveTo(0, -s * 0.05);
    ctx.lineTo(-s * 0.5, -s * 0.55);
    ctx.moveTo(0, -s * 0.05);
    ctx.lineTo(s * 0.5, -s * 0.55);
    ctx.moveTo(0, s * 0.35);
    ctx.lineTo(-s * 0.3, s * 0.7);
    ctx.moveTo(0, s * 0.35);
    ctx.lineTo(s * 0.3, s * 0.7);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(s * 0.6, 0);
    ctx.lineTo(-s * 0.6, 0);
    ctx.moveTo(-s * 0.15, -s * 0.45);
    ctx.lineTo(-s * 0.65, 0);
    ctx.lineTo(-s * 0.15, s * 0.45);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawNinjaCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const ground = H * 0.8;
  paintSky(ctx, W, H, [[0, '#0B0B24'], [0.4, '#191239'], [0.75, '#2B1B52'], [1, '#201237']]);
  // stars
  for (let i = 0; i < 30; i++) {
    const x = (i * 97 + 30) % W;
    const y = (i * 53 + 20) % (H * 0.6);
    ctx.fillStyle = withAlpha('#FFF4DD', 0.4 + 0.5 * Math.sin(t + i));
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + (i % 3) * 0.8, 0, TAU);
    ctx.fill();
  }
  // moon
  ctx.save();
  ctx.shadowColor = '#FFF4DD';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#FFF4DD';
  ctx.beginPath();
  ctx.arc(W * 0.76, H * 0.22, H * 0.12, 0, TAU);
  ctx.fill();
  ctx.restore();
  // mountains
  hill(ctx, W, H, H * 0.6, H * 0.05, '#1C1338', 2.1, t * 0.2, 1, 0.003, 34);
  hill(ctx, W, H, H * 0.68, H * 0.04, '#241843', 5.7, t * 0.2, 1, 0.0035, 30);
  // bamboo
  for (let i = 0; i < 5; i++) {
    const x = W * (0.08 + i * 0.2);
    ctx.strokeStyle = '#101C2A';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, ground);
    ctx.quadraticCurveTo(x + 10, ground - H * 0.3, x + Math.sin(t + i) * 8, ground - H * 0.55);
    ctx.stroke();
    for (let j = 0; j < 3; j++) {
      leafPath(ctx, x + Math.sin(t + i) * 8, ground - H * (0.35 + j * 0.07), 40, 14, -0.4 + j * 0.3);
      ctx.fillStyle = 'rgba(20,40,40,0.7)';
      ctx.fill();
    }
  }
  // lanterns
  for (let i = 0; i < 4; i++) {
    drawLantern(ctx, W * (0.15 + i * 0.23), H * 0.14, 20, i % 2 ? '#FF8A5B' : '#FFD166', '#FFD166', t + i);
  }
  // ground
  ctx.fillStyle = '#2D1C3E';
  ctx.fillRect(0, ground, W, H - ground);
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, ground);
  ctx.lineTo(W, ground);
  ctx.stroke();
  // shuriken
  ctx.save();
  ctx.translate(W * 0.52, H * 0.5);
  ctx.rotate(t * 4);
  ctx.fillStyle = '#FFD166';
  starPath(ctx, 0, 0, 4, 30, 12, 0);
  ctx.fill();
  ctx.fillStyle = '#2A1538';
  starPath(ctx, 0, 0, 4, 12, 5, 0);
  ctx.fill();
  ctx.restore();
  // owl sensei
  drawOwl(ctx, W * 0.84, ground, H * 0.17, t);
  // kid
  drawKid(ctx, { x: W * 0.32, footY: ground, height: H * 0.25, t, crouch: 0.5, lean: -0.2, glow: 0.5, run: 0.2, runPhase: t * 2 });
  // fireflies
  for (let i = 0; i < 10; i++) {
    const x = ((i * 143 + t * 12) % W);
    const y = H * 0.4 + ((i * 67) % (H * 0.4));
    ctx.save();
    ctx.shadowColor = '#FFD166';
    ctx.shadowBlur = 14;
    ctx.fillStyle = i % 3 ? '#FFD166' : '#B79CFF';
    ctx.beginPath();
    ctx.arc(x, y + Math.sin(t + i) * 6, 2.5 + (i % 2), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
