import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/hand.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push('PAGE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.evaluate(() => window.__wallplay.startCamera());
let s;
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.hands.ready) break; }
await page.evaluate(() => window.__wallplay.home());
await page.waitForTimeout(350);
s = await page.evaluate(() => window.__wallplay.state());
console.log('home preview', s.preview, 'hands', s.hands);
console.log('cursor classes', await page.locator('#body-cursor').getAttribute('class'), 'label', await page.locator('#body-cursor').getAttribute('data-gesture'));
console.log('preview text', (await page.locator('#wall-preview').innerText()).replace(/\n/g, ' | '));
await page.screenshot({ path: '/tmp/hand-home.png' });
console.log('screen after 350ms', s.screen);
await page.waitForTimeout(600);
console.log('screen after 950ms', (await page.evaluate(() => window.__wallplay.state())).screen);
console.log('errors', errs.slice(0, 5));
await browser.close();
