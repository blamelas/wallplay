import { clamp, damp } from '../core/util';
import type { BodyState, PosePoints, Vec2 } from './types';
import { emptyBody, emptyPose } from './types';

/**
 * Explicitly labelled demo controls. This is a keyboard/mouse stand-in for
 * testing and for families with no camera — it is never presented as tracking.
 */
export class DemoInput {
  private keys = new Set<string>();
  private x = 0.5;
  private leanVal = 0;
  private jumpT = -1;
  private jumpQueued = false;
  private crouchVal = 0;
  private armsUpVal = 0;
  private armsWideVal = 0;
  private reachVal: -1 | 0 | 1 = 0;
  private runVal = 0;
  private stepClock = 0;
  private pointer: Vec2 & { active: boolean; at: number } = { x: 0.5, y: 0.5, active: false, at: -10 };
  private body: BodyState;
  active = false;
  private now = 0;
  private lastStepCount = 0;
  private bound = false;
  private rafTime = 0;

  constructor() {
    this.body = emptyBody('demo');
    this.body.present = true;
    this.body.confidence = 0.9;
    this.bind();
  }

  private bind() {
    if (this.bound) return;
    this.bound = true;
    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      const k = e.code;
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) {
        if (this.active) e.preventDefault();
      }
      this.keys.add(k);
      if (k === 'Space' && !e.repeat) this.jumpQueued = true;
      if (this.active && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyR'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pointermove', (e) => {
      this.pointer.x = clamp(e.clientX / Math.max(1, window.innerWidth));
      this.pointer.y = clamp(e.clientY / Math.max(1, window.innerHeight));
      this.pointer.active = true;
      this.pointer.at = this.now;
    });
    window.addEventListener('pointerdown', () => {
      this.pointer.active = true;
      this.pointer.at = this.now;
    });
  }

  setPointer(x: number, y: number) {
    this.pointer.x = clamp(x);
    this.pointer.y = clamp(y);
    this.pointer.active = true;
    this.pointer.at = this.now;
  }

  reset() {
    this.x = 0.5;
    this.leanVal = 0;
    this.jumpT = -1;
    this.jumpQueued = false;
    this.crouchVal = 0;
    this.armsUpVal = 0;
    this.armsWideVal = 0;
    this.reachVal = 0;
    this.runVal = 0;
    this.stepClock = 0;
    this.lastStepCount = 0;
    this.body = emptyBody('demo');
    this.body.present = true;
    this.body.confidence = 0.9;
  }

  update(dt: number): BodyState {
    this.now += dt;
    this.rafTime += dt;
    const b = this.body;
    const down = (...codes: string[]) => codes.some((c) => this.keys.has(c));

    // horizontal movement / lean
    let dir = 0;
    if (down('KeyA', 'ArrowLeft')) dir -= 1;
    if (down('KeyD', 'ArrowRight')) dir += 1;
    this.x = clamp(this.x + dir * 0.55 * dt, 0.08, 0.92);
    this.leanVal = damp(this.leanVal, dir, 8, dt);

    // crouch
    const wantCrouch = down('KeyS', 'ArrowDown') && this.jumpT < 0;
    this.crouchVal = damp(this.crouchVal, wantCrouch ? 1 : 0, 12, dt);
    if (wantCrouch && this.crouchVal > 0.6 && !b.crouch) b.justCrouched = true;
    b.crouch = this.crouchVal > 0.5;

    // arms
    const wantUp = down('KeyW', 'ArrowUp');
    const wantWide = down('KeyE');
    const wantReach: -1 | 0 | 1 = down('KeyQ') ? -1 : down('KeyR') ? 1 : 0;
    this.armsUpVal = damp(this.armsUpVal, wantUp ? 1 : 0, 12, dt);
    this.armsWideVal = damp(this.armsWideVal, wantWide ? 1 : 0, 12, dt);
    this.reachVal = wantReach;
    b.armsUp = this.armsUpVal > 0.5;
    b.armsWide = this.armsWideVal > 0.5;
    b.reach = wantReach !== 0 || b.armsUp;
    b.reachSide = wantReach;

    // jump
    b.justJumped = false;
    b.justLanded = false;
    if (this.jumpQueued && this.jumpT < 0) {
      this.jumpT = 0;
      b.justJumped = true;
      b.crouch = false;
    }
    this.jumpQueued = false;
    if (this.jumpT >= 0) {
      this.jumpT += dt;
      if (this.jumpT >= 0.82) {
        this.jumpT = -1;
        b.justLanded = true;
        b.jump = false;
        b.airTime = 0.82;
      } else {
        b.jump = true;
        b.airTime = this.jumpT;
      }
    }
    const jumpLift = this.jumpT >= 0 ? Math.sin((this.jumpT / 0.82) * Math.PI) * 0.18 : 0;
    b.jumpProgress = clamp(jumpLift / 0.18);
    b.jump = this.jumpT >= 0;
    if (!b.jump) b.airTime = 0;

    // run energy: shift, or alternating A/D quickly
    const wantRun = down('ShiftLeft', 'ShiftRight') || Math.abs(dir) > 0;
    this.runVal = damp(this.runVal, wantRun ? 0.85 : 0, 6, dt);
    b.running = this.runVal;
    b.motion = clamp(this.runVal * 0.7 + Math.abs(dir) * 0.3 + (b.jump ? 0.4 : 0), 0, 1);
    b.steps = Math.floor(this.stepClock);
    this.stepClock += this.runVal * 3.2 * dt;
    if (b.steps !== this.lastStepCount) {
      this.lastStepCount = b.steps;
    }
    b.dance = clamp((b.armsUp ? 0.5 : 0) + (b.armsWide ? 0.4 : 0) + b.motion * 0.6, 0, 1);
    b.lean = this.leanVal;

    // build a pose around the virtual body
    const lift = jumpLift;
    const crouch = this.crouchVal;
    const h = 0.58 * (1 - crouch * 0.24);
    const torsoY = 0.55 - lift + crouch * 0.05;
    const x = this.x;
    const leanX = this.leanVal * 0.045;
    const p: PosePoints = emptyPose();
    const set = (v: Vec2, px: number, py: number) => {
      v.x = clamp(px, 0.02, 0.98);
      v.y = clamp(py, 0.02, 0.98);
    };
    set(p.head, x + leanX * 1.5, torsoY - h * 0.45);
    set(p.neck, x + leanX, torsoY - h * 0.34);
    set(p.lShoulder, x - 0.055 + leanX, torsoY - h * 0.32);
    set(p.rShoulder, x + 0.055 + leanX, torsoY - h * 0.32);
    set(p.lHip, x - 0.045 + leanX * 0.2, torsoY + h * 0.05);
    set(p.rHip, x + 0.045 + leanX * 0.2, torsoY + h * 0.05);
    set(p.lKnee, x - 0.05, torsoY + h * 0.15);
    set(p.rKnee, x + 0.05, torsoY + h * 0.15);
    set(p.lAnkle, x - 0.055, torsoY + h * 0.2);
    set(p.rAnkle, x + 0.055, torsoY + h * 0.2);

    const armUp = this.armsUpVal;
    const armWide = this.armsWideVal;
    // shoulders + arms
    const armBaseY = torsoY - h * 0.3;
    let lw = { x: x - 0.08, y: armBaseY + 0.13 };
    let rw = { x: x + 0.08, y: armBaseY + 0.13 };
    if (armUp > 0.02) {
      lw = { x: x - 0.06, y: armBaseY - 0.18 * armUp + 0.13 * (1 - armUp) };
      rw = { x: x + 0.06, y: armBaseY - 0.18 * armUp + 0.13 * (1 - armUp) };
    }
    if (armWide > 0.02) {
      lw = { x: lw.x - 0.15 * armWide, y: lw.y - 0.02 * armWide };
      rw = { x: rw.x + 0.15 * armWide, y: rw.y - 0.02 * armWide };
    }
    if (this.reachVal === -1) {
      lw = { x: x - 0.06, y: armBaseY - 0.22 };
      rw = { x: x + 0.08, y: armBaseY + 0.12 };
    } else if (this.reachVal === 1) {
      rw = { x: x + 0.06, y: armBaseY - 0.22 };
      lw = { x: x - 0.08, y: armBaseY + 0.12 };
    }
    set(p.lWrist, lw.x, lw.y);
    set(p.rWrist, rw.x, rw.y);
    set(p.lElbow, (p.lShoulder.x + p.lWrist.x) / 2 - 0.015, (p.lShoulder.y + p.lWrist.y) / 2);
    set(p.rElbow, (p.rShoulder.x + p.rWrist.x) / 2 + 0.015, (p.rShoulder.y + p.rWrist.y) / 2);

    // running legs
    if (this.runVal > 0.05) {
      const phase = this.rafTime * 7;
      const alt = Math.sin(phase) * 0.045 * this.runVal;
      p.lAnkle.y -= alt;
      p.rAnkle.y += alt;
      p.lKnee.y -= Math.max(0, alt) * 0.5;
      p.rKnee.y -= Math.max(0, -alt) * 0.5;
    }
    if (b.jump) {
      p.lAnkle.y -= b.jumpProgress * 0.05;
      p.rAnkle.y -= b.jumpProgress * 0.05;
    }

    // mouse hands (for painting / bubble popping in demo mode)
    if (this.pointer.active && this.now - this.pointer.at < 1.4) {
      const w = 0.028;
      p.lWrist.x = clamp(this.pointer.x - w, 0.01, 0.99);
      p.lWrist.y = clamp(this.pointer.y + 0.008, 0.01, 0.99);
      p.rWrist.x = clamp(this.pointer.x + w, 0.01, 0.99);
      p.rWrist.y = clamp(this.pointer.y - 0.006, 0.01, 0.99);
    }

    b.pose = p;
    b.head = p.head;
    b.neck = p.neck;
    b.shoulders = { x: (p.lShoulder.x + p.rShoulder.x) / 2, y: (p.lShoulder.y + p.rShoulder.y) / 2 };
    b.hips = { x: (p.lHip.x + p.rHip.x) / 2, y: (p.lHip.y + p.rHip.y) / 2 };
    b.hands = { left: p.lWrist, right: p.rWrist };
    b.feet = { left: p.lAnkle, right: p.rAnkle };
    b.x = x;
    b.y = torsoY;
    b.height = 0.6;
    b.present = true;
    b.confidence = 0.95;
    b.bodyCount = 1;
    b.second = null;
    b.timeSinceSeen = 0;
    b.source = 'demo';
    return b;
  }
}
