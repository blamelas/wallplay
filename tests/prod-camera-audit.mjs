import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => {
  window.__gumCalls = 0;
  const md = navigator.mediaDevices;
  if (md?.getUserMedia) {
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = (...args) => { window.__gumCalls++; return orig(...args); };
  }
});
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto('https://wallplay-ruddy.vercel.app/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.evaluate(() => window.__wallplay.startCamera());
let s;
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.calibrated) break; }
console.log('gum calls', await page.evaluate(() => window.__gumCalls));
console.log('preview on setup', await page.evaluate(() => window.__wallplay.state().preview));
await page.click('#setup-start');
for (let i = 0; i < 20; i++) { await page.waitForTimeout(400); s = await page.evaluate(() => window.__wallplay.state()); if (s.game?.phase === 'playing') break; }
await page.waitForTimeout(900);
const audit = await page.evaluate(() => {
  const preview = document.getElementById('wall-preview');
  const pv = document.getElementById('preview-canvas');
  const stage = document.getElementById('stage');
  const sample = (c) => {
    const x = c.getContext('2d');
    const d = x.getImageData(20, 20, 40, 40).data;
    let sum = 0, sum2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i+1] + d[i+2]) / 3; sum += l; sum2 += l*l; n++; }
    const mean = sum / n; return { mean: Math.round(mean), variance: Math.round(sum2/n - mean*mean) };
  };
  const rect = preview.getBoundingClientRect();
  const pause = document.querySelector('.pause-hold')?.getBoundingClientRect();
  const overlap = pause ? !(rect.right < pause.left || rect.left > pause.right || rect.bottom < pause.top || rect.top > pause.bottom) : false;
  return {
    previewShown: preview.classList.contains('show'),
    previewPixels: sample(pv),
    stagePixels: sample(stage),
    rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
    inViewport: rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight,
    pauseOverlap: overlap,
    text: preview.innerText.replace(/\n/g, ' | '),
  };
});
console.log('audit', audit);
console.log('gum after game', await page.evaluate(() => window.__gumCalls));
await page.evaluate(() => window.__wallplay.startCameraGame('bubbles')); await page.waitForTimeout(3600);
console.log('mirror preview', await page.evaluate(() => ({ shown: window.__wallplay.state().preview.shown, id: window.__wallplay.state().game?.id })));
await page.screenshot({ path: '/tmp/camera-audit.png' });
console.log('errors', errors.slice(0, 5));
await browser.close();
