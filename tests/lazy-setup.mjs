import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/hand.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('[data-action="category"][data-category="lazy"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="magicBubbles"]'); await page.waitForTimeout(300);
await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
let s;
for (let i = 0; i < 80; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.hands.ready) break; }
await page.waitForTimeout(800);
console.log('setup status', (await page.locator('#calib-status').innerText()).replace(/\n/g,' | '));
console.log('start enabled', await page.locator('#setup-start').isEnabled(), 'move checks', await page.locator('.move-checks').count(), 'lazy note', await page.locator('.lazy-setup-note').count());
await page.screenshot({ path: '/tmp/lazy-setup.png' });
await page.click('#setup-start'); await page.waitForTimeout(1200);
s = await page.evaluate(() => window.__wallplay.state());
console.log('game', s.game?.id, s.game?.phase, 'preview', s.preview);
await page.screenshot({ path: '/tmp/lazy-setup-game.png' });
console.log('errors', errs.slice(0,4));
await browser.close();
