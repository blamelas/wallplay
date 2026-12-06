import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors=[]; page.on('pageerror', e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.waitForTimeout(700); await page.click('[data-action="enter"]'); await page.waitForTimeout(700);
// setup demo
await page.click('.card[data-game="lava"]'); await page.waitForTimeout(400); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/v2-setup-choose.png' });
await page.click('[data-action="use-demo"]'); await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/v2-setup-demo.png' });
// direct games
for (const id of ['bubbles','sky','paint','dance','ninja']) {
  await page.evaluate(id=>window.__wallplay.startDemo(id), id);
  await page.waitForTimeout(250); await page.evaluate(()=>window.__wallplay.skipIntro());
  await page.waitForTimeout(1600);
  if (id==='bubbles') { for(let i=0;i<12;i++){ await page.mouse.move(200+i*70, 250+Math.sin(i)*80, {steps:5}); await page.waitForTimeout(80);} }
  if (id==='paint') { for(let i=0;i<10;i++){ await page.mouse.move(200+i*80, 300+Math.sin(i*1.3)*120, {steps:8}); await page.waitForTimeout(80);} await page.keyboard.press('Space'); }
  if (id==='dance') { await page.keyboard.down('KeyW'); await page.waitForTimeout(900); await page.keyboard.up('KeyW'); }
  if (id==='sky') { await page.keyboard.down('KeyE'); await page.waitForTimeout(700); await page.keyboard.up('KeyE'); }
  if (id==='ninja') { await page.waitForTimeout(800); await page.keyboard.press('Space'); }
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `/tmp/v2-${id}.png` });
}
// results then parents
await page.evaluate(()=>window.__wallplay.endGame()); await page.waitForTimeout(900);
await page.screenshot({ path: '/tmp/v2-results.png' });
await page.click('[data-action="parents"]'); await page.waitForTimeout(700);
await page.screenshot({ path: '/tmp/v2-parents.png' });
console.log('errors', errors.slice(0,10));
await browser.close();
