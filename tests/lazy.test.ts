import { describe, expect, it } from 'vitest';
import { PostureTracker } from '../src/vision/posture';
import { handsFromBody } from '../src/vision/hands';
import { emptyPose, type Landmark, type Landmarks } from '../src/vision/types';

function bodyLandmarks(seated: boolean, hideLegs = false): Landmarks {
  const base: Array<{ x: number; y: number }> = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
  const put = (i: number, x: number, y: number) => { base[i] = { x, y }; };
  put(0, 0.5, 0.22);
  put(7, 0.47, 0.22); put(8, 0.53, 0.22);
  put(11, 0.42, 0.35); put(12, 0.58, 0.35);
  put(13, 0.4, 0.45); put(14, 0.6, 0.45);
  put(15, 0.38, 0.55); put(16, 0.62, 0.55);
  if (seated) {
    put(23, 0.45, 0.62); put(24, 0.55, 0.62);
    put(25, 0.43, 0.59); put(26, 0.57, 0.59);
    put(27, 0.43, 0.82); put(28, 0.57, 0.82);
  } else {
    put(23, 0.45, 0.6); put(24, 0.55, 0.6);
    put(25, 0.45, 0.75); put(26, 0.55, 0.75);
    put(27, 0.43, 0.9); put(28, 0.57, 0.9);
  }
  return base.map((p, i) => ({ ...p, z: 0, visibility: hideLegs && i >= 25 ? 0.05 : 1 })) as Landmark[];
}

function poseFrom(lm: Landmarks) {
  const p = emptyPose();
  const at = (i: number) => ({ x: 1 - lm[i].x, y: lm[i].y });
  p.head = at(0);
  p.neck = { x: (at(11).x + at(12).x) / 2, y: (at(11).y + at(12).y) / 2 };
  p.lShoulder = at(11); p.rShoulder = at(12);
  p.lElbow = at(13); p.rElbow = at(14);
  p.lWrist = at(15); p.rWrist = at(16);
  p.lHip = at(23); p.rHip = at(24);
  p.lKnee = at(25); p.rKnee = at(26);
  p.lAnkle = at(27); p.rAnkle = at(28);
  return p;
}

describe('posture adaptation', () => {
  it('recognises a standing body', () => {
    const t = new PostureTracker();
    const lm = bodyLandmarks(false);
    const p = poseFrom(lm);
    const calib = { centerX: 0.5, hipY: 0.6, headY: 0.22, ankleY: 0.9, torso: 0.25, bodyHeight: 0.68, shoulderWidth: 0.16, at: 0 };
    let s = t.update(lm, p, calib, 1 / 30, 'auto', true);
    for (let i = 0; i < 60; i++) s = t.update(lm, p, calib, 1 / 30, 'auto', true);
    expect(s.posture).toBe('standing');
    expect(s.confidence).toBeGreaterThan(0.5);
  });

  it('recognises a seated posture and suggests lazy play without forcing it', () => {
    const t = new PostureTracker();
    const lm = bodyLandmarks(true);
    const p = poseFrom(lm);
    const calib = { centerX: 0.5, hipY: 0.6, headY: 0.22, ankleY: 0.9, torso: 0.25, bodyHeight: 0.68, shoulderWidth: 0.16, at: 0 };
    let s = t.update(lm, p, calib, 1 / 30, 'auto', true);
    for (let i = 0; i < 240; i++) s = t.update(lm, p, calib, 1 / 30, 'auto', true);
    expect(s.posture).toBe('seated');
    expect(s.suggestion).toBe(true);
  });

  it('marks hidden legs as upper-body-only rather than guessing', () => {
    const t = new PostureTracker();
    const lm = bodyLandmarks(false, true);
    const p = poseFrom(lm);
    let s = t.update(lm, p, null, 1 / 30, 'auto', true);
    for (let i = 0; i < 60; i++) s = t.update(lm, p, null, 1 / 30, 'auto', true);
    expect(s.upperBodyOnly).toBe(true);
    expect(['seated', 'reclining', 'unknown']).toContain(s.posture);
  });

  it('honours a parent override', () => {
    const t = new PostureTracker();
    const lm = bodyLandmarks(true);
    const p = poseFrom(lm);
    const s = t.update(lm, p, null, 1 / 30, 'standing', true);
    expect(s.posture).toBe('standing');
    expect(s.confidence).toBeGreaterThan(0.2);
  });
});

describe('hand fallback', () => {
  it('provides two gentle pointers from pose wrists when the hand model is unavailable', () => {
    const body = {
      present: true,
      pose: emptyPose(),
      hands: { left: { x: 0.4, y: 0.5 }, right: { x: 0.6, y: 0.5 } },
    } as unknown as import('../src/vision/types').BodyState;
    const hands = handsFromBody(body, false, 'model missing');
    expect(hands.count).toBe(2);
    expect(hands.available).toBe(false);
    expect(hands.error).toContain('missing');
    expect(hands.hands[0].playerId).toBe(0);
  });
});
