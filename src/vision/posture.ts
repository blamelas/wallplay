import { clamp, damp } from '../core/util';
import type { Calibration, Landmark, Landmarks, PosePoints, Posture, PostureState } from './types';
import { emptyPosture } from './types';

export type PostureOverride = 'auto' | 'standing' | 'seated' | 'reclining';

const idx = {
  nose: 0, lShoulder: 11, rShoulder: 12, lHip: 23, rHip: 24,
  lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28,
};

function vis(lm: Landmarks | null, i: number): number {
  if (!lm || !lm[i]) return 0;
  return lm[i].visibility ?? 0.7;
}

/**
 * Conservative posture estimate from the pose geometry already used by the
 * movement engine. It never claims a confident seated/reclining result from
 * one frame: a posture must persist and the legs must be visible enough to
 * justify it. A parent can override the automatic result.
 */
export class PostureTracker {
  state: PostureState = emptyPosture();
  private candidate: Posture = 'unknown';
  private candidateFor = 0;
  private stateFor = 0;
  private confidence = 0;

  reset() {
    this.state = emptyPosture();
    this.candidate = 'unknown';
    this.candidateFor = 0;
    this.stateFor = 0;
    this.confidence = 0;
  }

  update(
    lm: Landmarks | null,
    pose: PosePoints,
    calibration: Calibration | null,
    dt: number,
    override: PostureOverride = 'auto',
    present = true,
  ): PostureState {
    const d = clamp(dt, 0.001, 0.1);
    const s = this.state;
    s.heldFor += d;
    if (!present || !lm || lm.length < 29) {
      this.confidence = damp(this.confidence, 0, 3, d);
      s.confidence = this.confidence;
      s.upperBodyOnly = true;
      return s;
    }

    if (override !== 'auto') {
      return this.commit(override === 'seated' ? 'seated' : override === 'reclining' ? 'reclining' : 'standing', 1, d, false);
    }

    const legVis = (vis(lm, idx.lKnee) + vis(lm, idx.rKnee) + vis(lm, idx.lAnkle) + vis(lm, idx.rAnkle)) / 4;
    const coreVis = (vis(lm, idx.lShoulder) + vis(lm, idx.rShoulder) + vis(lm, idx.lHip) + vis(lm, idx.rHip)) / 4;
    const hipY = (pose.lHip.y + pose.rHip.y) / 2;
    const kneeY = (pose.lKnee.y + pose.rKnee.y) / 2;
    const ankleY = (pose.lAnkle.y + pose.rAnkle.y) / 2;
    const shoulderY = (pose.lShoulder.y + pose.rShoulder.y) / 2;
    const torso = Math.max(0.02, Math.abs(hipY - shoulderY));
    const leg = Math.max(0.01, Math.abs(ankleY - hipY));
    const ratio = leg / torso;
    const bodyH = Math.max(0.05, Math.abs(pose.head.y - ankleY));
    const bodyRatio = calibration ? bodyH / Math.max(0.1, calibration.bodyHeight) : 0.8;
    const kneeDrop = (kneeY - hipY) / Math.max(0.02, leg);
    const headLow = pose.head.y > 0.44;

    let standing = 0;
    let seated = 0;
    let reclining = 0;

    if (legVis > 0.5 && coreVis > 0.4) {
      if (ratio > 1.25) standing += 2.2;
      else if (ratio > 1.0) standing += 1.1;
      else if (ratio < 0.85) seated += 1.8;
      if (kneeDrop > 0.35) standing += 0.9;
      if (kneeDrop < 0.12) seated += 1.1;
      if (bodyRatio > 0.84) standing += 1.2;
      if (bodyRatio < 0.82) seated += 0.9;
      if (ratio < 0.55 || bodyRatio < 0.52) reclining += 1.6;
      if (headLow && bodyRatio < 0.8) reclining += 0.9;
      if (kneeY < hipY - torso * 0.1) seated += 0.8;
    } else {
      // Legs are hidden by a sofa, table or blanket. We can still recognise an
      // upper body, but we do not pretend to know more than that.
      if (coreVis > 0.45) {
        seated += 1.0;
        if (headLow || bodyRatio < 0.68) reclining += 1.1;
      } else {
        reclining += 0.4;
      }
    }

    if (ratio < 0.42) reclining += 1.4;
    if (ratio > 1.6 && bodyRatio > 0.78) standing += 0.8;
    if (bodyRatio < 0.45) reclining += 1.0;

    const total = standing + seated + reclining;
    const top = Math.max(standing, seated, reclining);
    let kind: Posture = 'unknown';
    let rawConfidence = 0;
    if (total > 0.6 && top > 0.2) {
      kind = top === standing ? 'standing' : top === seated ? 'seated' : 'reclining';
      rawConfidence = clamp((top / total - 0.33) * 1.7, 0.15, 0.98);
    }
    this.confidence = damp(this.confidence, rawConfidence, 4, d);

    if (kind !== this.candidate) {
      this.candidate = kind;
      this.candidateFor = 0;
    } else {
      this.candidateFor += d;
    }
    const stable = this.candidateFor > (this.state.posture === 'unknown' ? 0.45 : 1.1) || this.confidence > 0.82;
    if (kind !== this.state.posture && stable) {
      this.state.posture = kind;
      this.stateFor = 0;
      this.state.heldFor = 0;
    } else {
      this.stateFor += d;
    }

    s.confidence = this.confidence;
    s.upperBodyOnly = legVis < 0.5;
    if (s.posture === 'standing') s.upperBodyOnly = false;
    s.heldFor = this.stateFor;
    s.suggestion = (s.posture === 'seated' || s.posture === 'reclining') && s.heldFor > 6 && this.confidence > 0.45;
    return s;
  }

  private commit(posture: Posture, confidence: number, dt: number, suggestion: boolean): PostureState {
    const s = this.state;
    if (s.posture !== posture) s.heldFor = 0;
    s.posture = posture;
    s.confidence = damp(s.confidence, confidence, 8, dt);
    s.heldFor += dt;
    s.upperBodyOnly = posture !== 'standing';
    s.suggestion = suggestion || (posture !== 'standing' && s.heldFor > 6);
    return s;
  }
}
