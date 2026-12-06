// The stage owns resolution independence. Game logic always speaks 900-unit
// world coordinates; the canvas scales to any projector, 720p to 4K.
export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  cssW = 1;
  cssH = 1;
  pixelW = 1;
  pixelH = 1;
  /** world (logical) size */
  W = 1600;
  H = 900;
  scale = 1;
  private qualityScale = 1;
  private readonly MAX_BACKING_H = 2160;
  listeners: Array<() => void> = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) throw new Error('Canvas 2D is unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  resize() {
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let backingH = Math.min(2160, Math.max(540, Math.round(cssH * dpr * this.qualityScale)));
    const aspect = cssW / Math.max(1, cssH);
    let backingW = Math.round(backingH * aspect);
    if (backingW > 5120) {
      backingW = 5120;
      backingH = Math.round(backingW / aspect);
    }
    this.cssW = cssW;
    this.cssH = cssH;
    this.pixelW = backingW;
    this.pixelH = backingH;
    this.W = 900 * aspect;
    this.H = 900;
    this.canvas.width = backingW;
    this.canvas.height = backingH;
    this.scale = backingH / 900;
    this.listeners.forEach((f) => f());
    // CSS size is owned by the stylesheet; keep it in sync just in case
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
  }

  setQualityScale(s: number) {
    const v = Math.max(0.5, Math.min(1, s));
    if (Math.abs(v - this.qualityScale) < 0.01) return;
    this.qualityScale = v;
    this.resize();
  }

  get quality() {
    return this.qualityScale;
  }

  begin() {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** called by the app after render to reset compositing */
  end() {
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-over';
  }

  get aspect() {
    return this.W / this.H;
  }

  get dpr() {
    return this.pixelH / Math.max(1, this.cssH);
  }

  /** true if the viewport is unusually tall (tablet portrait) */
  get portrait() {
    return this.aspect < 1;
  }
}
