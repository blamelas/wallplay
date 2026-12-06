// Local-only persistence. No accounts, no tracking, no network.
export type Difficulty = 'auto' | 'gentle' | 'normal' | 'brave';
export type Quality = 'auto' | 'high' | 'balanced' | 'lite';
export type VisionModel = 'lite' | 'full';
/** quick = short competitive run, long = default family session, endless = loops until you stop */
export type PlayLength = 'quick' | 'normal' | 'long' | 'endless';
/** active = full body, relaxed = gentle standing/sitting, lazy = sofa-friendly */
export type EnergyMode = 'active' | 'relaxed' | 'lazy';
export type PostureMode = 'auto' | 'standing' | 'seated' | 'reclining';
export type PreviewCorner = 'tr' | 'tl' | 'br' | 'bl';

export interface Settings {
  version: 2;
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
  difficulty: Difficulty;
  /** How long a PLAY world runs before its celebration. CREATE/EXPLORE stay open. */
  playLength: PlayLength;
  sessionMinutes: number; // 0 = off
  reducedMotion: boolean;
  quality: Quality;
  visionModel: VisionModel;
  mirror: boolean;
  overscan: number; // 0..0.06
  safetyReminder: 'once' | 'always' | 'never';
  allowArtworkDownload: boolean;
  showCalibration: boolean;
  liveCamera: boolean;
  /** persistent corner camera preview */
  showPreview: boolean;
  previewCorner: PreviewCorner;
  previewSize: number;
  /** active / relaxed / lazy experience intensity */
  energyMode: EnergyMode;
  /** manual posture override when automatic detection is uncertain */
  postureMode: PostureMode;
}

export interface GameBest {
  best: number;
  stars: number;
  plays: number;
}

export interface Progress {
  version: 1;
  games: Record<string, GameBest>;
  totalPlays: number;
  lastPlayed: string | null;
  safetySeen: boolean;
  welcomed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  version: 2,
  master: 0.85,
  music: 0.7,
  sfx: 0.9,
  muted: false,
  difficulty: 'auto',
  playLength: 'long',
  sessionMinutes: 20,
  reducedMotion: false,
  quality: 'auto',
  visionModel: 'lite',
  mirror: true,
  overscan: 0,
  safetyReminder: 'once',
  allowArtworkDownload: false,
  showCalibration: true,
  liveCamera: true,
  showPreview: true,
  previewCorner: 'br',
  previewSize: 0.2,
  energyMode: 'active',
  postureMode: 'auto',
};

export const DEFAULT_PROGRESS: Progress = {
  version: 1,
  games: {},
  totalPlays: 0,
  lastPlayed: null,
  safetySeen: false,
  welcomed: false,
};

const SETTINGS_KEY = 'wallplay.settings.v2';
const PROGRESS_KEY = 'wallplay.progress.v1';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed } as T;
  } catch {
    return fallback;
  }
}

export function loadSettings(): Settings {
  const s = read<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS);
  // sanitise stored values so a stale file can never break the shell
  s.master = Math.min(1, Math.max(0, Number(s.master) || 0));
  s.music = Math.min(1, Math.max(0, Number(s.music) || 0));
  s.sfx = Math.min(1, Math.max(0, Number(s.sfx) || 0));
  s.overscan = Math.min(0.08, Math.max(0, Number(s.overscan) || 0));
  if (typeof s.liveCamera !== 'boolean') s.liveCamera = true;
  if (!['auto', 'gentle', 'normal', 'brave'].includes(s.difficulty)) s.difficulty = 'auto';
  if (!['quick', 'normal', 'long', 'endless'].includes(s.playLength)) s.playLength = 'long';
  if (!['auto', 'high', 'balanced', 'lite'].includes(s.quality)) s.quality = 'auto';
  if (!['lite', 'full'].includes(s.visionModel)) s.visionModel = 'lite';
  if (![0, 10, 15, 20, 30].includes(s.sessionMinutes)) s.sessionMinutes = 20;
  if (!['once', 'always', 'never'].includes(s.safetyReminder)) s.safetyReminder = 'once';
  if (!['active', 'relaxed', 'lazy'].includes(s.energyMode)) s.energyMode = 'active';
  if (!['auto', 'standing', 'seated', 'reclining'].includes(s.postureMode)) s.postureMode = 'auto';
  if (!['tr', 'tl', 'br', 'bl'].includes(s.previewCorner)) s.previewCorner = 'br';
  s.previewSize = Math.min(0.3, Math.max(0.11, Number(s.previewSize) || 0.2));
  if (typeof s.showPreview !== 'boolean') s.showPreview = true;
  return s;
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage can be disabled; the playground still works for this session */
  }
}

export function loadProgress(): Progress {
  const p = read<Progress>(PROGRESS_KEY, DEFAULT_PROGRESS);
  if (!p.games || typeof p.games !== 'object') p.games = {};
  return p;
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function clearAllLocalData() {
  try {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    /* ignore */
  }
}
