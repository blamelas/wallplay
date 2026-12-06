import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [], failed = [];
page.on('pageerror', e => errors.push('PAGE ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('requestfailed', r => failed.push(r.url()));
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.evaluate(async () => await navigator.serviceWorker.ready);
const cached = await page.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys[0]); const urls = (await c.keys()).map(r => new URL(r.url).pathname); return { count: urls.length, hand: urls.includes('/models/hand_landmarker.task'), pose: urls.some(u => u.endsWith('pose_landmarker_lite.task')) }; });
console.log('cache', cached);
await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' }).catch(e => console.log('reload err', e.message));
await page.waitForTimeout(1000);
console.log('offline welcome', await page.locator('[data-action="enter"]').isVisible().catch(() => false));
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('[data-action="category"][data-category="lazy"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="cosmicTouch"]'); await page.waitForTimeout(300);
await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
let s;
for (let i = 0; i < 80; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.calibrated && s.hands.ready) break; }
console.log('offline camera', s.calibrated, 'hands ready', s.hands.ready, s.hands);
await page.click('#setup-start'); await page.waitForTimeout(1500);
s = await page.evaluate(() => window.__wallplay.state());
console.log('offline game', s.game?.id, s.game?.phase, 'preview', s.preview);
await page.screenshot({ path: '/tmp/offline-hand.png' });
console.log('errors', errors.slice(0, 6)); console.log('failed', failed.slice(0, 6));
await browser.close();
