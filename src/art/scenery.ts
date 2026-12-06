import { TAU, clamp, lerp, hash2, rr, withAlpha, wob, starPath, leafPath, cloudPath } from '../core/util';

export function paintSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  stops: Array<[number, string]>,
  x0 = 0,
  y0 = 0,
  x1 = 0,
  y1 = H,
) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function hill(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  baseY: number,
  amp: number,
  color: string,
  seed: number,
  t = 0,
  speed = 0,
  freq = 0.0035,
  step = 26,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-10, H + 10);
  for (let x = -10; x <= W + step; x += step) {
    const xx = x + t * speed;
    const y =
      baseY +
      Math.sin(xx * freq + seed) * amp +
      Math.sin(xx * freq * 2.3 + seed * 2.1) * amp * 0.34 +
      Math.sin(xx * freq * 0.5 + seed * 0.7) * amp * 0.5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 10, H + 10);
  ctx.closePath();
  ctx.fill();
}

export function jaggedMountains(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  baseY: number,
  height: number,
  color: string,
  seed: number,
  step = 90,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, H);
  let x = -20;
  let i = 0;
  while (x < W + step) {
    const h = height * (0.5 + hash2(i, seed) * 0.7);
    ctx.lineTo(x, baseY - h);
    x += step * (0.7 + hash2(i + 3, seed) * 0.6);
    ctx.lineTo(x, baseY - h * 0.7);
    i++;
  }
  ctx.lineTo(W + 20, H);
  ctx.closePath();
  ctx.fill();
}

export function rock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  top: string,
  body: string,
  outline: string,
  glow = 0,
) {
  ctx.save();
  ctx.beginPath();
  const pts = 12;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * TAU;
    const rx = w / 2;
    const ry = h / 2;
    const wobble = 1 + Math.sin(a * 3 + seed) * 0.06 + Math.sin(a * 5 + seed * 2) * 0.035;
    const px = x + Math.cos(a) * rx * wobble;
    const py = y + Math.sin(a) * ry * wobble;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = outline;
  ctx.stroke();
  // top cap
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.18, w * 0.42, h * 0.26, 0, 0, TAU);
  ctx.fillStyle = top;
  ctx.fill();
  ctx.strokeStyle = withAlpha(outline, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  if (glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = withAlpha('#FFB35C', glow);
    ctx.lineWidth = 4;
    ctx.shadowColor = '#FFB35C';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const sx = x - w * 0.24 + i * w * 0.24;
      ctx.moveTo(sx, y + h * 0.1);
      ctx.lineTo(sx + w * 0.06, y + h * 0.02);
      ctx.lineTo(sx + w * 0.02, y - h * 0.1);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawLog(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bark: string,
  light: string,
  outline: string,
) {
  ctx.save();
  ctx.fillStyle = bark;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 6;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x + w - h * 0.2, y + h / 2, h * 0.34, h * 0.36, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = withAlpha(outline, 0.45);
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + w - h * 0.2, y + h / 2, h * (0.12 + i * 0.07), 0, TAU);
    ctx.stroke();
  }
  // moss
  ctx.fillStyle = withAlpha(light, 0.7);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(x + 18 + i * w * 0.22, y + 4, 12 + i * 3, 5, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBranch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color: string,
  leaf: string,
  outline: string,
  t = 0,
) {
  ctx.save();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 20);
  ctx.quadraticCurveTo(x + w * 0.4, y + 20, x + w, y - 4);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 11;
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const lx = x + 30 + i * (w / 5);
    const ly = y - 6 + Math.sin(i * 1.7) * 8;
    leafPath(ctx, lx, ly, 52 + (i % 3) * 12, 18, -0.9 + Math.sin(t * 1.2 + i) * 0.06);
    ctx.fillStyle = i % 2 ? leaf : withAlpha(leaf, 0.8);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha = 1,
  seed = 1,
) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  cloudPath(ctx, x, y, w, h, seed);
  ctx.fill();
  ctx.restore();
}

export function drawLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  glowColor = '#FFD166',
  t = 0,
) {
  const w = size * 1.05;
  const h = size * 1.3;
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.6 + x * 0.01) * 4);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 2.4);
  g.addColorStop(0, withAlpha(glowColor, 0.55));
  g.addColorStop(1, withAlpha(glowColor, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-size * 3, -size * 3, size * 6, size * 6);
  ctx.globalCompositeOperation = 'source-over';
  // top cap and string loop
  ctx.fillStyle = '#2A1538';
  rr(ctx, -w * 0.28, -h * 0.64, w * 0.56, h * 0.13, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,221,0.4)';
  ctx.lineWidth = Math.max(1.2, size * 0.035);
  ctx.beginPath();
  ctx.arc(0, -h * 0.7, w * 0.16, Math.PI, 0);
  ctx.stroke();
  // body
  ctx.fillStyle = color;
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = Math.max(2.5, size * 0.06);
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.5, h * 0.52, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // vertical ribs
  ctx.strokeStyle = withAlpha('#2A1538', 0.35);
  ctx.lineWidth = Math.max(1.4, size * 0.03);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.5 * (0.18 + Math.abs(i) * 0.17), h * 0.52, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.5);
  ctx.lineTo(0, h * 0.5);
  ctx.stroke();
  // warm core
  const core = ctx.createRadialGradient(0, 0, 1, 0, 0, h * 0.45);
  core.addColorStop(0, withAlpha('#FFF4DD', 0.85));
  core.addColorStop(0.4, withAlpha(glowColor, 0.45));
  core.addColorStop(1, withAlpha(glowColor, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.32, h * 0.4, 0, 0, TAU);
  ctx.fill();
  // bottom cap + tassel
  ctx.fillStyle = '#2A1538';
  rr(ctx, -w * 0.3, h * 0.47, w * 0.6, h * 0.11, 3);
  ctx.fill();
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = Math.max(1.4, size * 0.04);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.58);
  ctx.lineTo(0, h * 0.78);
  ctx.stroke();
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(0, h * 0.82, Math.max(2, size * 0.06), 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  glow = 0.7,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 2);
  g.addColorStop(0, withAlpha(color, 0.4 * glow));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-size * 2, -size * 2, size * 4, size * 4);
  ctx.globalCompositeOperation = 'source-over';
  ctx.rotate(-0.2);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.34, -size * 0.15);
  ctx.lineTo(size * 0.2, size * 0.75);
  ctx.lineTo(-size * 0.2, size * 0.75);
  ctx.lineTo(-size * 0.34, -size * 0.15);
  ctx.closePath();
  ctx.fillStyle = withAlpha(color, 0.9);
  ctx.fill();
  ctx.strokeStyle = withAlpha('#FFF4DD', 0.5);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = withAlpha('#FFFFFF', 0.35);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.9);
  ctx.lineTo(size * 0.1, 0);
  ctx.lineTo(-size * 0.06, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  hueA: string,
  hueB: string,
  t = 0,
  pop = 0,
) {
  const rr2 = r * (1 + Math.sin(t * 2 + x * 0.01) * 0.03) * (1 - pop * 0.5);
  ctx.save();
  ctx.translate(x, y);
  // halo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, rr2 * 0.4, 0, 0, rr2 * 1.5);
  halo.addColorStop(0, withAlpha(hueA, 0.12));
  halo.addColorStop(1, withAlpha(hueA, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(-rr2 * 2, -rr2 * 2, rr2 * 4, rr2 * 4);
  ctx.restore();
  // body
  const g = ctx.createRadialGradient(-rr2 * 0.3, -rr2 * 0.35, rr2 * 0.05, 0, 0, rr2);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.18, withAlpha(hueA, 0.32));
  g.addColorStop(0.65, withAlpha(hueB, 0.16));
  g.addColorStop(0.93, withAlpha(hueB, 0.36));
  g.addColorStop(1, 'rgba(255,255,255,0.55)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rr2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1.4, rr2 * 0.018);
  ctx.stroke();
  // iridescent arcs
  ctx.strokeStyle = withAlpha('#FFFFFF', 0.28);
  ctx.lineWidth = Math.max(1.5, rr2 * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, rr2 * 0.82, -2.4, -0.9);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(hueA, 0.45);
  ctx.beginPath();
  ctx.arc(0, 0, rr2 * 0.9, 0.6, 2.2);
  ctx.stroke();
  // highlights
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-rr2 * 0.34, -rr2 * 0.38, rr2 * 0.14, rr2 * 0.08, -0.65, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rr2 * 0.3, -rr2 * 0.3, rr2 * 0.035, 0, TAU);
  ctx.fill();
  // bottom reflection
  ctx.strokeStyle = withAlpha(hueB, 0.35);
  ctx.lineWidth = rr2 * 0.05;
  ctx.beginPath();
  ctx.arc(0, rr2 * 0.1, rr2 * 0.78, 0.5, 2.5);
  ctx.stroke();
  ctx.restore();
}

export function drawStarfield(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  count: number,
  seed: number,
  t: number,
  maxY = H * 0.7,
) {
  for (let i = 0; i < count; i++) {
    const x = hash2(i, seed) * W;
    const y = hash2(i + 91, seed) * maxY;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + hash2(i, 3) * 2) + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = i % 7 === 0 ? '#FFD166' : '#FFF4DD';
    const r = 1 + hash2(i + 7, seed) * 2.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (i % 13 === 0) {
      ctx.save();
      ctx.globalAlpha = tw * 0.7;
      ctx.strokeStyle = '#FFF4DD';
      ctx.lineWidth = 1.5;
      const s = 5 + hash2(i, 4) * 5;
      ctx.beginPath();
      ctx.moveTo(x - s, y);
      ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s);
      ctx.lineTo(x, y + s);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawPalm(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  h: number,
  sway: number,
  trunk: string,
  leaf: string,
  outline = 'rgba(20,10,32,0.4)',
) {
  ctx.save();
  ctx.translate(x, footY);
  ctx.strokeStyle = trunk;
  ctx.lineWidth = h * 0.055;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(h * 0.05, -h * 0.5, h * 0.13 + sway, -h);
  ctx.stroke();
  const topX = h * 0.13 + sway;
  const topY = -h;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.42 + Math.sin(sway * 0.1) * 0.05;
    const len = h * (0.36 + (i % 3) * 0.05);
    ctx.save();
    ctx.translate(topX, topY);
    ctx.rotate(a);
    leafPath(ctx, 0, 0, len, len * 0.22, 0);
    ctx.fillStyle = i % 2 ? leaf : withAlpha(leaf, 0.82);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = withAlpha(outline, 0.7);
  ctx.beginPath();
  ctx.arc(topX, topY + 4, h * 0.035, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  h: number,
  color: string,
  outline = 'rgba(20,10,32,0.25)',
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const yy = -h * (0.22 + i * 0.24);
    const ww = h * (0.3 - i * 0.06);
    ctx.moveTo(x - ww, footY + yy);
    ctx.lineTo(x, footY + yy - h * 0.32);
    ctx.lineTo(x + ww, footY + yy);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = withAlpha('#2A1538', 0.45);
  ctx.fillRect(x - h * 0.025, footY - h * 0.05, h * 0.05, h * 0.12);
  ctx.restore();
}

export function drawPipCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  t: number,
  opts: { glow?: boolean; alpha?: number } = {},
) {
  const k = size / 126;
  ctx.save();
  ctx.globalAlpha *= opts.alpha ?? 1;
  ctx.translate(x, y + Math.sin(t * 1.8) * size * 0.04);
  ctx.scale(k, k);
  if (opts.glow) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 120);
    g.addColorStop(0, 'rgba(255,244,221,0.25)');
    g.addColorStop(1, 'rgba(255,244,221,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-140, -140, 280, 280);
  }
  ctx.fillStyle = 'rgba(20,10,35,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 62, 40, 7, 0, 0, TAU);
  ctx.fill();
  // antenna
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -42);
  ctx.quadraticCurveTo(-14, -60, -18, -64);
  ctx.moveTo(4, -42);
  ctx.quadraticCurveTo(13, -58, 16, -62);
  ctx.stroke();
  ctx.fillStyle = '#7BE0C3';
  ctx.beginPath();
  ctx.ellipse(-20, -66, 11, 5, -0.5, 0, TAU);
  ctx.ellipse(18, -64, 10, 5, 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(0, -66, 6.5, 0, TAU);
  ctx.fill();
  // body
  ctx.fillStyle = '#FFF4DD';
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 45, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // tummy shade
  ctx.fillStyle = '#F3E1C2';
  ctx.beginPath();
  ctx.ellipse(0, 14, 34, 26, 0, 0, TAU);
  ctx.fill();
  // eyes
  const blink = Math.sin(t * 1.1) > 0.97 ? 0.12 : 1;
  ctx.fillStyle = '#2A1538';
  ctx.beginPath();
  ctx.ellipse(-14, -4, 4.6, 6 * blink, 0, 0, TAU);
  ctx.ellipse(14, -4, 4.6, 6 * blink, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FFF4DD';
  ctx.beginPath();
  ctx.arc(-12.4, -6, 1.4, 0, TAU);
  ctx.arc(15.6, -6, 1.4, 0, TAU);
  ctx.fill();
  // cheeks
  ctx.fillStyle = 'rgba(255,140,140,0.45)';
  ctx.beginPath();
  ctx.arc(-29, 7, 5.5, 0, TAU);
  ctx.arc(29, 7, 5.5, 0, TAU);
  ctx.fill();
  // smile
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 8, 7, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // feet
  ctx.fillStyle = '#FFF4DD';
  ctx.strokeStyle = '#2A1538';
  ctx.lineWidth = 4;
  for (const fx of [-15, 15]) {
    ctx.beginPath();
    ctx.ellipse(fx, 43, 10, 6, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function floatingIsland(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color: string,
  grass: string,
  depth: number,
  t: number,
) {
  const bob = Math.sin(t * 0.7 + x * 0.01) * 5;
  ctx.save();
  ctx.translate(x, y + bob);
  // soft shadow / glow
  const halo = ctx.createRadialGradient(0, -w * 0.05, w * 0.1, 0, -w * 0.05, w * 0.8);
  halo.addColorStop(0, withAlpha(grass, 0.16));
  halo.addColorStop(1, withAlpha(grass, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(-w, -w * 0.8, w * 2, w * 1.8);
  // jagged rocky underside
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(20,12,35,0.65)';
  ctx.lineWidth = Math.max(3, w * 0.018);
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  const jag = [
    [-w * 0.36, w * 0.24], [-w * 0.44, w * 0.18], [-w * 0.22, w * 0.5],
    [-w * 0.26, w * 0.44], [-w * 0.04, w * 0.78], [w * 0.02, w * 0.62],
    [w * 0.22, w * 0.55], [w * 0.16, w * 0.4], [w * 0.4, w * 0.24],
    [w * 0.3, w * 0.14], [w / 2, 0],
  ];
  for (const [jx, jy] of jag) ctx.lineTo(jx, jy);
  ctx.quadraticCurveTo(w * 0.3, -w * 0.04, 0, -w * 0.1);
  ctx.quadraticCurveTo(-w * 0.3, -w * 0.04, -w / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // rock strata
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = '#FFF4DD';
  ctx.lineWidth = Math.max(2, w * 0.012);
  for (let i = 1; i <= depth; i++) {
    const yy = w * 0.1 * i;
    ctx.beginPath();
    ctx.moveTo(-w * 0.34 + i * w * 0.04, yy);
    ctx.quadraticCurveTo(0, yy + w * 0.05, w * 0.34 - i * w * 0.04, yy);
    ctx.stroke();
  }
  ctx.restore();
  // grass cap
  ctx.fillStyle = grass;
  ctx.strokeStyle = 'rgba(20,12,35,0.55)';
  ctx.lineWidth = Math.max(3, w * 0.014);
  ctx.beginPath();
  ctx.ellipse(0, -w * 0.04, w * 0.5, w * 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = withAlpha('#FFFFFF', 0.22);
  ctx.beginPath();
  ctx.ellipse(0, -w * 0.08, w * 0.4, w * 0.055, 0, 0, TAU);
  ctx.fill();
  // grass tufts
  ctx.strokeStyle = withAlpha(grass, 0.9);
  ctx.lineWidth = Math.max(2, w * 0.012);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const gx = -w * 0.34 + (i / 5) * w * 0.68;
    ctx.beginPath();
    ctx.moveTo(gx, -w * 0.08);
    ctx.quadraticCurveTo(gx + 3, -w * 0.14, gx + 1, -w * 0.2 - (i % 3) * 4);
    ctx.stroke();
  }
  // tiny tree / bush
  const treeX = w * 0.18;
  ctx.fillStyle = 'rgba(22,14,36,0.7)';
  ctx.beginPath();
  ctx.ellipse(treeX, -w * 0.18, w * 0.1, w * 0.08, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = withAlpha(grass, 0.85);
  ctx.beginPath();
  ctx.arc(treeX - w * 0.04, -w * 0.22, w * 0.06, 0, TAU);
  ctx.arc(treeX + w * 0.05, -w * 0.23, w * 0.05, 0, TAU);
  ctx.fill();
  // dangling vine / waterfall
  ctx.strokeStyle = withAlpha('#B9F3E4', 0.35);
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(-w * 0.22, w * 0.2);
  ctx.bezierCurveTo(-w * 0.22, w * 0.4, -w * 0.18, w * 0.55, -w * 0.22, w * 0.7);
  ctx.stroke();
  ctx.fillStyle = withAlpha('#FFF4DD', 0.55);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-w * 0.22 + Math.sin(t + i) * 4, w * 0.3 + i * w * 0.12, w * 0.012, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function speedLines(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  amount: number,
  color: string,
  t: number,
  seed = 1,
) {
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < amount; i++) {
    const y = ((hash2(i, seed) * H + t * (140 + hash2(i, seed + 2) * 200)) % H);
    const x = (hash2(i + 9, seed) * W + t * 220) % W;
    const len = 30 + hash2(i, seed + 4) * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + 6);
    ctx.stroke();
  }
  ctx.restore();
}

export function sunDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  glow = 0.5,
) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.4);
  g.addColorStop(0, withAlpha(color, glow));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function ribbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  width: number,
  color: string,
  t: number,
  dir = 1,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  const segments = 7;
  for (let i = 1; i <= segments; i++) {
    const p = i / segments;
    const nx = x - dir * len * p;
    const ny = y + Math.sin(t * 5 - p * 4) * width * 1.6 * p;
    ctx.lineTo(nx, ny);
  }
  ctx.stroke();
  ctx.restore();
}

export function bubbleCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  t: number,
) {
  for (let i = 0; i < 4; i++) {
    drawBubble(
      ctx,
      x + Math.sin(t + i * 2) * size * 0.4,
      y - i * size * 0.5,
      size * (0.2 + i * 0.04),
      color,
      withAlpha(color, 0.6),
      t + i,
    );
  }
}
