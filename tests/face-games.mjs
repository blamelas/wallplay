import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push('PAGE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(300);
await page.evaluate(() => window.__wallplay.startCamera());
for (let i=0;i<50;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break; }
for (const id of ['lava','monster','sky','jungle','ninja','dance']) {
  await page.evaluate((g) => window.__wallplay.startCameraGame(g), id);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__wallplay.skipIntro());
  for (let i=0;i<16;i++){ await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.game?.phase==='playing') break; }
  await page.waitForTimeout(800);
  const s = await page.evaluate(() => window.__wallplay.state());
  console.log(id, s.game?.phase, s.game?.debug);
  await page.screenshot({ path: `/tmp/face-${id}.png` });
  await page.evaluate(() => window.__wallplay.home());
  await page.waitForTimeout(250);
}
console.log('errors', errs.slice(0,5));
await browser.close();
