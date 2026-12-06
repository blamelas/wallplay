import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/hands-two.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push('PAGE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.evaluate(() => window.__wallplay.startCamera());
let s;
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.hands.ready) break; }
await page.evaluate(() => window.__wallplay.startCameraGame('magicMirror'));
await page.waitForTimeout(400);
await page.evaluate(() => window.__wallplay.skipIntro());
await page.waitForTimeout(1800);
s = await page.evaluate(() => window.__wallplay.state());
console.log('game', s.game?.id, s.game?.phase, 'debug', s.game?.debug, 'hands', s.hands, 'preview', s.preview);
console.log('preview text', (await page.locator('#wall-preview').innerText()).replace(/\n/g, ' | '));
await page.screenshot({ path: '/tmp/hand-lazy-mirror.png' });
console.log('errors', errs.slice(0, 5));
await browser.close();
