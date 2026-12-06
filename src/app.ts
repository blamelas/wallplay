import { AudioEngine } from './audio/audio';
import { Stage } from './render/stage';
import { Fx } from './render/fx';
import { Camera, CameraError } from './vision/camera';
import { PoseTracker } from './vision/pose';
import { HandTracker, associateHands, handsFromBody } from './vision/hands';
import { MovementEngine } from './vision/movement';
import { DemoInput } from './vision/sim';
import { MultiPlayerTracker, livePlayerFromBody } from './vision/multiplayer';
import type { BodyState, Landmarks, TrackedHand } from './vision/types';
import { emptyBody } from './vision/types';
import {
  loadSettings, saveSettings, loadProgress, saveProgress, clearAllLocalData,
  DEFAULT_SETTINGS, DEFAULT_PROGRESS, type Settings, type Progress,
} from './core/storage';
import { GameSession } from './game/session';
import { GAME_META, GAME_ORDER, playLengthInfo } from './game/meta';
import type { GameCategory, GameId, GameResult, HudModel } from './game/types';
import { AttractScene } from './ui/attract';
import { renderCardArt } from './art/cards';
import {
  homeScreen, welcomeScreen, safetyScreen, setupScreen, hudHTML, countdownHTML,
  pauseHTML, lostHTML, resultsHTML, breakHTML, parentSheet, recordingHTML, type SetupState,
} from './ui/screens';
import { icons, moveIcon } from './art/icons';
import { clamp, damp } from './core/util';
import { Recorder } from './core/recording';

type ScreenName = 'welcome' | 'home' | 'safety' | 'setup' | 'game' | 'break';
type Overlay = 'none' | 'countdown' | 'pause' | 'lost' | 'results' | 'recording';
type SourceMode = 'none' | 'camera' | 'demo';
type CheckKey = 'jump' | 'duck' | 'lean' | 'arms';

const DWELL_TIME = 1.15;

export class App {
  private stage: Stage;
  private audio: AudioEngine;
  private fx: Fx;
  private attract = new AttractScene();
  private camera: Camera;
  private tracker: PoseTracker | null = null;
  private handTracker: HandTracker | null = null;
  private handReady = false;
  private handError = '';
  private lastHands: TrackedHand[] = [];
  private lastHandDetectAt = 0;
  private handInterval = 80;
  private previewCanvas: HTMLCanvasElement | null = null;
  private previewStatus: HTMLElement | null = null;
  private previewWrap: HTMLElement | null = null;
  private previewAt = 0;
  private gestureCooldown = 0;
  private gestureDwellTarget: HTMLElement | null = null;
  private gestureDwell = 0;
  private gestureLastKey = '';
  private gestureFist = 0;
  private postureSuggested = false;
  private movement = new MovementEngine();
  private multiPlayer = new MultiPlayerTracker();
  private demo = new DemoInput();
  private lastPoses: Landmarks[] = [];
  private settings: Settings;
  private progress: Progress;

  private ui: HTMLElement;
  private hud: HTMLElement;
  private toastEl: HTMLElement;

  private screen: ScreenName = 'welcome';
  private overlay: Overlay = 'none';
  private session: GameSession | null = null;
  private selectedGameId: GameId | null = null;
  private pendingGameId: GameId | null = null;
  private homeCategory: GameCategory = 'play';

  private inputMode: SourceMode = 'none';
  private trackerReady = false;
  private cameraStarting = false;
  private cameraError = '';
  private cameraToken = 0;
  private lastPrimary: Landmarks | null = null;
  private lastSecond: Landmarks | null = null;
  private lastDetectAt = 0;
  private detectionInterval = 40;
  private trackerLoadPct = 0;

  private body: BodyState = emptyBody('camera');
  private setupState: SetupState;
  private calibActive = false;
  private calibReady = false;
  private setupSkipped = false;
  private checks: Record<CheckKey, boolean> = { jump: false, duck: false, lean: false, arms: false };
  private lastChipsKey = '';
  private lastStartEnabled = false;
  private cursorPos = { x: 0.5, y: 0.5 };
  private cursorTarget: HTMLElement | null = null;
  private dwell = 0;
  private dwellKey = '';

  private parentOpen = false;
  private resetArmed = false;
  private artworkData: string | null = null;
  private lastResult: GameResult | null = null;
  private resultTimeUp = false;
  private totalPlay = 0;
  private breakShown = false;

  private holdStart = 0;
  private holdTimer = 0;
  private recorder = new Recorder();
  private recordingTimer = 0;
  private recordingTicker = 0;
  private recordingUrl: string | null = null;
  private recordingSeconds = 20;
  private wakeLock: WakeLockSentinel | null = null;

  private lastFrame = 0;
  private clock = 0;
  private fps = 60;
  private qualityScale = 1;
  private lastQualityCheck = 0;
  private slowFrames = 0;
  private raf = 0;
  private toastTimer = 0;
  private lastHintKey = '';
  private warmedCache = false;

  constructor() {
    this.settings = loadSettings();
    this.progress = loadProgress();
    this.stage = new Stage(document.getElementById('stage') as HTMLCanvasElement);
    this.audio = new AudioEngine();
    this.fx = new Fx();
    this.camera = new Camera();
    this.ui = document.getElementById('ui')!;
    this.hud = document.getElementById('hud')!;
    this.toastEl = document.getElementById('toast')!;
    this.setupState = this.blankSetup('lava');
    this.audio.setVolumes({
      master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx, muted: this.settings.muted,
    });
    this.applySettings(false);
    this.qualityScale = this.settings.quality === 'high' ? 1 : this.settings.quality === 'balanced' ? 0.9 : this.settings.quality === 'lite' ? 0.75 : 1;
    this.stage.setQualityScale(this.qualityScale);
    this.fx.budget = this.qualityScale;
    this.camera.onEnded = () => this.onCameraEnded();
    this.movement.postureOverride = this.settings.postureMode;
    this.buildPreview();
    this.bindEvents();
    this.showWelcome();
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.tick);
    window.addEventListener('resize', () => { this.applyOverscan(); this.applyPreviewSettings(); });
    window.addEventListener('orientationchange', () => this.applyOverscan());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.session && this.session.phase === 'playing') this.pauseGame();
        void this.audio.ctx?.suspend();
      } else {
        void this.audio.ctx?.resume();
      }
    });
  }

  // ------------------------------------------------------------- lifecycle

  private buildPreview() {
    const wrap = document.createElement('div');
    wrap.id = 'wall-preview';
    wrap.setAttribute('aria-live', 'polite');
    wrap.innerHTML = `<div class="preview-frame">
      <canvas id="preview-canvas" width="480" height="360" aria-label="Live camera preview with tracking"></canvas>
      <div class="preview-off"><b>Camera off</b><span data-preview-off>No camera stream</span></div>
      <div class="preview-top"><span class="preview-dot"></span><b>LIVE</b><span data-preview-count>looking for you</span></div>
    </div>
    <div class="preview-bottom"><span data-preview-status>tracking locally</span><span class="preview-lock">LOCAL</span></div>`;
    document.getElementById('root')!.appendChild(wrap);
    this.previewWrap = wrap;
    this.previewCanvas = wrap.querySelector('#preview-canvas');
    this.previewStatus = wrap.querySelector('[data-preview-status]');
    this.applyPreviewSettings();
  }

  private applyPreviewSettings() {
    const wrap = this.previewWrap;
    if (!wrap) return;
    wrap.classList.remove('tr', 'tl', 'br', 'bl');
    wrap.classList.add(this.settings.previewCorner);
    const px = Math.round(Math.max(170, Math.min(420, Math.min(window.innerWidth, window.innerHeight) * this.settings.previewSize)));
    wrap.style.setProperty('--preview-w', `${px}px`);
  }

  private updatePreview(now: number) {
    const wrap = this.previewWrap;
    if (!wrap) return;
    const cameraOn = this.inputMode === 'camera' && this.camera.active;
    const inSession = this.screen === 'game';
    const visible = this.settings.showPreview && cameraOn && !this.parentOpen && inSession;
    wrap.classList.toggle('show', visible);
    wrap.classList.toggle('off', this.settings.showPreview && !cameraOn && this.screen === 'game' && !!this.cameraError);
    if (!visible && !wrap.classList.contains('off')) return;
    if (now - this.previewAt < 55) return;
    this.previewAt = now;
    const off = wrap.querySelector<HTMLElement>('[data-preview-off]');
    if (!cameraOn) {
      if (off) off.textContent = this.cameraError ? 'Camera unavailable — check Parents’ corner' : 'Camera is not running';
      if (this.previewStatus) this.previewStatus.textContent = 'camera unavailable';
      return;
    }
    if (this.previewCanvas) {
      this.camera.drawPreview(this.previewCanvas, this.lastPrimary ?? undefined, this.body.handState.hands, 'contain');
    }
    const people = this.body.bodyCount || (this.body.present ? 1 : 0);
    const hands = this.body.handState.count;
    const handWord = this.body.handState.available ? (hands === 1 ? 'hand' : 'hands') : (hands === 1 ? 'wrist' : 'wrists');
    const count = wrap.querySelector<HTMLElement>('[data-preview-count]');
    if (count) {
      const next = people
        ? `${people} ${people === 1 ? 'person' : 'people'} · ${hands} ${handWord}`
        : hands ? `${hands} ${handWord} · no body` : 'looking for you';
      if (count.textContent !== next) count.textContent = next;
    }
    if (this.previewStatus) {
      const posture = this.body.posture.posture;
      const next = !this.body.handState.available
        ? posture === 'standing' ? 'standing · pose wrists' : posture === 'unknown' ? 'upper body · local' : `${posture} · pose wrists`
        : !people && hands ? 'hand only · local'
          : posture === 'standing' ? 'standing · hands + body' : posture === 'unknown' ? 'upper body · local' : `${posture} · hands`;
      if (this.previewStatus.textContent !== next) this.previewStatus.textContent = next;
    }
  }

  private toastPostureSuggestion() {
    if (this.postureSuggested) return;
    if (this.settings.energyMode === 'lazy') return;
    if (!this.body.posture.suggestion) return;
    this.postureSuggested = true;
    const mode = this.body.posture.posture === 'reclining' ? 'reclining' : 'sitting';
    this.toast(`You look ${mode} — LAZY worlds are made for the sofa. Tap the energy pill.`);
  }

  private showWelcome() {
    this.screen = 'welcome';
    this.overlay = 'none';
    this.hud.innerHTML = '';
    this.ui.innerHTML = welcomeScreen();
    this.audio.setSong('none');
  }

  private async enter() {
    try {
      await this.audio.unlock();
    } catch {
      /* audio is optional */
    }
    this.progress.welcomed = true;
    saveProgress(this.progress);
    this.audio.setSong('home', true);
    this.goHome();
    this.warmOfflineAssets();
  }

  /** Cache the local vision model + wasm in the background so play works offline. */
  private warmOfflineAssets() {
    if (this.warmedCache) return;
    this.warmedCache = true;
    const urls = [
      '/models/pose_landmarker_lite.task',
      '/models/hand_landmarker.task',
      '/wasm/vision_wasm_internal.js',
      '/wasm/vision_wasm_internal.wasm',
    ];
    const run = () => {
      for (const url of urls) {
        fetch(url).catch(() => {
          /* warmup is best effort */
        });
      }
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(run, { timeout: 9000 });
    else window.setTimeout(run, 5000);
  }

  private goHome() {
    this.abortRecording();
    if (this.session) {
      this.session.dispose();
      this.session = null;
    }
    this.releaseWakeLock();
    this.screen = 'home';
    this.overlay = 'none';
    this.parentOpen = false;
    this.selectedGameId = null;
    this.demo.active = false;
    this.demo.reset();
    this.hud.innerHTML = '';
    this.hud.classList.remove('in-countdown', 'in-pause');
    this.ui.innerHTML = homeScreen({
      progress: this.progress,
      settings: this.settings,
      cameraReady: this.inputMode === 'camera' && this.trackerReady && this.camera.active,
      demo: this.inputMode === 'demo',
      category: this.homeCategory,
    });
    this.paintCards();
    this.fx.clear();
    this.audio.setSong('home');
    this.applyOverscan();
  }

  private paintCards() {
    const cards = Array.from(this.ui.querySelectorAll<HTMLCanvasElement>('canvas[data-card]'));
    cards.forEach((canvas, i) => {
      const id = canvas.dataset.card as GameId;
      renderCardArt(canvas, id, 0);
      const cardEl = canvas.closest('.card') as HTMLElement | null;
      if (cardEl) cardEl.style.animationDelay = `${Math.min(i * 40, 280)}ms`;
    });
  }

  private requestPlay(id: GameId) {
    this.selectedGameId = id;
    void this.audio.unlock();
    if (this.needsSafety()) {
      this.pendingGameId = id;
      this.showSafety();
    } else {
      this.continuePlay(id);
    }
  }

  private needsSafety() {
    if (this.settings.safetyReminder === 'never') return false;
    if (this.settings.safetyReminder === 'always') return true;
    return !this.progress.safetySeen;
  }

  private showSafety() {
    this.screen = 'safety';
    this.overlay = 'none';
    this.parentOpen = false;
    this.ui.innerHTML = safetyScreen(this.settings.safetyReminder === 'always');
  }

  private acceptSafety() {
    const box = this.ui.querySelector<HTMLInputElement>('input[data-action="safety-always"]');
    this.settings.safetyReminder = box?.checked ? 'always' : 'once';
    this.progress.safetySeen = true;
    saveSettings(this.settings);
    saveProgress(this.progress);
    const id = this.pendingGameId ?? this.selectedGameId;
    this.pendingGameId = null;
    if (id) this.continuePlay(id);
    else this.goHome();
  }

  private continuePlay(id: GameId) {
    this.selectedGameId = id;
    if (this.inputMode === 'demo') {
      this.startSession();
      return;
    }
    if (this.inputMode === 'camera' && this.trackerReady && this.camera.active && this.movement.calibration) {
      this.startSession();
      return;
    }
    this.showSetup(id);
  }

  private blankSetup(id: GameId): SetupState {
    return {
      gameTitle: GAME_META[id]?.title ?? 'WALLPLAY',
      gameId: id,
      mode: 'choose',
      loadingText: '',
      loadingPct: 0,
      error: '',
      source: null,
      calibProgress: 0,
      calibReady: false,
      calibStatus: 'Stand tall',
      checks: { jump: false, duck: false, lean: false, arms: false },
      chips: { body: false, light: false, distance: false, center: false },
      lightWarn: false,
      distanceHint: 'Step into view',
      startEnabled: false,
      model: this.settings.visionModel,
      demoOnly: false,
      lazy: GAME_META[id]?.category === 'lazy',
    };
  }

  private showSetup(id: GameId) {
    this.screen = 'setup';
    this.selectedGameId = id;
    const live = this.inputMode === 'camera' && this.trackerReady && !!this.camera.active;
    this.setupState = this.blankSetup(id);
    this.setupState.model = this.settings.visionModel;
    this.checks = { jump: false, duck: false, lean: false, arms: false };
    this.setupSkipped = false;
    this.calibReady = !!this.movement.calibration;
    this.calibActive = false;
    const lazy = GAME_META[id]?.category === 'lazy';
    if (live) {
      this.setupState.mode = 'live';
      this.setupState.source = 'camera';
      if (lazy) {
        // Sofa play does not require a standing full-body calibration.
        this.movement.cancelCalibration();
        this.calibReady = true;
        this.setupState.calibProgress = 1;
        this.setupState.calibStatus = 'Sit comfortably';
      }
      this.setupState.calibReady = this.calibReady;
      if (!lazy) this.setupState.calibProgress = this.calibReady ? 1 : 0;
      this.setupState.calibStatus = lazy ? 'Sit comfortably' : this.calibReady ? 'You are measured!' : 'Stand tall';
      this.setupState.startEnabled = this.calibReady;
      if (!this.calibReady) {
        this.movement.beginCalibration();
        this.calibActive = true;
      }
    } else {
      this.setupState.mode = 'choose';
      this.setupState.startEnabled = false;
    }
    this.overlay = 'none';
    this.parentOpen = false;
    this.hud.innerHTML = '';
    this.renderSetup();
    this.audio.setSong('home');
  }

  private renderSetup() {
    if (this.screen !== 'setup') return;
    this.setupState.checks = { ...this.checks };
    this.ui.innerHTML = setupScreen(this.setupState);
    this.lastChipsKey = '';
    this.lastStartEnabled = false;
    this.updateSetupDynamic(0);
  }

  private async startCamera() {
    if (this.cameraStarting) return;
    const token = ++this.cameraToken;
    this.cameraStarting = true;
    this.cameraError = '';
    this.setupState.mode = 'loading';
    this.setupState.source = 'camera';
    this.setupState.error = '';
    this.setupState.loadingText = 'Asking for the camera…';
    this.setupState.loadingPct = 0.06;
    this.renderSetup();
    this.setLoading('Asking for the camera…', 0.06);
    try {
      await this.camera.start();
      if (token !== this.cameraToken) {
        this.camera.stop();
        return;
      }
      this.setLoading('Waking up the vision engine…', 0.16);
      const needTracker = !this.tracker || !this.tracker.ready || this.tracker.model !== this.settings.visionModel;
      if (needTracker) {
        this.tracker?.close();
        this.tracker = new PoseTracker(this.settings.visionModel);
        this.trackerReady = false;
        await this.tracker.init((stage, pct) => {
          if (token !== this.cameraToken) return;
          const p = 0.16 + (pct ?? 0) * 0.5;
          this.setLoading(stage, p);
        });
        if (token !== this.cameraToken) {
          this.camera.stop();
          this.tracker.close();
          return;
        }
        this.trackerReady = true;
      } else {
        this.trackerReady = true;
      }
      const needHands = !this.handTracker || !this.handTracker.ready;
      if (needHands) {
        this.handTracker?.close();
        this.handTracker = new HandTracker();
        this.handReady = false;
        await this.handTracker.init((stage, pct) => {
          if (token !== this.cameraToken) return;
          const p = 0.66 + (pct ?? 0) * 0.32;
          this.setLoading(stage, p);
        });
        if (token !== this.cameraToken) {
          this.camera.stop();
          this.handTracker.close();
          return;
        }
        this.handReady = this.handTracker.ready;
        this.handError = this.handTracker.error;
        this.handInterval = 110;
      } else {
        this.handReady = true;
        this.handError = '';
      }
      this.setLoading('Ready', 1);
      this.detectionInterval = 42;
      this.inputMode = 'camera';
      this.lastPrimary = null;
      this.lastSecond = null;
      this.movement.calibration = null;
      this.movement.reset();
      this.multiPlayer.reset();
      this.lastPoses = [];
      const lazyStart = GAME_META[this.selectedGameId as GameId]?.category === 'lazy';
      this.calibReady = lazyStart;
      this.calibActive = !lazyStart;
      if (!lazyStart) this.movement.beginCalibration();
      this.setupState.mode = 'live';
      this.setupState.source = 'camera';
      this.setupState.calibReady = lazyStart;
      this.setupState.calibProgress = lazyStart ? 1 : 0;
      this.setupState.calibStatus = lazyStart ? 'Sit comfortably' : 'Stand tall';
      this.setupState.startEnabled = lazyStart;
      this.checks = { jump: false, duck: false, lean: false, arms: false };
      this.setupState.model = this.settings.visionModel;
      if (this.screen === 'setup') this.renderSetup();
      this.audio.sfx('start');
      this.toast('Camera is on — everything stays on this device');
    } catch (err) {
      if (token !== this.cameraToken) return;
      this.camera.stop();
      this.cameraError = this.friendlyCameraError(err);
      this.inputMode = 'none';
      this.calibActive = false;
      this.setupState.mode = 'error';
      this.setupState.error = this.cameraError;
      this.setupState.source = 'camera';
      this.setupState.startEnabled = false;
      if (this.screen === 'setup') this.renderSetup();
      this.audio.sfx('soft');
    } finally {
      this.cameraStarting = false;
      this.trackerLoadPct = 0;
    }
  }

  private setLoading(text: string, pct: number) {
    this.trackerLoadPct = pct;
    this.setupState.loadingText = text;
    this.setupState.loadingPct = pct;
    const t = document.getElementById('setup-loading-text');
    const b = document.getElementById('setup-loading-bar');
    if (t) t.textContent = text;
    if (b) b.style.width = `${Math.round(pct * 100)}%`;
  }

  private friendlyCameraError(err: unknown) {
    if (err instanceof CameraError) {
      switch (err.code) {
        case 'denied':
          return 'Camera permission is blocked. In the browser address bar, allow the camera for this page, then try again.';
        case 'missing':
          return 'No camera was found. Plug one in or use demo controls to play.';
        case 'busy':
          return 'The camera is busy in another app (maybe a video call). Close it and try again, or use demo controls.';
        case 'insecure':
          return 'Camera needs an HTTPS page. Open the hosted URL (not localhost over plain HTTP) or use demo controls.';
        case 'unsupported':
          return 'This browser cannot use a camera. Try Chrome, Edge, Firefox or Safari, or use demo controls.';
        default:
          return `${err.message} Try again, or use demo controls.`;
      }
    }
    return 'The camera or tracking model could not start. Try again, or use demo controls.';
  }

  private chooseDemo() {
    this.cameraToken++;
    this.camera.stop();
    this.cameraStarting = false;
    this.inputMode = 'demo';
    this.cameraError = '';
    this.demo.reset();
    this.calibActive = false;
    this.calibReady = true;
    this.setupSkipped = true;
    this.setupState.mode = 'demo';
    this.setupState.source = 'demo';
    this.setupState.calibReady = true;
    this.setupState.calibProgress = 1;
    this.setupState.startEnabled = true;
    this.setupState.demoOnly = true;
    if (this.screen === 'setup') this.renderSetup();
    this.audio.sfx('select');
    this.toast('Demo mode — keyboard + mouse. Not camera tracking.');
  }

  private stopCamera() {
    this.cameraToken++;
    this.camera.stop();
    this.cameraStarting = false;
    if (this.inputMode === 'camera') this.inputMode = 'none';
  }

  private startSession() {
    this.abortRecording();
    const id = this.selectedGameId;
    if (!id) return;
    if (this.inputMode === 'camera' && (!this.trackerReady || !this.camera.active)) {
      this.showSetup(id);
      return;
    }
    if (this.inputMode === 'none') {
      this.showSetup(id);
      return;
    }
    const meta = GAME_META[id];
    this.session?.dispose();
    this.fx.clear();
    this.artworkData = null;
    this.demo.reset();
    this.demo.active = this.inputMode === 'demo';
    this.screen = 'game';
    this.overlay = 'countdown';
    this.parentOpen = false;
    this.resultTimeUp = false;
    this.lastResult = null;
    this.selectedGameId = id;
    this.movement.reset();
    this.hud.innerHTML = hudHTML(meta, this.inputMode === 'demo');
    this.hud.classList.remove('in-pause');
    this.hud.classList.add('in-countdown');
    this.ui.innerHTML = countdownHTML(meta);
    this.lastHintKey = '';
    this.session = new GameSession(
      this.stage,
      this.audio,
      this.fx,
      this.settings,
      meta,
      this.inputMode === 'demo' ? 'demo' : 'camera',
      {
        onCountdown: (value) => this.onCountdown(value),
        onHud: (h) => this.applyHud(h),
        onPause: (open, reason) => this.onPause(open, reason),
        onEnd: (r) => this.onSessionEnd(r),
      },
      this.camera,
    );
    void this.requestWakeLock();
    void this.audio.unlock();
  }

  private onCountdown(value: number | null) {
    if (this.screen !== 'game') return;
    if (value === null) {
      this.hud.classList.remove('in-countdown');
      if (this.overlay === 'countdown') {
        const el = document.getElementById('countdown');
        if (el) el.remove();
        this.overlay = 'none';
      }
      return;
    }
    const el = document.getElementById('count-num');
    if (!el) return;
    el.textContent = String(value);
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }

  private applyHud(h: HudModel) {
    if (this.screen !== 'game') return;
    const score = document.getElementById('hud-score-num');
    if (score && score.textContent !== String(h.score)) {
      score.textContent = h.score.toLocaleString('en-US');
      const bubble = score.closest('.hud-score');
      if (bubble) {
        bubble.classList.remove('pop');
        void (bubble as HTMLElement).offsetWidth;
        bubble.classList.add('pop');
      }
    }
    const bar = document.getElementById('hud-progress-bar');
    if (bar) bar.style.width = `${Math.round(h.progress * 1000) / 10}%`;
    const goal = document.getElementById('hud-goal');
    if (goal) goal.textContent = h.goal;
    const combo = document.getElementById('hud-combo');
    if (combo) {
      const on = h.combo > 1;
      combo.classList.toggle('on', on);
      combo.textContent = on ? `x${h.combo}` : `x0`;
    }
    const hint = document.getElementById('hud-hint');
    if (hint) {
      const key = `${h.hint}|${h.hintIcon ?? ''}`;
      if (key !== this.lastHintKey) {
        this.lastHintKey = key;
        hint.innerHTML = `${h.hintIcon ? moveIcon(h.hintIcon) : icons.sparkle}<span id="hud-hint-text">${h.hint}</span>`;
      }
      hint.classList.toggle('hide', !h.hint);
    }
    const prompt = document.getElementById('hud-prompt');
    if (prompt) {
      if (h.prompt) {
        prompt.style.display = 'block';
        prompt.innerHTML = `${h.prompt}${h.promptSub ? `<small>${h.promptSub}</small>` : ''}`;
      } else {
        prompt.style.display = 'none';
      }
    }
  }

  private onPause(open: boolean, reason: 'user' | 'lost') {
    if (this.screen !== 'game') return;
    if (open) {
      if (reason === 'lost') {
        this.abortRecording();
        this.overlay = 'lost';
        this.ui.innerHTML = lostHTML(true);
        this.demo.active = false;
      } else {
        this.overlay = 'pause';
        this.ui.innerHTML = pauseHTML();
        this.hud.classList.add('in-pause');
        this.demo.active = false;
      }
    } else {
      if (this.overlay === 'lost' || this.overlay === 'pause') {
        this.ui.innerHTML = '';
        this.overlay = 'none';
      }
      this.hud.classList.remove('in-pause');
      this.demo.active = this.inputMode === 'demo' && !!this.session;
    }
  }

  private pauseGame() {
    if (!this.session || (this.session.phase !== 'playing' && this.session.phase !== 'intro')) return;
    if (this.recorder.active) {
      void this.finishRecording();
      return;
    }
    this.session.pause();
  }

  private onSessionEnd(result: GameResult) {
    this.abortRecording();
    this.releaseWakeLock();
    this.demo.active = false;
    this.lastResult = result;
    this.overlay = 'results';
    this.hud.innerHTML = '';
    this.hud.classList.remove('in-countdown', 'in-pause');
    this.audio.setSong('results');
    const prev = this.progress.games[result.meta.id] ?? { best: 0, stars: 0, plays: 0 };
    const firstPlay = prev.plays === 0;
    const isBest = result.score > prev.best;
    const openEnded = result.meta.openEnded === true;
    this.progress.games[result.meta.id] = {
      best: openEnded ? prev.best : Math.max(prev.best, result.score),
      stars: openEnded ? prev.stars : Math.max(prev.stars, result.stars),
      plays: prev.plays + 1,
    };
    this.progress.totalPlays++;
    this.progress.lastPlayed = new Date().toISOString();
    saveProgress(this.progress);
    this.totalPlay += result.duration;
    const cap = this.settings.sessionMinutes * 60;
    this.resultTimeUp = cap > 0 && this.totalPlay >= cap && !this.breakShown;
    if (result.meta.id === 'paint' || result.meta.id === 'light') {
      const game = this.session?.game as unknown as { getArtwork?: () => string };
      if (game?.getArtwork) {
        try {
          this.artworkData = game.getArtwork();
        } catch {
          this.artworkData = null;
        }
      }
    }
    const title = openEnded ? 'WHAT A SESSION!' : result.stars >= 3 ? 'MAGNIFICENT!' : result.stars === 2 ? 'BRILLIANT!' : result.stars === 1 ? 'WONDERFUL!' : 'LOVELY PLAY!';
    const reasonText = openEnded ? 'OPEN PLAY' : result.laps ? `${result.laps + 1} ROUNDS` : result.reason === 'complete' ? 'WORLD COMPLETE' : result.reason === 'time' ? 'GOOD LONG PLAY' : 'GOOD PLAY';
    const kicker = `${result.meta.title.toUpperCase()} · ${reasonText}`;
    const mins = Math.max(1, Math.round(result.duration / 60));
    this.ui.innerHTML = resultsHTML({
      title,
      kicker,
      stars: result.stars,
      score: result.score,
      scoreLabel: result.meta.scoreLabel,
      bestText: firstPlay ? 'A brand new adventure!' : isBest ? 'New personal best!' : `Best so far: ${Math.max(prev.best, result.score).toLocaleString('en-US')}`,
      gameId: result.meta.id,
      canSaveArt: (result.meta.id === 'paint' || result.meta.id === 'light') && this.settings.allowArtworkDownload && !!this.artworkData,
      timeUp: this.resultTimeUp,
      openEnded,
      durationText: `You played for ${mins} minute${mins === 1 ? '' : 's'} — every movement mattered.${result.laps ? ` ${result.laps + 1} endless rounds!` : ''}`,
    });
    const meta = result.meta;
    this.fx.burst(this.stage.W * 0.5, this.stage.H * 0.38, {
      count: 40, kind: ['confetti', 'star', 'heart'], color: [meta.accent, meta.accent2, '#FFF4DD', '#FFD166'],
      speed: 380, life: 1.8, gravity: 180, size: 10, glow: 6,
    });
  }

  private replay() {
    if (!this.lastResult) return;
    if (this.resultTimeUp) {
      this.showBreak();
      return;
    }
    const id = this.lastResult.meta.id;
    this.session?.dispose();
    this.session = null;
    this.ui.innerHTML = '';
    this.overlay = 'none';
    this.continuePlay(id);
  }

  private worldsOrHome() {
    if (this.resultTimeUp) {
      this.showBreak();
    } else {
      this.goHome();
    }
  }

  private showBreak() {
    this.abortRecording();
    this.breakShown = true;
    if (this.session) {
      this.session.dispose();
      this.session = null;
    }
    this.releaseWakeLock();
    this.screen = 'break';
    this.overlay = 'none';
    this.parentOpen = false;
    this.hud.innerHTML = '';
    this.ui.innerHTML = breakHTML(Math.max(1, Math.round(this.totalPlay / 60)));
    this.audio.setSong('home');
    this.fx.clear();
    this.demo.active = false;
  }

  private endBreak(continuePlay: boolean) {
    this.totalPlay = 0;
    this.breakShown = false;
    this.goHome();
    if (continuePlay) this.toast('Stretch done — the garden is open');
  }

  private stopGameAndHome() {
    if (this.session) {
      this.session.dispose();
      this.session = null;
    }
    this.releaseWakeLock();
    this.goHome();
  }

  private startRecording() {
    if (!this.session || this.screen !== 'game') return;
    if (!Recorder.supported()) {
      this.toast('This browser cannot record locally');
      return;
    }
    if (this.recorder.active) return;
    void this.audio.unlock();
    if (this.session.phase === 'paused') {
      this.session.resume();
    } else if (this.session.phase !== 'playing') {
      return;
    }
    this.ui.innerHTML = '';
    this.overlay = 'none';
    this.hud.classList.remove('in-pause');
    const ok = this.recorder.start(this.stage.canvas, this.audio);
    if (!ok) {
      this.toast('Recording could not start');
      return;
    }
    if (this.recordingUrl) {
      URL.revokeObjectURL(this.recordingUrl);
      this.recordingUrl = null;
    }
    this.recordingSeconds = 20;
    this.hud.insertAdjacentHTML(
      'beforeend',
      `<div class="rec-pill" id="rec-pill"><span class="rec-dot"></span><span id="rec-time">20s · recording locally</span></div>`,
    );
    this.recordingTicker = window.setInterval(() => this.updateRecordingPill(), 200);
    this.recordingTimer = window.setTimeout(() => { void this.finishRecording(); }, 20_000);
    this.audio.sfx('start');
    this.toast('Recording for 20 seconds — local only');
  }

  private updateRecordingPill() {
    const el = document.getElementById('rec-time');
    if (!el) return;
    const remaining = Math.max(0, 20 - this.recorder.elapsed);
    el.textContent = `${remaining.toFixed(0)}s · recording locally`;
  }

  private async finishRecording() {
    if (!this.recorder.active) return;
    const seconds = Math.max(1, Math.round(this.recorder.elapsed));
    window.clearTimeout(this.recordingTimer);
    window.clearInterval(this.recordingTicker);
    document.getElementById('rec-pill')?.remove();
    const blob = await this.recorder.stop();
    if (!blob) {
      this.toast('No clip was captured');
      return;
    }
    this.recordingSeconds = seconds;
    this.recordingUrl = URL.createObjectURL(blob);
    if (this.session && this.session.phase === 'playing') this.session.pause();
    this.overlay = 'recording';
    this.ui.innerHTML = recordingHTML(this.recordingUrl, seconds);
    this.hud.classList.add('in-pause');
    this.audio.sfx('sparkle');
  }

  private downloadRecording() {
    if (!this.recordingUrl) return;
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.href = this.recordingUrl;
    a.download = `wallplay-moment-${stamp}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    this.toast('Clip saved to your downloads');
  }

  private closeRecording() {
    if (this.recordingUrl) URL.revokeObjectURL(this.recordingUrl);
    this.recordingUrl = null;
    this.ui.innerHTML = '';
    this.hud.classList.remove('in-pause');
    this.overlay = 'none';
    if (this.session && this.session.phase === 'paused') this.session.resume();
  }

  private abortRecording() {
    if (this.recordingTimer) window.clearTimeout(this.recordingTimer);
    if (this.recordingTicker) window.clearInterval(this.recordingTicker);
    this.recordingTimer = 0;
    this.recordingTicker = 0;
    document.getElementById('rec-pill')?.remove();
    if (this.recorder.active) void this.recorder.stop();
    if (this.recordingUrl) URL.revokeObjectURL(this.recordingUrl);
    this.recordingUrl = null;
  }

  private switchToDemo() {
    if (!this.session) return;
    this.cameraToken++;
    this.camera.stop();
    this.inputMode = 'demo';
    this.session.source = 'demo';
    this.demo.reset();
    this.demo.active = true;
    this.ui.innerHTML = '';
    this.overlay = 'none';
    this.hud.innerHTML = hudHTML(this.session.meta, true);
    this.hud.classList.remove('in-pause');
    this.toast('Demo controls on — keyboard + mouse. Camera is off.');
    this.audio.sfx('select');
  }

  private onCameraEnded() {
    this.cameraError = 'Camera disconnected.';
    this.toast('The camera disconnected. Reconnect it in Parents’ corner or use demo controls.');
    if (this.screen === 'setup') {
      this.camera.stop();
      this.inputMode = 'none';
      this.setupState.mode = 'error';
      this.setupState.error = 'The camera was disconnected. Check the cable, then try again.';
      this.renderSetup();
    }
    if (this.session && this.session.phase === 'playing') {
      this.session.pause('lost');
    }
  }

  // ------------------------------------------------------------ parent sheet

  private openParentSheet() {
    if (this.parentOpen) return;
    if (this.session && this.session.phase === 'playing') {
      this.pauseGame();
    }
    this.parentOpen = true;
    this.resetArmed = false;
    this.ui.insertAdjacentHTML('beforeend', parentSheet({
      settings: this.settings,
      cameraLive: this.inputMode === 'camera' && this.trackerReady && !!this.camera.active,
      cameraError: this.cameraError,
      hasArtwork: !!this.artworkData,
      modelBusy: this.cameraStarting,
    }));
    const sheet = document.getElementById('parent-sheet');
    const close = sheet?.querySelector<HTMLElement>('[data-action="close-parent"]');
    close?.focus();
    this.audio.sfx('select');
  }

  private closeParentSheet() {
    if (!this.parentOpen) return;
    document.getElementById('parent-sheet')?.remove();
    this.parentOpen = false;
    this.resetArmed = false;
  }

  private setSeg(name: string, value: string) {
    const seg = this.ui.querySelector<HTMLElement>(`[data-seg="${name}"]`);
    if (!seg) return;
    seg.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', (b as HTMLElement).dataset.value === value);
    });
  }

  private cycleEnergy() {
    const order: Settings['energyMode'][] = ['active', 'relaxed', 'lazy'];
    const i = order.indexOf(this.settings.energyMode);
    this.settings.energyMode = order[(i + 1) % order.length];
    saveSettings(this.settings);
    this.homeCategory = this.settings.energyMode === 'lazy' ? 'lazy' : this.settings.energyMode === 'relaxed' ? 'create' : 'play';
    this.goHome();
    const info = this.settings.energyMode === 'lazy'
      ? 'LAZY · sofa worlds, hands only'
      : this.settings.energyMode === 'relaxed'
        ? 'RELAXED · gentle sitting or standing'
        : 'ACTIVE · full-body worlds';
    this.toast(info);
    this.audio.sfx('select');
  }

  private refreshEnergyChip() {
    const chip = this.ui.querySelector<HTMLElement>('.energy-pill');
    if (!chip) return;
    const mode = this.settings.energyMode;
    const label = mode === 'lazy' ? 'Lazy' : mode === 'relaxed' ? 'Relaxed' : 'Active';
    const hint = mode === 'lazy' ? 'sofa-friendly hand play' : mode === 'relaxed' ? 'gentle standing or sitting' : 'full-body play';
    chip.classList.remove('active', 'relaxed', 'lazy');
    chip.classList.add(mode);
    const b = chip.querySelector('b');
    const small = chip.querySelector('small');
    if (b) b.textContent = label;
    if (small) small.textContent = hint;
  }

  private cycleLength() {
    const order: Settings['playLength'][] = ['quick', 'normal', 'long', 'endless'];
    const i = order.indexOf(this.settings.playLength);
    this.settings.playLength = order[(i + 1) % order.length];
    saveSettings(this.settings);
    this.refreshLengthChip();
    const info = playLengthInfo(this.settings.playLength);
    this.toast(`World length: ${info.label} · ${info.short} — ${info.hint}`);
    this.audio.sfx('select');
  }

  private refreshLengthChip() {
    const info = playLengthInfo(this.settings.playLength);
    const chip = this.ui.querySelector<HTMLElement>('.length-pill');
    if (!chip) return;
    const b = chip.querySelector('b');
    const small = chip.querySelector('small');
    if (b) b.textContent = `${info.label} play`;
    if (small) small.textContent = `${info.short} · ${info.hint}`;
  }

  private changeSetting(name: string, value: string) {    if (name === 'difficulty') {
      this.settings.difficulty = value as Settings['difficulty'];
      this.setSeg(name, value);
    } else if (name === 'length') {
      this.settings.playLength = value as Settings['playLength'];
      this.setSeg(name, value);
      const info = playLengthInfo(this.settings.playLength);
      this.toast(`World length: ${info.label} · ${info.short} — ${info.hint}`);
      this.refreshLengthChip();
    } else if (name === 'energy') {
      this.settings.energyMode = value as Settings['energyMode'];
      this.setSeg(name, value);
      this.refreshEnergyChip();
      this.homeCategory = value === 'lazy' ? 'lazy' : value === 'relaxed' ? 'create' : 'play';
      this.toast(value === 'lazy' ? 'LAZY mode — sofa worlds' : value === 'relaxed' ? 'RELAXED mode' : 'ACTIVE mode');
    } else if (name === 'corner') {
      this.settings.previewCorner = value as Settings['previewCorner'];
      this.setSeg(name, value);
      this.applyPreviewSettings();
    } else if (name === 'posture') {
      this.settings.postureMode = value as Settings['postureMode'];
      this.movement.postureOverride = this.settings.postureMode;
      this.setSeg(name, value);
      this.toast(value === 'auto' ? 'Body position: automatic' : `Body position: ${value}`);
    } else if (name === 'session') {
      this.settings.sessionMinutes = parseInt(value, 10);
      this.setSeg(name, value);
      this.breakShown = false;
    } else if (name === 'quality') {
      this.settings.quality = value as Settings['quality'];
      this.setSeg(name, value);
      this.qualityScale = value === 'high' ? 1 : value === 'balanced' ? 0.9 : value === 'lite' ? 0.75 : this.qualityScale;
      this.stage.setQualityScale(this.qualityScale);
      this.fx.budget = this.qualityScale;
    } else if (name === 'model') {
      this.settings.visionModel = value as Settings['visionModel'];
      this.setSeg(name, value);
      if (value === 'full') fetch('/models/pose_landmarker_full.task').catch(() => {});
      this.toast('Tracking model will switch next time the camera starts');
    } else if (name === 'reminder') {
      this.settings.safetyReminder = value as Settings['safetyReminder'];
      this.setSeg(name, value);
    }
    saveSettings(this.settings);
  }

  private toggleSetting(name: 'muted' | 'reducedMotion' | 'allowArtworkDownload' | 'liveCamera' | 'showPreview', el: HTMLElement) {
    this.settings[name] = !this.settings[name];
    el.classList.toggle('on', this.settings[name]);
    el.setAttribute('aria-pressed', String(this.settings[name]));
    if (name === 'muted') {
      this.syncSoundIcons();
      this.toast(this.settings.muted ? 'Sound muted' : 'Sound on');
    }
    if (name === 'reducedMotion') {
      document.body.classList.toggle('reduce-motion', this.settings.reducedMotion);
      this.toast(this.settings.reducedMotion ? 'Calm mode on' : 'Calm mode off');
    }
    if (name === 'allowArtworkDownload') {
      this.toast(this.settings.allowArtworkDownload ? 'Artwork downloads allowed' : 'Artwork downloads blocked');
    }
    if (name === 'liveCamera') {
      this.toast(this.settings.liveCamera ? 'Live player on' : 'Live player hidden — illustrated world');
    }
    if (name === 'showPreview') {
      this.applyPreviewSettings();
      this.toast(this.settings.showPreview ? 'Camera preview on' : 'Camera preview hidden');
    }
    this.applySettings();
  }

  private syncSoundIcons() {
    this.ui.querySelectorAll<HTMLElement>('[data-action="sound"]').forEach((b) => {
      b.innerHTML = this.settings.muted ? icons.mute : icons.speaker;
      b.setAttribute('aria-label', this.settings.muted ? 'Unmute' : 'Mute sound');
    });
  }

  private async toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      this.toast('Fullscreen is blocked in this browser');
    }
  }

  private saveArtwork() {
    if (!this.settings.allowArtworkDownload) {
      this.toast('A grown-up can allow artwork downloads in Parents’ corner');
      return;
    }
    const game = this.session?.game as unknown as { getArtwork?: () => string };
    const data = game?.getArtwork?.() ?? this.artworkData;
    if (!data) {
      this.toast('No artwork to save yet');
      return;
    }
    this.artworkData = data;
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = data;
    a.download = `wallplay-artwork-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    this.toast('Artwork saved to your downloads');
    this.audio.sfx('success');
  }

  private cameraSetupFromParents() {
    this.closeParentSheet();
    if (this.session) {
      this.session.dispose();
      this.session = null;
    }
    this.releaseWakeLock();
    this.stopCamera();
    this.inputMode = 'none';
    this.hud.innerHTML = '';
    this.ui.innerHTML = '';
    this.showSetup(this.selectedGameId ?? 'lava');
  }

  private resetLocalData() {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.toast('Tap reset once more to clear all local settings and stars');
      return;
    }
    clearAllLocalData();
    this.settings = { ...DEFAULT_SETTINGS };
    this.progress = { ...DEFAULT_PROGRESS, games: {} };
    saveSettings(this.settings);
    saveProgress(this.progress);
    this.resetArmed = false;
    this.applySettings();
    this.closeParentSheet();
    this.goHome();
    this.toast('Local data cleared. A fresh start!');
  }

  // -------------------------------------------------------------- ui actions

  private onClick(e: MouseEvent) {
    void this.audio.unlock();
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (!action || action === 'hold-pause' || action === 'safety-always') return;
    switch (action) {
      case 'enter':
        void this.enter();
        break;
      case 'play':
        if (target.dataset.game) this.requestPlay(target.dataset.game as GameId);
        break;
      case 'category':
        if (target.dataset.category) {
          this.homeCategory = target.dataset.category as GameCategory;
          this.goHome();
        }
        break;
      case 'cycle-length':
        this.cycleLength();
        break;
      case 'cycle-energy':
        this.cycleEnergy();
        break;
      case 'parents': {
        e.stopPropagation();
        this.openParentSheet();
        break;
      }
      case 'close-parent':
        this.closeParentSheet();
        break;
      case 'sound':
        this.settings.muted = !this.settings.muted;
        this.applySettings();
        this.syncSoundIcons();
        this.toast(this.settings.muted ? 'Sound muted' : 'Sound on');
        break;
      case 'fullscreen':
        void this.toggleFullscreen();
        break;
      case 'back':
        if (this.parentOpen) this.closeParentSheet();
        else if (this.screen === 'safety' || this.screen === 'setup') this.goHome();
        break;
      case 'safety-accept':
        this.acceptSafety();
        break;
      case 'use-camera':
        void this.startCamera();
        break;
      case 'retry-camera':
        void this.startCamera();
        break;
      case 'use-demo':
        this.chooseDemo();
        break;
      case 'skip-calibration':
        this.setupSkipped = true;
        this.calibReady = true;
        this.setupState.calibReady = true;
        this.setupState.startEnabled = true;
        this.updateSetupDynamic(0);
        this.startSession();
        break;
      case 'start-play':
        if (this.setupState.startEnabled || this.setupSkipped) this.startSession();
        break;
      case 'resume':
        this.session?.resume();
        break;
      case 'restart':
        this.abortRecording();
        if (this.session) {
          const id = this.session.meta.id;
          this.session.dispose();
          this.session = null;
          this.ui.innerHTML = '';
          this.overlay = 'none';
          this.selectedGameId = id;
          this.continuePlay(id);
        }
        break;
      case 'stop-game':
        this.abortRecording();
        this.stopGameAndHome();
        break;
      case 'record-start':
        this.startRecording();
        break;
      case 'record-download':
        this.downloadRecording();
        break;
      case 'record-close':
        this.closeRecording();
        break;
      case 'use-demo-midgame':
        this.switchToDemo();
        break;
      case 'play-again':
        this.replay();
        break;
      case 'worlds':
        this.worldsOrHome();
        break;
      case 'home':
        if (this.screen === 'break') this.endBreak(false);
        else this.worldsOrHome();
        break;
      case 'save-art':
        this.saveArtwork();
        break;
      case 'break-continue':
        this.endBreak(true);
        break;
      case 'set-difficulty':
      case 'set-session':
      case 'set-quality':
      case 'set-model':
      case 'set-reminder':
      case 'set-length':
      case 'set-energy':
      case 'set-corner':
      case 'set-posture':
        this.changeSetting(action.replace('set-', ''), target.dataset.value ?? '');
        break;
      case 'toggle-mute':
        this.toggleSetting('muted', target);
        break;
      case 'toggle-calm':
        this.toggleSetting('reducedMotion', target);
        break;
      case 'toggle-artwork':
        this.toggleSetting('allowArtworkDownload', target);
        break;
      case 'toggle-live-camera':
        this.toggleSetting('liveCamera', target);
        break;
      case 'toggle-preview':
        this.toggleSetting('showPreview', target);
        break;
      case 'camera-setup':
        this.cameraSetupFromParents();
        break;
      case 'reset-data':
        this.resetLocalData();
        break;
      default:
        break;
    }
  }

  private onInput(e: Event) {
    const el = e.target as HTMLInputElement | null;
    if (!el || !el.dataset?.setting) return;
    const key = el.dataset.setting;
    const value = parseFloat(el.value);
    if (!Number.isFinite(value)) return;
    if (key === 'master' || key === 'music' || key === 'sfx') {
      this.settings[key] = value;
      const label = this.ui.querySelector<HTMLElement>(`[data-value="${key}"]`);
      if (label) label.textContent = `${Math.round(value * 100)}%`;
      this.applySettings();
    } else if (key === 'overscan') {
      this.settings.overscan = value;
      const label = this.ui.querySelector<HTMLElement>('[data-value="overscan"]');
      if (label) label.textContent = `${Math.round(value * 100)}%`;
      this.applySettings();
    } else if (key === 'previewSize') {
      this.settings.previewSize = value;
      const label = this.ui.querySelector<HTMLElement>('[data-value="previewSize"]');
      if (label) label.textContent = `${Math.round(value * 100)}%`;
      this.applyPreviewSettings();
      saveSettings(this.settings);
    }
  }

  private onKeyDown(e: KeyboardEvent) {
    void this.audio.unlock();
    const tag = (e.target as HTMLElement | null)?.tagName;
    const typing = !!tag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);
    if (this.screen === 'welcome' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      void this.enter();
      return;
    }
    if (typing) return;
    if (e.key === 'Escape') {
      if (this.overlay === 'recording') {
        this.closeRecording();
        return;
      }
      if (this.parentOpen) {
        this.closeParentSheet();
      } else if (this.screen === 'game' && this.session) {
        if (this.session.phase === 'playing') this.pauseGame();
        else if (this.session.phase === 'paused') this.session.resume();
      } else if (this.screen === 'safety' || this.screen === 'setup') {
        this.goHome();
      }
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      this.openParentSheet();
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      void this.toggleFullscreen();
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      this.settings.muted = !this.settings.muted;
      this.applySettings();
      this.syncSoundIcons();
      return;
    }
    if (this.screen === 'home' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      const cards = Array.from(this.ui.querySelectorAll<HTMLElement>('.card'));
      if (!cards.length) return;
      const active = document.activeElement as HTMLElement | null;
      let idx = cards.indexOf(active as HTMLElement);
      if (idx < 0) idx = 0;
      const cols = 4;
      const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? cols : -cols;
      const next = clamp(idx + delta, 0, cards.length - 1);
      cards[next].focus();
      e.preventDefault();
    }
  }

  private holdTimerId = 0;

  private onPointerDown(e: PointerEvent) {
    void this.audio.unlock();
    this.attract.pointer.x = e.clientX / Math.max(1, window.innerWidth);
    this.attract.pointer.y = e.clientY / Math.max(1, window.innerHeight);
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action="hold-pause"]');
    if (!target || !this.session || (this.session.phase !== 'playing' && this.session.phase !== 'intro')) return;
    this.holdStart = performance.now();
    const ring = document.getElementById('pause-ring');
    window.clearInterval(this.holdTimerId);
    this.holdTimerId = window.setInterval(() => {
      const p = clamp((performance.now() - this.holdStart) / 650);
      if (ring) ring.style.setProperty('--hold', `${p * 360}deg`);
      if (p >= 1) {
        window.clearInterval(this.holdTimerId);
        if (ring) ring.style.setProperty('--hold', '360deg');
        this.pauseGame();
        window.setTimeout(() => ring?.style.setProperty('--hold', '0deg'), 400);
      }
    }, 30);
  }

  private onPointerUp() {
    if (this.holdTimerId) {
      window.clearInterval(this.holdTimerId);
      this.holdTimerId = 0;
      const ring = document.getElementById('pause-ring');
      if (ring) ring.style.setProperty('--hold', '0deg');
    }
  }

  private bindEvents() {
    this.ui.addEventListener('click', (e) => this.onClick(e));
    this.ui.addEventListener('input', (e) => this.onInput(e));
    this.ui.addEventListener('change', (e) => {
      const el = e.target as HTMLInputElement | null;
      if (el?.dataset?.action === 'safety-always') {
        this.settings.safetyReminder = el.checked ? 'always' : 'once';
        saveSettings(this.settings);
      }
    });
    document.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    document.addEventListener('pointerup', () => this.onPointerUp());
    document.addEventListener('pointercancel', () => this.onPointerUp());
    document.addEventListener('pointermove', (e) => {
      this.attract.pointer.x = e.clientX / Math.max(1, window.innerWidth);
      this.attract.pointer.y = e.clientY / Math.max(1, window.innerHeight);
    });
    document.addEventListener('keydown', (e) => this.onKeyDown(e));
    document.addEventListener('fullscreenchange', () => {
      this.applyOverscan();
    });
  }

  // ------------------------------------------------------------ setup dynamic

  private updateSetupDynamic(dt: number) {
    if (this.screen !== 'setup') return;
    if (this.setupState.mode === 'loading') {
      const t = document.getElementById('setup-loading-text');
      const b = document.getElementById('setup-loading-bar');
      if (t) t.textContent = this.setupState.loadingText;
      if (b) b.style.width = `${Math.round(this.setupState.loadingPct * 100)}%`;
      return;
    }
    if (this.setupState.mode !== 'live') return;
    const canvas = document.getElementById('camera-preview') as HTMLCanvasElement | null;
    if (canvas && this.camera.active) {
      this.camera.drawPreview(canvas, this.lastPrimary ?? undefined);
    }
    // calibration
    if (this.calibActive) {
      const p = this.movement.calibrationProgress;
      if (this.movement.calibrationReady && this.body.present) {
        const calib = this.movement.finishCalibration();
        this.calibActive = false;
        if (calib) {
          this.calibReady = true;
          this.setupState.calibReady = true;
          this.setupState.calibProgress = 1;
          this.setupState.startEnabled = true;
          this.setupSkipped = false;
          this.audio.sfx('star');
          this.toast('You are measured — try a jump, a crouch and a lean');
        }
      }
      this.setupState.calibProgress = this.calibReady ? 1 : p;
      const ring = document.getElementById('calib-ring');
      if (ring) ring.setAttribute('stroke-dashoffset', String(263.9 * (1 - this.setupState.calibProgress)));
    }
    // checks
    if (this.body.present && (this.calibReady || this.setupSkipped)) {
      if (this.body.justJumped) this.markCheck('jump');
      if (this.body.justCrouched) this.markCheck('duck');
      if (Math.abs(this.body.lean) > 0.45) this.markCheck('lean');
      if (this.body.armsUp || this.body.armsWide) this.markCheck('arms');
    }
    // status copy
    const status = document.getElementById('calib-status');
    const lazySetup = GAME_META[this.setupState.gameId as GameId]?.category === 'lazy';
    if (status) {
      let main: string;
      let sub: string;
      if (lazySetup) {
        main = this.body.handState.count > 0 || this.body.present ? 'Ready when you are' : 'Sit into view';
        sub = 'Sofa mode — hands and upper body are enough';
      } else if (!this.body.present) {
        main = 'Step into the frame';
        sub = 'Head to feet inside the golden zone';
      } else if (!this.calibReady) {
        main = 'Hold still — measuring you';
        sub = `${Math.round(this.setupState.calibProgress * 100)}% · stand tall and relaxed`;
      } else {
        main = 'You are measured!';
        sub = 'Try a jump, a crouch, a lean and arms up';
      }
      if (status.dataset.main !== main) {
        status.dataset.main = main;
        status.innerHTML = `${main}<small>${sub}</small>`;
      } else if (status.querySelector('small')?.textContent !== sub) {
        const small = status.querySelector('small');
        if (small) small.textContent = sub;
        else status.innerHTML = `${main}<small>${sub}</small>`;
      }
    }
    // chips
    const lightOk = this.camera.stats.ok;
    const height = this.body.height;
    const seen = this.body.present || (lazySetup && this.body.handState.count > 0);
    const distanceOk = lazySetup ? seen : this.body.present && height > 0.26 && height < 0.94;
    const distanceHint = lazySetup ? (seen ? 'No standing needed' : 'Show a hand') : !this.body.present ? 'Step into view' : height <= 0.26 ? 'Closer, please' : height >= 0.94 ? 'A step back' : 'Nice distance';
    const centered = lazySetup ? seen : this.body.present && this.body.x > 0.24 && this.body.x < 0.76;
    this.setupState.chips = {
      body: seen,
      light: lightOk,
      distance: distanceOk,
      center: centered,
    };
    this.setupState.lightWarn = !lightOk;
    this.setupState.distanceHint = distanceHint;
    const chipsKey = `${+seen}${+lightOk}${+distanceOk}${+centered}${distanceHint}`;
    if (chipsKey !== this.lastChipsKey) {
      this.lastChipsKey = chipsKey;
      const wrap = document.getElementById('setup-chips');
      if (wrap) {
        const chip = (on: boolean, text: string) => `<span class="chip ${on ? 'ok' : 'warn'}"><span class="dot"></span>${text}</span>`;
        wrap.innerHTML = [
          chip(seen, seen ? (this.body.present ? 'I can see you' : 'I can see your hand') : 'Looking for you…'),
          chip(lightOk, lightOk ? 'Light looks good' : 'A little dark'),
          chip(distanceOk, distanceOk ? 'Nice distance' : distanceHint),
          chip(centered, centered ? 'Centred' : 'Move to centre'),
        ].join('');
      }
    }
    // move check classes
    for (const key of Object.keys(this.checks) as CheckKey[]) {
      const el = this.ui.querySelector<HTMLElement>(`[data-check="${key}"]`);
      if (el) el.classList.toggle('on', this.checks[key]);
    }
    const enabled = this.calibReady || this.setupSkipped;
    this.setupState.startEnabled = enabled;
    if (enabled !== this.lastStartEnabled) {
      this.lastStartEnabled = enabled;
      const btn = document.getElementById('setup-start') as HTMLButtonElement | null;
      if (btn) btn.disabled = !enabled;
    }
    void dt;
  }

  private markCheck(key: CheckKey) {
    if (this.checks[key]) return;
    this.checks[key] = true;
    this.audio.sfx('tick', { volume: 0.5, pitch: 1.3 });
    const el = this.ui.querySelector<HTMLElement>(`[data-check="${key}"]`);
    el?.classList.add('on');
    const done = Object.values(this.checks).filter(Boolean).length;
    if (done === 4) {
      this.toast('All four moves found — you are ready!');
      this.audio.sfx('sparkle');
    }
  }

  // ------------------------------------------------------------------- loop

  private tick = (now: number) => {
    const dt = clamp((now - this.lastFrame) / 1000, 0.001, 0.05);
    this.lastFrame = now;
    this.clock += dt;
    this.fps = this.fps * 0.95 + (1 / dt) * 0.05;
    this.updateInput(dt, now);
    if (this.session) {
      this.session.update(dt, this.body);
      this.session.render();
    } else {
      this.stage.begin();
      this.attract.render(this.stage.ctx, this.stage.W, this.stage.H, this.clock, 0.2);
      this.stage.end();
    }
    if (this.screen === 'setup') this.updateSetupDynamic(dt);
    if (this.screen === 'home') this.updateBodyCursor(dt);
    this.updateGestureNav(dt);
    this.toastPostureSuggestion();
    this.updatePreview(now);
    this.maybeAdapt(now);
    this.raf = requestAnimationFrame(this.tick);
  };

  private updateInput(dt: number, now: number) {
    const inSetup = this.screen === 'setup';
    const inGame = this.screen === 'game';
    this.demo.active = inGame && !!this.session && (this.session.phase === 'playing' || this.session.phase === 'intro') && this.inputMode === 'demo';
    if (this.inputMode === 'demo') {
      this.body = this.demo.update(dt);
      this.body.players = [livePlayerFromBody(this.body)];
      this.body.handState = handsFromBody(this.body, false);
      this.movement.postureOverride = this.settings.postureMode;
      this.lastPrimary = null;
      this.session?.setVisionMasks([]);
      return;
    }
    if (this.inputMode === 'camera' && this.trackerReady && this.tracker && this.camera.active) {
      const interval = this.screen === 'home' ? 65 : this.detectionInterval;
      if (now - this.lastDetectAt >= interval) {
        this.lastDetectAt = now;
        const res = this.tracker.detect(this.camera.video, now);
        this.lastPrimary = res.primary;
        this.lastSecond = res.second;
        this.lastPoses = res.poses;
        this.session?.setVisionMasks(res.masks);
        this.camera.sampleStats(now);
      }
      if (this.handReady && this.handTracker && now - this.lastHandDetectAt >= this.handInterval) {
        const wantsFast = this.screen === 'home' || this.session?.meta.category === 'lazy';
        this.handInterval = wantsFast ? 90 : Math.max(160, Math.round((this.handTracker.avgMs || 20) * 4.2));
        this.lastHandDetectAt = now;
        try {
          this.lastHands = this.handTracker.detect(this.camera.video, now);
        } catch {
          this.lastHands = [];
        }
      }
      this.movement.postureOverride = this.settings.postureMode;
      this.body = this.movement.update(this.lastPrimary, dt, this.lastSecond);
      this.body.players = this.multiPlayer.update(this.lastPoses, dt);
      this.body.handState = this.lastHands.length
        ? { present: true, count: this.lastHands.filter((h) => h.present).length, hands: associateHands(this.lastHands.filter((h) => h.present), this.body), updatedAt: now, available: true, error: '' }
        : handsFromBody(this.body, false, this.handError || 'using pose wrists');
      if (inSetup) this.updateSetupChipsLight();
      return;
    }
    this.body = emptyBody('camera');
    this.body.handState = { present: false, count: 0, hands: [], updatedAt: now, available: this.handReady, error: this.handError };
  }

  private updateSetupChipsLight() {
    // camera.stats is sampled above; nothing else needed here yet
  }

  private updateBodyCursor(dt: number) {
    const cursor = document.getElementById('body-cursor');
    if (!cursor) return;
    if (this.body.handState.available && this.body.handState.count > 0 && this.inputMode === 'camera') {
      cursor.classList.remove('on');
      this.clearDwell();
      return;
    }
    const pointing = this.body.reach && this.body.reachSide !== 0;
    const show = this.inputMode === 'camera' && this.body.present && pointing && !this.parentOpen && this.screen === 'home';
    if (!show) {
      cursor.classList.remove('on', 'dwelling');
      this.clearDwell();
      return;
    }
    cursor.classList.add('on');
    const hand = this.body.reachSide < 0 ? this.body.pose.lWrist : this.body.pose.rWrist;
    const hx = hand.x;
    const hy = hand.y;
    this.cursorPos.x = damp(this.cursorPos.x, hx, 18, dt);
    this.cursorPos.y = damp(this.cursorPos.y, hy, 18, dt);
    const x = this.cursorPos.x * window.innerWidth;
    const y = this.cursorPos.y * window.innerHeight;
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const card = el?.closest<HTMLElement>('[data-action="play"], [data-action="category"], [data-action="cycle-length"], [data-action="cycle-energy"]') ?? null;
    if (card) {
      const key = card.dataset.game ?? card.dataset.category ?? card.dataset.action ?? '';
      if (key !== this.dwellKey) {
        this.clearDwell();
        this.dwellKey = key;
        this.dwell = 0;
        card.classList.add('dwell');
      }
      this.dwell += dt;
      cursor.classList.add('dwelling');
      cursor.style.setProperty('--dwell', `${Math.min(360, (this.dwell / DWELL_TIME) * 360)}deg`);
      if (this.dwell >= DWELL_TIME) {
        this.clearDwell();
        card.click();
      }
    } else {
      this.clearDwell();
    }
  }

  private clearDwell() {
    if (this.cursorTarget) this.cursorTarget.classList.remove('dwell');
    this.ui.querySelectorAll<HTMLElement>('.card.dwell, .cat-tab.dwell, .length-pill.dwell, .energy-pill.dwell').forEach((c) => c.classList.remove('dwell'));
    this.cursorTarget = null;
    this.dwell = 0;
    this.dwellKey = '';
    const cursor = document.getElementById('body-cursor');
    cursor?.classList.remove('dwelling');
  }

  private updateGestureNav(dt: number) {
    const cursor = document.getElementById('body-cursor');
    if (!cursor) return;
    this.gestureCooldown = Math.max(0, this.gestureCooldown - dt);
    const hands = this.body.handState?.hands?.filter((h) => h.present) ?? [];
    const primary = hands.sort((a, b) => b.confidence - a.confidence)[0];
    if (!primary) {
      cursor.classList.remove('hand');
      if (this.gestureDwellTarget) this.gestureDwellTarget.classList.remove('dwell');
      this.gestureDwellTarget = null;
      this.gestureDwell = 0;
      return;
    }
    // Global gestures work even while an experience is running.
    if (this.screen === 'game' && this.session?.phase === 'playing') {
      if (primary.wave && this.gestureCooldown <= 0) {
        this.gestureCooldown = 1.4;
        this.pauseGame();
        this.audio.sfx('soft');
        return;
      }
      if (primary.fist) {
        this.gestureFist += dt;
        if (this.gestureFist > 0.85 && this.gestureCooldown <= 0) {
          this.gestureCooldown = 1.2;
          this.gestureFist = 0;
          this.pauseGame();
          this.audio.sfx('soft');
          return;
        }
      } else {
        this.gestureFist = 0;
      }
      cursor.classList.remove('hand');
      return;
    }
    this.gestureFist = 0;
    const overlayNav = this.overlay === 'pause' || this.overlay === 'results';
    const canNavigate = this.inputMode === 'camera' && (this.screen === 'home' || overlayNav) && !this.parentOpen;
    if (!canNavigate) {
      cursor.classList.remove('hand');
      if (this.gestureDwellTarget) this.gestureDwellTarget.classList.remove('dwell');
      this.gestureDwellTarget = null;
      this.gestureDwell = 0;
      return;
    }
    // One clear cursor and a visible confirmation ring; never mandatory.
    cursor.classList.add('on', 'hand');
    cursor.dataset.gesture = primary.pinching ? 'PINCH' : primary.palm ? 'PALM' : primary.gesture === 'fist' ? 'FIST' : 'POINT';
    const point = primary.landmarks?.[8] ?? { x: primary.x, y: primary.y };
    const x = point.x * window.innerWidth;
    const y = point.y * window.innerHeight;
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const target = el?.closest<HTMLElement>('[data-action], .card, .cat-tab, .length-pill, .energy-pill, a.btn') ?? null;
    if (!target || target.dataset.action === 'hold-pause') {
      if (this.gestureDwellTarget) this.gestureDwellTarget.classList.remove('dwell');
      this.gestureDwellTarget = null;
      this.gestureDwell = 0;
      cursor.classList.remove('dwelling');
      return;
    }
    const key = `${target.dataset.action ?? ''}|${target.dataset.game ?? ''}|${target.dataset.category ?? ''}|${target.textContent?.slice(0, 30) ?? ''}`;
    if (key !== this.gestureLastKey) {
      if (this.gestureDwellTarget) this.gestureDwellTarget.classList.remove('dwell');
      this.gestureDwellTarget = target;
      this.gestureLastKey = key;
      this.gestureDwell = 0;
      target.classList.add('dwell');
      this.audio.sfx('hover', { volume: 0.3 });
    }
    this.gestureDwell += dt;
    cursor.classList.add('dwelling');
    cursor.style.setProperty('--dwell', `${Math.min(360, (this.gestureDwell / 1.1) * 360)}deg`);
    const confirm = primary.pinching;
    const threshold = confirm ? 0.18 : primary.palm ? 0.75 : 1.1;
    if (this.gestureDwell >= threshold && this.gestureCooldown <= 0) {
      this.gestureCooldown = 0.9;
      this.gestureDwell = 0;
      target.click();
      cursor.classList.remove('dwelling');
      this.audio.sfx('select');
      this.clearDwell();
    }
    // Waving is the universal back/cancel gesture.
    if (primary.wave && this.gestureCooldown <= 0) {
      this.gestureCooldown = 1.4;
      if (this.parentOpen) this.closeParentSheet();
      else if (overlayNav) {
        if (this.overlay === 'results') this.worldsOrHome();
        else this.session?.resume();
      } else if (this.screen === 'home') this.goHome();
    }
  }

  private maybeAdapt(now: number) {
    if (now - this.lastQualityCheck < 2500) return;
    this.lastQualityCheck = now;
    if (this.settings.quality === 'auto') {
      if (this.fps < 44) {
        this.slowFrames++;
        if (this.slowFrames >= 2 && this.qualityScale > 0.62) {
          this.qualityScale = Math.max(0.62, this.qualityScale - 0.07);
          this.stage.setQualityScale(this.qualityScale);
          this.fx.budget = this.qualityScale;
          this.slowFrames = 0;
        }
      } else if (this.fps > 56) {
        this.slowFrames = 0;
        if (this.qualityScale < 1) {
          this.qualityScale = Math.min(1, this.qualityScale + 0.03);
          this.stage.setQualityScale(this.qualityScale);
          this.fx.budget = this.qualityScale;
        }
      }
    }
    const avg = this.tracker?.avgMs ?? 0;
    const base = avg > 18 ? Math.round((avg * 1.55) / 5) * 5 : 33;
    const tuned = this.fps < 40 ? base + 8 : base;
    this.detectionInterval = clamp(tuned, 33, 72);
  }

  // ---------------------------------------------------------------- helpers

  private applySettings(save = true) {
    this.audio.setVolumes({
      master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx, muted: this.settings.muted,
    });
    this.movement.postureOverride = this.settings.postureMode;
    this.applyPreviewSettings();
    document.body.classList.toggle('reduce-motion', this.settings.reducedMotion);
    this.applyOverscan();
    if (this.settings.quality !== 'auto') {
      this.qualityScale = this.settings.quality === 'high' ? 1 : this.settings.quality === 'balanced' ? 0.9 : 0.75;
      this.stage.setQualityScale(this.qualityScale);
      this.fx.budget = this.qualityScale;
    }
    if (save) saveSettings(this.settings);
  }

  private applyOverscan() {
    const px = this.settings.overscan * Math.min(window.innerWidth, window.innerHeight);
    document.documentElement.style.setProperty('--overscan', `${px.toFixed(1)}px`);
  }

  private toast(text: string) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 3200);
  }

  private async requestWakeLock() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } };
      if (nav.wakeLock && !this.wakeLock) {
        this.wakeLock = await nav.wakeLock.request('screen');
        this.wakeLock.addEventListener('release', () => {
          this.wakeLock = null;
        });
      }
    } catch {
      /* wake lock is a nice-to-have */
    }
  }

  private releaseWakeLock() {
    try {
      void this.wakeLock?.release();
    } catch {
      /* ignore */
    }
    this.wakeLock = null;
  }

  // ---------------------------------------------------------------- debug API

  debugState() {
    return {
      screen: this.screen,
      overlay: this.overlay,
      inputMode: this.inputMode,
      trackerReady: this.trackerReady,
      cameraActive: this.camera.active,
      calibrated: !!this.movement.calibration,
      game: this.session
        ? {
            id: this.session.meta.id,
            phase: this.session.phase,
            score: this.session.score,
            lap: this.session.lap,
            lengthScale: this.session.lengthScale,
            debug: (this.session.game as unknown as { debug?: Record<string, number> }).debug ?? null,
          }
        : null,
      body: {
        present: this.body.present,
        x: +this.body.x.toFixed(3),
        y: +this.body.y.toFixed(3),
        lean: +this.body.lean.toFixed(3),
        jump: this.body.jump,
        crouch: this.body.crouch,
        armsUp: this.body.armsUp,
        armsWide: this.body.armsWide,
        running: +this.body.running.toFixed(3),
        motion: +this.body.motion.toFixed(3),
        source: this.body.source,
      },
      posture: { ...this.body.posture },
      hands: {
        available: this.body.handState.available,
        ready: this.handReady,
        count: this.body.handState.count,
        gestures: this.body.handState.hands.map((h) => ({ gesture: h.gesture, player: h.playerId, side: h.side, conf: +h.confidence.toFixed(2) })),
      },
      preview: { shown: !!this.previewWrap?.classList.contains('show'), screen: this.screen },
      settings: this.settings,
      stars: this.progress.games,
      audio: this.audio.contextState,
      fps: Math.round(this.fps),
      quality: this.qualityScale,
    };
  }

  debugStartDemo(id: GameId) {
    this.inputMode = 'demo';
    this.selectedGameId = id;
    this.demo.reset();
    this.startSession();
  }

  debugStartCameraGame(id: GameId) {
    if (this.inputMode !== 'camera' || !this.trackerReady || !this.camera.active) return false;
    this.selectedGameId = id;
    this.startSession();
    return true;
  }

  debugSkipIntro() {
    if (!this.session) return;
    (this.session as unknown as { skipIntro?: () => void }).skipIntro?.();
  }

  debugEndGame() {
    this.session?.finish('complete');
  }

  debugBody() {
    return this.body;
  }

  debugStopCamera() {
    this.camera.stop();
    this.onCameraEnded();
  }

  debugSetSetting(key: keyof Settings, value: string | number | boolean) {
    (this.settings as unknown as Record<string, string | number | boolean>)[key] = value;
    saveSettings(this.settings);
    this.applySettings();
  }

  /** QA only: verify the local vision model on a still image. */
  async debugVisionCheck(dataUrl: string) {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    const tracker = new PoseTracker(this.settings.visionModel);
    await tracker.init();
    const times: number[] = [];
    let res = tracker.detectSource(canvas);
    times.push(res.ms);
    for (let i = 0; i < 3; i++) {
      res = tracker.detectSource(canvas);
      times.push(res.ms);
    }
    const lm = res.primary;
    let movementReport: Record<string, unknown> = {};
    if (lm) {
      const me = new MovementEngine();
      me.beginCalibration();
      for (let i = 0; i < 40; i++) me.update(lm, 1 / 30);
      const calib = me.finishCalibration();
      const state = me.update(lm, 1 / 30);
      movementReport = {
        calibrated: !!calib,
        present: state.present,
        armsWide: state.armsWide,
        armsUp: state.armsUp,
        reach: state.reach,
        reachSide: state.reachSide,
        height: +state.height.toFixed(3),
        x: +state.x.toFixed(3),
        confidence: +state.confidence.toFixed(2),
      };
    }
    tracker.close();
    return {
      model: this.settings.visionModel,
      delegate: res.primary ? 'loaded' : 'none',
      poses: res.poses.length,
      landmarks: lm?.length ?? 0,
      nose: lm ? { x: +lm[0].x.toFixed(3), y: +lm[0].y.toFixed(3), v: +(lm[0].visibility ?? 0).toFixed(2) } : null,
      leftWrist: lm ? { x: +lm[15].x.toFixed(3), y: +lm[15].y.toFixed(3), v: +(lm[15].visibility ?? 0).toFixed(2) } : null,
      rightWrist: lm ? { x: +lm[16].x.toFixed(3), y: +lm[16].y.toFixed(3), v: +(lm[16].visibility ?? 0).toFixed(2) } : null,
      ankles: lm ? { l: +lm[27].y.toFixed(3), r: +lm[28].y.toFixed(3) } : null,
      inferMs: times.map((x) => Math.round(x)),
      movement: movementReport,
    };
  }
}
