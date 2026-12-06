import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push('PAGE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
const t0 = Date.now();
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
await page.click('[data-action="category"][data-category="lazy"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="magicMirror"]'); await page.waitForTimeout(300);
await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
let s;
for (let i = 0; i < 90; i++) {
  await page.waitForTimeout(500);
  s = await page.evaluate(() => window.__wallplay.state());
  if (s.calibrated) break;
}
console.log('load seconds', Math.round((Date.now()-t0)/1000), 'calibrated', s.calibrated, 'posture', s.posture.posture, s.posture.confidence, 'hands', s.hands);
console.log('preview shown', s.preview, 'dom', await page.locator('#camera-preview.show').count(), 'canvas', await page.locator('#preview-canvas').count());
await page.screenshot({ path: '/tmp/lazy-camera-setup.png' });
await page.click('#setup-start');
for (let i = 0; i < 20; i++) { await page.waitForTimeout(400); s = await page.evaluate(() => window.__wallplay.state()); if (s.game?.phase === 'playing') break; }
await page.waitForTimeout(1500);
console.log('game', s.game?.id, s.game?.phase, 'fps', s.fps, 'posture', s.posture.posture, 'preview', s.preview);
await page.screenshot({ path: '/tmp/lazy-camera-mirror.png' });
console.log('errors', errs.slice(0, 6));
await browser.close();
