import { clamp, damp, dist, lerp } from '../core/util';
import type { BodyState, Calibration, Landmark, Landmarks, MovementDebug, PosePoints, Vec2 } from './types';
import { emptyBody, emptyPose } from './types';
import { PostureTracker, type PostureOverride } from './posture';

// MediaPipe pose landmark indices
const NOSE = 0;
const L_SHOULDER = 11;
const R_SHOULDER = 12;
const L_ELBOW = 13;
const R_ELBOW = 14;
const L_WRIST = 15;
const R_WRIST = 16;
const L_HIP = 23;
const R_HIP = 24;
const L_KNEE = 25;
const R_KNEE = 26;
const L_ANKLE = 27;
const R_ANKLE = 28;
const L_EAR = 7;
const R_EAR = 8;

const mid = (a: Landmark, b: Landmark): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function clonePose(p: PosePoints): PosePoints {
  const out = {} as PosePoints;
  for (const k of Object.keys(p) as (keyof PosePoints)[]) out[k] = { x: p[k].x, y: p[k].y };
  return out;
}

function median(arr: number[]): number {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

interface SmoothPose {
  p: PosePoints;
  init: boolean;
}

export class MovementEngine {
  calibration: Calibration | null = null;
  private smooth: SmoothPose = { p: emptyPose(), init: false };
  private smooth2: SmoothPose = { p: emptyPose(), init: false };
  private prev: PosePoints | null = null;
  private body: BodyState = emptyBody('camera');
  private jumpActive = false;
  private jumpCooldown = 0;
  private crouchActive = false;
  private crouchHold = 0;
  private landHold = 0;
  private stepTimes: number[] = [];
  private lastStepPhase = 0;
  private lastStepAt = -1;
  private now = 0;
  private motionSmooth = 0;
  private leanSmooth = 0;
  private lastSeenAt = -100;
  private collected: { centerX: number[]; hipY: number[]; headY: number[]; ankleY: number[]; torso: number[]; bodyHeight: number[]; shoulderWidth: number[] } | null = null;
  private calibStartedAt = 0;
  private calibDone = false;
  private lastLift = 0;
  private lastTorsoRatio = 1;
  private lastJumpScore = 0;
  private lastCadence = 0;
  private lastArmsUp = 0;
  private lastArmsWide = 0;
  private primaryTrackX = 0.5;
  debug: MovementDebug = { lift: 0, feetLift: 0, torsoRatio: 1, jumpScore: 0, cadence: 0, armsUp: 0, armsWide: 0 };
  private postureTracker = new PostureTracker();
  postureOverride: PostureOverride = 'auto';

  constructor(calibration?: Calibration | null) {
    if (calibration) this.calibration = calibration;
  }

  reset() {
    this.jumpActive = false;
    this.crouchActive = false;
    this.stepTimes = [];
    this.motionSmooth = 0;
    this.leanSmooth = 0;
    this.airTime = 0;
    this.smooth.init = false;
    this.postureTracker.reset();
  }

  airTime = 0;

  /** Begin collecting a calm standing sample. */
  beginCalibration(now = performance.now()) {
    this.collected = { centerX: [], hipY: [], headY: [], ankleY: [], torso: [], bodyHeight: [], shoulderWidth: [] };
    this.calibStartedAt = now;
    this.calibDone = false;
  }

  get calibrating() {
    return this.collected !== null;
  }

  get calibrationProgress() {
    if (!this.collected) return 0;
    return clamp(this.collected.hipY.length / 38);
  }

  get calibrationReady() {
    return this.calibDone;
  }

  finishCalibration(): Calibration | null {
    const c = this.collected;
    this.collected = null;
    if (!c || c.hipY.length < 12) return null;
    const calib: Calibration = {
      centerX: median(c.centerX),
      hipY: median(c.hipY),
      headY: median(c.headY),
      ankleY: median(c.ankleY),
      torso: Math.max(0.04, median(c.torso)),
      bodyHeight: Math.max(0.12, median(c.bodyHeight)),
      shoulderWidth: Math.max(0.04, median(c.shoulderWidth)),
      at: performance.now(),
    };
    this.calibration = calib;
    this.calibDone = true;
    return calib;
  }

  cancelCalibration() {
    this.collected = null;
  }

  private toPose(landmarks: Landmarks): { pose: PosePoints; valid: number } {
    const L = (i: number) => landmarks[i] ?? { x: 0.5, y: 0.5, visibility: 0 };
    const nose = L(NOSE);
    const le = L(L_EAR);
    const re = L(R_EAR);
    const head = { x: (nose.x + le.x + re.x) / 3, y: (nose.y + le.y + re.y) / 3 };
    const ls = L(L_SHOULDER);
    const rs = L(R_SHOULDER);
    const lh = L(L_HIP);
    const rh = L(R_HIP);
    const neck = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 + 0.015 };
    const pose: PosePoints = {
      head: { x: 1 - head.x, y: head.y },
      nose: { x: 1 - nose.x, y: nose.y },
      lEye: { x: 1 - L(2).x, y: L(2).y },
      rEye: { x: 1 - L(5).x, y: L(5).y },
      lEar: { x: 1 - le.x, y: le.y },
      rEar: { x: 1 - re.x, y: re.y },
      neck: { x: 1 - neck.x, y: neck.y },
      lShoulder: { x: 1 - ls.x, y: ls.y },
      rShoulder: { x: 1 - rs.x, y: rs.y },
      lElbow: { x: 1 - L(L_ELBOW).x, y: L(L_ELBOW).y },
      rElbow: { x: 1 - L(R_ELBOW).x, y: L(R_ELBOW).y },
      lWrist: { x: 1 - L(L_WRIST).x, y: L(L_WRIST).y },
      rWrist: { x: 1 - L(R_WRIST).x, y: L(R_WRIST).y },
      lHip: { x: 1 - lh.x, y: lh.y },
      rHip: { x: 1 - rh.x, y: rh.y },
      lKnee: { x: 1 - L(L_KNEE).x, y: L(L_KNEE).y },
      rKnee: { x: 1 - L(R_KNEE).x, y: L(R_KNEE).y },
      lAnkle: { x: 1 - L(L_ANKLE).x, y: L(L_ANKLE).y },
      rAnkle: { x: 1 - L(R_ANKLE).x, y: L(R_ANKLE).y },
    };
    // visibility is the honest signal here — never invent a body
    const vis = [NOSE, L_SHOULDER, R_SHOULDER, L_HIP, R_HIP, L_ANKLE, R_ANKLE]
      .map((i) => L(i).visibility ?? 0.8)
      .reduce((a, b) => a + b, 0) / 7;
    const bodyH = Math.abs((pose.lAnkle.y + pose.rAnkle.y) / 2 - pose.head.y);
    return { pose, valid: vis * clamp(bodyH / 0.22) };
  }

  private smoothPose(target: PosePoints, dt: number, state: SmoothPose): PosePoints {
    const rate = 16;
    if (!state.init) {
      state.p = target;
      state.init = true;
      return state.p;
    }
    const k = 1 - Math.exp(-rate * dt);
    const keys = Object.keys(target) as (keyof PosePoints)[];
    for (const key of keys) {
      state.p[key].x += (target[key].x - state.p[key].x) * k;
      state.p[key].y += (target[key].y - state.p[key].y) * k;
    }
    return state.p;
  }

  /**
   * Feed a detected pose (or null) plus a second pose for co-op play.
   * Returns the stable, mirrored body state used by every game.
   */
  update(landmarks: Landmarks | null, dt: number, secondLandmarks: Landmarks | null = null): BodyState {
    const d = clamp(dt, 0.001, 0.1);
    this.now += d;
    const b = this.body;
    b.source = 'camera';
    b.justJumped = false;
    b.justLanded = false;
    b.justCrouched = false;

    if (!landmarks || landmarks.length < 29) {
      // decay gracefully instead of snapping
      b.present = false;
      b.posture = this.postureTracker.update(null, b.pose, this.calibration, d, this.postureOverride, false);
      b.confidence = damp(b.confidence, 0, 4, d);
      b.motion = damp(b.motion, 0, 5, d);
      b.running = damp(b.running, 0, 3, d);
      b.lean = damp(b.lean, 0, 4, d);
      b.timeSinceSeen += d;
      b.bodyCount = 0;
      if (this.jumpActive && b.timeSinceSeen > 0.4) {
        this.jumpActive = false;
        b.jump = false;
      }
      return b;
    }

    const primary = this.toPose(landmarks);
    const target = primary.pose;
    const prev = this.smooth.init ? clonePose(this.smooth.p) : null;
    const pose = this.smoothPose(target, d, this.smooth);
    const bodyH = Math.max(0.1, Math.abs((pose.lAnkle.y + pose.rAnkle.y) / 2 - pose.head.y));
    const shoulders = mid({ x: pose.lShoulder.x, y: pose.lShoulder.y } as Landmark, { x: pose.rShoulder.x, y: pose.rShoulder.y } as Landmark);
    const hips = mid({ x: pose.lHip.x, y: pose.lHip.y } as Landmark, { x: pose.rHip.x, y: pose.rHip.y } as Landmark);
    const ankles = { x: (pose.lAnkle.x + pose.rAnkle.x) / 2, y: (pose.lAnkle.y + pose.rAnkle.y) / 2 };
    const torso = Math.max(0.02, dist(shoulders.x, shoulders.y, hips.x, hips.y));
    const shoulderWidth = Math.max(0.02, dist(pose.lShoulder.x, pose.lShoulder.y, pose.rShoulder.x, pose.rShoulder.y));

    b.confidence = damp(b.confidence, primary.valid, 6, d);
    b.present = primary.valid > 0.32 && bodyH > 0.16;
    b.posture = this.postureTracker.update(landmarks, pose, this.calibration, d, this.postureOverride, b.present);
    if (b.present) {
      b.timeSinceSeen = 0;
      this.lastSeenAt = this.now;
    } else {
      b.timeSinceSeen += d;
    }
    b.height = bodyH;
    b.x = clamp(1 - (shoulders.x + hips.x) / 2, 0.02, 0.98);
    b.y = clamp((shoulders.y + hips.y) / 2, 0.02, 0.98);
    b.pose = pose;
    b.shoulders = shoulders;
    b.hips = hips;
    b.head = pose.head;
    b.hands = { left: pose.lWrist, right: pose.rWrist };
    b.feet = { left: pose.lAnkle, right: pose.rAnkle };

    // ---- calibration collection ----
    if (this.collected) {
      if (b.present) {
        const c = this.collected;
        c.centerX.push(shoulders.x);
        c.hipY.push(hips.y);
        c.headY.push(pose.head.y);
        c.ankleY.push(ankles.y);
        c.torso.push(torso);
        c.bodyHeight.push(bodyH);
        c.shoulderWidth.push(shoulderWidth);
        if (c.hipY.length >= 38 && performance.now() - this.calibStartedAt > 1500) {
          this.calibDone = true;
        }
      }
      return b;
    }

    // ---- baseline: calibrated or gently self-calibrating ----
    let baseHip = this.calibration?.hipY ?? 0.56;
    let baseHead = this.calibration?.headY ?? 0.24;
    let baseAnkle = this.calibration?.ankleY ?? 0.9;
    let baseCenter = this.calibration?.centerX ?? 0.5;
    let baseTorso = this.calibration?.torso ?? torso;
    let baseBody = this.calibration?.bodyHeight ?? bodyH;

    if (!b.present) {
      b.motion = damp(b.motion, 0, 6, d);
      if (this.jumpActive) {
        this.airTime += d;
        if (this.airTime > 1.2) {
          this.jumpActive = false;
          b.jump = false;
          b.airTime = 0;
        }
      }
      return b;
    }

    // ---- lean ----
    // +lean is screen-right. Camera x is mirrored for display, so invert here.
    // Pose coordinates are already mirrored, so +x is screen-right.
    const disp = (shoulders.x - baseCenter) / Math.max(0.06, baseBody * 0.95);
    const tilt = ((shoulders.x - hips.x) / Math.max(0.02, shoulderWidth)) * 0.8;
    const rawLean = clamp(disp * 0.9 + tilt * 0.7, -1, 1);
    const dead = Math.abs(rawLean) < 0.12 ? 0 : rawLean;
    this.leanSmooth = damp(this.leanSmooth, dead, 7, d);
    b.lean = this.leanSmooth;

    // ---- vertical movement, jump & crouch ----
    const hipLift = (baseHip - hips.y) / Math.max(0.1, baseBody);
    const headLift = (baseHead - pose.head.y) / Math.max(0.1, baseBody);
    const feetLift = (baseAnkle - ankles.y) / Math.max(0.1, baseBody);
    const lift = Math.max(hipLift * 0.9 + headLift * 0.25, feetLift * 0.95);
    const torsoRatio = torso / Math.max(0.02, baseTorso);
    const headDrop = (pose.head.y - baseHead) / Math.max(0.1, baseBody);
    const compression = 1 - torsoRatio;

    let hipVel = 0;
    if (prev) {
      hipVel = (prev.lHip.y + prev.rHip.y - hips.y * 2) / 2 / d / Math.max(0.1, baseBody);
    }
    const jumpScore = clamp(lift * 1.2 + Math.max(0, hipVel) * 0.025, 0, 1);
    const crouchScore = clamp(headDrop * 1.2 + compression * 1.1, 0, 1);
    const bothFeetUp = feetLift > 0.018;

    this.jumpCooldown = Math.max(0, this.jumpCooldown - d);
    const sofaPosture = b.posture.posture !== 'standing' && b.posture.confidence > 0.7;
    if (!this.jumpActive && b.present && this.jumpCooldown <= 0) {
      const launched =
        (lift > 0.045 || bothFeetUp || hipVel > 0.55) &&
        jumpScore > 0.06 &&
        crouchScore < 0.55 &&
        // Sitting/reclining shifts can move the hips without leaving the seat.
        (!sofaPosture || bothFeetUp || lift > 0.1);
      if (launched) {
        this.jumpActive = true;
        this.airTime = 0;
        this.jumpCooldown = 0.32;
        b.justJumped = true;
        this.landHold = 0;
        if (b.crouch) {
          b.crouch = false;
          this.crouchActive = false;
        }
      }
    }
    if (this.jumpActive) {
      this.airTime += d;
      b.jump = true;
      const l = clamp(lift / 0.17, 0, 1);
      b.jumpProgress = Math.max(l, clamp(1 - Math.abs(this.airTime - 0.34) / 0.34) * 0.4);
      if (lift < 0.014 && feetLift < 0.02 && this.airTime > 0.18) {
        this.landHold += d;
        if (this.landHold > 0.07) {
          this.jumpActive = false;
          this.jumpCooldown = 0.24;
          b.jump = false;
          b.justLanded = true;
          b.airTime = this.airTime;
          b.jumpProgress = 0;
          this.airTime = 0;
        }
      } else {
        this.landHold = 0;
      }
      // never get stuck "in the air" when tracking is lost
      if (b.timeSinceSeen > 0.8 || this.airTime > 2) {
        this.jumpActive = false;
        b.jump = false;
        b.jumpProgress = 0;
        this.airTime = 0;
      }
    } else {
      b.jump = false;
      b.jumpProgress = 0;
      b.airTime = 0;
    }

    if (!this.jumpActive) {
      if (!this.crouchActive) {
        if (crouchScore > 0.34 && (headDrop > 0.055 || compression > 0.1)) {
          this.crouchActive = true;
          this.crouchHold = 0;
          b.justCrouched = true;
        }
      } else {
        this.crouchHold += d;
        if (crouchScore < 0.16 && this.crouchHold > 0.12) this.crouchActive = false;
      }
    } else {
      this.crouchActive = false;
    }
    b.crouch = this.crouchActive;

    // ---- arms ----
    const shoulderLine = (pose.lShoulder.y + pose.rShoulder.y) / 2;
    const wristUpL = shoulderLine - pose.lWrist.y;
    const wristUpR = shoulderLine - pose.rWrist.y;
    const armUp = (wristUpL / bodyH > 0.12 && wristUpR / bodyH > 0.12);
    const armWide =
      Math.abs(pose.lWrist.x - pose.lShoulder.x) / bodyH > 0.16 &&
      Math.abs(pose.rWrist.x - pose.rShoulder.x) / bodyH > 0.16 &&
      (pose.lWrist.y + pose.rWrist.y) / 2 < hips.y;
    b.armsUp = armUp;
    b.armsWide = armWide;
    const headY = pose.head.y;
    const reachL = wristUpL / bodyH > 0.16 || pose.lWrist.y < headY - 0.01;
    const reachR = wristUpR / bodyH > 0.16 || pose.rWrist.y < headY - 0.01;
    b.reach = reachL || reachR;
    b.reachSide = reachL && reachR ? 0 : reachL ? -1 : reachR ? 1 : 0;
    b.dance = clamp((b.armsUp ? 0.5 : 0) + (b.armsWide ? 0.4 : 0) + b.motion * 0.6, 0, 1);

    // ---- motion & running cadence ----
    let motionRaw = 0;
    if (prev) {
      const joints: (keyof PosePoints)[] = ['lWrist', 'rWrist', 'lElbow', 'rElbow', 'lAnkle', 'rAnkle', 'lKnee', 'rKnee', 'head'];
      for (const j of joints) {
        motionRaw += dist(prev[j].x, prev[j].y, pose[j].x, pose[j].y);
      }
      motionRaw /= Math.max(0.1, bodyH) * d;
    }
    this.motionSmooth = damp(this.motionSmooth, clamp(motionRaw / 9, 0, 1), 6, d);
    b.motion = this.motionSmooth;

    const leftLift = (baseAnkle - pose.lAnkle.y) / bodyH;
    const rightLift = (baseAnkle - pose.rAnkle.y) / bodyH;
    const phase = leftLift - rightLift > 0.035 ? 1 : rightLift - leftLift > 0.035 ? -1 : 0;
    if (phase !== 0 && phase !== this.lastStepPhase && this.now - this.lastStepAt > 0.13) {
      if (this.lastStepPhase !== 0 || phase === 1) this.stepTimes.push(this.now);
      this.lastStepAt = this.now;
    }
    if (phase !== 0) this.lastStepPhase = phase;
    this.stepTimes = this.stepTimes.filter((t) => this.now - t < 1.35);
    const cadence = this.stepTimes.length / 1.35;
    const runEnergy = sofaPosture ? 0 : clamp((cadence - 0.8) / 3.2, 0, 1);
    b.running = damp(b.running, Math.max(runEnergy, this.motionSmooth * 0.4), 5, d);
    b.steps = this.stepTimes.length;
    b.airTime = this.airTime;

    // ---- second player ----
    if (secondLandmarks && secondLandmarks.length >= 29) {
      const p2 = this.toPose(secondLandmarks);
      if (p2.valid > 0.34) {
        const pose2 = this.smoothPose(p2.pose, d, this.smooth2);
        b.second = {
          pose: pose2,
          hands: { left: pose2.lWrist, right: pose2.rWrist },
          feet: { left: pose2.lAnkle, right: pose2.rAnkle },
          head: pose2.head,
        };
      } else b.second = null;
      b.bodyCount = b.second ? 2 : b.present ? 1 : 0;
    } else {
      b.second = null;
      b.bodyCount = b.present ? 1 : 0;
    }

    // ---- debug ----
    this.lastLift = lift;
    this.lastTorsoRatio = torsoRatio;
    this.lastJumpScore = jumpScore;
    this.lastCadence = cadence;
    this.lastArmsUp = armUp ? 1 : 0;
    this.lastArmsWide = armWide ? 1 : 0;
    this.debug = {
      lift,
      feetLift,
      torsoRatio,
      jumpScore,
      cadence,
      armsUp: this.lastArmsUp,
      armsWide: this.lastArmsWide,
    };
    this.prev = clonePose(pose);
    return b;
  }
}
