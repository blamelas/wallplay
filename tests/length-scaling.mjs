import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
for (const mode of ['quick', 'long']) {
  await page.evaluate((m) => window.__wallplay.setSetting('playLength', m), mode);
  for (const id of ['monster', 'bubbles', 'dance', 'paint', 'ninja']) {
    await page.evaluate((g) => window.__wallplay.startDemo(g), id);
    await page.waitForTimeout(350);
    await page.evaluate(() => window.__wallplay.skipIntro());
    await page.waitForTimeout(250);
    const out = await page.evaluate(() => ({ goal: document.querySelector('#hud-goal')?.textContent, debug: window.__wallplay.state().game?.debug }));
    console.log(mode, id, JSON.stringify(out));
    await page.evaluate(() => window.__wallplay.endGame());
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__wallplay.home());
    await page.waitForTimeout(200);
  }
}
console.log('errors', errs.slice(0, 4));
await browser.close();
