import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [], failed = [], nav = [];
page.on('pageerror', e => errors.push('PAGE ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('requestfailed', r => failed.push(r.url()));
page.on('framenavigated', f => { if (f === page.mainFrame()) nav.push(f.url()); });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
console.log('loaded, waiting for SW install');
await page.waitForTimeout(12000);
const state = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  const keys = await caches.keys();
  let urls = [];
  if (keys.length) { const c = await caches.open(keys[0]); urls = (await c.keys()).map(r => new URL(r.url).pathname); }
  return { reg: !!reg, active: !!reg?.active, keys, count: urls.length, hand: urls.includes('/models/hand_landmarker.task'), pose: urls.some(u => u.endsWith('pose_landmarker_lite.task')) };
});
console.log('sw state', state, 'navs', nav);
await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' }).catch(e => console.log('reload err', e.message));
await page.waitForTimeout(1200);
console.log('offline welcome', await page.locator('[data-action="enter"]').isVisible().catch(() => false));
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('[data-action="category"][data-category="lazy"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="cosmicTouch"]'); await page.waitForTimeout(300);
await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
let s;
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.hands.ready) break; }
console.log('offline camera', s.calibrated, 'hands ready', s.hands.ready, s.hands);
await page.click('#setup-start'); await page.waitForTimeout(1200);
s = await page.evaluate(() => window.__wallplay.state());
console.log('offline game', s.game?.id, s.game?.phase, 'preview', s.preview);
console.log('errors', errors.slice(0, 6)); console.log('failed', failed.slice(0, 6));
await browser.close();
