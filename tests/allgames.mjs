import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push('PAGE: '+e.message));
page.on('console', m => { if (m.type()==='error') errors.push('CONSOLE: '+m.text()); });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.click('[data-action="enter"]');
await page.waitForTimeout(700);
await page.click('.card[data-game="lava"]');
await page.waitForTimeout(400);
await page.click('[data-action="safety-accept"]');
await page.waitForTimeout(400);
await page.click('[data-action="use-demo"]');
await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/wp-setup-demo2.png' });
await page.click('[data-action="start-play"]');
await page.waitForTimeout(800);
await page.screenshot({ path: '/tmp/wp-countdown2.png' });
await page.evaluate(()=>window.__wallplay.skipIntro());
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/wp-lava3.png' });
const ids = ['monster','sky','jungle','bubbles','dance','paint','ninja'];
for (const id of ids) {
  await page.evaluate((id)=>window.__wallplay.startDemo(id), id);
  await page.waitForTimeout(250);
  await page.evaluate(()=>window.__wallplay.skipIntro());
  await page.waitForTimeout(2200);
  // some input
  await page.keyboard.press('Space');
  await page.keyboard.down('KeyW'); await page.waitForTimeout(500); await page.keyboard.up('KeyW');
  await page.mouse.move(300, 300); await page.mouse.move(500, 350, {steps: 10}); await page.mouse.move(700, 300, {steps: 10});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `/tmp/wp-${id}.png` });
  console.log(id, JSON.stringify(await page.evaluate(()=>window.__wallplay.state().game)));
}
// results + parents
await page.evaluate(()=>window.__wallplay.endGame());
await page.waitForTimeout(900);
await page.screenshot({ path: '/tmp/wp-results.png' });
await page.click('[data-action="parents"]');
await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/wp-parents.png' });
console.log('errors', errors.slice(0,20));
await browser.close();
