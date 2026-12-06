import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push('PAGE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
const ids = ['dreamPainter','cosmicTouch','magicBubbles','aquarium','cloudGarden','musicDreams','magicMirror','storyWorlds'];
for (const id of ids) {
  await page.evaluate((g) => window.__wallplay.startDemo(g), id);
  await page.waitForTimeout(250);
  await page.evaluate(() => window.__wallplay.skipIntro());
  await page.waitForTimeout(600);
  await page.mouse.move(260, 280); await page.mouse.move(980, 340, { steps: 16 });
  await page.keyboard.down('KeyE'); await page.waitForTimeout(500); await page.keyboard.up('KeyE');
  await page.waitForTimeout(900);
  const s = await page.evaluate(() => window.__wallplay.state());
  console.log(id, JSON.stringify(s.game?.debug));
  await page.screenshot({ path: `/tmp/lazy-${id}.png` });
  await page.evaluate(() => window.__wallplay.home());
  await page.waitForTimeout(250);
}
console.log('errors', errs.slice(0, 8));
await browser.close();
