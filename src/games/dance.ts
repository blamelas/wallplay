import { TAU, clamp, damp, randRange, withAlpha, starPath, outlinedText, easeOutBack } from '../core/util';
import type { BodyState } from '../vision/types';
import type { Game, GameHost, GameMeta } from '../game/types';
import { GAME_META } from '../game/meta';
import type { MoveIcon } from '../art/icons';
import { drawKid, drawMomo } from '../art/characters';
import { paintSky } from '../art/scenery';

const META = GAME_META.dance;

type MoveKind = 'armsUp' | 'armsWide' | 'crouch' | 'leanLeft' | 'leanRight' | 'reachLeft' | 'reachRight' | 'groove';
interface Move {
  kind: MoveKind;
  label: string;
  icon: MoveIcon;
  momo: number;
  lean?: number;
  crouch?: boolean;
}

const ROUNDS: Move[][] = [
  [
    { kind: 'armsUp', label: 'ARMS UP', icon: 'reach', momo: 1 },
    { kind: 'crouch', label: 'CROUCH LOW', icon: 'duck', momo: 0, crouch: true },
    { kind: 'armsWide', label: 'STAR WIDE', icon: 'arms', momo: 2 },
    { kind: 'groove', label: 'GROOVE', icon: 'dance', momo: 2 },
  ],
  [
    { kind: 'leanLeft', label: 'LEAN LEFT', icon: 'lean', momo: 0, lean: -0.14 },
    { kind: 'leanRight', label: 'LEAN RIGHT', icon: 'lean', momo: 0, lean: 0.14 },
    { kind: 'reachLeft', label: 'REACH LEFT', icon: 'reach', momo: 3 },
    { kind: 'reachRight', label: 'REACH RIGHT', icon: 'reach', momo: 4 },
  ],
  [
    { kind: 'armsWide', label: 'STAR WIDE', icon: 'arms', momo: 2 },
    { kind: 'crouch', label: 'CROUCH LOW', icon: 'duck', momo: 0, crouch: true },
    { kind: 'armsUp', label: 'ARMS UP', icon: 'reach', momo: 1 },
    { kind: 'groove', label: 'SUPER GROOVE', icon: 'dance', momo: 2 },
  ],
];

type Phase = 'intro' | 'demo' | 'play' | 'feedback' | 'roundEnd' | 'finale' | 'done';

export class DanceGame implements Game {
  meta: GameMeta = META;
  private host!: GameHost;
  private t = 0;
  private phase: Phase = 'intro';
  private phaseT = 0;
  private round = 0;
  private moveIndex = 0;
  private completed = 0;
  private hold = 0;
  private quality = 0;
  private success = false;
  private scoreShown = false;
  private combo = 0;
  private beat = 0;
  private beatAt = 0;
  private crowdClap = 0;
  private cheer = 0;
  private playerBounce = 0;
  private momoPose = 0;
  private momoSpin = 0;
  private hintShown = false;
  private currentBody: BodyState | null = null;
  private currentMove: Move = ROUNDS[0][0];
  private totalMoves = 12;
  private roundsToPlay = 3;
  private done = 0;
  private finished = false;
  private everMatched = false;
  private confetti = 0;

  start(host: GameHost) {
    this.host = host;
    this.roundsToPlay = Math.max(1, Math.round(3 * host.lengthScale));
    this.totalMoves = this.roundsToPlay * ROUNDS[0].length;
    host.setSong('dance');
    host.setProgress(0, `0 / ${this.totalMoves} moves`);
    host.setHint('Copy Momo with your whole body', 'dance', 8);
    host.setPrompt();
    host.setCombo(0);
    this.startRound(0);
  }

  private startRound(r: number) {
    this.round = r;
    this.moveIndex = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.currentMove = ROUNDS[r % ROUNDS.length][0];
    this.host.setPrompt();
    this.host.audio.sfx('start');
  }

  private startDemo() {
    this.phase = 'demo';
    this.phaseT = 0;
    this.hold = 0;
    this.success = false;
    this.scoreShown = false;
    this.currentMove = ROUNDS[this.round % ROUNDS.length][this.moveIndex];
    this.momoPose = this.currentMove.momo;
    this.host.setPrompt();
    this.host.audio.sfx('tick', { volume: 0.5, pitch: 1.1 });
  }

  private startPlay() {
    this.phase = 'play';
    this.phaseT = 0;
    this.hold = 0;
    this.everMatched = false;
    this.host.setPrompt();
    this.host.audio.sfx('drum');
  }

  private finishMove() {
    const host = this.host;
    const playDur = this.playDuration();
    const q = clamp(this.hold / (playDur * 0.5));
    this.quality = q;
    this.success = q > 0.45;
    const roundMult = 1 + this.round * 0.25;
    if (this.success) {
      this.combo++;
      this.everMatched = true;
      host.setCombo(this.combo);
      const pts = Math.round((45 + q * 70) * roundMult + Math.min(60, this.combo * 8));
      host.addScore(pts, { x: this.playerX(), y: host.H * 0.44, color: '#FFD166', label: `+${pts}` });
      host.audio.sfx(q > 0.8 ? 'star' : 'coin');
      host.fx.burst(this.playerX(), host.H * 0.44, {
        count: 18, kind: ['star', 'note', 'dot'], color: ['#FFD166', '#FF7A5C', '#7BE0C3', '#B79CFF'],
        speed: 280, life: 1, gravity: 80, size: 10, glow: 10,
      });
      this.cheer = 1;
      this.crowdClap = 1;
    } else {
      this.combo = 0;
      host.setCombo(0);
      host.audio.sfx('soft', { volume: 0.5 });
    }
    this.completed++;
    host.setProgress(this.completed / this.totalMoves, `${this.completed} / ${this.totalMoves} moves`);
    this.phase = 'feedback';
    this.phaseT = 0;
    host.setPrompt();
    if (this.success) host.audio.sfx('sparkle');
  }

  private playDuration() {
    return clamp(3.5 - this.host.difficulty * 0.5, 2.9, 3.5);
  }

  private playerX() {
    return this.host.W * 0.3;
  }

  update(dt: number, body: BodyState) {
    const host = this.host;
    this.t += dt;
    this.phaseT += dt;
    this.currentBody = body;
    this.crowdClap = Math.max(0, this.crowdClap - dt * 2.4);
    this.cheer = Math.max(0, this.cheer - dt * 0.8);
    this.playerBounce = Math.sin(this.t * 4) * 4;
    this.momoSpin = damp(this.momoSpin, 0, 4, dt);
    host.audio.setEnergy(0.35 + (this.phase === 'play' ? 0.4 : 0) + this.cheer * 0.2);

    // musical beat pulse
    this.beat = (60 / 116) * 1;
    if (this.t - this.beatAt > this.beat) {
      this.beatAt = this.t;
      if (this.phase === 'play') {
        this.crowdClap = Math.max(this.crowdClap, 0.6);
        host.audio.sfx('tick', { volume: 0.32, pitch: 1.3 });
        host.fx.spawn({
          x: randRange(host.W * 0.15, host.W * 0.85), y: host.H * 0.78,
          kind: 'note', color: ['#FFD166', '#FF7A5C', '#B79CFF'], speed: 60, angle: -Math.PI / 2,
          life: 1.2, gravity: -20, size: 5, glow: 8,
        });
      }
    }

    if (this.done > 0) {
      this.done += dt;
      this.confetti = Math.min(1, this.confetti + dt);
      if (this.done > 2 && !this.finished) {
        this.finished = true;
        host.finish();
      }
      return;
    }

    switch (this.phase) {
      case 'intro': {
        this.momoPose = 0;
        if (this.phaseT > 2.1) this.startDemo();
        break;
      }
      case 'demo': {
        this.momoPose = this.currentMove.momo;
        if (this.phaseT > 1.9) this.startPlay();
        break;
      }
      case 'play': {
        const match = this.matches(this.currentMove.kind, body);
        if (match) {
          this.hold += dt;
          this.everMatched = true;
          if (Math.random() < 0.4) {
            host.fx.spawn({
              x: this.playerX() + randRange(-70, 70), y: host.H * 0.5 + randRange(-80, 40),
              kind: 'star', color: ['#FFD166', '#FFF4DD', '#7BE0C3'], speed: 40, angle: -Math.PI / 2 + randRange(-0.4, 0.4),
              life: 0.8, gravity: -20, size: 5, glow: 8,
            });
          }
        } else {
          this.hold = Math.max(0, this.hold - dt * 0.35);
        }
        // momo encourages with a little bounce; player pose mirrors
        this.momoPose = this.currentMove.momo;
        if (this.phaseT >= this.playDuration()) this.finishMove();
        break;
      }
      case 'feedback': {
        if (this.phaseT > 1.1) {
          this.moveIndex++;
          if (this.moveIndex >= ROUNDS[this.round % ROUNDS.length].length) {
            this.phase = 'roundEnd';
            this.phaseT = 0;
            this.host.setPrompt(`Round ${this.round + 1} clear!`, this.round < this.roundsToPlay - 1 ? 'here comes the next one' : 'you are a superstar');
            this.host.audio.sfx('success');
            this.host.addScore(60 + this.round * 40, { quiet: true });
            this.momoSpin = 1.4;
            this.confetti = 0.6;
            const p = this.playerX();
            this.host.fx.burst(this.host.W * 0.5, this.host.H * 0.4, {
              count: 40, kind: ['confetti', 'star', 'note'], color: ['#FFD166', '#FF7A5C', '#7BE0C3', '#B79CFF', '#FFF4DD'],
              speed: 420, life: 1.6, gravity: 240, size: 10, glow: 6,
            });
            void p;
          } else {
            this.startDemo();
          }
        }
        break;
      }
      case 'roundEnd': {
        this.confetti = Math.max(0.2, this.confetti - dt * 0.2);
        if (this.phaseT > 2.6) {
          if (this.round < this.roundsToPlay - 1) this.startRound(this.round + 1);
          else {
            this.phase = 'finale';
            this.phaseT = 0;
            this.host.setPrompt('WHAT A SHOW!', 'take a bow, superstar');
            this.host.audio.sfx('sparkle');
            this.host.fx.burst(this.host.W * 0.5, this.host.H * 0.35, {
              count: 90, kind: ['confetti', 'star', 'note', 'heart'], color: ['#FFD166', '#FF7A5C', '#7BE0C3', '#B79CFF', '#FFF4DD'],
              speed: 520, life: 2, gravity: 220, size: 12, glow: 8,
            });
          }
        }
        break;
      }
      case 'finale': {
        this.momoSpin = 1.2;
        if (this.phaseT > 2.4) {
          this.done = 0.001;
          this.phase = 'done';
        }
        break;
      }
    }

    if (!this.hintShown && this.completed >= 2) {
      this.hintShown = true;
      host.setHint('Stay in the pose for a moment — no rush', 'dance', 6);
    }
    if (this.phase === 'play' && !this.everMatched && this.phaseT > 1.8) {
      host.setHint(this.currentMove.kind === 'armsWide' ? 'Spread both arms out wide' : this.currentMove.kind === 'armsUp' ? 'Reach both arms up high' : 'Try copying Momo\'s shape', this.currentMove.icon, 3);
    }
  }

  private matches(kind: MoveKind, body: BodyState): boolean {
    switch (kind) {
      case 'armsUp':
        return body.armsUp;
      case 'armsWide':
        return body.armsWide && !body.armsUp;
      case 'crouch':
        return body.crouch;
      case 'leanLeft':
        return body.lean < -0.28;
      case 'leanRight':
        return body.lean > 0.28;
      case 'reachLeft':
        return body.reach && body.reachSide <= 0;
      case 'reachRight':
        return body.reach && body.reachSide >= 0;
      case 'groove':
        return body.dance > 0.35 || body.motion > 0.4 || body.armsWide || body.armsUp;
    }
  }

  render(ctx: CanvasRenderingContext2D, host: GameHost) {
    const { W, H } = host;
    const floor = H * 0.78;
    paintSky(ctx, W, H, [[0, '#150C2C'], [0.35, '#2B1448'], [0.7, '#4B1C5C'], [1, '#23103B']]);
    // sun/star backdrop rays
    ctx.save();
    ctx.translate(W * 0.5, H * 0.35);
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + this.t * 0.03;
      ctx.rotate(TAU / 24);
      ctx.fillStyle = withAlpha(i % 2 ? '#6B2A6B' : '#3B1B57', 0.28);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, -W * 0.08);
      ctx.lineTo(W, W * 0.08);
      ctx.closePath();
      ctx.fill();
      void a;
    }
    ctx.restore();
    // stage spotlights
    this.drawBeams(ctx, W, H);
    // stars
    for (let i = 0; i < 25; i++) {
      const x = ((i * 311 + 80) % W);
      const y = ((i * 127 + 30) % (H * 0.55));
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.t * 1.3 + i));
      ctx.globalAlpha = tw * 0.5;
      ctx.fillStyle = i % 5 === 0 ? '#FFD166' : '#FFF4DD';
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + (i % 3), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // disco star ball
    this.drawDiscoBall(ctx, W * 0.5, H * 0.1, 44 + Math.sin(this.t * 2) * 2);

    // curtains
    this.drawCurtain(ctx, 0, 0, W * 0.14, H * 0.72, -1);
    this.drawCurtain(ctx, W, 0, W * 0.14, H * 0.72, 1);

    // stage floor
    this.drawStage(ctx, W, H, floor);

    // crowd
    this.drawCrowd(ctx, W, H, floor);

    // big pose card / target
    this.drawTargetCard(ctx, W, H);

    // Momo
    const momoX = W * 0.66;
    ctx.save();
    ctx.translate(momoX, floor + 4);
    if (this.currentMove.lean && this.phase !== 'feedback') ctx.rotate(this.currentMove.lean);
    if (this.currentMove.crouch && this.phase !== 'feedback') {
      ctx.translate(0, 18);
      ctx.scale(1.06, 0.82);
    }
    ctx.translate(-momoX, -(floor + 4));
    drawMomo(ctx, momoX, floor + 4, H * 0.4, this.t + (this.phase === 'play' ? Math.sin(this.t * 4) * 0.02 : 0), {
      pose: this.momoPose, bounce: this.phase === 'play' ? 1.4 : 0.8, glow: 1 + this.cheer, alpha: 1,
    });
    ctx.restore();

    // player
    const px = this.playerX();
    const match = this.phase === 'play' && !!this.currentBody && this.matches(this.currentMove.kind, this.currentBody);
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#0E0820';
    ctx.beginPath();
    ctx.ellipse(px, floor + 6, 38, 10, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    drawKid(ctx, {
      x: px,
      footY: floor - this.playerBounce,
      height: H * 0.24,
      t: this.t,
      run: 0.15,
      runPhase: this.t * 3,
      crouch: this.currentBody?.crouch ? 1 : 0,
      lean: this.currentBody?.lean ?? 0,
      armsUp: this.currentBody?.armsUp ?? false,
      armsWide: this.currentBody?.armsWide ?? false,
      glow: match ? 1 : 0.35,
      palette: undefined,
      face: this.currentBody?.present ? host.camera.faceFor(this.currentBody.pose, 0) : null,
    });
    ctx.restore();

    // a second player can dance too
    const second = host.body.players?.find((p) => p.id === 1 && p.present);
    if (second) {
      const sx = clamp(second.x, 0.12, 0.88) * W;
      drawKid(ctx, {
        x: sx,
        footY: floor - this.playerBounce,
        height: H * 0.22,
        t: this.t,
        run: 0.15,
        runPhase: this.t * 3 + 2,
        crouch: second.crouch ? 1 : 0,
        lean: second.lean,
        armsUp: second.armsUp,
        armsWide: second.armsWide,
        glow: 0.55,
        palette: undefined,
        face: second.present ? host.camera.faceFor(second.pose, 1) : null,
      });
      ctx.save();
      ctx.globalAlpha = 0.8;
      outlinedText(ctx, 'DUO', sx, floor - H * 0.02, `800 ${Math.round(H * 0.02)}px 'Baloo 2', sans-serif`, '#7BE0C3', '#2A1538', 5);
      ctx.restore();
    }

    // hold meter around player
    if (this.phase === 'play') {
      const q = clamp(this.hold / (this.playDuration() * 0.5));
      ctx.save();
      ctx.translate(px, floor - H * 0.28);
      ctx.strokeStyle = 'rgba(23,16,41,0.55)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = q > 0.9 ? '#FFD166' : match ? '#7BE0C3' : 'rgba(255,244,221,0.35)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 50, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, q));
      ctx.stroke();
      ctx.fillStyle = withAlpha(match ? '#7BE0C3' : '#FFF4DD', 0.9);
      ctx.font = "800 22px 'Baloo 2', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(match ? 'YES!' : 'COPY', 0, 0);
      ctx.restore();
    }

    // feedback burst text
    if (this.phase === 'feedback') {
      const k = easeOutBack(clamp(this.phaseT / 0.5));
      outlinedText(
        ctx,
        this.success ? (this.quality > 0.8 ? 'SUPERSTAR!' : 'NICE!') : 'ALMOST!',
        W * 0.5,
        H * 0.3,
        `800 ${Math.round(H * 0.1 * k)}px 'Baloo 2', sans-serif`,
        this.success ? '#FFD166' : '#FFF4DD',
        '#2A1538',
        12,
      );
    }

    // confetti overlay handled by fx; marquee lights
    this.drawMarquee(ctx, W, H);
    if (this.phase === 'roundEnd' || this.phase === 'finale') {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  get debug(): Record<string, string | number> {
    return { phase: this.phase, round: this.round, move: this.moveIndex, completed: this.completed, hold: +this.hold.toFixed(2), target: this.currentMove.kind, combo: this.combo };
  }

  private drawBeams(ctx: CanvasRenderingContext2D, W: number, H: number) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const colors = ['#FF7A5C', '#FFD166', '#B79CFF', '#7BE0C3'];
    for (let i = 0; i < 5; i++) {
      const fromX = W * (0.2 + i * 0.15);
      const targetX = W * 0.5 + Math.sin(this.t * 0.35 + i * 1.7) * W * 0.35;
      const g = ctx.createLinearGradient(fromX, 0, targetX, H * 0.8);
      g.addColorStop(0, withAlpha(colors[i % colors.length], 0.18));
      g.addColorStop(0.6, withAlpha(colors[i % colors.length], 0.035));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(fromX - 22, 0);
      ctx.lineTo(fromX + 22, 0);
      ctx.lineTo(targetX + 160, H * 0.85);
      ctx.lineTo(targetX - 160, H * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawStage(ctx: CanvasRenderingContext2D, W: number, H: number, floor: number) {
    // stage front
    const g = ctx.createLinearGradient(0, floor, 0, H);
    g.addColorStop(0, '#3B1B57');
    g.addColorStop(1, '#150C2C');
    ctx.fillStyle = g;
    ctx.fillRect(0, floor, W, H - floor);
    // checker
    const cols = 14;
    const rows = 3;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const dark = (row + col) % 2 === 0;
        const t0 = row / rows;
        const t1 = (row + 1) / rows;
        const y0 = floor + (H - floor) * Math.pow(t0, 1.3);
        const y1 = floor + (H - floor) * Math.pow(t1, 1.3);
        const x0 = (col / cols) * W - (row * W) / (cols * 4);
        const x1 = ((col + 1) / cols) * W - (row * W) / (cols * 4);
        ctx.fillStyle = dark ? withAlpha('#FFD166', 0.16 + row * 0.03) : withAlpha('#2B1448', 0.65);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y0);
        ctx.lineTo(x1 + W * 0.05, y1);
        ctx.lineTo(x0 + W * 0.05, y1);
        ctx.closePath();
        ctx.fill();
      }
    }
    // footlights
    for (let i = 0; i < 9; i++) {
      const x = W * (0.08 + i * 0.105);
      const y = floor - 8;
      ctx.save();
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = 16;
      ctx.fillStyle = i % 2 ? '#FFD166' : '#FF7A5C';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // stage edge
    ctx.strokeStyle = withAlpha('#FFD166', 0.45);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, floor);
    ctx.lineTo(W, floor);
    ctx.stroke();
  }

  private drawCurtain(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, dir: 1 | -1) {
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 5; i++) {
      const off = (i / 5) * w;
      ctx.fillStyle = i % 2 ? '#8C2A55' : '#6B1E44';
      ctx.beginPath();
      if (dir < 0) {
        ctx.moveTo(off, 0);
        ctx.bezierCurveTo(off + 18, h * 0.3, off - 12, h * 0.7, off + 10, h);
        ctx.lineTo(off + 40, h);
        ctx.bezierCurveTo(off + 30, h * 0.7, off + 52, h * 0.3, off + 38, 0);
        ctx.closePath();
      } else {
        ctx.moveTo(-off, 0);
        ctx.bezierCurveTo(-off - 18, h * 0.3, -off + 12, h * 0.7, -off - 10, h);
        ctx.lineTo(-off - 40, h);
        ctx.bezierCurveTo(-off - 30, h * 0.7, -off - 52, h * 0.3, -off - 38, 0);
        ctx.closePath();
      }
      ctx.fill();
    }
    // gold tie
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.ellipse(dir < 0 ? w * 0.5 : -w * 0.5, h * 0.72, 20, 8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawDiscoBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = '#FFF4DD';
    ctx.shadowBlur = 30;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.5, '#D8F5FF');
    g.addColorStop(1, '#8C9BE8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(43,20,72,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (0.2 + i * 0.15), r, 0, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * (0.2 + i * 0.2), 0, 0, TAU);
      ctx.stroke();
    }
    // sparkles
    for (let i = 0; i < 5; i++) {
      const a = this.t * 0.4 + i * 1.4;
      starPath(ctx, Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.2, 4, 6, 2, a);
      ctx.fillStyle = withAlpha('#FFF4DD', 0.5 + 0.5 * Math.sin(this.t * 3 + i));
      ctx.fill();
    }
    ctx.restore();
    // string
    ctx.strokeStyle = 'rgba(255,244,221,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, y - r);
    ctx.stroke();
  }

  private drawCrowd(ctx: CanvasRenderingContext2D, W: number, H: number, floor: number) {
    const colors = ['#1B0F2B', '#231237', '#170C26'];
    for (let row = 0; row < 3; row++) {
      const y = H * (0.86 + row * 0.05);
      const count = 7 - row;
      for (let i = 0; i < count; i++) {
        const x = W * (0.05 + (i / (count - 1)) * 0.9) + (row % 2) * W * 0.03;
        const s = 0.8 + row * 0.16;
        this.drawCritter(ctx, x, y, s, i + row * 3, colors[row]);
      }
    }
    // clapping paws
    ctx.save();
    ctx.strokeStyle = withAlpha('#2A1538', 0.9);
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      const x = W * (0.1 + i * 0.11);
      const y = H * 0.9;
      const up = this.crowdClap * 14;
      ctx.beginPath();
      ctx.moveTo(x, y + 20);
      ctx.lineTo(x + 18, y - up);
      ctx.stroke();
    }
    ctx.restore();
    void floor;
  }

  private drawCritter(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const bob = Math.sin(this.t * 3 + seed) * 4;
    ctx.translate(0, bob);
    ctx.fillStyle = color;
    // body
    ctx.beginPath();
    ctx.ellipse(0, 30, 32, 36, 0, 0, TAU);
    ctx.fill();
    // head
    ctx.beginPath();
    ctx.arc(0, -10, 26, 0, TAU);
    ctx.fill();
    // ears / antlers per seed
    const kind = seed % 4;
    if (kind === 0) {
      // bear round ears
      ctx.beginPath();
      ctx.arc(-20, -28, 9, 0, TAU);
      ctx.arc(20, -28, 9, 0, TAU);
      ctx.fill();
    } else if (kind === 1) {
      // rabbit ears
      ctx.beginPath();
      ctx.ellipse(-10, -46, 7, 22, -0.15, 0, TAU);
      ctx.ellipse(10, -46, 7, 22, 0.15, 0, TAU);
      ctx.fill();
    } else if (kind === 2) {
      // cat ears
      ctx.beginPath();
      ctx.moveTo(-22, -28);
      ctx.lineTo(-14, -48);
      ctx.lineTo(-4, -30);
      ctx.closePath();
      ctx.moveTo(22, -28);
      ctx.lineTo(14, -48);
      ctx.lineTo(4, -30);
      ctx.closePath();
      ctx.fill();
    } else {
      // owl tufts
      ctx.beginPath();
      ctx.moveTo(-18, -30);
      ctx.lineTo(-26, -48);
      ctx.lineTo(-6, -34);
      ctx.closePath();
      ctx.moveTo(18, -30);
      ctx.lineTo(26, -48);
      ctx.lineTo(6, -34);
      ctx.closePath();
      ctx.fill();
    }
    // eyes catch stage light
    ctx.fillStyle = withAlpha('#FFD166', 0.7);
    ctx.beginPath();
    ctx.arc(-8, -12, 2.6, 0, TAU);
    ctx.arc(8, -12, 2.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawTargetCard(ctx: CanvasRenderingContext2D, W: number, H: number) {
    if (this.phase === 'done' || this.phase === 'feedback' || this.phase === 'roundEnd' || this.phase === 'finale') return;
    const cx = W * 0.5;
    const cy = H * 0.29;
    const r = H * 0.1;
    const showPose = this.phase === 'demo' || this.phase === 'play';
    ctx.save();
    // badge
    ctx.globalAlpha = showPose ? 1 : 0.6;
    ctx.fillStyle = 'rgba(23,16,41,0.55)';
    ctx.strokeStyle = withAlpha('#FFD166', 0.6);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,244,221,0.06)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    // pose pictogram
    drawPosePictogram(ctx, cx, cy + r * 0.12, r * 0.75, this.phase === 'demo' || this.phase === 'play' ? this.currentMove.kind : 'groove', this.t);
    // label
    const label = this.phase === 'demo' ? 'WATCH' : this.phase === 'play' ? this.currentMove.label : this.phase === 'intro' ? `ROUND ${this.round + 1}` : '';
    if (label) {
      outlinedText(ctx, label, cx, cy + r + 38, `800 ${Math.round(H * 0.044)}px 'Baloo 2', sans-serif`, '#FFF4DD', '#2A1538', 8);
      const sub = this.phase === 'demo' ? 'MOMO SHOWS YOU' : this.phase === 'play' ? 'YOUR TURN' : 'GET READY';
      outlinedText(ctx, sub, cx, cy + r + 74, `900 ${Math.round(H * 0.018)}px 'Nunito', sans-serif`, '#FFD166', 'rgba(42,21,56,.8)', 5);
    }
    if (this.phase === 'play') {
      const q = clamp(this.hold / (this.playDuration() * 0.5));
      ctx.strokeStyle = q > 0.9 ? '#FFD166' : '#7BE0C3';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 10, -Math.PI / 2, -Math.PI / 2 + TAU * q);
      ctx.stroke();
      // countdown ticks
      const remain = 1 - clamp(this.phaseT / this.playDuration());
      ctx.strokeStyle = withAlpha('#FFF4DD', 0.3);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 24, -Math.PI / 2, -Math.PI / 2 + TAU * remain);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMarquee(ctx: CanvasRenderingContext2D, W: number, H: number) {
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const x = W * (0.06 + i * 0.068);
      const on = Math.sin(this.t * 3 + i * 0.7) > 0.1;
      ctx.fillStyle = on ? '#FFD166' : 'rgba(255,209,102,0.16)';
      ctx.beginPath();
      ctx.arc(x, H * 0.045, 4.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPosePictogram(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, kind: MoveKind, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#FFF4DD';
  ctx.fillStyle = '#FFF4DD';
  ctx.lineWidth = Math.max(5, s * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bob = Math.sin(t * 2) * 2;
  let lean = 0;
  let crouch = 1;
  let arms: 'up' | 'wide' | 'left' | 'right' | 'down' | 'dance' = 'down';
  if (kind === 'armsUp') arms = 'up';
  if (kind === 'armsWide' || kind === 'groove') arms = 'wide';
  if (kind === 'reachLeft') arms = 'left';
  if (kind === 'reachRight') arms = 'right';
  if (kind === 'leanLeft') lean = -0.2;
  if (kind === 'leanRight') lean = 0.2;
  if (kind === 'crouch') crouch = 0.72;
  ctx.rotate(lean);
  ctx.scale(1, crouch);
  const headY = -s * 0.72 + bob;
  ctx.beginPath();
  ctx.arc(0, headY, s * 0.16, 0, TAU);
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.moveTo(0, headY + s * 0.18);
  ctx.lineTo(0, 0);
  ctx.stroke();
  // arms
  ctx.beginPath();
  if (arms === 'up') {
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(-s * 0.3, headY - s * 0.18);
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(s * 0.3, headY - s * 0.18);
  } else if (arms === 'wide') {
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(-s * 0.5, headY + s * 0.28);
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(s * 0.5, headY + s * 0.28);
  } else if (arms === 'left') {
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(-s * 0.32, headY - s * 0.22);
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(s * 0.26, headY + s * 0.4);
  } else if (arms === 'right') {
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(s * 0.32, headY - s * 0.22);
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(-s * 0.26, headY + s * 0.4);
  } else {
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(-s * 0.3, headY + s * 0.5);
    ctx.moveTo(0, headY + s * 0.26);
    ctx.lineTo(s * 0.3, headY + s * 0.5);
  }
  ctx.stroke();
  // legs
  ctx.beginPath();
  if (kind === 'crouch') {
    ctx.moveTo(0, 0);
    ctx.lineTo(-s * 0.34, s * 0.1);
    ctx.lineTo(-s * 0.2, s * 0.5);
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 0.34, s * 0.1);
    ctx.lineTo(s * 0.2, s * 0.5);
  } else {
    ctx.moveTo(0, 0);
    ctx.lineTo(-s * 0.22, s * 0.5);
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 0.22, s * 0.5);
  }
  ctx.stroke();
  // motion sparks for groove
  if (kind === 'groove') {
    for (let i = 0; i < 4; i++) {
      const a = t * 2 + (i / 4) * TAU;
      starPath(ctx, Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6 - s * 0.2, 4, s * 0.08, s * 0.03, a);
      ctx.fillStyle = withAlpha('#FFD166', 0.8);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawDanceCard(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const floor = H * 0.78;
  paintSky(ctx, W, H, [[0, '#150C2C'], [0.4, '#2B1448'], [0.75, '#4B1C5C'], [1, '#23103B']]);
  // beams
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const x = W * (0.15 + i * 0.2);
    const g = ctx.createLinearGradient(x, 0, W * 0.5, H);
    g.addColorStop(0, withAlpha(i % 2 ? '#FFD166' : '#FF7A5C', 0.28));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 14, 0);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x + 160, H * 0.8);
    ctx.lineTo(x - 160, H * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // disco ball
  ctx.save();
  ctx.translate(W * 0.5, H * 0.12);
  ctx.shadowColor = '#FFF4DD';
  ctx.shadowBlur = 20;
  const g = ctx.createRadialGradient(-10, -10, 4, 0, 0, 34);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(1, '#8C9BE8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, TAU);
  ctx.fill();
  ctx.restore();
  // checker floor
  ctx.fillStyle = '#150C2C';
  ctx.fillRect(0, floor, W, H - floor);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 12; col++) {
      if ((row + col) % 2 !== 0) continue;
      const y0 = floor + ((H - floor) * row) / 3;
      const y1 = floor + ((H - floor) * (row + 1)) / 3;
      const x0 = (col / 12) * W;
      const x1 = ((col + 1) / 12) * W;
      ctx.fillStyle = 'rgba(255,209,102,0.14)';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y0);
      ctx.lineTo(x1 + 20, y1);
      ctx.lineTo(x0 + 20, y1);
      ctx.closePath();
      ctx.fill();
    }
  }
  // crowd silhouettes
  for (let i = 0; i < 7; i++) {
    const x = W * (0.06 + i * 0.14);
    ctx.fillStyle = '#170C26';
    ctx.beginPath();
    ctx.arc(x, H * 0.88, 26, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, H * 0.97, 36, 34, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = withAlpha('#FFD166', 0.6);
    ctx.beginPath();
    ctx.arc(x - 8, H * 0.87, 2.5, 0, TAU);
    ctx.arc(x + 8, H * 0.87, 2.5, 0, TAU);
    ctx.fill();
  }
  // Momo & kid
  drawMomo(ctx, W * 0.66, floor, H * 0.42, t, { pose: 1, bounce: 1.2, glow: 1 });
  drawKid(ctx, { x: W * 0.3, footY: floor, height: H * 0.26, t, armsUp: true, glow: 0.4, run: 0.2, runPhase: t * 3 });
  // marquee
  for (let i = 0; i < 12; i++) {
    const x = W * (0.08 + i * 0.076);
    ctx.fillStyle = i % 2 ? '#FFD166' : 'rgba(255,209,102,0.2)';
    ctx.beginPath();
    ctx.arc(x, H * 0.04, 4, 0, TAU);
    ctx.fill();
  }
}
