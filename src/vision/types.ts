// Shared body-input vocabulary. Everything downstream (games, UI) speaks this,
// whether the source is a real webcam or the clearly-labelled demo controls.
export interface Vec2 {
  x: number;
  y: number;
}

export interface Landmark extends Vec2 {
  z?: number;
  visibility?: number;
}

export type Landmarks = Landmark[];

export interface PosePoints {
  head: Vec2;
  nose: Vec2;
  lEye: Vec2;
  rEye: Vec2;
  lEar: Vec2;
  rEar: Vec2;
  neck: Vec2;
  lShoulder: Vec2;
  rShoulder: Vec2;
  lElbow: Vec2;
  rElbow: Vec2;
  lWrist: Vec2;
  rWrist: Vec2;
  lHip: Vec2;
  rHip: Vec2;
  lKnee: Vec2;
  rKnee: Vec2;
  lAnkle: Vec2;
  rAnkle: Vec2;
}

export interface LivePlayer {
  id: number;
  present: boolean;
  pose: PosePoints;
  head: Vec2;
  hands: { left: Vec2; right: Vec2 };
  feet: { left: Vec2; right: Vec2 };
  hips: Vec2;
  shoulders: Vec2;
  /** mirrored normalised position (0..1) and body height fraction */
  x: number;
  y: number;
  height: number;
  lean: number;
  motion: number;
  energy: number;
  jump: boolean;
  jumpLift: number;
  crouch: boolean;
  armsUp: boolean;
  armsWide: boolean;
  reach: boolean;
  reachSide: -1 | 0 | 1;
  timeSinceSeen: number;
}

export interface BodyState {
  present: boolean;
  confidence: number;
  bodyCount: number;
  /** mirrored normalised screen position of the torso (0..1) */
  x: number;
  y: number;
  /** head-to-ankle height as a fraction of the frame */
  height: number;
  /** -1 (left) .. 1 (right), with dead-zone near 0 */
  lean: number;
  /** discrete jump state */
  jump: boolean;
  jumpProgress: number;
  justJumped: boolean;
  justLanded: boolean;
  airTime: number;
  crouch: boolean;
  justCrouched: boolean;
  armsUp: boolean;
  armsWide: boolean;
  reach: boolean;
  reachSide: -1 | 0 | 1;
  /** overall movement energy 0..1 */
  motion: number;
  /** running-in-place energy 0..1 */
  running: number;
  steps: number;
  dance: number;
  head: Vec2;
  neck: Vec2;
  hands: { left: Vec2; right: Vec2 };
  feet: { left: Vec2; right: Vec2 };
  hips: Vec2;
  shoulders: Vec2;
  pose: PosePoints;
  /** optional second player (co-op worlds) */
  second: { pose: PosePoints; hands: { left: Vec2; right: Vec2 }; feet: { left: Vec2; right: Vec2 }; head: Vec2 } | null;
  /** stable left/right live player slots, usable by multiplayer experiences */
  players: LivePlayer[];
  /** sofa-friendly posture estimate and hand gestures */
  posture: PostureState;
  handState: HandsState;
  /** how long since a body was last seen, seconds */
  timeSinceSeen: number;
  source: 'camera' | 'demo';
}

const v = (x = 0.5, y = 0.5): Vec2 => ({ x, y });

export function emptyPose(): PosePoints {
  return {
    head: v(0.5, 0.2), neck: v(0.5, 0.3), lShoulder: v(0.44, 0.32), rShoulder: v(0.56, 0.32),
    nose: v(0.5, 0.22), lEye: v(0.47, 0.2), rEye: v(0.53, 0.2), lEar: v(0.45, 0.21), rEar: v(0.55, 0.21),
    lElbow: v(0.4, 0.42), rElbow: v(0.6, 0.42), lWrist: v(0.38, 0.52), rWrist: v(0.62, 0.52),
    lHip: v(0.45, 0.55), rHip: v(0.55, 0.55), lKnee: v(0.44, 0.72), rKnee: v(0.56, 0.72),
    lAnkle: v(0.43, 0.9), rAnkle: v(0.57, 0.9),
  };
}

export function emptyBody(source: 'camera' | 'demo' = 'camera'): BodyState {
  return {
    present: false, confidence: 0, bodyCount: 0, x: 0.5, y: 0.55, height: 0.6, lean: 0,
    jump: false, jumpProgress: 0, justJumped: false, justLanded: false, airTime: 0,
    crouch: false, justCrouched: false, armsUp: false, armsWide: false, reach: false,
    reachSide: 0, motion: 0, running: 0, steps: 0, dance: 0,
    head: v(0.5, 0.2), neck: v(0.5, 0.3), hands: { left: v(0.38, 0.52), right: v(0.62, 0.52) },
    feet: { left: v(0.43, 0.9), right: v(0.57, 0.9) }, hips: v(0.5, 0.55), shoulders: v(0.5, 0.32),
    pose: emptyPose(), second: null, players: [], posture: emptyPosture(), handState: emptyHands(), timeSinceSeen: 99, source,
  };
}

export interface Calibration {
  centerX: number;
  hipY: number;
  headY: number;
  ankleY: number;
  torso: number;
  bodyHeight: number;
  shoulderWidth: number;
  at: number;
}

export interface MovementDebug {
  lift: number;
  feetLift: number;
  torsoRatio: number;
  jumpScore: number;
  cadence: number;
  armsUp: number;
  armsWide: number;
}

export type Posture = 'standing' | 'seated' | 'reclining' | 'unknown';

export interface PostureState {
  posture: Posture;
  confidence: number;
  /** legs are not reliably visible; hands and upper body still are */
  upperBodyOnly: boolean;
  /** seconds spent in the current posture */
  heldFor: number;
  suggestion: boolean;
}

export type HandGesture =
  | 'none' | 'point-up' | 'point-down' | 'point-left' | 'point-right'
  | 'open-palm' | 'fist' | 'pinch' | 'wave';

export interface TrackedHand {
  id: number;
  x: number;
  y: number;
  present: boolean;
  /** -1 = player's left, +1 = player's right, 0 = unassigned */
  side: -1 | 0 | 1;
  playerId: number | null;
  gesture: HandGesture;
  pinching: boolean;
  pinchStarted: boolean;
  pinchReleased: boolean;
  palm: boolean;
  palmStarted: boolean;
  fist: boolean;
  wave: boolean;
  confidence: number;
  size: number;
  vx: number;
  vy: number;
  speed: number;
  landmarks: Vec2[];
}

export interface HandsState {
  present: boolean;
  count: number;
  hands: TrackedHand[];
  updatedAt: number;
  available: boolean;
  error: string;
}

export function emptyHands(): HandsState {
  return { present: false, count: 0, hands: [], updatedAt: 0, available: false, error: '' };
}

export function emptyPosture(): PostureState {
  return { posture: 'unknown', confidence: 0, upperBodyOnly: false, heldFor: 0, suggestion: false };
}

