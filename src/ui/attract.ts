import { TAU, clamp, hash2, withAlpha, starPath, easeInOutCubic } from '../core/util';
import { drawCloud, drawPipCanvas, drawStarfield, floatingIsland, hill, paintSky, drawCrystal } from '../art/scenery';
import { drawBird } from '../art/characters';

/**
 * The night garden that lives behind every menu. Deliberately quiet, so the
 * illustrated world cards are the loudest thing on the wall.
 */
export class AttractScene {
  pointer = { x: 0.5, y: 0.5 };
  private look = { x: 0, y: 0 };
  private fireflyT = 0;

  render(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, energy = 0.2) {
    this.look.x += (this.pointer.x - 0.5 - this.look.x) * 0.02;
    this.look.y += (this.pointer.y - 0.5 - this.look.y) * 0.02;
    paintSky(ctx, W, H, [
      [0, '#140D26'],
      [0.32, '#211439'],
      [0.62, '#3A1D4F'],
      [0.85, '#4A2554'],
      [1, '#2A1538'],
    ]);
    drawStarfield(ctx, W, H, 90, 11, t * 0.6, H * 0.72);
    // moon
    const mx = W * 0.74 - this.look.x * 24;
    const my = H * 0.24 - this.look.y * 14;
    const mr = H * 0.145;
    ctx.save();
    const glow = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 3.4);
    glow.addColorStop(0, 'rgba(255,244,221,0.22)');
    glow.addColorStop(1, 'rgba(255,244,221,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - mr * 3.5, my - mr * 3.5, mr * 7, mr * 7);
    ctx.fillStyle = '#FFF0D0';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = withAlpha('#D7BFA4', 0.25);
    ctx.beginPath();
    ctx.arc(mx - mr * 0.28, my - mr * 0.2, mr * 0.18, 0, TAU);
    ctx.arc(mx + mr * 0.2, my + mr * 0.28, mr * 0.11, 0, TAU);
    ctx.arc(mx + mr * 0.35, my - mr * 0.12, mr * 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
    // drifting clouds
    drawCloud(ctx, W * 0.05 + Math.sin(t * 0.02) * 20, H * 0.16, W * 0.34, H * 0.045, '#2B1A45', 0.55, 3);
    drawCloud(ctx, W * 0.52 + Math.cos(t * 0.018) * 30, H * 0.06, W * 0.16, H * 0.035, '#2B1A45', 0.4, 7);
    drawCloud(ctx, W * 0.7 + Math.cos(t * 0.015) * 18, H * 0.42, W * 0.24, H * 0.04, '#2B1A45', 0.3, 12);
    // far mountains
    hill(ctx, W, H, H * 0.62, 22, '#2A173F', 1.2, t, 1.4, 0.0022, 36);
    hill(ctx, W, H, H * 0.7, 34, '#231337', 4.3, t, 2.4, 0.0028, 30);
    // floating islands
    floatingIsland(ctx, W * 0.08, H * 0.58, W * 0.05, '#2A1A40', '#3B2854', 3, t);
    floatingIsland(ctx, W * 0.92, H * 0.42, W * 0.04, '#2A1A40', '#3B2854', 2, t + 2.4);
    drawCrystal(ctx, W * 0.14, H * 0.66, 7, '#7BE0C3', 0.25);
    drawCrystal(ctx, W * 0.9, H * 0.72, 9, '#FFD166', 0.25);
    // big storybook tree
    this.drawTree(ctx, W * 0.03, H * 0.88, H * 0.55, t, -1);
    this.drawTree(ctx, W * 0.97, H * 0.9, H * 0.48, t, 1);
    // foreground hills
    hill(ctx, W, H, H * 0.9, 16, '#170F28', 9.1, t, 0, 0.004, 24);
    // fireflies
    for (let i = 0; i < 26; i++) {
      const seed = i * 3.7;
      const x = (hash2(i, 11) * W + Math.sin(t * 0.18 + seed) * 40 + t * 4) % W;
      const y = H * 0.35 + hash2(i, 23) * H * 0.42 + Math.cos(t * 0.25 + seed) * 24;
      const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 1.7)) * (0.5 + energy);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.shadowColor = i % 4 === 0 ? '#FFD166' : '#7BE0C3';
      ctx.shadowBlur = 12;
      ctx.fillStyle = i % 4 === 0 ? '#FFD166' : '#B9F3E4';
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + hash2(i, 5) * 2.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // birds
    drawBird(ctx, W * 0.3, H * 0.17, 11, t, 'rgba(20,10,35,0.55)');
    drawBird(ctx, W * 0.36, H * 0.13, 8, t + 1, 'rgba(20,10,35,0.45)');
    // Pip and a little lantern
    const px = W * 0.9 + Math.sin(t * 0.7) * 12;
    const py = H * 0.68 + Math.sin(t * 1.2) * 8;
    drawPipCanvas(ctx, px, py, H * 0.11, t, { glow: true, alpha: 0.95 });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,244,221,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + H * 0.045, py - H * 0.01);
    ctx.quadraticCurveTo(px + H * 0.09, py - H * 0.06, px + H * 0.11, py - H * 0.02);
    ctx.stroke();
    ctx.restore();
    const lx = px + H * 0.12;
    const ly = py - H * 0.005;
    ctx.save();
    ctx.shadowColor = '#FFD166';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#FFB35C';
    ctx.strokeStyle = '#2A1538';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 10, 14, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 4, 7, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // foreground grass
    for (let i = 0; i < 34; i++) {
      const x = (i / 34) * W + Math.sin(t * 0.5 + i) * 3;
      const sway = Math.sin(t * 0.9 + i * 0.7) * 5;
      ctx.strokeStyle = 'rgba(10,6,20,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, H + 2);
      ctx.quadraticCurveTo(x + sway, H - 20, x + sway * 1.6, H - 36 - (i % 5) * 8);
      ctx.stroke();
    }
    // soft bottom shade for UI legibility
    const shade = ctx.createLinearGradient(0, H * 0.72, 0, H);
    shade.addColorStop(0, 'rgba(10,5,20,0)');
    shade.addColorStop(1, 'rgba(10,5,20,0.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    void easeInOutCubic;
    void clamp;
    void starPath;
    void this.fireflyT;
  }

  private drawTree(ctx: CanvasRenderingContext2D, x: number, footY: number, h: number, t: number, dir: 1 | -1) {
    ctx.save();
    ctx.translate(x, footY);
    ctx.fillStyle = '#150E24';
    ctx.strokeStyle = '#0B0715';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-h * 0.06, 0);
    ctx.bezierCurveTo(-h * 0.09, -h * 0.35, h * 0.08, -h * 0.55, h * 0.02 * dir, -h * 0.8);
    ctx.lineTo(h * 0.09 * dir, -h * 0.8);
    ctx.bezierCurveTo(h * 0.16, -h * 0.5, h * 0.02, -h * 0.3, h * 0.06, 0);
    ctx.closePath();
    ctx.fill();
    // canopy blobs
    for (let i = 0; i < 5; i++) {
      const cx = dir * h * (0.02 + i * 0.07);
      const cy = -h * (0.68 + (i % 3) * 0.08);
      const r = h * (0.16 + (i % 2) * 0.05);
      ctx.fillStyle = i % 2 ? '#160E26' : '#1A1130';
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.7, 0, 0, TAU);
      ctx.fill();
    }
    // hanging lanterns
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const lx = x + dir * h * (0.06 + i * 0.06);
      const ly = footY - h * (0.62 - i * 0.04) + Math.sin(t * 1.2 + i) * 6;
      ctx.strokeStyle = 'rgba(255,244,221,0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 60);
      ctx.lineTo(lx, ly - 10);
      ctx.stroke();
      ctx.save();
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = 20;
      ctx.fillStyle = i === 1 ? '#FF8A5B' : '#FFD166';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7, 10, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
}
