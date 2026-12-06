import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.evaluate(() => window.__wallplay.startCamera());
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); const s = await page.evaluate(() => window.__wallplay.state()); if (s.calibrated) break; }
await page.click('[data-action="parents"]'); await page.waitForTimeout(500);
console.log('energy seg', await page.locator('[data-seg="energy"] button.on').innerText());
console.log('posture seg', await page.locator('[data-seg="posture"] button.on').innerText());
console.log('corner seg', await page.locator('[data-seg="corner"] button.on').innerText());
await page.click('[data-action="set-corner"][data-value="tl"]'); await page.waitForTimeout(200);
await page.click('[data-action="set-energy"][data-value="lazy"]'); await page.waitForTimeout(200);
await page.click('[data-action="set-posture"][data-value="seated"]'); await page.waitForTimeout(200);
const ps = await page.evaluate(() => window.__wallplay.state());
console.log('preview state', ps.preview, 'settings', ps.settings.previewCorner, ps.settings.energyMode, ps.settings.postureMode, 'posture', ps.posture.posture);
await page.screenshot({ path: '/tmp/parents-camera.png' });
// hide preview
await page.click('[data-action="toggle-preview"]'); await page.waitForTimeout(200);
console.log('preview shown after hide', await page.evaluate(() => window.__wallplay.state().preview.shown), await page.evaluate(() => window.__wallplay.state().settings.showPreview));
await page.click('[data-action="toggle-preview"]'); await page.waitForTimeout(200);
await page.click('[data-action="close-parent"]'); await page.waitForTimeout(400);
console.log('corner class', await page.locator('#wall-preview').getAttribute('class'), 'shown', await page.evaluate(() => window.__wallplay.state().preview.shown));
console.log('errors', errs.slice(0, 4));
await browser.close();
