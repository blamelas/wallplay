import { TAU, clamp, lerp, rr, starPath, blobPath, withAlpha, wob } from '../core/util';

export interface KidPalette {
  skin: string;
  skinShade: string;
  suit: string;
  suitShade: string;
  scarf: string;
  scarfShade: string;
  boot: string;
  hair: string;
  outline: string;
}

export const KID_PALETTES: Record<string, KidPalette> = {
  ember: {
    skin: '#FFE3BE', skinShade: '#F2C79B', suit: '#2FB8A6', suitShade: '#1D8A7E',
    scarf: '#FF6F61', scarfShade: '#DE4C45', boot: '#4A2A63', hair: '#3A2140', outline: '#2A1538',
  },
  sky: {
    skin: '#FFE3BE', skinShade: '#F2C79B', suit: '#5F7CF5', suitShade: '#4458C9',
    scarf: '#FFD166', scarfShade: '#E8A63B', boot: '#35245B', hair: '#3A2140', outline: '#241A45',
  },
  jungle: {
    skin: '#F7D3A5', skinShade: '#E4B47E', suit: '#E9B949', suitShade: '#C79227',
    scarf: '#2FB8A6', scarfShade: '#1F8C7E', boot: '#4A2A63', hair: '#2F1B36', outline: '#2A1538',
  },
  moon: {
    skin: '#FFE9CF', skinShade: '#EAC9A0', suit: '#8C6BF0', suitShade: '#6B4DD1',
    scarf: '#FFD166', scarfShade: '#E8A63B', boot: '#2B1B4D', hair: '#2F1B36', outline: '#221338',
  },
};

export interface KidState {
  x: number;
  footY: number;
  height?: number;
  palette?: KidPalette;
  t: number;
  run?: number;
  runPhase?: number;
  air?: number; // 0..1 jump progress
  crouch?: number; // 0..1
  lean?: number; // -1..1
  armsUp?: boolean;
  armsWide?: boolean;
  cheer?: number;
  facing?: 1 | -1;
  scarfSpeed?: number;
  glow?: number;
  alpha?: number;
  /** Real face crop (already mirrored and oval-masked) for the character head. */
  face?: CanvasImageSource | null;
}

interface Pt {
  x: number;
  y: number;
}

const limb = (
  ctx: CanvasRenderingContext2D,
  a: Pt,
  b: Pt,
  c: Pt | null,
  width: number,
  color: string,
  outline: string,
  ow: number,
) => {
  const path = (w: number, col: string) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    if (c) ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
    else ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  path(width + ow * 2, outline);
  path(width, color);
};

/** The Lantern Kid — a little explorer with a coral scarf. */
export function drawKid(ctx: CanvasRenderingContext2D, s: KidState) {
  const p = s.palette ?? KID_PALETTES.ember;
  const h = s.height ?? 200;
  const k = h / 200;
  const run = s.run ?? 0;
  const phase = s.runPhase ?? 0;
  const air = s.air ?? 0;
  const crouch = s.crouch ?? 0;
  const t = s.t;
  const lean = (s.lean ?? 0) * 0.16;
  const alpha = s.alpha ?? 1;
  const facing = s.facing ?? 1;
  // local coords: feet at 0, head near -200
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(s.x, s.footY);
  ctx.rotate(lean * 0.35);
  ctx.scale(k * facing, k);
  const squash = 1 - crouch * 0.16 + air * 0.05;
  ctx.scale(1 / squash, squash);

  if (s.glow) {
    ctx.save();
    ctx.globalAlpha *= 0.5;
    const g = ctx.createRadialGradient(0, -100, 10, 0, -100, 130);
    g.addColorStop(0, withAlpha(p.scarf, s.glow * 0.5));
    g.addColorStop(1, withAlpha(p.scarf, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-150, -260, 300, 300);
    ctx.restore();
  }

  // ground shadow
  ctx.save();
  ctx.globalAlpha *= 0.26;
  ctx.fillStyle = '#160d22';
  ctx.beginPath();
  ctx.ellipse(6, 2, 54 - air * 16, 12 - air * 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  const hipY = -82 + crouch * 22;
  const shoulderY = -138 + crouch * 30;
  const headY = -168 + crouch * 34;
  const headR = 30;
  const runSwing = Math.sin(phase) * 24 * run;
  const legLift = Math.abs(Math.sin(phase)) * 16 * run;
  const airTuck = air * 18;

  const outline = p.outline;
  const ow = 5;

  // scarf tails (behind)
  const wave = Math.sin(t * 6.5) * 7 + Math.sin(t * 3.1 + 1) * 4;
  ctx.fillStyle = p.scarfShade;
  ctx.beginPath();
  ctx.moveTo(-8, shoulderY + 2);
  ctx.bezierCurveTo(-42, shoulderY - 4 + wave, -70, shoulderY + 16 + wave, -88, shoulderY + 4 + wave * 1.4);
  ctx.lineTo(-84, shoulderY + 20 + wave);
  ctx.bezierCurveTo(-62, shoulderY + 34 + wave, -34, shoulderY + 18, -6, shoulderY + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = ow;
  ctx.stroke();

  // legs
  const legColor = p.suitShade;
  const frontFoot = { x: 18 + runSwing * 0.8, y: -Math.max(0, Math.sin(phase)) * legLift - airTuck * 0.3 };
  const backFoot = { x: -16 - runSwing * 0.8, y: -Math.max(0, -Math.sin(phase)) * legLift - airTuck * 0.15 };
  const frontKnee = { x: 14 + runSwing * 0.35, y: -42 + Math.max(0, Math.sin(phase)) * 10 * run - airTuck * 0.5 };
  const backKnee = { x: -12 - runSwing * 0.3, y: -42 + Math.max(0, -Math.sin(phase)) * 8 * run - airTuck * 0.3 };
  limb(ctx, { x: -10, y: hipY }, backKnee, backFoot, 17, legColor, outline, ow);
  limb(ctx, { x: 10, y: hipY }, frontKnee, frontFoot, 18, p.suit, outline, ow);
  // boots
  for (const [ft, col] of [
    [backFoot, '#3c2352'],
    [frontFoot, p.boot],
  ] as const) {
    ctx.fillStyle = col;
    ctx.strokeStyle = outline;
    ctx.lineWidth = ow;
    rr(ctx, ft.x - 14, ft.y - 9, 32, 19, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = withAlpha(p.scarf, 0.9);
    ctx.beginPath();
    ctx.arc(ft.x + 8, ft.y - 1, 4.2, 0, TAU);
    ctx.fill();
  }

  // back arm
  const armWide = s.armsWide ? 1 : 0;
  const armUp = s.armsUp || s.cheer ? 1 : 0;
  const swing = Math.sin(phase + Math.PI) * 15 * run;
  const backShoulder = { x: -21, y: shoulderY + 4 };
  const backHand = armUp
    ? { x: -34, y: shoulderY - 56 }
    : armWide
      ? { x: -66, y: shoulderY + 2 }
      : { x: -34 - swing * 0.4, y: shoulderY + 40 + swing * 0.4 };
  const backElbow = { x: (backShoulder.x + backHand.x) / 2 - 7, y: (backShoulder.y + backHand.y) / 2 + 4 };
  limb(ctx, backShoulder, backElbow, backHand, 12, p.suitShade, outline, ow);
  ctx.fillStyle = p.skinShade;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(backHand.x, backHand.y, 8, 0, TAU);
  ctx.fill();
  ctx.stroke();

  // body — a soft pear with a patch pocket
  ctx.fillStyle = p.suit;
  ctx.strokeStyle = outline;
  ctx.lineWidth = ow + 1;
  ctx.beginPath();
  ctx.moveTo(-25, shoulderY + 2);
  ctx.bezierCurveTo(-36, shoulderY + 34, -34, hipY - 16, -26, hipY + 4);
  ctx.quadraticCurveTo(0, hipY + 16, 27, hipY + 3);
  ctx.bezierCurveTo(34, hipY - 22, 34, shoulderY + 34, 24, shoulderY + 2);
  ctx.quadraticCurveTo(0, shoulderY - 14, -25, shoulderY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // belly highlight
  ctx.save();
  ctx.globalAlpha *= 0.28;
  ctx.fillStyle = '#FFF4DD';
  ctx.beginPath();
  ctx.ellipse(7, hipY - 34, 14, 22, 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
  // pocket
  ctx.fillStyle = p.suitShade;
  ctx.beginPath();
  ctx.moveTo(-18, hipY - 24);
  ctx.lineTo(3, hipY - 22);
  ctx.lineTo(1, hipY - 4);
  ctx.quadraticCurveTo(-8, hipY + 2, -17, hipY - 5);
  ctx.closePath();
  ctx.fill();
  // star badge
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  starPath(ctx, 12, shoulderY + 26, 5, 9, 4);
  ctx.fill();
  ctx.stroke();

  // front arm
  const frontShoulder = { x: 20, y: shoulderY + 4 };
  const frontHand = armUp
    ? { x: 34, y: shoulderY - 62 }
    : armWide
      ? { x: 68, y: shoulderY + 2 }
      : { x: 34 + swing * 0.4, y: shoulderY + 42 - swing * 0.4 };
  const frontElbow = { x: (frontShoulder.x + frontHand.x) / 2 + 7, y: (frontShoulder.y + frontHand.y) / 2 + 4 };
  limb(ctx, frontShoulder, frontElbow, frontHand, 13, p.suit, outline, ow);
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(frontHand.x, frontHand.y, 9, 0, TAU);
  ctx.fill();
  ctx.stroke();

  // scarf collar
  ctx.fillStyle = p.scarf;
  ctx.strokeStyle = outline;
  ctx.lineWidth = ow;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY - 2, 25, 11, -0.05, 0, TAU);
  ctx.fill();
  ctx.stroke();

  // head
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = ow + 1;
  ctx.beginPath();
  ctx.ellipse(2, headY, headR, headR * 1.02, -0.03, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // Real player face, clipped inside the original cartoon head.
  if (s.face) {
    const fr = headR * 0.88;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(2, headY + 1.5, fr, fr * 1.06, -0.03, 0, TAU);
    ctx.clip();
    ctx.drawImage(s.face, 2 - fr, headY + 1.5 - fr * 1.09, fr * 2, fr * 2.18);
    ctx.restore();
    // A soft inner rim makes the photo feel painted into the head.
    ctx.save();
    ctx.globalAlpha *= 0.2;
    ctx.strokeStyle = p.skinShade;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(2, headY + 1.5, fr, fr * 1.06, -0.03, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // hair swoop
  ctx.fillStyle = p.hair;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-27, headY - 10);
  ctx.bezierCurveTo(-30, headY - 38, -4, headY - 44, 8, headY - 32);
  ctx.bezierCurveTo(-4, headY - 28, -12, headY - 18, -12, headY - 2);
  ctx.bezierCurveTo(-18, headY + 2, -25, headY - 2, -27, headY - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // hair tuft
  ctx.beginPath();
  ctx.moveTo(6, headY - 30);
  ctx.quadraticCurveTo(12, headY - 50, 24, headY - 46);
  ctx.quadraticCurveTo(19, headY - 34, 14, headY - 27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // face
  if (!s.face) {
    const blink = Math.sin(t * 1.3) > 0.985 ? 0.15 : 1;
    ctx.fillStyle = '#2A1538';
    for (const ex of [7, 21]) {
      ctx.beginPath();
      ctx.ellipse(ex, headY + 2, 3.4, 4.6 * blink, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#FFF4DD';
      ctx.beginPath();
      ctx.arc(ex - 1, headY, 1.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2A1538';
    }
    // cheeks
    ctx.fillStyle = withAlpha('#F06A78', 0.45);
    ctx.beginPath();
    ctx.arc(-2, headY + 12, 6, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(28, headY + 12, 5, 0, TAU);
    ctx.fill();
    // smile
    ctx.strokeStyle = '#2A1538';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (s.cheer) ctx.arc(15, headY + 12, 7, 0.1, Math.PI - 0.1);
    else ctx.arc(15, headY + 10, 6, 0.25, Math.PI - 0.45);
    ctx.stroke();
  }

  ctx.restore();
}

/** A full-body glow sprite built from the real tracked joints. */
export function drawBodyGlow(
  ctx: CanvasRenderingContext2D,
  pose: {
    head: Pt; neck: Pt; lShoulder: Pt; rShoulder: Pt; lElbow: Pt; rElbow: Pt;
    lWrist: Pt; rWrist: Pt; lHip: Pt; rHip: Pt; lKnee: Pt; rKnee: Pt; lAnkle: Pt; rAnkle: Pt;
  },
  W: number,
  H: number,
  opts: { color?: string; scarf?: string; t: number; alpha?: number; face?: boolean },
) {
  const color = opts.color ?? '#FFF4DD';
  const scarf = opts.scarf ?? '#FF7A5C';
  const outline = '#2A1538';
  const t = opts.t;
  const P = (p: Pt) => ({ x: p.x * W, y: p.y * H });
  const head = P(pose.head);
  const neck = P(pose.neck);
  const ls = P(pose.lShoulder);
  const rs = P(pose.rShoulder);
  const le = P(pose.lElbow);
  const re = P(pose.rElbow);
  const lw = P(pose.lWrist);
  const rw = P(pose.rWrist);
  const lh = P(pose.lHip);
  const rh = P(pose.rHip);
  const lk = P(pose.lKnee);
  const rk = P(pose.rKnee);
  const la = P(pose.lAnkle);
  const ra = P(pose.rAnkle);
  const sh = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  const hips = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  const torsoLen = Math.max(28, Math.hypot(hips.x - sh.x, hips.y - sh.y));
  const shoulderW = Math.max(20, Math.hypot(ls.x - rs.x, ls.y - rs.y));
  const limbW = Math.max(7, torsoLen * 0.115);
  const headR = Math.max(16, torsoLen * 0.31);
  ctx.save();
  ctx.globalAlpha *= opts.alpha ?? 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const aura = ctx.createRadialGradient(head.x, hips.y, 8, head.x, hips.y, torsoLen * 1.6);
  aura.addColorStop(0, withAlpha(scarf, 0.12));
  aura.addColorStop(0.55, withAlpha(color, 0.06));
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(head.x - torsoLen * 1.8, hips.y - torsoLen * 1.8, torsoLen * 3.6, torsoLen * 3.6);
  ctx.restore();
  // scarf ribbons behind
  const wave = Math.sin(t * 4.5) * limbW * 1.2;
  ctx.strokeStyle = withAlpha(scarf, 0.92);
  ctx.lineWidth = Math.max(5, limbW * 0.9);
  ctx.beginPath();
  ctx.moveTo(neck.x - shoulderW * 0.16, neck.y + 4);
  ctx.bezierCurveTo(neck.x - torsoLen * 0.5, neck.y - 8 + wave, neck.x - torsoLen * 0.8, neck.y + torsoLen * 0.18 + wave, neck.x - torsoLen * 1.05, neck.y + torsoLen * 0.02 + wave);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(scarf, 0.55);
  ctx.lineWidth = Math.max(3, limbW * 0.5);
  ctx.beginPath();
  ctx.moveTo(neck.x - shoulderW * 0.1, neck.y + 8);
  ctx.bezierCurveTo(neck.x - torsoLen * 0.42, neck.y + torsoLen * 0.1 + wave, neck.x - torsoLen * 0.64, neck.y + torsoLen * 0.3 + wave, neck.x - torsoLen * 0.82, neck.y + torsoLen * 0.18 + wave);
  ctx.stroke();
  // legs
  const leg = (hip: Pt, knee: Pt, ankle: Pt, shade: string) => {
    ctx.strokeStyle = outline;
    ctx.lineWidth = limbW * 1.2 + 8;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.quadraticCurveTo(knee.x, knee.y, ankle.x, ankle.y);
    ctx.stroke();
    ctx.strokeStyle = shade;
    ctx.lineWidth = limbW * 1.2;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.quadraticCurveTo(knee.x, knee.y, ankle.x, ankle.y);
    ctx.stroke();
    // boot
    ctx.save();
    ctx.translate(ankle.x, ankle.y);
    ctx.fillStyle = withAlpha(outline, 0.95);
    ctx.beginPath();
    ctx.ellipse(0, 2, limbW * 1.25, limbW * 0.72, -0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4A2A63';
    ctx.beginPath();
    ctx.ellipse(0, 0, limbW * 1.1, limbW * 0.62, -0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = scarf;
    ctx.beginPath();
    ctx.arc(limbW * 0.45, -limbW * 0.1, limbW * 0.22, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  leg(lh, lk, la, withAlpha(color, 0.72));
  leg(rh, rk, ra, color);
  // torso
  const tw = Math.max(shoulderW * 0.95, torsoLen * 0.5);
  const angle = Math.atan2(hips.y - sh.y, hips.x - sh.x);
  ctx.save();
  ctx.translate((sh.x + hips.x) / 2, (sh.y + hips.y) / 2);
  ctx.rotate(angle);
  const half = Math.abs(hips.y - sh.y) / 2 + torsoLen * 0.05;
  ctx.fillStyle = color;
  ctx.strokeStyle = withAlpha(outline, 0.9);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-tw * 0.42, -half);
  ctx.quadraticCurveTo(-tw * 0.6, 0, -tw * 0.46, half * 0.9);
  ctx.quadraticCurveTo(0, half * 1.12, tw * 0.46, half * 0.9);
  ctx.quadraticCurveTo(tw * 0.6, 0, tw * 0.42, -half);
  ctx.quadraticCurveTo(0, -half - torsoLen * 0.1, -tw * 0.42, -half);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // pocket + star badge
  ctx.fillStyle = withAlpha('#2FB8A6', 0.75);
  ctx.beginPath();
  ctx.ellipse(-tw * 0.08, half * 0.42, tw * 0.18, tw * 0.13, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FFD166';
  starPath(ctx, tw * 0.18, -half * 0.2, 5, tw * 0.12, tw * 0.05, -Math.PI / 2);
  ctx.fill();
  ctx.restore();
  // scarf collar
  ctx.strokeStyle = scarf;
  ctx.lineWidth = Math.max(7, limbW * 1.1);
  ctx.beginPath();
  ctx.ellipse(sh.x, sh.y - 2, shoulderW * 0.42, limbW * 0.8, angle, 0, TAU);
  ctx.stroke();
  // arms
  const arm = (s: Pt, e: Pt, w: Pt, shade: string) => {
    ctx.strokeStyle = outline;
    ctx.lineWidth = limbW + 8;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(e.x, e.y, w.x, w.y);
    ctx.stroke();
    ctx.strokeStyle = shade;
    ctx.lineWidth = limbW;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(e.x, e.y, w.x, w.y);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(w.x, w.y, limbW * 0.78, 0, TAU);
    ctx.fill();
    ctx.stroke();
  };
  arm(ls, le, lw, withAlpha(color, 0.78));
  arm(rs, re, rw, color);
  // head
  ctx.fillStyle = color;
  ctx.strokeStyle = withAlpha(outline, 0.92);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(head.x, head.y, headR, headR * 1.02, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // hair tuft
  ctx.fillStyle = '#3A2140';
  ctx.beginPath();
  ctx.moveTo(head.x - headR * 0.5, head.y - headR * 0.55);
  ctx.quadraticCurveTo(head.x - headR * 0.3, head.y - headR * 1.35, head.x + headR * 0.2, head.y - headR * 0.95);
  ctx.quadraticCurveTo(head.x - headR * 0.1, head.y - headR * 0.75, head.x - headR * 0.05, head.y - headR * 0.45);
  ctx.closePath();
  ctx.fill();
  if (opts.face !== false) {
    const blink = Math.sin(t * 1.4) > 0.985 ? 0.12 : 1;
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.ellipse(head.x - headR * 0.3, head.y + headR * 0.02, headR * 0.1, headR * 0.15 * blink, 0, 0, TAU);
    ctx.ellipse(head.x + headR * 0.3, head.y + headR * 0.02, headR * 0.1, headR * 0.15 * blink, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFF4DD';
    ctx.beginPath();
    ctx.arc(head.x - headR * 0.34, head.y - headR * 0.04, headR * 0.04, 0, TAU);
    ctx.arc(head.x + headR * 0.26, head.y - headR * 0.04, headR * 0.04, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(2, headR * 0.06);
    ctx.beginPath();
    ctx.arc(head.x, head.y + headR * 0.3, headR * 0.2, 0.2, Math.PI - 0.25);
    ctx.stroke();
    ctx.fillStyle = withAlpha('#F06A78', 0.4);
    ctx.beginPath();
    ctx.arc(head.x - headR * 0.55, head.y + headR * 0.32, headR * 0.14, 0, TAU);
    ctx.arc(head.x + headR * 0.55, head.y + headR * 0.32, headR * 0.14, 0, TAU);
    ctx.fill();
  }
  // sparkles on hands
  for (const [i, hand] of [lw, rw].entries()) {
    const a = 0.55 + 0.4 * Math.sin(t * 4 + i * 2);
    ctx.fillStyle = withAlpha('#FFD166', a);
    starPath(ctx, hand.x, hand.y, 4, limbW * 0.9, limbW * 0.36, t);
    ctx.fill();
  }
  ctx.restore();
}

export type MonsterMood = 'chase' | 'happy' | 'tickle' | 'sleep';

export function drawMonster(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  size: number,
  t: number,
  opts: { mood?: MonsterMood; flip?: boolean; run?: number } = {},
) {
  const mood = opts.mood ?? 'chase';
  const k = size / 180;
  const run = opts.run ?? 0.6;
  const bounce = Math.abs(Math.sin(t * 7 * (0.5 + run))) * 10;
  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(k * (opts.flip ? -1 : 1), k);
  // shadow
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#140b20';
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 13, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.translate(0, -bounce);
  const outline = '#2B1638';
  // legs
  ctx.fillStyle = '#6E4B9E';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5;
  for (const [lx, lift] of [
    [-26, Math.max(0, Math.sin(t * 7)) * 8 * run],
    [24, Math.max(0, -Math.sin(t * 7)) * 8 * run],
  ] as const) {
    rr(ctx, lx - 12, -24 - lift, 26, 32, 12);
    ctx.fill();
    ctx.stroke();
  }
  // tail
  ctx.fillStyle = '#7C51B3';
  ctx.beginPath();
  ctx.moveTo(-50, -60);
  ctx.bezierCurveTo(-96, -70, -100, -20, -70, -30);
  ctx.bezierCurveTo(-60, -34, -58, -48, -44, -50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // body blob
  ctx.fillStyle = '#8A5FC3';
  ctx.beginPath();
  const wobble = Math.sin(t * 3) * 0.03;
  blobPath(ctx, 0, -96, 58, 78, 0.06 + wobble, 3, t);
  ctx.fill();
  ctx.stroke();
  // belly
  ctx.fillStyle = '#B79CFF';
  ctx.beginPath();
  ctx.ellipse(4, -78, 34, 44, 0, 0, TAU);
  ctx.fill();
  // spots
  ctx.fillStyle = withAlpha('#6E4B9E', 0.6);
  for (const [sx, sy, sr] of [
    [-32, -132, 7],
    [24, -146, 5],
    [-40, -64, 5],
    [40, -102, 6],
  ] as const) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TAU);
    ctx.fill();
  }
  // horns
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  for (const [hx, rot] of [
    [-24, -0.4],
    [22, 0.35],
  ] as const) {
    ctx.save();
    ctx.translate(hx, -164);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.quadraticCurveTo(-4, -18, 4, -22);
    ctx.quadraticCurveTo(8, -8, 8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // arms
  ctx.fillStyle = '#8A5FC3';
  ctx.lineWidth = 5;
  const tickle = mood === 'tickle' ? Math.sin(t * 16) * 22 : 0;
  for (const [ax, dir] of [
    [-48, -1],
    [48, 1],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(ax + dir * 10, -104 + (mood === 'happy' ? -18 : 0) + tickle * dir * 0.2, 20, 13, dir * 0.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // eyes
  const eyeY = -128;
  ctx.fillStyle = '#FFF4DD';
  ctx.beginPath();
  ctx.arc(-20, eyeY, 15, 0, TAU);
  ctx.arc(20, eyeY, 15, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.stroke();
  if (mood === 'sleep') {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    for (const ex of [-20, 20]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY, 8, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  } else {
    const look = mood === 'chase' ? 4 : 0;
    ctx.fillStyle = '#2A1538';
    for (const ex of [-20, 20]) {
      ctx.beginPath();
      ctx.arc(ex + look, eyeY + (mood === 'happy' ? -2 : 2), 6.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#FFF4DD';
      ctx.beginPath();
      ctx.arc(ex + look - 2, eyeY - 1, 2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2A1538';
    }
  }
  // mouth
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'chase') {
    ctx.arc(0, -104, 20, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.fillStyle = '#FF8FA3';
    ctx.beginPath();
    ctx.ellipse(0, -91, 9, 7, 0, 0, TAU);
    ctx.fill();
  } else if (mood === 'tickle') {
    ctx.arc(0, -108, 17, 0, Math.PI);
    ctx.stroke();
  } else {
    ctx.arc(0, -106, 15, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  // tiny hat
  ctx.fillStyle = '#FF7A5C';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -172, 30, 7, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  rr(ctx, -14, -192, 28, 22, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Momo — the dance star. */
export function drawMomo(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  size: number,
  t: number,
  opts: { pose?: number; bounce?: number; glow?: number; alpha?: number } = {},
) {
  const k = size / 220;
  const bounce = (opts.bounce ?? 1) * Math.abs(Math.sin(t * 4.2)) * 12;
  ctx.save();
  ctx.globalAlpha *= opts.alpha ?? 1;
  ctx.translate(x, footY - bounce);
  ctx.scale(k, k);
  if (opts.glow) {
    const g = ctx.createRadialGradient(0, -110, 10, 0, -110, 150);
    g.addColorStop(0, withAlpha('#FFD166', 0.28 * opts.glow));
    g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-200, -300, 400, 340);
  }
  const outline = '#2A1538';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  // legs
  ctx.fillStyle = '#FF7A5C';
  for (const [lx, lift] of [
    [-20, Math.max(0, Math.sin(t * 4.2)) * 10],
    [18, Math.max(0, -Math.sin(t * 4.2)) * 10],
  ] as const) {
    rr(ctx, lx - 10, -44 - lift, 22, 50, 10);
    ctx.fill();
    ctx.stroke();
  }
  // shoes
  ctx.fillStyle = '#FFD166';
  for (const lx of [-20, 18]) {
    rr(ctx, lx - 16, -8, 34, 16, 8);
    ctx.fill();
    ctx.stroke();
  }
  // body
  ctx.fillStyle = '#FF9F6B';
  ctx.beginPath();
  ctx.ellipse(0, -74, 34, 36, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // bow tie
  ctx.fillStyle = '#7BE0C3';
  ctx.beginPath();
  ctx.moveTo(-2, -96);
  ctx.lineTo(-24, -108);
  ctx.lineTo(-24, -84);
  ctx.closePath();
  ctx.moveTo(2, -96);
  ctx.lineTo(24, -108);
  ctx.lineTo(24, -84);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // arms (ribbons)
  ctx.strokeStyle = '#FF9F6B';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  const arms = opts.pose ?? 0;
  const wave = Math.sin(t * 6) * 12;
  for (const dir of [-1, 1] as const) {
    const isUp = arms === 1 || (arms === 3 && dir === -1) || (arms === 4 && dir === 1);
    const isWide = arms === 2;
    ctx.beginPath();
    ctx.moveTo(dir * 28, -84);
    if (isUp) ctx.quadraticCurveTo(dir * 58, -140, dir * 56, -178 + wave * dir);
    else if (isWide) ctx.quadraticCurveTo(dir * 78, -96, dir * 96, -72 + wave * dir);
    else ctx.quadraticCurveTo(dir * 48, -60, dir * 42, -34 + wave * dir);
    ctx.stroke();
    ctx.fillStyle = '#FFE3BE';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    const hx = dir * (isUp ? 56 : isWide ? 96 : 42);
    const hy = isUp ? -178 + wave * dir : isWide ? -72 + wave * dir : -34 + wave * dir;
    ctx.arc(hx, hy, 10, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FF9F6B';
    ctx.lineWidth = 13;
  }
  // head — big star
  const starR = 54;
  ctx.save();
  ctx.translate(0, -158);
  ctx.rotate(Math.sin(t * 2) * 0.06);
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 6;
  starPath(ctx, 0, 0, 5, starR, starR * 0.55, -Math.PI / 2 + Math.sin(t * 1.5) * 0.04);
  ctx.fill();
  ctx.stroke();
  // face
  const blink = Math.sin(t * 1.7) > 0.98 ? 0.1 : 1;
  ctx.fillStyle = '#2A1538';
  ctx.beginPath();
  ctx.ellipse(-15, -4, 5, 7 * blink, 0, 0, TAU);
  ctx.ellipse(15, -4, 5, 7 * blink, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FFF4DD';
  ctx.beginPath();
  ctx.arc(-16.5, -6, 1.8, 0, TAU);
  ctx.arc(13.5, -6, 1.8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(0, 6, 12, 0.15, Math.PI - 0.15);
  ctx.stroke();
  // cheeks
  ctx.fillStyle = withAlpha('#F04F78', 0.4);
  ctx.beginPath();
  ctx.arc(-28, 6, 7, 0, TAU);
  ctx.arc(28, 6, 7, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Sensei Owl — the ninja test host. */
export function drawOwl(ctx: CanvasRenderingContext2D, x: number, footY: number, size: number, t: number, blink = false) {
  const k = size / 150;
  ctx.save();
  ctx.translate(x, footY + Math.sin(t * 2) * 3);
  ctx.scale(k, k);
  const outline = '#2A1538';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5;
  ctx.fillStyle = '#B79CFF';
  ctx.beginPath();
  ctx.ellipse(0, -62, 52, 60, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF4DD';
  ctx.beginPath();
  ctx.ellipse(0, -54, 36, 42, 0, 0, TAU);
  ctx.fill();
  // wings
  ctx.fillStyle = '#8C6BF0';
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.ellipse(dir * 48, -60, 18, 32, dir * 0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // ears
  ctx.fillStyle = '#8C6BF0';
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(dir * 20, -112);
    ctx.lineTo(dir * 34, -140);
    ctx.lineTo(dir * 44, -108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // eyes
  ctx.fillStyle = '#FFF4DD';
  ctx.beginPath();
  ctx.arc(-18, -76, 17, 0, TAU);
  ctx.arc(18, -76, 17, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2A1538';
  if (blink) {
    ctx.strokeStyle = '#2A1538';
    ctx.lineWidth = 4;
    for (const ex of [-18, 18]) {
      ctx.beginPath();
      ctx.arc(ex, -76, 9, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(-18, -76, 7, 0, TAU);
    ctx.arc(18, -76, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFF4DD';
    ctx.beginPath();
    ctx.arc(-20, -78, 2.4, 0, TAU);
    ctx.arc(16, -78, 2.4, 0, TAU);
    ctx.fill();
  }
  // spectacles
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-18, -76, 19, 0, TAU);
  ctx.arc(18, -76, 19, 0, TAU);
  ctx.moveTo(-37, -76);
  ctx.lineTo(37, -76);
  ctx.stroke();
  // beak
  ctx.fillStyle = '#FFB35C';
  ctx.beginPath();
  ctx.moveTo(0, -60);
  ctx.lineTo(10, -48);
  ctx.lineTo(0, -40);
  ctx.lineTo(-10, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // belly marks
  ctx.strokeStyle = withAlpha('#8C6BF0', 0.55);
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, -46 + i * 12, 14, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

/** decorative butterfly/bird silhouette for backgrounds */
export function drawBird(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, color = '#2A1538') {
  const flap = Math.sin(t * 8 + x * 0.01);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.18);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size, flap * size * 0.4);
  ctx.quadraticCurveTo(-size * 0.4, -size * 0.5, 0, 0);
  ctx.quadraticCurveTo(size * 0.4, -size * 0.5, size, flap * size * 0.4);
  ctx.stroke();
  ctx.restore();
}

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, rot = 0, glow = 0) {
  ctx.save();
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.fillStyle = color;
  starPath(ctx, x, y, 5, r, r * 0.45, rot);
  ctx.fill();
  ctx.restore();
}

export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  const s = size / 2;
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.7, y - s * 1.15, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.15, x + s * 1.5, y - s * 0.2, x, y + s * 0.9);
  ctx.fill();
  ctx.restore();
}
