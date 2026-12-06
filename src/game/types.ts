import type { AudioEngine, SongId } from '../audio/audio';
import type { Settings } from '../core/storage';
import type { PlayLength } from '../core/storage';
import type { Fx } from '../render/fx';
import type { MoveIcon, IconName } from '../art/icons';
import type { BodyState, HandsState, PostureState } from '../vision/types';
import type { CameraVisuals } from '../vision/visuals';

export type GameId =
  | 'lava' | 'monster' | 'sky' | 'jungle' | 'bubbles' | 'dance' | 'paint' | 'ninja'
  | 'orchestra' | 'garden' | 'light' | 'universe' | 'sculpture'
  | 'dreamPainter' | 'cosmicTouch' | 'magicBubbles' | 'aquarium'
  | 'cloudGarden' | 'musicDreams' | 'magicMirror' | 'storyWorlds';
export type GameCategory = 'play' | 'create' | 'explore' | 'lazy';

export interface GameMeta {
  id: GameId;
  number: string;
  title: string;
  kicker: string;
  blurb: string;
  cardLine: string;
  movement: MoveIcon[];
  accent: string;
  accent2: string;
  scoreIcon: IconName;
  scoreLabel: string;
  par: [number, number, number];
  /** subtle movement-to-music accents for PLAY worlds */
  bodyMusic?: boolean;
  category?: 'play' | 'create' | 'explore' | 'lazy';
  cameraStyle?: 'cutout' | 'mirror' | 'world';
  openEnded?: boolean;
  duration: string;
}

export interface HudModel {
  score: number;
  scoreIcon: IconName;
  scoreLabel: string;
  progress: number;
  goal: string;
  combo: number;
  hearts?: number;
  hint: string;
  hintIcon?: MoveIcon;
  prompt?: string;
  promptSub?: string;
}

export interface GameHost {
  readonly W: number;
  readonly H: number;
  /** gameplay seconds (frozen while paused / in countdown) */
  readonly t: number;
  /** wall-clock seconds for decorative motion */
  readonly clock: number;
  readonly difficulty: number;
  /** 1 = standard, 0.55 = quick challenge, 1.8 = long session */
  readonly lengthScale: number;
  readonly playLength: PlayLength;
  readonly endless: boolean;
  /** 0 = first run, 1 = first endless lap, ... */
  readonly lap: number;
  readonly reducedMotion: boolean;
  readonly settings: Settings;
  readonly audio: AudioEngine;
  readonly fx: Fx;
  readonly camera: CameraVisuals;
  readonly body: BodyState;
  readonly hands: HandsState;
  readonly posture: PostureState;
  readonly source: 'camera' | 'demo';
  readonly score: number;
  readonly combo: number;
  readonly bestCombo: number;
  addScore(points: number, opts?: { x?: number; y?: number; color?: string; label?: string; quiet?: boolean }): void;
  setSong(id: SongId): void;
  setHint(text: string, icon?: MoveIcon, seconds?: number): void;
  setPrompt(text?: string, sub?: string): void;
  setProgress(value: number, goal?: string): void;
  setCombo(n: number): void;
  setHearts(n: number): void;
  shake(amount: number): void;
  finish(): void;
  popup(text: string, x: number, y: number, color?: string, size?: number): void;
}

export interface Game {
  readonly meta: GameMeta;
  start(host: GameHost): void;
  update(dt: number, body: BodyState, host: GameHost): void;
  render(ctx: CanvasRenderingContext2D, host: GameHost): void;
  /** optional cleanup */
  dispose?(): void;
  /** optional: run one visual frame during the countdown */
  renderIntro?(ctx: CanvasRenderingContext2D, host: GameHost): void;
}

export interface GameResult {
  meta: GameMeta;
  score: number;
  stars: number;
  bestCombo: number;
  reason: 'complete' | 'quit' | 'time';
  duration: number;
  /** endless laps completed after the first run */
  laps?: number;
}
