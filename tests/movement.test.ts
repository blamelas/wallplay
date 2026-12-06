import { describe, expect, it } from 'vitest';
import { MovementEngine } from '../src/vision/movement';
import { MultiPlayerTracker } from '../src/vision/multiplayer';
import type { Landmark, Landmarks } from '../src/vision/types';
import { clamp, lerp, remap, damp, easeOutBack } from '../src/core/util';
import { mulberry32, hashString } from '../src/core/rng';
import { GAME_META, starsFor } from '../src/game/meta';

/** A simplified but geometrically plausible standing pose. */
function pose(over: Partial<Record<number, { x?: number; y?: number }>> = {}): Landmarks {
  const base: Array<{ x: number; y: number }> = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
  const put = (i: number, x: number, y: number) => {
    base[i] = { x, y };
  };
  put(0, 0.5, 0.3); // nose
  put(7, 0.46, 0.3); // ears
  put(8, 0.54, 0.3);
  put(11, 0.42, 0.35); // shoulders
  put(12, 0.58, 0.35);
  put(13, 0.4, 0.45);
  put(14, 0.6, 0.45);
  put(15, 0.38, 0.55); // wrists
  put(16, 0.62, 0.55);
  put(23, 0.45, 0.6); // hips
  put(24, 0.55, 0.6);
  put(25, 0.45, 0.75);
  put(26, 0.55, 0.75);
  put(27, 0.43, 0.9); // ankles
  put(28, 0.57, 0.9);
  for (const [i, p] of Object.entries(over)) {
    const idx = Number(i);
    base[idx] = { x: p?.x ?? base[idx].x, y: p?.y ?? base[idx].y };
  }
  return base.map((p) => ({ ...p, z: 0, visibility: 1 })) as Landmark[];
}

function calibrated() {
  const m = new MovementEngine();
  m.beginCalibration(0);
  const standing = pose();
  for (let i = 0; i < 45; i++) m.update(standing, 1 / 30);
  const c = m.finishCalibration();
  expect(c).not.toBeNull();
  // settle a frame
  m.update(standing, 1 / 30);
  return { m, standing };
}

function shiftY(p: Landmarks, dy: number): Landmarks {
  return p.map((lm) => ({ ...lm, y: lm.y + dy }));
}
function shiftX(p: Landmarks, dx: number): Landmarks {
  return p.map((lm) => ({ ...lm, x: lm.x + dx }));
}
function over(p: Landmarks, changes: Record<number, { x?: number; y?: number }>): Landmarks {
  return p.map((lm, i) => ({ ...lm, x: changes[i]?.x ?? lm.x, y: changes[i]?.y ?? lm.y }));
}

describe('movement engine', () => {
  it('calibrates a standing body', () => {
    const { m } = calibrated();
    expect(m.calibration).toBeTruthy();
    expect(m.calibration!.bodyHeight).toBeCloseTo(0.6, 1);
    expect(m.calibration!.centerX).toBeCloseTo(0.5, 1);
  });

  it('recognises arms wide', () => {
    const { m, standing } = calibrated();
    const wide = over(standing, { 15: { x: 0.15, y: 0.34 }, 16: { x: 0.85, y: 0.34 } });
    let body = m.update(wide, 1 / 30);
    for (let i = 0; i < 6; i++) body = m.update(wide, 1 / 30);
    expect(body.present).toBe(true);
    expect(body.armsWide).toBe(true);
    expect(body.armsUp).toBe(false);
  });

  it('recognises a jump and a landing', () => {
    const { m, standing } = calibrated();
    const up = shiftY(standing, -0.11);
    let sawJump = false;
    let body = m.update(up, 1 / 30);
    for (let i = 0; i < 4; i++) {
      body = m.update(up, 1 / 30);
      if (body.justJumped) sawJump = true;
    }
    expect(sawJump || body.jump).toBe(true);
    let sawLand = false;
    for (let i = 0; i < 30; i++) {
      body = m.update(standing, 1 / 30);
      if (body.justLanded) sawLand = true;
    }
    expect(sawLand).toBe(true);
  });

  it('recognises a crouch', () => {
    const { m, standing } = calibrated();
    const crouch = over(standing, {
      0: { y: 0.46 }, 7: { y: 0.46 }, 8: { y: 0.46 },
      11: { y: 0.4 }, 12: { y: 0.4 }, 13: { y: 0.52 }, 14: { y: 0.52 },
      15: { y: 0.58 }, 16: { y: 0.58 }, 23: { y: 0.62 }, 24: { y: 0.62 },
      25: { y: 0.82 }, 26: { y: 0.82 },
    });
    let body = m.update(crouch, 1 / 30);
    for (let i = 0; i < 8; i++) body = m.update(crouch, 1 / 30);
    expect(body.crouch).toBe(true);
  });

  it('recognises a lean', () => {
    const { m, standing } = calibrated();
    const lean = shiftX(standing, 0.14);
    let body = m.update(lean, 1 / 30);
    for (let i = 0; i < 15; i++) body = m.update(lean, 1 / 30);
    expect(body.lean).toBeLessThan(-0.2);
  });

  it('recognises a one-handed reach', () => {
    const { m, standing } = calibrated();
    const reach = over(standing, { 15: { x: 0.42, y: 0.18 } });
    let body = m.update(reach, 1 / 30);
    for (let i = 0; i < 6; i++) body = m.update(reach, 1 / 30);
    expect(body.reach).toBe(true);
    expect(body.reachSide).toBe(-1);
  });

  it('detects running cadence from alternating feet', () => {
    const { m, standing } = calibrated();
    let body = m.update(standing, 1 / 30);
    for (let i = 0; i < 80; i++) {
      const left = i % 12 < 6;
      const p = over(standing, left ? { 27: { y: 0.84 } } : { 28: { y: 0.84 } });
      body = m.update(p, 1 / 30);
    }
    expect(body.steps).toBeGreaterThan(1);
    expect(body.running).toBeGreaterThan(0.1);
  });

  it('reports no body when landmarks are missing', () => {
    const { m } = calibrated();
    let body = m.update(null, 1 / 30);
    for (let i = 0; i < 10; i++) body = m.update(null, 1 / 30);
    expect(body.present).toBe(false);
  });
});

describe('multiplayer identity', () => {
  const person = (dx: number) => pose().map((lm) => ({ ...lm, x: lm.x + dx }));

  it('tracks two people and keeps their identities while they cross', () => {
    const tracker = new MultiPlayerTracker();
    let a = person(-0.18);
    let b = person(0.18);
    for (let i = 0; i < 10; i++) tracker.update([a, b], 1 / 30);
    let players = tracker.update([a, b], 1 / 30);
    expect(players.filter((p) => p.present).length).toBe(2);
    const id0X = players[0].x;
    const id1X = players[1].x;
    expect(id0X).not.toBeCloseTo(id1X, 1);
    // move through each other over 40 frames
    for (let i = 0; i < 40; i++) {
      a = person(-0.18 + i * 0.009);
      b = person(0.18 - i * 0.009);
      players = tracker.update([a, b], 1 / 30);
    }
    expect(players.filter((p) => p.present).length).toBe(2);
    // id 0 was on the left and should still be the one that moved right
    expect(players[0].x).toBeGreaterThan(players[1].x);
    expect(Math.abs(players[0].x - 0.5)).toBeLessThan(0.25);
  });
});

describe('math and RNG', () => {
  it('clamps and lerps', () => {
    expect(clamp(1.4)).toBe(1);
    expect(clamp(-2, 0, 3)).toBe(0);
    expect(lerp(0, 10, 0.25)).toBe(2.5);
    expect(remap(5, 0, 10, 0, 100)).toBe(50);
    expect(damp(0, 1, 1, 10)).toBeGreaterThan(0.99);
    expect(easeOutBack(1)).toBeCloseTo(1, 3);
  });

  it('is deterministic and well distributed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(hashString('wallplay')).toBe(hashString('wallplay'));
    expect(hashString('wallplay')).not.toBe(hashString('wallplay2'));
  });
});

describe('scoring', () => {
  it('assigns stars from thresholds', () => {
    const meta = GAME_META.lava;
    expect(starsFor(meta, 0)).toBe(0);
    expect(starsFor(meta, meta.par[0])).toBe(1);
    expect(starsFor(meta, meta.par[1])).toBe(2);
    expect(starsFor(meta, meta.par[2])).toBe(3);
    expect(starsFor(meta, 99_999)).toBe(3);
  });
});
