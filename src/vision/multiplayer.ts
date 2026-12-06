import { clamp, damp, dist } from '../core/util';
import type { BodyState, Landmark, Landmarks, LivePlayer, PosePoints, Vec2 } from './types';
import { emptyPose } from './types';

const NOSE = 0, LEAR = 7, REAR = 8;
const LS = 11, RS = 12, LE = 13, RE = 14, LW = 15, RW = 16;
const LH = 23, RH = 24, LK = 25, RK = 26, LA = 27, RA = 28;

interface Slot {
  center: number;
  lastSeen: number;
  pose: PosePoints;
  init: boolean;
  prev: PosePoints | null;
  baselineHip: number;
  baseHeight: number;
  motion: number;
  present: boolean;
  timeSinceSeen: number;
}

const E = (): Slot => ({
  center: 0.5, lastSeen: -10, pose: emptyPose(), init: false, prev: null,
  baselineHip: 0.55, baseHeight: 0.55, motion: 0, present: false, timeSinceSeen: 99,
});

function pt(l: Landmark): Vec2 {
  return { x: 1 - l.x, y: l.y };
}
const mid = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function convert(lm: Landmarks): { pose: PosePoints; center: number; height: number; visibility: number } {
  const L = (i: number) => lm[i] ?? { x: 0.5, y: 0.5, visibility: 0 };
  const head = mid(mid(pt(L(NOSE)), pt(L(LEAR))), pt(L(REAR)));
  const ls = pt(L(LS));
  const rs = pt(L(RS));
  const lh = pt(L(LH));
  const rh = pt(L(RH));
  const la = pt(L(LA));
  const ra = pt(L(RA));
  const shoulders = mid(ls, rs);
  const hips = mid(lh, rh);
  const ankles = mid(la, ra);
  const pose: PosePoints = {
    head,
    nose: pt(L(NOSE)),
    lEye: pt(L(2)),
    rEye: pt(L(5)),
    lEar: pt(L(LEAR)),
    rEar: pt(L(REAR)),
    neck: { x: shoulders.x, y: shoulders.y + 0.015 },
    lShoulder: ls, rShoulder: rs,
    lElbow: pt(L(LE)), rElbow: pt(L(RE)),
    lWrist: pt(L(LW)), rWrist: pt(L(RW)),
    lHip: lh, rHip: rh,
    lKnee: pt(L(LK)), rKnee: pt(L(RK)),
    lAnkle: la, rAnkle: ra,
  };
  const visibility = [NOSE, LS, RS, LH, RH, LA, RA]
    .map((i) => L(i).visibility ?? 0.8)
    .reduce((a, b) => a + b, 0) / 7;
  return { pose, center: mid(shoulders, hips).x, height: Math.abs(ankles.y - head.y), visibility };
}

export class MultiPlayerTracker {
  private slots: Slot[] = [E(), E()];
  private clock = 0;

  reset() {
    this.slots = [E(), E()];
    this.clock = 0;
  }

  update(poses: Landmarks[], dt: number): LivePlayer[] {
    const d = clamp(dt, 0.001, 0.1);
    this.clock += d;
    const detected = poses
      .filter((p) => p && p.length >= 29)
      .map((p) => convert(p))
      .filter((p) => p.visibility > 0.3 && p.height > 0.14);
    const assigned = new Set<number>();

    // Match detections to previous player slots by proximity, so identities do
    // not swap when two children cross paths.
    for (let s = 0; s < 2; s++) {
      const slot = this.slots[s];
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < detected.length; i++) {
        if (assigned.has(i)) continue;
        const dd = Math.abs(detected[i].center - slot.center);
        if (dd < bestD) { bestD = dd; best = i; }
      }
      if (best >= 0 && (slot.timeSinceSeen > 2.2 || bestD < 0.28)) {
        assigned.add(best);
        this.accept(s, detected[best], d);
      } else {
        this.miss(s, d);
      }
    }
    // If a player appears for the first time, fill an empty slot with the
    // left-most remaining detection.
    for (let i = 0; i < detected.length; i++) {
      if (assigned.has(i)) continue;
      const empty = this.slots.findIndex((s) => s.timeSinceSeen > 0.7);
      if (empty >= 0) {
        assigned.add(i);
        this.accept(empty, detected[i], d);
      }
    }

    return this.slots.map((slot, id) => this.toPlayer(slot, id));
  }

  private accept(index: number, det: { pose: PosePoints; center: number; height: number; visibility: number }, dt: number) {
    const slot = this.slots[index];
    if (!slot.init) {
      slot.pose = det.pose;
      slot.init = true;
      slot.baselineHip = mid(det.pose.lHip, det.pose.rHip).y;
      slot.baseHeight = det.height;
    } else {
      const k = 1 - Math.exp(-16 * dt);
      const keys = Object.keys(det.pose) as (keyof PosePoints)[];
      for (const key of keys) {
        slot.pose[key].x += (det.pose[key].x - slot.pose[key].x) * k;
        slot.pose[key].y += (det.pose[key].y - slot.pose[key].y) * k;
      }
    }
    const hips = mid(slot.pose.lHip, slot.pose.rHip);
    const height = Math.max(0.05, Math.abs(mid(slot.pose.lAnkle, slot.pose.rAnkle).y - slot.pose.head.y));
    const lift = (slot.baselineHip - hips.y) / height;
    if (Math.abs(lift) < 0.045) {
      slot.baselineHip = damp(slot.baselineHip, hips.y, 0.9, dt);
      slot.baseHeight = damp(slot.baseHeight, height, 0.8, dt);
    }
    let motionRaw = 0;
    if (slot.prev) {
      const joints: (keyof PosePoints)[] = ['lWrist', 'rWrist', 'lAnkle', 'rAnkle', 'lElbow', 'rElbow', 'head'];
      for (const j of joints) motionRaw += dist(slot.prev[j].x, slot.prev[j].y, slot.pose[j].x, slot.pose[j].y);
      motionRaw /= Math.max(0.1, height) * dt;
    }
    slot.motion = damp(slot.motion, clamp(motionRaw / 7, 0, 1), 6, dt);
    slot.prev = clone(slot.pose);
    slot.center = mid(mid(slot.pose.lShoulder, slot.pose.rShoulder), hips).x;
    slot.lastSeen = this.clock;
    slot.timeSinceSeen = 0;
    slot.present = true;
  }

  private miss(index: number, dt: number) {
    const slot = this.slots[index];
    slot.timeSinceSeen += dt;
    slot.motion = damp(slot.motion, 0, 5, dt);
    if (slot.timeSinceSeen > 0.35) slot.present = false;
  }

  private toPlayer(slot: Slot, id: number): LivePlayer {
    const p = slot.pose;
    const shoulders = mid(p.lShoulder, p.rShoulder);
    const hips = mid(p.lHip, p.rHip);
    const ankles = mid(p.lAnkle, p.rAnkle);
    const height = Math.max(0.05, Math.abs(ankles.y - p.head.y));
    const lift = Math.max(0, (slot.baselineHip - hips.y) / height);
    const wristUpL = (p.lShoulder.y + p.rShoulder.y) / 2 - p.lWrist.y;
    const wristUpR = (p.lShoulder.y + p.rShoulder.y) / 2 - p.rWrist.y;
    const armsUp = wristUpL / height > 0.12 && wristUpR / height > 0.12;
    const armsWide = Math.abs(p.lWrist.x - p.lShoulder.x) / height > 0.16 &&
      Math.abs(p.rWrist.x - p.rShoulder.x) / height > 0.16 &&
      (p.lWrist.y + p.rWrist.y) / 2 < hips.y;
    const reachL = wristUpL / height > 0.16 || p.lWrist.y < p.head.y - 0.01;
    const reachR = wristUpR / height > 0.16 || p.rWrist.y < p.head.y - 0.01;
    const present = slot.present && slot.timeSinceSeen < 0.8;
    return {
      id, present, pose: p,
      head: p.head,
      hands: { left: p.lWrist, right: p.rWrist },
      feet: { left: p.lAnkle, right: p.rAnkle },
      hips, shoulders,
      x: clamp(mid(shoulders, hips).x, 0.02, 0.98),
      y: clamp((shoulders.y + hips.y) / 2, 0.02, 0.98),
      height,
      lean: present ? clamp(((shoulders.x - hips.x) / Math.max(0.1, height)) * 1.6 + (clamp(mid(shoulders, hips).x, 0.02, 0.98) - 0.5) * 1.2, -1, 1) : 0,
      motion: present ? slot.motion : 0,
      energy: present ? clamp(slot.motion * 0.7 + (lift > 0.05 ? 0.3 : 0) + (armsWide ? 0.2 : 0), 0, 1) : 0,
      jump: present && lift > 0.06,
      jumpLift: clamp(lift, 0, 0.35),
      crouch: present && height < slot.baseHeight * 0.84,
      armsUp: present && armsUp,
      armsWide: present && armsWide,
      reach: present && (reachL || reachR),
      reachSide: present ? (reachL && reachR ? 0 : reachL ? -1 : reachR ? 1 : 0) : 0,
      timeSinceSeen: slot.timeSinceSeen,
    };
  }
}

function clone(p: PosePoints): PosePoints {
  const out = {} as PosePoints;
  for (const k of Object.keys(p) as (keyof PosePoints)[]) out[k] = { x: p[k].x, y: p[k].y };
  return out;
}

/** One synthetic live player for demo/no-camera experiences. */
export function livePlayerFromBody(body: BodyState): LivePlayer {
  const p = body.pose;
  const shoulders = mid(p.lShoulder, p.rShoulder);
  const hips = mid(p.lHip, p.rHip);
  return {
    id: 0, present: true, pose: p,
    head: p.head,
    hands: { left: p.lWrist, right: p.rWrist },
    feet: { left: p.lAnkle, right: p.rAnkle },
    hips, shoulders,
    x: body.x, y: body.y, height: body.height,
    lean: body.lean,
    motion: body.motion, energy: clamp(body.motion * 0.8 + body.running * 0.2, 0, 1),
    jump: body.jump, jumpLift: body.jumpProgress * 0.2,
    crouch: body.crouch,
    armsUp: body.armsUp, armsWide: body.armsWide, reach: body.reach, reachSide: body.reachSide,
    timeSinceSeen: 0,
  };
}
