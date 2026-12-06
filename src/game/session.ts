import type { AudioEngine } from '../audio/audio';
import { clamp } from '../core/util';
import type { Settings } from '../core/storage';
import type { Fx } from '../render/fx';
import type { Stage } from '../render/stage';
import { outlinedText } from '../core/util';
import type { BodyState } from '../vision/types';
import { emptyBody } from '../vision/types';
import { CameraVisuals } from '../vision/visuals';
import type { Camera } from '../vision/camera';
import type { MPMask } from '@mediapipe/tasks-vision';
import { starsFor } from './meta';
import type { Game, GameHost, GameMeta, GameResult, HudModel } from './types';
import { createGame } from './registry';

interface Popup {
  text: string;
  x: number;
  y: number;
  color: string;
  size: number;
  life: number;
  max: number;
  vy: number;
}

export interface SessionCallbacks {
  onCountdown: (value: number | null) => void;
  onHud: (hud: HudModel) => void;
  onPause: (open: boolean, reason: 'user' | 'lost') => void;
  onEnd: (result: GameResult) => void;
}

type Phase = 'intro' | 'playing' | 'paused' | 'lost' | 'done';

export class GameSession implements GameHost {
  meta: GameMeta;
  private stage: Stage;
  readonly audio: AudioEngine;
  fx: Fx;
  readonly camera: CameraVisuals;
  settings: Settings;
  source: 'camera' | 'demo';
  private bodyState: BodyState = emptyBody('camera');
  callbacks: SessionCallbacks;
  game: Game;
  phase: Phase = 'intro';
  t = 0;
  clock = 0;
  difficulty: number;
  readonly lengthScale: number;
  readonly playLength: Settings['playLength'];
  readonly endless: boolean;
  lap = 0;
  private maxPlay: number;
  private lapBreak = 0;
  private countdown = 3.5;
  private lastCount = 4;
  private scoreVal = 0;
  private comboVal = 0;
  private bestComboVal = 0;
  private hearts = 3;
  private progressVal = 0;
  private goalText = '';
  private hintText = '';
  private hintIcon: HudModel['hintIcon'];
  private hintTimer = 0;
  private promptText = '';
  private promptSubText = '';
  private shakeAmt = 0;
  private popups: Popup[] = [];
  private finished = false;
  private hudLast = '';
  private sessionPlay = 0;

  constructor(stage: Stage, audio: AudioEngine, fx: Fx, settings: Settings, meta: GameMeta, source: 'camera' | 'demo', callbacks: SessionCallbacks, camera: Camera | null = null) {
    this.stage = stage;
    this.audio = audio;
    this.fx = fx;
    this.settings = settings;
    this.meta = meta;
    this.source = source;
    this.callbacks = callbacks;
    this.camera = new CameraVisuals(camera, source, settings);
    this.difficulty = settings.difficulty === 'gentle' ? 0.28 : settings.difficulty === 'brave' ? 0.8 : settings.difficulty === 'normal' ? 0.52 : 0.45;
    this.playLength = settings.playLength;
    this.endless = settings.playLength === 'endless';
    this.lengthScale = this.endless ? 1 : settings.playLength === 'quick' ? 0.55 : settings.playLength === 'normal' ? 1 : 1.8;
    this.maxPlay = meta.openEnded ? 0 : settings.playLength === 'quick' ? 210 : settings.playLength === 'normal' ? 360 : 780;
    this.game = createGame(meta.id);
    this.game.start(this);
    this.callbacks.onCountdown(3);
  }

  setVisionMasks(masks: MPMask[]) {
    this.camera.setMasks(masks);
  }

  skipIntro() {
    if (this.phase === 'intro') this.countdown = 0.01;
  }

  get W() {
    return this.stage.W;
  }
  get H() {
    return this.stage.H;
  }
  get reducedMotion() {
    return this.settings.reducedMotion;
  }
  get body(): BodyState {
    return this.bodyState;
  }
  get hands() {
    return this.bodyState.handState;
  }
  get posture() {
    return this.bodyState.posture;
  }
  get score() {
    return this.scoreVal;
  }
  get combo() {
    return this.comboVal;
  }
  get bestCombo() {
    return this.bestComboVal;
  }

  setSong(id: import('../audio/audio').SongId) {
    this.audio.setSong(id);
  }

  addScore(points: number, opts: { x?: number; y?: number; color?: string; label?: string; quiet?: boolean } = {}) {
    const p = Math.max(0, Math.round(points));
    this.scoreVal += p;
    if (opts.x !== undefined && opts.y !== undefined) {
      const text = opts.label ?? `+${p}`;
      this.popups.push({
        text, x: opts.x, y: opts.y, color: opts.color ?? '#FFD166', size: opts.label ? 34 : 30,
        life: 1.05, max: 1.05, vy: -90,
      });
    }
    if (!opts.quiet) this.audio.sfx('tick', { volume: 0.35 });
  }

  setHint(text: string, icon?: HudModel['hintIcon'], seconds = 7) {
    this.hintText = text;
    this.hintIcon = icon;
    this.hintTimer = seconds;
  }

  setPrompt(text?: string, sub?: string) {
    this.promptText = text ?? '';
    this.promptSubText = sub ?? '';
  }

  setProgress(value: number, goal?: string) {
    this.progressVal = clamp(value);
    if (goal !== undefined) this.goalText = goal;
  }

  setCombo(n: number) {
    this.comboVal = Math.max(0, Math.round(n));
    this.bestComboVal = Math.max(this.bestComboVal, this.comboVal);
  }

  setHearts(n: number) {
    this.hearts = Math.max(0, Math.round(n));
  }

  shake(amount: number) {
    if (!this.settings.reducedMotion) this.shakeAmt = Math.min(28, Math.max(this.shakeAmt, amount));
  }

  popup(text: string, x: number, y: number, color = '#FFF4DD', size = 34) {
    this.popups.push({ text, x, y, color, size, life: 1.1, max: 1.1, vy: -70 });
  }

  finish(reason: GameResult['reason'] = 'complete') {
    if (this.finished) return;
    if (this.endless && reason !== 'quit') {
      if (this.lapBreak > 0) return;
      this.nextLap();
      return;
    }
    this.finished = true;
    this.phase = 'done';
    const stars = starsFor(this.meta, this.scoreVal, this.lengthScale);
    this.audio.setEnergy(0.2);
    const result: GameResult = {
      meta: this.meta,
      score: this.scoreVal,
      stars,
      bestCombo: this.bestComboVal,
      reason,
      duration: this.sessionPlay,
      laps: this.lap,
    };
    this.callbacks.onEnd(result);
  }

  /** Endless play: celebrate the finished run, keep the score and start the next lap. */
  private nextLap() {
    this.lap += 1;
    this.difficulty = Math.min(1, this.difficulty + 0.05);
    this.progressVal = 0;
    this.goalText = '';
    this.lapBreak = 1.9;
    this.game.dispose?.();
    this.game = createGame(this.meta.id);
    this.game.start(this);
    this.setPrompt();
    this.fx.clear();
    this.popups = [];
    this.audio.sfx('success');
    this.pushHud();
  }

  pause(reason: 'user' | 'lost' = 'user') {
    if (this.phase !== 'playing' && this.phase !== 'intro') return;
    this.phase = reason === 'lost' ? 'lost' : 'paused';
    this.callbacks.onPause(true, reason);
  }

  resume() {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.callbacks.onPause(false, 'user');
  }

  quit() {
    if (this.finished) return;
    this.finished = true;
    this.phase = 'done';
    const result: GameResult = {
      meta: this.meta, score: this.scoreVal, stars: starsFor(this.meta, this.scoreVal, this.lengthScale),
      bestCombo: this.bestComboVal, reason: 'quit', duration: this.sessionPlay, laps: this.lap,
    };
    this.callbacks.onEnd(result);
  }

  update(dt: number, body: BodyState) {
    const d = Math.min(dt, 0.05);
    this.bodyState = body;
    this.clock += d;
    this.shakeAmt *= Math.exp(-5 * d);
    this.hintTimer = Math.max(0, this.hintTimer - d);
    this.updatePopups(d);
    if (this.phase === 'intro') {
      this.countdown -= d;
      const n = Math.max(1, Math.ceil(this.countdown));
      if (n !== this.lastCount) {
        this.lastCount = n;
        this.callbacks.onCountdown(n);
        this.audio.sfx('tick', { volume: 0.6, pitch: 1 + (3 - n) * 0.06 });
      }
      if (this.countdown <= 0) {
        this.phase = 'playing';
        this.callbacks.onCountdown(null);
        this.audio.sfx('start');
        this.audio.sfx('whoosh', { volume: 0.5 });
      }
      // still animate particles during the countdown
      this.fx.update(d);
      this.pushHud();
      return;
    }
    if (this.phase === 'lost') {
      if (body.present || body.handState.count > 0 || this.source === 'demo') {
        this.phase = 'playing';
        this.callbacks.onPause(false, 'lost');
      }
      this.fx.update(d);
      this.pushHud();
      return;
    }
    if (this.phase !== 'playing') {
      this.updatePopups(d);
      return;
    }
    if (this.lapBreak > 0) {
      this.lapBreak = Math.max(0, this.lapBreak - d);
      this.fx.update(d);
      this.pushHud();
      return;
    }
    // camera loss auto-pause (never in demo; hands alone are enough in lazy play)
    if (this.source === 'camera' && !body.present && body.handState.count === 0 && body.timeSinceSeen > 1.2) {
      this.pause('lost');
      this.pushHud();
      return;
    }
    this.t += d;
    this.sessionPlay += d;
    this.game.update(d, body, this);
    this.fx.update(d);
    this.audio.setEnergy(Math.min(1, body.motion * 0.55 + body.running * 0.4 + 0.15));
    if (this.meta.bodyMusic !== false && (body.present || body.source === 'demo')) {
      if (body.justJumped) this.audio.bodyAccent(body.head.y, body.motion, 'jump');
      else if (body.justCrouched) this.audio.bodyAccent(body.head.y, body.motion, 'crouch');
      else if (body.armsWide && Math.floor(this.t * 2) % 6 === 0) this.audio.bodyAccent(body.head.y, body.motion, 'arms');
      else if (body.motion > 0.3) this.audio.bodyAccent(body.head.y, body.motion, 'move');
    }
    if (this.maxPlay > 0 && this.sessionPlay > this.maxPlay) this.finish('time');
    this.pushHud();
  }

  private updatePopups(dt: number) {
    for (const p of this.popups) {
      p.life -= dt;
      p.y += p.vy * dt;
      p.vy *= 1 - 1.6 * dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  private pushHud() {
    const hud: HudModel = {
      score: this.scoreVal,
      scoreIcon: this.meta.scoreIcon,
      scoreLabel: this.meta.scoreLabel,
      progress: this.progressVal,
      goal: this.goalText,
      combo: this.comboVal,
      hearts: this.hearts,
      hint: this.hintTimer > 0 ? this.hintText : '',
      hintIcon: this.hintIcon,
      prompt: this.promptText,
      promptSub: this.promptSubText,
    };
    const key = `${hud.score}|${Math.round(hud.progress * 1000)}|${hud.goal}|${hud.combo}|${hud.hint}|${hud.prompt}|${hud.hearts}`;
    if (key !== this.hudLast) {
      this.hudLast = key;
      this.callbacks.onHud(hud);
    }
  }

  render() {
    const stage = this.stage;
    const ctx = stage.ctx;
    stage.begin();
    ctx.fillStyle = '#171029';
    ctx.fillRect(0, 0, stage.W, stage.H);
    const sh = this.shakeAmt;
    ctx.save();
    if (sh > 0.1) {
      const ox = (Math.random() - 0.5) * sh;
      const oy = (Math.random() - 0.5) * sh;
      ctx.translate(stage.W / 2, stage.H / 2);
      ctx.scale(1.02, 1.02);
      ctx.translate(-stage.W / 2 + ox, -stage.H / 2 + oy);
    }
    this.game.render(ctx, this);
    ctx.restore();
    // particles always above the game's own art
    this.fx.draw(ctx, 'back');
    this.fx.draw(ctx, 'front');
    // floating score popups
    for (const p of this.popups) {
      const a = clamp(p.life / p.max * 1.8);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a);
      outlinedText(ctx, p.text, p.x, p.y, `800 ${p.size}px 'Baloo 2', sans-serif`, p.color, 'rgba(42,21,56,0.85)', 8);
      ctx.restore();
    }
    if (this.lapBreak > 0) {
      const W = stage.W;
      const H = stage.H;
      const a = Math.min(1, this.lapBreak / 0.4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(10,5,20,0.5)';
      ctx.fillRect(0, 0, W, H);
      outlinedText(ctx, `ROUND ${this.lap + 1}`, W * 0.5, H * 0.44, `800 ${Math.round(H * 0.09)}px 'Baloo 2', sans-serif`, '#FFD166', 'rgba(42,21,56,0.9)', Math.round(H * 0.016));
      outlinedText(ctx, 'ENDLESS PLAY', W * 0.5, H * 0.54, `700 ${Math.round(H * 0.032)}px 'Nunito', sans-serif`, '#FFF4DD', 'rgba(42,21,56,0.85)', Math.round(H * 0.007));
      ctx.restore();
    }
    stage.end();
  }

  dispose() {
    this.game.dispose?.();
    this.fx.clear();
  }
}
